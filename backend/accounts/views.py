import hashlib
import hmac
import json
import logging
import secrets
import urllib.request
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


logger = logging.getLogger(__name__)


def _send_otp_email(to_email: str, greeting_name: str, otp: str) -> None:
    """Send password reset OTP email via Resend API, Brevo API, or SMTP. Raises on missing config or delivery error."""
    subject = 'KidsZone Password Reset OTP'
    body = (
        f'Hello {greeting_name},\n\n'
        f'Your KidsZone password reset OTP is: {otp}\n\n'
        f'This code is valid for 10 minutes. '
        f'If you did not request this, you can safely ignore this email.'
    )
    from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@kidszone.app')
    resend_key = getattr(settings, 'RESEND_API_KEY', '')
    brevo_key = getattr(settings, 'BREVO_API_KEY', '')

    if resend_key:
        req = urllib.request.Request(
            'https://api.resend.com/emails',
            data=json.dumps({'from': from_email, 'to': [to_email], 'subject': subject, 'text': body}).encode('utf-8'),
            headers={
                'Authorization': f'Bearer {resend_key}',
                'Content-Type': 'application/json',
            },
            method='POST',
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            if resp.status >= 400:
                raise RuntimeError(f'Resend HTTP {resp.status}')
        return

    if brevo_key:
        req = urllib.request.Request(
            'https://api.brevo.com/v3/smtp/email',
            data=json.dumps({
                'sender': {'name': 'KidsZone', 'email': from_email},
                'to': [{'email': to_email}],
                'subject': subject,
                'textContent': body,
            }).encode('utf-8'),
            headers={
                'api-key': brevo_key,
                'Content-Type': 'application/json',
            },
            method='POST',
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            if resp.status >= 400:
                raise RuntimeError(f'Brevo HTTP {resp.status}')
        return

    backend_path = getattr(settings, 'EMAIL_BACKEND', '')
    is_testing = getattr(settings, 'TESTING', False)
    email_host = getattr(settings, 'EMAIL_HOST', '')
    if is_testing or ('smtp' in backend_path.lower() and email_host):
        if not is_testing and email_host not in ('localhost', '127.0.0.1'):
            smtp_user = getattr(settings, 'EMAIL_HOST_USER', '').lower()
            smtp_pw = getattr(settings, 'EMAIL_HOST_PASSWORD', '').lower()
            is_placeholder = (
                not smtp_user
                or not smtp_pw
                or smtp_user.startswith('your_')
                or smtp_user.startswith('tamaru_')
                or smtp_pw in ('abcdefghijklmnop', 'your16charapppassword')
            )
            if is_placeholder:
                raise RuntimeError('EMAIL_NOT_CONFIGURED')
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

    raise RuntimeError('EMAIL_NOT_CONFIGURED')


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
            try:
                _send_otp_email(user.email, user.first_name or user.username, otp)
            except RuntimeError as exc:
                if str(exc) == 'EMAIL_NOT_CONFIGURED':
                    logger.warning('Password reset email requested but no SMTP/Resend/Brevo credentials are configured.')
                    return Response(
                        {'error': 'OTP email service is not configured on the server yet. Please configure SMTP or Resend/Brevo credentials.'},
                        status=status.HTTP_503_SERVICE_UNAVAILABLE,
                    )
                logger.exception('OTP email send runtime error')
                return Response(
                    {'error': 'Could not send OTP email. Please try again later.'},
                    status=status.HTTP_502_BAD_GATEWAY,
                )
            except Exception:
                logger.exception('OTP email send failed')
                return Response(
                    {'error': 'Failed to send OTP email. Please check email server settings.'},
                    status=status.HTTP_502_BAD_GATEWAY,
                )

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

