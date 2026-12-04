"""
Django settings for KidsZone Kids Learning Application Backend.
Production-ready configuration with PostgreSQL, Token Auth, CORS, and Cloud Sync.
"""

from pathlib import Path
import os
import sys

from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent

try:
    from dotenv import load_dotenv
    load_dotenv(BASE_DIR / '.env')
    load_dotenv()
except ImportError:
    pass

# Security
DEBUG = os.environ.get('DJANGO_DEBUG', 'False').lower() in ['true', '1', 'yes']
TESTING = len(sys.argv) > 1 and sys.argv[1] == 'test'

# Never fall back to a key that is visible in the repository outside local DEBUG / test runs:
# anyone holding it can forge sessions and password-reset tokens (audit P0-4).
SECRET_KEY = os.environ.get('DJANGO_SECRET_KEY', '').strip()
if not SECRET_KEY:
    if DEBUG or TESTING:
        SECRET_KEY = 'django-insecure-local-dev-only-key'
    else:
        raise ImproperlyConfigured(
            'DJANGO_SECRET_KEY must be set when DJANGO_DEBUG is off (production).'
        )

allowed_hosts_env = os.environ.get('DJANGO_ALLOWED_HOSTS', '')
if allowed_hosts_env:
    ALLOWED_HOSTS = [h.strip() for h in allowed_hosts_env.split(',') if h.strip()]
else:
    ALLOWED_HOSTS = ['127.0.0.1', 'localhost', '10.0.2.2'] if DEBUG else []

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

    # Third party apps
    'rest_framework',
    'rest_framework.authtoken',
    'corsheaders',

    # Local apps
    'accounts',
    'lessons',
    'questions',
    'child_profiles',
    'progress',
    'rewards',
    'stories',
    'rhymes',
    'creative',
    'gamification',
    'personalization',
    'parent_controls',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'config.middleware.NonBinaryGZipMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

# Whitenoise for static files in production if installed
try:
    import whitenoise
    MIDDLEWARE.insert(2, 'whitenoise.middleware.WhiteNoiseMiddleware')
except ImportError:
    pass

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'

# Database: SQLite for local dev, PostgreSQL for production via DATABASE_URL
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': BASE_DIR / 'db.sqlite3',
    }
}

database_url = os.environ.get('DATABASE_URL')
if database_url:
    try:
        import dj_database_url
        DATABASES['default'] = dj_database_url.config(
            default=database_url,
            conn_max_age=600,
            conn_health_checks=True,
        )
    except ImportError as exc:
        from django.core.exceptions import ImproperlyConfigured
        raise ImproperlyConfigured('DATABASE_URL is set, but dj_database_url is not installed.') from exc

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator', 'OPTIONS': {'min_length': 6}},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

# Static files (CSS, JavaScript, Images)
STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

# Media files
# Some platforms' MIME tables (e.g. Windows) lack WebP; without this, renders are served as
# application/octet-stream, which browsers may block cross-origin under X-Content-Type-Options: nosniff.
import mimetypes  # noqa: E402
mimetypes.add_type('image/webp', '.webp')

MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'
# Optional CDN origin in front of /media/ (e.g. https://cdn.kidszone.app/media). When set,
# API responses point images there instead of at this server.
MEDIA_CDN_URL = os.environ.get('DJANGO_MEDIA_CDN_URL', '').strip()
# Serve /media/ from Django when DEBUG is off (fine behind a caching CDN; disable if nginx/S3 serves it).
SERVE_MEDIA = os.environ.get('DJANGO_SERVE_MEDIA', 'True').lower() in ['true', '1', 'yes']
# Browser/CDN cache lifetime for media files (renders are re-uploaded under the same name rarely).
MEDIA_CACHE_MAX_AGE = int(os.environ.get('DJANGO_MEDIA_CACHE_MAX_AGE', str(60 * 60 * 24 * 30)))

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# Email configuration for parent password reset
RESEND_API_KEY = os.environ.get('RESEND_API_KEY', '').strip()
BREVO_API_KEY = os.environ.get('BREVO_API_KEY', '').strip()
EMAIL_HOST = os.environ.get('EMAIL_HOST', '').strip()
EMAIL_PORT = int(os.environ.get('EMAIL_PORT', '587'))
EMAIL_USE_TLS = os.environ.get('EMAIL_USE_TLS', 'True').lower() in ['true', '1', 'yes']
EMAIL_HOST_USER = os.environ.get('EMAIL_HOST_USER', '').strip()
import re as _re  # noqa: E402
_raw_email_password = os.environ.get('EMAIL_HOST_PASSWORD', '').strip().strip('"').strip("'")
EMAIL_HOST_PASSWORD = (
    _re.sub(r'[\s_-]+', '', _raw_email_password)
    if EMAIL_HOST == 'smtp.gmail.com'
    else _raw_email_password
)
EMAIL_TIMEOUT = int(os.environ.get('EMAIL_TIMEOUT', '10'))
DEFAULT_FROM_EMAIL = os.environ.get('DEFAULT_FROM_EMAIL', EMAIL_HOST_USER or 'noreply@kidszone.app')
# Public contact shown on the privacy and account deletion pages. Set the official address in the
# environment; when it is empty the pages leave the contact line out (no personal fallback).
SUPPORT_EMAIL = os.environ.get('SUPPORT_EMAIL', '').strip()
EMAIL_BACKEND = os.environ.get(
    'DJANGO_EMAIL_BACKEND',
    'django.core.mail.backends.locmem.EmailBackend'
    if TESTING
    else (
        'django.core.mail.backends.smtp.EmailBackend'
        if EMAIL_HOST
        else 'django.core.mail.backends.console.EmailBackend'
    ),
)

