from django.contrib.auth.models import User
from django.db import models
from django.utils import timezone


class PasswordResetOTP(models.Model):
    """Persistent, single-use 6-digit OTP challenge with strict attempt lockout."""

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='password_reset_otps')
    purpose = models.CharField(max_length=8, default='reset')
    otp_hash = models.CharField(max_length=128)
    attempts = models.PositiveSmallIntegerField(default=0)
    max_attempts = models.PositiveSmallIntegerField(default=5)
    is_locked = models.BooleanField(default=False)
    is_used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    expires_at = models.DateTimeField(db_index=True)

    class Meta:
        indexes = [
            models.Index(fields=['user', 'is_used', 'is_locked', '-created_at']),
        ]


class AccountThrottleBucket(models.Model):
    """Persistent per-account/identifier rate-limit bucket (immune to IP/X-Forwarded-For spoofing)."""

    key = models.CharField(max_length=128, unique=True)
    count = models.PositiveIntegerField(default=0)
    window_started_at = models.DateTimeField(default=timezone.now)


class UserSessionToken(models.Model):
    """Per-device expiring authentication token so logging out on one device never logs out other phones."""

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='session_tokens')
    key = models.CharField(max_length=64, unique=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(db_index=True)


class RegistrationEmailOTP(models.Model):
    """Persistent, single-use 6-digit email verification OTP for parent registration (max 5 attempts)."""

    email = models.EmailField(db_index=True)
    otp_hash = models.CharField(max_length=128)
    attempts = models.PositiveSmallIntegerField(default=0)
    max_attempts = models.PositiveSmallIntegerField(default=5)
    is_locked = models.BooleanField(default=False)
    is_used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    expires_at = models.DateTimeField(db_index=True)

    class Meta:
        indexes = [
            models.Index(fields=['email', 'is_used', 'is_locked', '-created_at']),
        ]



