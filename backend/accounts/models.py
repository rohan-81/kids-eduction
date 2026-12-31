from django.contrib.auth.models import User
from django.contrib.auth.base_user import AbstractBaseUser
from django.contrib.auth.validators import ASCIIUsernameValidator
from django.db import models
from django.db.models.functions import Lower
from django.utils import timezone


# Bump when the privacy notice changes in a way parents must agree to again.
PRIVACY_NOTICE_VERSION = '2026-12-30'


class ConsentRecord(models.Model):
    """Proof of a parent's consent: who agreed, to which notice, when and how."""
    METHODS = [('email_otp', 'Email OTP'), ('google', 'Google sign-in')]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='consent_records')
    notice_version = models.CharField(max_length=20, default=PRIVACY_NOTICE_VERSION)
    language = models.CharField(max_length=5, blank=True, default='')
    method = models.CharField(max_length=20, choices=METHODS)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'{self.user_id} {self.notice_version} {self.method}'


class WebAuthor(AbstractBaseUser):
    """Browser-only credentials, independent of parent users and their device tokens."""

    USERNAME_FIELD = 'username'
    username = models.CharField(max_length=150, validators=[ASCIIUsernameValidator()])
    is_active = models.BooleanField(default=True)

    class Meta:
        constraints = [models.UniqueConstraint(Lower('username'), name='unique_web_author_username')]

    def __str__(self):
        return self.username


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


class VerifiedEmail(models.Model):
    """The email address this account has proven it owns (OTP, password reset or Google)."""

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='verified_email')
    email = models.EmailField()
    verified_at = models.DateTimeField(auto_now=True)

    @classmethod
    def mark(cls, user):
        cls.objects.update_or_create(user=user, defaults={'email': (user.email or '').strip().lower()})

    @classmethod
    def is_verified(cls, user):
        return cls.objects.filter(user=user, email=(user.email or '').strip().lower()).exists()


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


class AdminTwoFactorDevice(models.Model):
    """RFC 6238 TOTP device + hashed single-use recovery codes for Django Admin staff."""

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='admin_2fa_device')
    secret_b32 = models.CharField(max_length=64)
    is_enabled = models.BooleanField(default=False)
    recovery_hashes = models.JSONField(default=list)
    last_timestep = models.BigIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    enabled_at = models.DateTimeField(null=True, blank=True)




