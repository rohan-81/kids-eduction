from django.contrib import admin
import re

from django.db import connection
from django.http import JsonResponse
from django.urls import path, include, re_path
from django.conf import settings
from django.views.decorators.http import require_http_methods
from config.media import serve_media
from accounts.legal_views import PublicPrivacyPolicyView, PublicDeleteAccountView
from accounts import author_views
from accounts.admin_2fa import admin_2fa_setup_view, admin_2fa_verify_view


@require_http_methods(['GET', 'HEAD'])
def health_check(_request):
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
        return JsonResponse({'status': 'ok', 'db': 'ok'})
    except Exception:
        return JsonResponse({'status': 'error', 'db': 'unavailable'}, status=503)


urlpatterns = [
    path('api/health/', health_check, name='health-check'),
    path('authors/', author_views.author_home, name='author-home'),
    path('authors/login/', author_views.author_login, name='author-login'),
    path('authors/logout/', author_views.author_logout, name='author-logout'),
    path('authors/password/', author_views.author_password_change, name='author-password-change'),
    path('privacy-policy/', PublicPrivacyPolicyView.as_view(), name='public-privacy-policy'),
    path('delete-account/', PublicDeleteAccountView.as_view(), name='public-delete-account'),
    path('api/auth/', include('accounts.urls')),
    path('api/lessons/', include('lessons.urls')),
    path('api/questions/', include('questions.urls')),
    path('api/profiles/', include('child_profiles.urls')),
    path('api/', include('progress.urls')),
    path('api/rewards/', include('rewards.urls')),
    path('api/stories/', include('stories.urls')),
    path('api/rhymes/', include('rhymes.urls')),
    path('api/creative/', include('creative.urls')),
    path('api/gamification/', include('gamification.urls')),
    path('api/personalization/', include('personalization.urls')),
    path('api/parent/', include('parent_controls.urls')),
]

if settings.ADMIN_URL_PATH:
    urlpatterns.insert(0, path(settings.ADMIN_URL_PATH, admin.site.urls))
    urlpatterns.insert(0, path(f'{settings.ADMIN_URL_PATH}2fa/verify/', admin_2fa_verify_view, name='admin-2fa-verify'))
    urlpatterns.insert(0, path(f'{settings.ADMIN_URL_PATH}2fa/setup/', admin_2fa_setup_view, name='admin-2fa-setup'))

if (settings.DEBUG or getattr(settings, 'SERVE_MEDIA', False)) and settings.MEDIA_URL.startswith('/'):
    # One route for local and production, so byte ranges and cache headers behave the same in both.
    urlpatterns += [
        re_path(r'^%s(?P<path>.*)$' % re.escape(settings.MEDIA_URL.lstrip('/')), serve_media),
    ]
