import hashlib
import hmac
from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.contrib.auth.models import User
from django.contrib.auth import authenticate
from child_profiles.models import ChildProfile
from child_profiles.serializers import ChildProfileSerializer
from .models import ConsentRecord, RegistrationEmailOTP, VerifiedEmail


class UserSerializer(serializers.ModelSerializer):
    child_profiles = serializers.SerializerMethodField()
    has_password = serializers.BooleanField(source='has_usable_password', read_only=True)

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'date_joined', 'child_profiles', 'has_password']
        read_only_fields = ['id', 'date_joined']

    def get_child_profiles(self, obj):
        active_profiles = obj.child_profiles.filter(is_active=True).order_by('created_at')
        return ChildProfileSerializer(active_profiles, many=True).data


class RegistrationOtpRequestSerializer(serializers.Serializer):
    email = serializers.EmailField(required=True)
    username = serializers.CharField(required=False, allow_blank=True, default='', max_length=150)
    password = serializers.CharField(required=False, allow_blank=True, default='', write_only=True, style={'input_type': 'password'})

    def validate_email(self, value):
        cleaned = value.strip().lower()
        if User.objects.filter(email__iexact=cleaned).exists():
            raise serializers.ValidationError('An account with this email address already exists.')
        return cleaned

    def validate(self, attrs):
        password = attrs.get('password') or ''
        if password:
            candidate = User(
                username=(attrs.get('username') or '').strip(),
                email=(attrs.get('email') or '').strip().lower(),
            )
            try:
                validate_password(password, user=candidate)
            except DjangoValidationError as exc:
                raise serializers.ValidationError({'password': list(exc.messages)})
        return attrs


class RegisterSerializer(serializers.ModelSerializer):
    parent_name = serializers.CharField(write_only=True, required=False, allow_blank=True, default='', max_length=150)
    child_nickname = serializers.CharField(write_only=True, required=False, allow_blank=True, default='Little Learner', max_length=60)
    child_age_group = serializers.ChoiceField(
        choices=ChildProfile.AGE_GROUP_CHOICES,
        write_only=True,
        required=False,
        default='2-4'
    )
    email = serializers.EmailField(required=True, allow_blank=False)
    otp = serializers.CharField(write_only=True, required=True, min_length=6, max_length=6)
    parental_consent = serializers.BooleanField(write_only=True, required=True)
    consent_language = serializers.ChoiceField(choices=['en', 'gu', 'hi'], write_only=True, required=False, default='en')
    password = serializers.CharField(write_only=True, min_length=8, style={'input_type': 'password'})

    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'email',
            'otp',
            'password',
            'parent_name',
            'child_nickname',
            'child_age_group',
            'parental_consent',
            'consent_language',
        ]

    @staticmethod
    def _reg_otp_digest(email: str, otp: str, salt_tag: str = '') -> str:
        msg = f'reg:{email.lower()}:{salt_tag}:{otp}'.encode('utf-8')
        return hmac.new(settings.SECRET_KEY.encode('utf-8'), msg, hashlib.sha256).hexdigest()

    def validate_username(self, value):
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise serializers.ValidationError('Username must be at least 3 characters long.')
        if '@' in cleaned:
            raise serializers.ValidationError('Username cannot contain "@". Put your email in the Email field instead.')
        if User.objects.filter(username__iexact=cleaned).exists():
            raise serializers.ValidationError('This username is already taken. Please choose another.')
        return cleaned

    def validate_parental_consent(self, value):
        if not value:
            raise serializers.ValidationError(
                'A parent or guardian aged 18 or older must agree to the Privacy Notice.'
            )
        return value

    def validate_otp(self, value):
        cleaned = value.strip()
        if not cleaned.isdigit() or len(cleaned) != 6:
            raise serializers.ValidationError('OTP must be a 6-digit code.')
        return cleaned

    def validate(self, attrs):
        # Run Django's AUTH_PASSWORD_VALIDATORS (common / numeric / similarity / length).
        candidate = User(username=attrs.get('username', ''), email=attrs.get('email', '') or '')
        try:
            validate_password(attrs.get('password', ''), user=candidate)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'password': list(exc.messages)})

        email = (attrs.get('email') or '').strip().lower()
        otp = (attrs.get('otp') or '').strip()
        now = timezone.now()

        err_msg = None
        with transaction.atomic():
            otp_row = (
                RegistrationEmailOTP.objects.select_for_update()
                .filter(email=email)
                .order_by('-pk')
                .first()
            )
            if not otp_row or otp_row.is_used:
                err_msg = 'Please request an email verification OTP first.'
            elif otp_row.is_locked or otp_row.attempts >= otp_row.max_attempts:
                otp_row.is_locked = True
                otp_row.save(update_fields=['is_locked'])
                err_msg = 'Too many wrong OTP attempts. Please request a new OTP.'
            elif otp_row.expires_at < now:
                err_msg = 'Verification OTP has expired. Please request a new OTP.'
            else:
                salt_tag, _, digest = otp_row.otp_hash.partition('$')
                expected = self._reg_otp_digest(email, otp, salt_tag)
                if not hmac.compare_digest(digest, expected):
                    otp_row.attempts += 1
                    if otp_row.attempts >= otp_row.max_attempts:
                        otp_row.is_locked = True
                    otp_row.save(update_fields=['attempts', 'is_locked'])
                    err_msg = 'Invalid verification OTP. Please check and try again.'
                else:
                    self._verified_otp_row_id = otp_row.pk

        if err_msg:
            raise serializers.ValidationError({'otp': [err_msg]})
        return attrs

    def validate_email(self, value):
        cleaned = (value or '').strip().lower()
        if not cleaned:
            raise serializers.ValidationError('Email address is required.')
        if User.objects.filter(email__iexact=cleaned).exists():
            raise serializers.ValidationError('An account with this email address already exists.')
        return cleaned

    def create(self, validated_data):
        parent_name = validated_data.pop('parent_name', '').strip()
        child_nickname = validated_data.pop('child_nickname', 'Little Learner').strip() or 'Little Learner'
        child_age_group = validated_data.pop('child_age_group', '2-4')
        validated_data.pop('otp', None)
        validated_data.pop('parental_consent', None)
        consent_language = validated_data.pop('consent_language', 'en')
        password = validated_data.pop('password')
        username = validated_data.get('username')
        email = validated_data.get('email', '').strip().lower()
        otp_row_id = getattr(self, '_verified_otp_row_id', None)

        try:
            with transaction.atomic():
                if otp_row_id:
                    updated = RegistrationEmailOTP.objects.filter(
                        pk=otp_row_id, is_used=False, is_locked=False, expires_at__gt=timezone.now()
                    ).exclude(
                        pk__lt=RegistrationEmailOTP.objects.filter(email=email).order_by('-pk').values('pk')[:1]
                    ).update(is_used=True)
                    if not updated:
                        raise serializers.ValidationError({'otp': ['Verification OTP is no longer valid. Please request a new OTP.']})
                    RegistrationEmailOTP.objects.filter(
                        email=email, is_used=False, is_locked=False
                    ).update(is_locked=True)

                # Create user
                user = User.objects.create_user(
                    username=username,
                    email=email,
                    password=password,
                    first_name=parent_name
                )

                if otp_row_id:
                    VerifiedEmail.mark(user)
                ConsentRecord.objects.create(user=user, method='email_otp', language=consent_language)

                # Create auth token for seamless instant login

                # Create initial child profile linked to this parent
                ChildProfile.objects.create(
                    parent=user,
                    nickname=child_nickname,
                    age_group=child_age_group
                )

                return user
        except IntegrityError:
            raise serializers.ValidationError({'username': ['This username is already taken. Please choose another.']})


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField(required=True)
    password = serializers.CharField(required=True, write_only=True, style={'input_type': 'password'})

    def validate(self, data):
        identifier = data.get('username', '').strip()
        password = data.get('password', '')

        if not identifier or not password:
            raise serializers.ValidationError('Both username/email and password are required.')

        user = None

        # Check if identifier is an email address; fall back to username for legacy '@' usernames.
        if '@' in identifier:
            matched_user = User.objects.filter(email__iexact=identifier).first()
            if matched_user:
                user = authenticate(username=matched_user.username, password=password)
            if not user:
                legacy_user = User.objects.filter(username__iexact=identifier).first()
                if legacy_user:
                    user = authenticate(username=legacy_user.username, password=password)
        else:
            # Case-insensitive username match
            try:
                matched_user = User.objects.get(username__iexact=identifier)
                user = authenticate(username=matched_user.username, password=password)
            except User.DoesNotExist:
                user = authenticate(username=identifier, password=password)
            except User.MultipleObjectsReturned:
                matched_user = User.objects.filter(username__iexact=identifier).first()
                if matched_user:
                    user = authenticate(username=matched_user.username, password=password)
                else:
                    user = authenticate(username=identifier, password=password)

        if not user:
            raise serializers.ValidationError('Invalid username/email or password.')

        if not user.is_active:
            raise serializers.ValidationError('This user account has been disabled.')

        data['user'] = user
        return data


