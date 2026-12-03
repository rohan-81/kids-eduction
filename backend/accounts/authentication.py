from datetime import timedelta
from django.utils import timezone
from rest_framework import exceptions
from rest_framework.authentication import TokenAuthentication

from .models import UserSessionToken

SESSION_TOKEN_DAYS = 30


class MultiDeviceTokenAuthentication(TokenAuthentication):
    """
    Authenticates either per-device expiring UserSessionToken keys or legacy DRF Token keys.
    Expired UserSessionTokens are rejected cleanly with 401 and removed.
    """

    def authenticate_credentials(self, key):
        session = UserSessionToken.objects.select_related('user').filter(key=key).first()

        if session is not None:
            if not session.user.is_active:
                raise exceptions.AuthenticationFailed('User inactive or deleted.')
            if session.expires_at <= timezone.now():
                session.delete()
                raise exceptions.AuthenticationFailed('Session token has expired. Please sign in again.')
            return (session.user, session)

        user, legacy_token = super().authenticate_credentials(key)
        if legacy_token.created <= timezone.now() - timedelta(days=SESSION_TOKEN_DAYS):
            legacy_token.delete()
            raise exceptions.AuthenticationFailed('Session token has expired. Please sign in again.')
        return user, legacy_token

