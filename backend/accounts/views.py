import hashlib
import hmac
import secrets
from django.conf import settings
from django.contrib.auth import logout as django_logout
from django.contrib.auth.models import User
from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.core.cache import cache
from django.core.mail import send_mail
from django.db import transaction
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.authtoken.models import Token
from .serializers import (
    RegisterSerializer,
    LoginSerializer,
    UserSerializer,
    DeleteAccountSerializer,
    PasswordResetRequestSerializer,
    VerifyOtpSerializer,
    PasswordResetConfirmSerializer,
)


class RegisterView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'register'

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            token, _ = Token.objects.get_or_create(user=user)
            return Response(
                {
                    'token': token.key,
                    'user': UserSerializer(user).data,
                    'message': 'Account created successfully! Welcome to KidsZone.',
                },
                status=status.HTTP_201_CREATED,
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LoginView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'login'

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.validated_data['user']
            token, _ = Token.objects.get_or_create(user=user)
            return Response(
                {
                    'token': token.key,
                    'user': UserSerializer(user).data,
                    'message': 'Signed in successfully.',
                },
                status=status.HTTP_200_OK,
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class UserMeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response({'user': serializer.data}, status=status.HTTP_200_OK)


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        Token.objects.filter(user=request.user).delete()
        django_logout(request)
        return Response({'message': 'Logged out successfully.'}, status=status.HTTP_200_OK)


class SessionView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        token, _ = Token.objects.get_or_create(user=request.user)
        created_str = token.created.isoformat() if getattr(token, 'created', None) else None
        return Response(
            {
                'is_active': True,
                'session_token': token.key,
                'created_at': created_str,
                'user': UserSerializer(request.user).data,
            },
            status=status.HTTP_200_OK,
        )


class DeleteAccountView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def _delete_user(self, request):
        serializer = DeleteAccountSerializer(data=request.data or {})
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        password = serializer.validated_data.get('password', '')
        user = request.user
        if password and not user.check_password(password):
            return Response(
                {'error': 'Incorrect password. Account was not deleted.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            Token.objects.filter(user=user).delete()
            django_logout(request)
            user.delete()

        return Response(
            {'message': 'Your parent account and all child data have been permanently deleted.'},
            status=status.HTTP_200_OK,
        )

    def post(self, request):
        return self._delete_user(request)

    def delete(self, request):
        return self._delete_user(request)


def _mask_email(email: str) -> str:
    """Mask an email address like 'rohan@gmail.com' -> 'roxxx@gmxxx.com'."""
    if '@' not in email:
        return email
    local, domain = email.split('@', 1)
    keep_local = 1 if len(local) <= 2 else 2
    masked_local = local[:keep_local] + 'x' * max(3, len(local) - keep_local)
    if '.' in domain:
        dom_name, tld = domain.rsplit('.', 1)
        keep_dom = 1 if len(dom_name) <= 2 else 2
        masked_dom = f"{dom_name[:keep_dom]}{'x' * max(3, len(dom_name) - keep_dom)}.{tld}"
    else:
        masked_dom = domain[:2] + 'x' * max(3, len(domain) - 2)
    return f'{masked_local}@{masked_dom}'


class ForgotPasswordView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'password_reset'

    @staticmethod
    def _otp_digest(user, otp: str) -> str:
        pw_fp = hashlib.sha256(user.password.encode('utf-8')).hexdigest()[:16]
        msg = f'{user.pk}:{pw_fp}:{otp}'.encode('utf-8')
        return hmac.new(settings.SECRET_KEY.encode('utf-8'), msg, hashlib.sha256).hexdigest()

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        identifier = serializer.validated_data['identifier']
        if '@' in identifier:
            user = User.objects.filter(email__iexact=identifier, is_active=True).first()
        else:
            user = User.objects.filter(username__iexact=identifier, is_active=True).first()

        payload = {
            'message': 'If an account with a registered email exists, a 6-digit OTP has been sent.',
        }

        if user and user.email:
            otp = f'{secrets.randbelow(900000) + 100000}'
            digest = self._otp_digest(user, otp)
            cache.set(f'pw_reset_otp:{user.pk}', {'digest': digest, 'attempts': 0}, timeout=600)
            reset_session = signing.dumps(
                {'uid': user.pk, 'digest': digest},
                salt='kidszone-pw-otp',
            )
            masked_email = _mask_email(user.email)
            payload['reset_session'] = reset_session
            payload['masked_email'] = masked_email
            payload['message'] = f'A 6-digit OTP has been sent to {masked_email}.'
            send_mail(
                subject='KidsZone Password Reset OTP',
                message=(
                    f'Hello {user.first_name or user.username},\n\n'
                    f'Your KidsZone password reset OTP is: {otp}\n\n'
                    f'This code is valid for 10 minutes. '
                    f'If you did not request this, you can safely ignore this email.'
                ),
                from_email=getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@kidszone.app'),
                recipient_list=[user.email],
                fail_silently=True,
            )
            if getattr(settings, 'DEBUG', False) or getattr(settings, 'TESTING', False):
                payload['debug_otp'] = otp

        return Response(payload, status=status.HTTP_200_OK)


def _verify_otp_for_user(otp: str, reset_session: str, identifier: str):
    """Verify a 6-digit OTP via signed reset_session or cache and return (user, error_response)."""
    if not otp.isdigit() or len(otp) != 6:
        return None, Response({'error': 'Please enter a valid 6-digit OTP.'}, status=status.HTTP_400_BAD_REQUEST)

    if reset_session:
        try:
            data = signing.loads(reset_session, salt='kidszone-pw-otp', max_age=600)
            user = User.objects.get(pk=data['uid'], is_active=True)
            expected_digest = data['digest']
        except (signing.BadSignature, signing.SignatureExpired, KeyError, User.DoesNotExist):
            return None, Response({'error': 'OTP has expired. Please request a new OTP.'}, status=status.HTTP_400_BAD_REQUEST)

        actual_digest = ForgotPasswordView._otp_digest(user, otp)
        if not hmac.compare_digest(actual_digest, expected_digest):
            return None, Response({'error': 'Incorrect OTP. Please try again.'}, status=status.HTTP_400_BAD_REQUEST)
        return user, None

    if identifier:
        if '@' in identifier:
            user = User.objects.filter(email__iexact=identifier, is_active=True).first()
        else:
            user = User.objects.filter(username__iexact=identifier, is_active=True).first()
        if not user:
            return None, Response({'error': 'Invalid OTP or account.'}, status=status.HTTP_400_BAD_REQUEST)

        cached = cache.get(f'pw_reset_otp:{user.pk}')
        if not cached:
            return None, Response({'error': 'OTP has expired. Please request a new OTP.'}, status=status.HTTP_400_BAD_REQUEST)
        if cached.get('attempts', 0) >= 5:
            cache.delete(f'pw_reset_otp:{user.pk}')
            return None, Response({'error': 'Too many wrong attempts. Please request a new OTP.'}, status=status.HTTP_400_BAD_REQUEST)

        actual_digest = ForgotPasswordView._otp_digest(user, otp)
        if not hmac.compare_digest(actual_digest, cached.get('digest', '')):
            cached['attempts'] = cached.get('attempts', 0) + 1
            cache.set(f'pw_reset_otp:{user.pk}', cached, timeout=600)
            return None, Response({'error': 'Incorrect OTP. Please try again.'}, status=status.HTTP_400_BAD_REQUEST)
        return user, None

    return None, Response({'error': 'Please request an OTP first.'}, status=status.HTTP_400_BAD_REQUEST)


class VerifyResetOtpView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'password_reset'

    def post(self, request):
        serializer = VerifyOtpSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        otp = (serializer.validated_data.get('otp') or '').strip()
        reset_session = (serializer.validated_data.get('reset_session') or '').strip()
        identifier = (serializer.validated_data.get('identifier') or '').strip()

        _, error_response = _verify_otp_for_user(otp, reset_session, identifier)
        if error_response is not None:
            return error_response

        return Response({'verified': True, 'message': 'OTP verified. Enter your new password.'}, status=status.HTTP_200_OK)


class ResetPasswordView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'password_reset'

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        otp = (serializer.validated_data.get('otp') or '').strip()
        reset_session = (serializer.validated_data.get('reset_session') or '').strip()
        identifier = (serializer.validated_data.get('identifier') or '').strip()
        uid = (serializer.validated_data.get('uid') or '').strip()
        token = (serializer.validated_data.get('token') or '').strip()
        new_password = serializer.validated_data['new_password']

        user = None
        if otp:
            user, error_response = _verify_otp_for_user(otp, reset_session, identifier)
            if error_response is not None:
                return error_response
        else:
            try:
                user_id = force_str(urlsafe_base64_decode(uid))
                user = User.objects.get(pk=user_id, is_active=True)
            except (TypeError, ValueError, OverflowError, User.DoesNotExist):
                return Response({'error': 'Invalid reset link or user.'}, status=status.HTTP_400_BAD_REQUEST)

            if not default_token_generator.check_token(user, token):
                return Response({'error': 'Reset token is invalid or has expired.'}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            user.set_password(new_password)
            user.save(update_fields=['password'])
            Token.objects.filter(user=user).delete()
            cache.delete(f'pw_reset_otp:{user.pk}')

        return Response(
            {'message': 'Password reset successfully. Please log in with your new password.'},
            status=status.HTTP_200_OK,
        )