class DeleteAccountSerializer(serializers.Serializer):
    password = serializers.CharField(required=True, allow_blank=False, write_only=True)


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(required=True, allow_blank=False, write_only=True)
    new_password = serializers.CharField(required=True, min_length=8, write_only=True)

    def validate_new_password(self, value):
        validate_password(value)
        return value


class PasswordResetRequestSerializer(serializers.Serializer):
    identifier = serializers.CharField(required=False, allow_blank=True)
    email = serializers.CharField(required=False, allow_blank=True)

    def validate(self, data):
        identifier = (data.get('identifier') or data.get('email') or '').strip()
        if not identifier:
            raise serializers.ValidationError({'identifier': ['Please enter your email or username.']})
        data['identifier'] = identifier
        return data


class VerifyOtpSerializer(serializers.Serializer):
    identifier = serializers.CharField(required=True)
    otp = serializers.CharField(required=True)


class PasswordResetConfirmSerializer(serializers.Serializer):
    identifier = serializers.CharField(required=True)
    otp = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True, min_length=8, write_only=True)

    def validate(self, data):
        identifier = (data.get('identifier') or '').strip()
        otp = (data.get('otp') or '').strip()
        if not identifier:
            raise serializers.ValidationError({'identifier': ['Email or username is required.']})
        if not otp:
            raise serializers.ValidationError({'otp': ['Please enter the 6-digit OTP.']})
        return data

    def validate_new_password(self, value):
        validate_password(value)
        return value


class GoogleLoginSerializer(serializers.Serializer):
    id_token = serializers.CharField(required=True, write_only=True)
    parental_consent = serializers.BooleanField(required=False, default=False, write_only=True)

    def validate_id_token(self, value):
        token = (value or '').strip()
        if not token:
            raise serializers.ValidationError('Google ID token is required.')
        return token


