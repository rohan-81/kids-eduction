from datetime import timedelta
import hashlib
import hmac
import json
import logging
import re
import secrets
import time
import urllib.error
import urllib.parse
import urllib.request
from django.conf import settings
from django.contrib.auth import logout as django_logout
from django.contrib.auth.models import User
from django.core.cache import cache
from django.core.mail import send_mail
from django.db import OperationalError, ProgrammingError, transaction
from django.utils import timezone
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.authtoken.models import Token
from .authentication import SESSION_TOKEN_DAYS
from .models import AccountThrottleBucket, ConsentRecord, PasswordResetOTP, RegistrationEmailOTP, UserSessionToken, VerifiedEmail
from child_profiles.models import ChildProfile
from .serializers import (
    RegistrationOtpRequestSerializer,
    RegisterSerializer,
    LoginSerializer,
    GoogleLoginSerializer,
    UserSerializer,
    DeleteAccountSerializer,
    ChangePasswordSerializer,
    PasswordResetRequestSerializer,
    VerifyOtpSerializer,
    PasswordResetConfirmSerializer,
)


def _issue_device_token(user):
    """Create a separate expiring token per login/device so multi-device sessions stay isolated."""
    return UserSessionToken.objects.create(
        user=user,
        key=secrets.token_hex(20),
        expires_at=timezone.now() + timedelta(days=SESSION_TOKEN_DAYS),
    ).key


def _revoke_all_user_tokens(user) -> None:
    try:
        UserSessionToken.objects.filter(user=user).delete()
    except (OperationalError, ProgrammingError):
        pass
    Token.objects.filter(user=user).delete()


