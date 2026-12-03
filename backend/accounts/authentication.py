from django.db import OperationalError, ProgrammingError
from django.utils import timezone
from rest_framework import exceptions
from rest_framework.authentication import TokenAuthentication

from .models import UserSessionToken


class MultiDeviceTokenAuthentication(TokenAuthentication):
    """
    Authenticates either per-device expiring UserSessionToken keys or legacy DRF Token keys.
    Expired UserSessionTokens are rejected cleanly with 401 and removed.
    """

    def authenticate_credentials(self, key):
        try:
            session = UserSessionToken.objects.select_related('user').filter(key=key).first()
        except (OperationalError, ProgrammingError):
            session = None

        if session is not None:
            if not session.user.is_active:
                raise exceptions.AuthenticationFailed('User inactive or deleted.')
            if session.expires_at <= timezone.now():
                session.delete()
                raise exceptions.AuthenticationFailed('Session token has expired. Please sign in again.')
            return (session.user, session)

        return super().authenticate_credentials(key)