# REST Framework Configuration
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'accounts.authentication.MultiDeviceTokenAuthentication',
        'rest_framework.authentication.SessionAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticatedOrReadOnly',
    ],
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 25,
    # Rate limiting (audit P1-8). 'login'/'register' are applied via ScopedRateThrottle on the
    # auth views; 'tts' protects the Google TTS proxy from being used as an open relay.
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
    ],
    # Behind Render's single reverse proxy in production, use NUM_PROXIES=1 so DRF extracts
    # the proxy-appended client IP rather than attacker-spoofed left-side X-Forwarded-For values.
    # In direct local dev (DEBUG=True), default to 0 to ignore X-Forwarded-For completely.
    'NUM_PROXIES': int(os.environ.get('DJANGO_NUM_PROXIES', '0' if DEBUG else '1')),
    'DEFAULT_THROTTLE_RATES': {
        # The test suite shares one in-memory cache, so it runs with generous limits;
        # accounts.tests exercises the real login limit explicitly.
        'anon': os.environ.get('DJANGO_THROTTLE_ANON', '300/min'),
        'user': os.environ.get('DJANGO_THROTTLE_USER', '600/min'),
        'login': os.environ.get('DJANGO_THROTTLE_LOGIN', '10/min'),
        'register': os.environ.get('DJANGO_THROTTLE_REGISTER', '5/min'),
        'password_reset': os.environ.get('DJANGO_THROTTLE_PASSWORD_RESET', '5/min'),
        'tts': os.environ.get('DJANGO_THROTTLE_TTS', '240/min'),
    },
}
if TESTING:
    REST_FRAMEWORK['DEFAULT_THROTTLE_RATES'] = {k: '100000/min' for k in REST_FRAMEWORK['DEFAULT_THROTTLE_RATES']}

# CORS & CSRF Configuration
cors_origins_env = os.environ.get('DJANGO_CORS_ALLOWED_ORIGINS') or os.environ.get('CORS_ALLOWED_ORIGINS', '')
if cors_origins_env:
    CORS_ALLOWED_ORIGINS = [o.strip() for o in cors_origins_env.split(',') if o.strip()]
    CORS_ALLOW_ALL_ORIGINS = False
else:
    CORS_ALLOW_ALL_ORIGINS = DEBUG

csrf_origins_env = os.environ.get('DJANGO_CSRF_TRUSTED_ORIGINS') or os.environ.get('CSRF_TRUSTED_ORIGINS', '')
if csrf_origins_env:
    CSRF_TRUSTED_ORIGINS = [o.strip() for o in csrf_origins_env.split(',') if o.strip()]
elif cors_origins_env:
    CSRF_TRUSTED_ORIGINS = [o.strip() for o in cors_origins_env.split(',') if o.strip() and o.strip().startswith('https://')]

ADMIN_URL_PATH = (
    os.environ.get('DJANGO_ADMIN_URL', 'admin/' if (DEBUG or TESTING) else 'kidszone-admin-portal/')
    .strip()
    .lstrip('/')
)
if ADMIN_URL_PATH and not ADMIN_URL_PATH.endswith('/'):
    ADMIN_URL_PATH = f'{ADMIN_URL_PATH}/'

# Production Security Headers
if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
    USE_X_FORWARDED_HOST = True
    SECURE_BROWSER_XSS_FILTER = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    X_FRAME_OPTIONS = 'DENY'
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_SSL_REDIRECT = os.environ.get('DJANGO_SECURE_SSL_REDIRECT', 'True').lower() in ['true', '1', 'yes']
    SECURE_HSTS_SECONDS = int(os.environ.get('DJANGO_HSTS_SECONDS', 31536000))
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = True

# Google Sign-In OAuth2 Client IDs allowed to exchange ID tokens via /api/auth/google/
GOOGLE_OAUTH_CLIENT_IDS = [
    cid.strip()
    for cid in os.environ.get('GOOGLE_OAUTH_CLIENT_IDS', '').split(',')
    if cid.strip()
]

# Uses Application Default Credentials when the optional Cloud TTS fallback is enabled.
GOOGLE_CLOUD_TTS_ENABLED = os.environ.get('GOOGLE_CLOUD_TTS_ENABLED', 'False').lower() in ('true', '1', 'yes')

SUPPORT_EMAIL = os.getenv("SUPPORT_EMAIL")