class SendRegistrationOtpView(APIView):
    """Send a 6-digit verification OTP to the parent's email before completing registration."""
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'password_reset'

    def post(self, request):
        serializer = RegistrationOtpRequestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        if not _is_email_configured():
            logger.warning('Registration OTP requested but no SMTP/Resend/Brevo credentials are configured.')
            return Response(
                {'error': 'OTP email service is not configured on the server yet. Please configure SMTP or Resend/Brevo credentials.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        email = serializer.validated_data['email']
        if _increment_bucket('reg_otp_req', email, OTP_WINDOW_SECONDS) > OTP_MAX_REQUESTS:
            return Response(
                {'error': 'Too many OTP requests. Please wait 15 minutes and try again.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )
        now = timezone.now()
        cutoff = now - timedelta(seconds=OTP_WINDOW_SECONDS)
        if RegistrationEmailOTP.objects.filter(email=email, created_at__gte=cutoff).count() >= OTP_MAX_REQUESTS:
            return Response(
                {'error': 'Too many OTP requests. Please wait 15 minutes and try again.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        otp = f'{secrets.randbelow(900000) + 100000}'
        nonce = secrets.token_hex(8)
        digest = RegisterSerializer._reg_otp_digest(email, otp, nonce)
        try:
            challenge = RegistrationEmailOTP.objects.create(
                email=email,
                otp_hash=f'{nonce}${digest}',
                expires_at=now + timedelta(minutes=10),
            )
        except (OperationalError, ProgrammingError):
            logger.exception('Failed to store registration OTP')
            return Response(
                {'error': 'Verification codes are temporarily unavailable.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        try:
            _send_otp_email(email, 'Parent', otp, purpose='registration')
        except Exception:
            logger.exception('Registration OTP email send failed')
            try:
                challenge.delete()
            except (OperationalError, ProgrammingError):
                logger.exception('Failed to remove undelivered registration OTP')
            return Response(
                {'error': 'Failed to send verification OTP email. Please check email server settings.'},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        # Only invalidate older unused OTPs once the new OTP email has been delivered successfully.
        try:
            RegistrationEmailOTP.objects.filter(
                email=email, is_used=False, is_locked=False
            ).exclude(pk=challenge.pk).update(is_locked=True)
        except (OperationalError, ProgrammingError):
            logger.exception('Failed to lock superseded registration OTPs')

        return Response(
            {'message': 'A 6-digit verification OTP has been sent to your email.'},
            status=status.HTTP_200_OK,
        )


class RegisterView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'register'

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            with transaction.atomic():
                user = serializer.save()
                token_key = _issue_device_token(user)
            return Response(
                {
                    'token': token_key,
                    'user': UserSerializer(user).data,
                    'message': 'Account created successfully! Welcome to Clevo Kids.',
                },
                status=status.HTTP_201_CREATED,
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


LOGIN_MAX_FAILURES = 10
LOGIN_WINDOW_SECONDS = 900
KNOWN_LOGIN_IP_SECONDS = 30 * 24 * 3600
OTP_MAX_REQUESTS = 5
OTP_WINDOW_SECONDS = 900


def _bucket_key(prefix: str, identifier: str) -> str:
    digest = hashlib.sha256(identifier.strip().lower().encode('utf-8')).hexdigest()
    return f'{prefix}:{digest}'


def _is_bucket_limited(prefix: str, identifier: str, limit: int, window_seconds: int) -> bool:
    if not identifier or not identifier.strip():
        return False
    key = _bucket_key(prefix, identifier)
    now = timezone.now()
    cutoff = now - timedelta(seconds=window_seconds)
    try:
        bucket = AccountThrottleBucket.objects.filter(key=key).first()
        if bucket and bucket.window_started_at >= cutoff:
            return bucket.count >= limit
        return False
    except (OperationalError, ProgrammingError):
        entry = cache.get(key)
        return bool(entry and entry.get('count', 0) >= limit)


def _increment_bucket(prefix: str, identifier: str, window_seconds: int) -> int:
    if not identifier or not identifier.strip():
        return 0
    key = _bucket_key(prefix, identifier)
    now = timezone.now()
    cutoff = now - timedelta(seconds=window_seconds)
    try:
        with transaction.atomic():
            bucket, created = AccountThrottleBucket.objects.select_for_update().get_or_create(
                key=key,
                defaults={'count': 1, 'window_started_at': now},
            )
            if not created:
                if bucket.window_started_at < cutoff:
                    bucket.count = 1
                    bucket.window_started_at = now
                else:
                    bucket.count += 1
                bucket.save(update_fields=['count', 'window_started_at'])
            return bucket.count
    except (OperationalError, ProgrammingError):
        entry = cache.get(key) or {'count': 0}
        entry['count'] = entry.get('count', 0) + 1
        cache.set(key, entry, timeout=window_seconds)
        return entry['count']


def _clear_bucket(prefix: str, identifier: str) -> None:
    if not identifier or not identifier.strip():
        return
    key = _bucket_key(prefix, identifier)
    try:
        AccountThrottleBucket.objects.filter(key=key).delete()
    except (OperationalError, ProgrammingError):
        pass
    cache.delete(key)


def _remember_login_ip(user, ip: str) -> None:
    """Networks a parent has signed in from are not shut out when a stranger guesses their password."""
    for name in {user.username, user.email or ''}:
        if name:
            _clear_bucket('login_known_ip', f'{name}|{ip}')
            _increment_bucket('login_known_ip', f'{name}|{ip}', KNOWN_LOGIN_IP_SECONDS)


class LoginView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'login'

    def post(self, request):
        raw_identifier = str((request.data or {}).get('username') or '').strip().lower()
        ip = self.get_throttles()[0].get_ident(request)
        ip_identifier = f'{raw_identifier}|{ip}'
        # Known network: only its own failures count. Any other network: the account-wide count applies.
        is_known_ip = _is_bucket_limited('login_known_ip', ip_identifier, 1, KNOWN_LOGIN_IP_SECONDS)
        limit_key = ip_identifier if is_known_ip else raw_identifier
        if _is_bucket_limited('login_fail', limit_key, LOGIN_MAX_FAILURES, LOGIN_WINDOW_SECONDS):
            return Response(
                {'error': 'Too many failed login attempts for this account. Please wait 15 minutes or reset your password.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        serializer = LoginSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.validated_data['user']
            _clear_bucket('login_fail', raw_identifier)
            _clear_bucket('login_fail', ip_identifier)
            _remember_login_ip(user, ip)
            _clear_bucket('login_fail', user.username)
            if user.email:
                _clear_bucket('login_fail', user.email)
            token_key = _issue_device_token(user)
            return Response(
                {
                    'token': token_key,
                    'user': UserSerializer(user).data,
                    'message': 'Signed in successfully.',
                },
                status=status.HTTP_200_OK,
            )

        if raw_identifier:
            _increment_bucket('login_fail', raw_identifier, LOGIN_WINDOW_SECONDS)
            _increment_bucket('login_fail', ip_identifier, LOGIN_WINDOW_SECONDS)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


def _verify_google_id_token(id_token: str) -> dict:
    url = f'https://oauth2.googleapis.com/tokeninfo?{urllib.parse.urlencode({"id_token": id_token})}'
    req = urllib.request.Request(url, headers={'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=8) as resp:
        return json.loads(resp.read().decode('utf-8'))


def _build_unique_username(email: str) -> str:
    raw_prefix = email.split('@')[0] if '@' in email else 'parent'
    base = re.sub(r'[^a-zA-Z0-9_]', '', raw_prefix)[:20] or 'parent'
    candidate = base
    while User.objects.filter(username__iexact=candidate).exists():
        candidate = f'{base[:15]}_{secrets.token_hex(3)}'
    return candidate


class GoogleLoginView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'login'

    def post(self, request):
        serializer = GoogleLoginSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        allowed_clients = getattr(settings, 'GOOGLE_OAUTH_CLIENT_IDS', [])
        if not allowed_clients:
            return Response({'error': 'Google Sign-In is unavailable.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        id_token = serializer.validated_data['id_token']
        try:
            payload = _verify_google_id_token(id_token)
        except urllib.error.HTTPError as exc:
            if exc.code >= 500:
                return Response(
                    {'error': 'Unable to verify Google token right now. Please try again.'},
                    status=status.HTTP_502_BAD_GATEWAY,
                )
            return Response(
                {'error': 'Invalid or expired Google sign-in token.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        except (urllib.error.URLError, ValueError, TimeoutError):
            return Response(
                {'error': 'Unable to reach Google sign-in verification service.'},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        token_iss = str(payload.get('iss') or '').strip()
        if token_iss and token_iss not in ('https://accounts.google.com', 'accounts.google.com'):
            return Response(
                {'error': 'Google token issuer is not trusted.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        token_exp = payload.get('exp')
        if token_exp is not None:
            try:
                if int(token_exp) < int(time.time()):
                    return Response(
                        {'error': 'Google sign-in token has expired.'},
                        status=status.HTTP_401_UNAUTHORIZED,
                    )
            except (TypeError, ValueError):
                return Response(
                    {'error': 'Invalid Google token expiration.'},
                    status=status.HTTP_401_UNAUTHORIZED,
                )

        token_aud = str(payload.get('aud') or '').strip()
        if token_aud not in allowed_clients:
            return Response(
                {'error': 'Google token was not issued for this application.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        email_verified = payload.get('email_verified')
        if email_verified not in (True, 'true', 'True'):
            return Response(
                {'error': 'Google account email must be verified.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        email = str(payload.get('email') or '').strip().lower()
        if not email:
            return Response(
                {'error': 'Google account email was not provided.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = User.objects.filter(email__iexact=email).first()
        is_new_user = False
        if user is None and not serializer.validated_data['parental_consent']:
            return Response(
                {'error': 'A parent or guardian aged 18 or older must agree to the Privacy Notice.',
                 'code': 'consent_required'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if user is None:
            is_new_user = True
            full_name = str(payload.get('name') or payload.get('given_name') or '').strip()[:150]
            with transaction.atomic():
                user = User(
                    username=_build_unique_username(email),
                    email=email,
                    first_name=full_name,
                )
                user.set_unusable_password()
                user.save()
                VerifiedEmail.mark(user)
                ConsentRecord.objects.create(user=user, method='google')
                ChildProfile.objects.create(
                    parent=user,
                    nickname='Little Star',
                    age_group='2-4',
                )
        elif not user.is_active:
            return Response(
                {'error': 'This account is disabled.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        elif not VerifiedEmail.is_verified(user):
            # Whoever created this account never proved they own the email; Google just did.
            # Drop the old password and sessions so that person cannot keep access.
            with transaction.atomic():
                if not user.is_staff:
                    user.set_unusable_password()
                    user.save(update_fields=['password'])
                    _revoke_all_user_tokens(user)
                VerifiedEmail.mark(user)

        token_key = _issue_device_token(user)
        return Response(
            {
                'token': token_key,
                'user': UserSerializer(user).data,
                'is_new_user': is_new_user,
                'message': 'Signed in with Google successfully.',
            },
            status=status.HTTP_201_CREATED if is_new_user else status.HTTP_200_OK,
        )


class UserMeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response({'user': serializer.data}, status=status.HTTP_200_OK)


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        all_devices = bool((request.data or {}).get('all_devices'))
        if all_devices:
            _revoke_all_user_tokens(request.user)
        elif isinstance(request.auth, UserSessionToken):
            request.auth.delete()
        elif isinstance(request.auth, Token):
            request.auth.delete()
        else:
            Token.objects.filter(user=request.user).delete()
        django_logout(request)
        return Response(
            {'message': 'Logged out from all devices.' if all_devices else 'Logged out from this device.'},
            status=status.HTTP_200_OK,
        )


class SessionView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if isinstance(request.auth, UserSessionToken):
            token_key = request.auth.key
            created_str = request.auth.created_at.isoformat() if request.auth.created_at else None
        elif isinstance(request.auth, Token):
            token_key = request.auth.key
            created_str = request.auth.created.isoformat() if getattr(request.auth, 'created', None) else None
        else:
            token_key = _issue_device_token(request.user)
            created_str = timezone.now().isoformat()
        return Response(
            {
                'is_active': True,
                'session_token': token_key,
                'created_at': created_str,
                'user': UserSerializer(request.user).data,
            },
            status=status.HTTP_200_OK,
        )


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data or {})
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        current_password = serializer.validated_data['current_password']
        new_password = serializer.validated_data['new_password']
        user = request.user
        if not user.check_password(current_password):
            return Response({'error': 'Current password is incorrect.'}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            user.set_password(new_password)
            user.save(update_fields=['password'])
            _revoke_all_user_tokens(user)
            new_token_key = _issue_device_token(user)

        return Response(
            {'token': new_token_key, 'message': 'Password changed successfully.'},
            status=status.HTTP_200_OK,
        )


class DeleteAccountView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def _delete_user(self, request):
        data = request.data or {}
        user = request.user
        if data.get('action') == 'send_code':
            if user.has_usable_password():
                return Response({'error': 'Use your password to confirm deletion.'}, status=400)
            return _send_delete_code(user)

        if user.has_usable_password():
            serializer = DeleteAccountSerializer(data=data)
            if not serializer.is_valid():
                return Response({'error': 'Password is required to permanently delete your account.'}, status=400)
            if not user.check_password(serializer.validated_data['password']):
                return Response({'error': 'Incorrect password. Account was not deleted.'}, status=400)
        else:
            _, error = _verify_otp_for_user(str(data.get('otp', '')), '', consume=True, user=user, purpose='delete')
            if error is not None:
                return error

        with transaction.atomic():
            _revoke_all_user_tokens(user)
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


def _is_email_configured() -> bool:
    if getattr(settings, 'TESTING', False):
        return True
    if getattr(settings, 'RESEND_API_KEY', '') or getattr(settings, 'BREVO_API_KEY', ''):
        return True
    backend_path = getattr(settings, 'EMAIL_BACKEND', '')
    if getattr(settings, 'DEBUG', False) and any(
        dev_be in backend_path.lower() for dev_be in ('console.', 'locmem.', 'filebased.')
    ):
        return True
    email_host = getattr(settings, 'EMAIL_HOST', '')
    if 'smtp' in backend_path.lower() and email_host:
        if email_host in ('localhost', '127.0.0.1'):
            return True
        smtp_user = getattr(settings, 'EMAIL_HOST_USER', '').lower()
        smtp_pw = getattr(settings, 'EMAIL_HOST_PASSWORD', '').lower()
        is_placeholder = (
            not smtp_user
            or not smtp_pw
            or smtp_user.startswith('your_')
            or smtp_user.startswith('tamaru_')
            or smtp_pw in ('abcdefghijklmnop', 'your16charapppassword')
        )
        return not is_placeholder
    return False


logger = logging.getLogger(__name__)


def _send_otp_email(to_email: str, greeting_name: str, otp: str, purpose: str = 'reset') -> None:
    """Send password reset or registration verification OTP email via Resend API, Brevo API, or SMTP."""
    if purpose == 'registration':
        subject = 'Verify your Clevo Kids Parent Account'
        body = (
            f'Hello {greeting_name},\n\n'
            f'Your Clevo Kids email verification OTP is: {otp}\n\n'
            f'This code is valid for 10 minutes. '
            f'Enter this code in the app to complete your parent account setup.'
        )
    elif purpose == 'delete':
        subject = 'Confirm your Clevo Kids account deletion'
        body = (
            f'Hello {greeting_name},\n\n'
            f'Your account deletion confirmation code is: {otp}\n\n'
            'It expires in 10 minutes. Only enter it if you intend to permanently delete your account.'
        )
    else:
        subject = 'Clevo Kids Password Reset OTP'
        body = (
            f'Hello {greeting_name},\n\n'
            f'Your Clevo Kids password reset OTP is: {otp}\n\n'
            f'This code is valid for 10 minutes. '
            f'If you did not request this, you can safely ignore this email.'
        )
    from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@kidszone.app')
    resend_key = getattr(settings, 'RESEND_API_KEY', '')
    brevo_key = getattr(settings, 'BREVO_API_KEY', '')
    errors = []

    if resend_key:
        try:
            req = urllib.request.Request(
                'https://api.resend.com/emails',
                data=json.dumps({'from': from_email, 'to': [to_email], 'subject': subject, 'text': body}).encode('utf-8'),
                headers={
                    'Authorization': f'Bearer {resend_key}',
                    'Content-Type': 'application/json',
                    'User-Agent': 'ClevoKids-Backend/1.0',
                },
                method='POST',
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                if resp.status >= 400:
                    raise RuntimeError(f'Resend HTTP {resp.status}')
            return
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode('utf-8', errors='replace')[:300]
            logger.warning('Resend API rejected OTP email (%s): %s', exc.code, detail)
            errors.append(RuntimeError(f'Resend HTTP {exc.code}: {detail}'))
        except Exception as exc:
            errors.append(exc)

    if brevo_key:
        try:
            req = urllib.request.Request(
                'https://api.brevo.com/v3/smtp/email',
                data=json.dumps({
                    'sender': {'name': 'Clevo Kids', 'email': from_email},
                    'to': [{'email': to_email}],
                    'subject': subject,
                    'textContent': body,
                }).encode('utf-8'),
                headers={
                    'api-key': brevo_key,
                    'Content-Type': 'application/json',
                    'User-Agent': 'ClevoKids-Backend/1.0',
                },
                method='POST',
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                if resp.status >= 400:
                    raise RuntimeError(f'Brevo HTTP {resp.status}')
            return
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode('utf-8', errors='replace')[:300]
            logger.warning('Brevo API rejected OTP email (%s): %s', exc.code, detail)
            errors.append(RuntimeError(f'Brevo HTTP {exc.code}: {detail}'))
        except Exception as exc:
            errors.append(exc)

    backend_path = getattr(settings, 'EMAIL_BACKEND', '').lower()
    can_use_django_mail = bool(
        getattr(settings, 'TESTING', False)
        or (getattr(settings, 'DEBUG', False) and any(d in backend_path for d in ('console.', 'locmem.', 'filebased.')))
        or ('smtp' in backend_path and getattr(settings, 'EMAIL_HOST', ''))
    )
    if can_use_django_mail:
        sent = send_mail(
            subject=subject,
            message=body,
            from_email=from_email,
            recipient_list=[to_email],
            fail_silently=False,
        )
        if sent < 1:
            raise RuntimeError('SMTP did not accept message')
        return

    if errors:
        raise errors[-1]
    raise RuntimeError('EMAIL_NOT_CONFIGURED')


GENERIC_OTP_SENT_MSG = 'If an account with a registered email exists, a 6-digit OTP has been sent.'


class ForgotPasswordView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'password_reset'

    @staticmethod
    def _otp_digest(user, otp: str, salt_tag: str = '') -> str:
        pw_fp = hashlib.sha256(user.password.encode('utf-8')).hexdigest()[:16]
        msg = f'{user.pk}:{pw_fp}:{salt_tag}:{otp}'.encode('utf-8')
        return hmac.new(settings.SECRET_KEY.encode('utf-8'), msg, hashlib.sha256).hexdigest()

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        if not _is_email_configured():
            logger.warning('Password reset email requested but no SMTP/Resend/Brevo credentials are configured.')
            return Response(
                {'error': 'OTP email service is not configured on the server yet. Please configure SMTP or Resend/Brevo credentials.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        identifier = serializer.validated_data['identifier']
        if _is_bucket_limited('otp_req', identifier, OTP_MAX_REQUESTS, OTP_WINDOW_SECONDS):
            return Response(
                {'error': 'Too many OTP requests. Please wait 15 minutes and try again.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )
        _increment_bucket('otp_req', identifier, OTP_WINDOW_SECONDS)

        if '@' in identifier:
            user = User.objects.filter(email__iexact=identifier, is_active=True).first()
        else:
            user = User.objects.filter(username__iexact=identifier, is_active=True).first()

        if user and user.email:
            now = timezone.now()
            cutoff = now - timedelta(seconds=OTP_WINDOW_SECONDS)
            # Enforce per-account limit regardless of whether requester used username or email or changed IP.
            try:
                recent_count = PasswordResetOTP.objects.filter(user=user, created_at__gte=cutoff).count()
                if recent_count >= OTP_MAX_REQUESTS:
                    return Response(
                        {'error': 'Too many OTP requests. Please wait 15 minutes and try again.'},
                        status=status.HTTP_429_TOO_MANY_REQUESTS,
                    )
            except (OperationalError, ProgrammingError):
                if _is_bucket_limited('otp_user_req', str(user.pk), OTP_MAX_REQUESTS, OTP_WINDOW_SECONDS):
                    return Response(
                        {'error': 'Too many OTP requests. Please wait 15 minutes and try again.'},
                        status=status.HTTP_429_TOO_MANY_REQUESTS,
                    )
                _increment_bucket('otp_user_req', str(user.pk), OTP_WINDOW_SECONDS)

            otp = f'{secrets.randbelow(900000) + 100000}'
            try:
                _send_otp_email(user.email, user.first_name or user.username, otp)
            except Exception:
                logger.exception('OTP email send failed')
                return Response(
                    {'error': 'Failed to send OTP email. Please check email server settings.'},
                    status=status.HTTP_502_BAD_GATEWAY,
                )

            nonce = secrets.token_hex(8)
            digest = self._otp_digest(user, otp, nonce)
            stored_hash = f'{nonce}${digest}'
            try:
                with transaction.atomic():
                    PasswordResetOTP.objects.filter(user=user, purpose='reset', is_used=False, is_locked=False).update(is_locked=True)
                    PasswordResetOTP.objects.create(
                        user=user,
                        otp_hash=stored_hash,
                        expires_at=now + timedelta(minutes=10),
                    )
            except (OperationalError, ProgrammingError):
                cache.set(
                    f'pw_reset_otp:{user.pk}',
                    {'hash': stored_hash, 'attempts': 0, 'locked': False},
                    timeout=600,
                )

        # Identical generic response for both existing and non-existing accounts (prevents user enumeration).
        return Response({'message': GENERIC_OTP_SENT_MSG}, status=status.HTTP_200_OK)


def _resolve_user_by_identifier(identifier: str):
    if '@' in identifier:
        return User.objects.filter(email__iexact=identifier, is_active=True).first()
    return User.objects.filter(username__iexact=identifier, is_active=True).first()


def _send_delete_code(user):
    if not user.email or not _is_email_configured():
        return Response({'error': 'Email verification is unavailable. Please contact support.'}, status=503)
    if _increment_bucket('delete_code', str(user.pk), OTP_WINDOW_SECONDS) > OTP_MAX_REQUESTS:
        return Response({'error': 'Too many code requests. Please wait 15 minutes.'}, status=429)
    otp = f'{secrets.randbelow(900000) + 100000}'
    nonce = secrets.token_hex(8)
    digest = ForgotPasswordView._otp_digest(user, otp, nonce)
    with transaction.atomic():
        User.objects.select_for_update().get(pk=user.pk)
        PasswordResetOTP.objects.filter(user=user, purpose='delete', is_used=False).update(is_locked=True)
        record = PasswordResetOTP.objects.create(
            user=user, purpose='delete', otp_hash=f'{nonce}${digest}',
            expires_at=timezone.now() + timedelta(minutes=10),
        )
    try:
        _send_otp_email(user.email, user.first_name or user.username, otp, purpose='delete')
    except Exception:
        logger.exception('Account deletion email send failed')
        record.delete()
        return Response({'error': 'Could not send deletion code. Please try again.'}, status=502)
    return Response({'message': 'Account deletion code sent.'})


def _verify_otp_for_user(otp: str, identifier: str, consume: bool = False, *, user=None, purpose='reset'):
    """
    Verify a 6-digit OTP against persistent server storage.
    Locks the OTP permanently after 5 wrong attempts.
    Returns (user, error_response).
    """
    if not otp.isdigit() or len(otp) != 6:
        return None, Response({'error': 'Please enter a valid 6-digit OTP.'}, status=status.HTTP_400_BAD_REQUEST)

    user = user or _resolve_user_by_identifier(identifier)
    if not user:
        return None, Response({'error': 'Invalid or expired OTP.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        with transaction.atomic():
            record = (
                PasswordResetOTP.objects.select_for_update()
                .filter(user=user, purpose=purpose, is_used=False, is_locked=False)
                .order_by('-created_at')
                .first()
            )
            if not record or timezone.now() > record.expires_at:
                return None, Response({'error': 'OTP is invalid or has expired. Please request a new OTP.'}, status=status.HTTP_400_BAD_REQUEST)

            if record.attempts >= record.max_attempts:
                record.is_locked = True
                record.save(update_fields=['is_locked'])
                return None, Response({'error': 'Too many wrong OTP attempts. Please request a new OTP.'}, status=status.HTTP_429_TOO_MANY_REQUESTS)

            if '$' not in record.otp_hash:
                record.is_locked = True
                record.save(update_fields=['is_locked'])
                return None, Response({'error': 'OTP is invalid. Please request a new OTP.'}, status=status.HTTP_400_BAD_REQUEST)

            nonce, expected_digest = record.otp_hash.split('$', 1)
            actual_digest = ForgotPasswordView._otp_digest(user, otp, nonce)
            if not hmac.compare_digest(actual_digest, expected_digest):
                record.attempts += 1
                update_fields = ['attempts']
                if record.attempts >= record.max_attempts:
                    record.is_locked = True
                    update_fields.append('is_locked')
                record.save(update_fields=update_fields)
                if record.is_locked:
                    return None, Response(
                        {'error': 'Too many wrong OTP attempts. Please request a new OTP.'},
                        status=status.HTTP_429_TOO_MANY_REQUESTS,
                    )
                return None, Response({'error': 'Incorrect OTP. Please try again.'}, status=status.HTTP_400_BAD_REQUEST)

            if consume:
                record.is_used = True
                record.save(update_fields=['is_used'])
            return user, None
    except (OperationalError, ProgrammingError):
        if purpose != 'reset':
            return None, Response({'error': 'Email verification is unavailable.'}, status=503)
        cached = cache.get(f'pw_reset_otp:{user.pk}')
        if not cached:
            return None, Response({'error': 'OTP is invalid or has expired. Please request a new OTP.'}, status=status.HTTP_400_BAD_REQUEST)
        if cached.get('locked') or cached.get('attempts', 0) >= 5:
            cache.delete(f'pw_reset_otp:{user.pk}')
            return None, Response({'error': 'Too many wrong OTP attempts. Please request a new OTP.'}, status=status.HTTP_429_TOO_MANY_REQUESTS)

        stored_hash = cached.get('hash', '')
        nonce, expected_digest = stored_hash.split('$', 1) if '$' in stored_hash else ('', stored_hash)
        actual_digest = ForgotPasswordView._otp_digest(user, otp, nonce)
        if not hmac.compare_digest(actual_digest, expected_digest):
            cached['attempts'] = cached.get('attempts', 0) + 1
            if cached['attempts'] >= 5:
                cache.delete(f'pw_reset_otp:{user.pk}')
                return None, Response({'error': 'Too many wrong OTP attempts. Please request a new OTP.'}, status=status.HTTP_429_TOO_MANY_REQUESTS)
            cache.set(f'pw_reset_otp:{user.pk}', cached, timeout=600)
            return None, Response({'error': 'Incorrect OTP. Please try again.'}, status=status.HTTP_400_BAD_REQUEST)

        if consume:
            cache.delete(f'pw_reset_otp:{user.pk}')
        return user, None


class VerifyResetOtpView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'password_reset'

    def post(self, request):
        serializer = VerifyOtpSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        otp = serializer.validated_data['otp'].strip()
        identifier = serializer.validated_data['identifier'].strip()

        _, error_response = _verify_otp_for_user(otp, identifier, consume=False)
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

        otp = serializer.validated_data['otp'].strip()
        identifier = serializer.validated_data['identifier'].strip()
        new_password = serializer.validated_data['new_password']

        user, error_response = _verify_otp_for_user(otp, identifier, consume=True)
        if error_response is not None:
            return error_response

        with transaction.atomic():
            user.set_password(new_password)
            user.save(update_fields=['password'])
            VerifiedEmail.mark(user)
            _revoke_all_user_tokens(user)
            try:
                PasswordResetOTP.objects.filter(user=user, is_used=False, is_locked=False).update(is_locked=True)
            except (OperationalError, ProgrammingError):
                pass
            cache.delete(f'pw_reset_otp:{user.pk}')
            _clear_bucket('login_fail', user.username)
            if user.email:
                _clear_bucket('login_fail', user.email)

        return Response(
            {'message': 'Password reset successfully. Please log in with your new password.'},
            status=status.HTTP_200_OK,
        )

