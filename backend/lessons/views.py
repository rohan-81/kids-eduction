from rest_framework import viewsets, permissions, filters, status
from rest_framework.views import APIView
from rest_framework.decorators import action
from rest_framework.renderers import JSONRenderer
from rest_framework.response import Response
from django.conf import settings
from django.db import connection
from pathlib import Path
import hashlib
import os
import re
import logging
from config.media import serve_media
from config.catalog_cache import PublicCatalogCacheMixin
from .models import Category, Lesson, CharacterAsset
from .serializers import CategorySerializer, LessonSerializer, CharacterAssetSerializer

logger = logging.getLogger(__name__)
_SAFE_AUDIO_KEY_RE = re.compile(r'^[a-z0-9_-]+$')


class AnimalAudioView(APIView):
    """
    Streams original authentic animal voice recordings (MP3/WAV) directly from the backend database/server.
    Supports caching, byte-range requests, and instant playback for kids.
    """
    permission_classes = [permissions.AllowAny]

    def get(self, request, key):
        clean_key = (key or '').strip().lower()
        if clean_key.endswith('.mp3'):
            clean_key = clean_key[:-4]
        elif clean_key.endswith('.wav'):
            clean_key = clean_key[:-4]
        if not clean_key or not _SAFE_AUDIO_KEY_RE.match(clean_key):
            return Response({'error': 'Invalid audio key.'}, status=status.HTTP_400_BAD_REQUEST)

        media_dir = (Path(settings.MEDIA_ROOT) / 'audio' / 'animals').resolve()

        target_file = (media_dir / f"{clean_key}.mp3").resolve()
        content_type = 'audio/mpeg'
        if not target_file.is_relative_to(media_dir) or not target_file.is_file():
            target_file = (media_dir / f"{clean_key}.wav").resolve()
            content_type = 'audio/wav'

        if not target_file.is_relative_to(media_dir) or not target_file.is_file():
            return Response({'error': f'Audio for animal "{clean_key}" not found'}, status=status.HTTP_404_NOT_FOUND)

        try:
            relative_file = target_file.relative_to(media_dir).as_posix()
            response = serve_media(request, f'audio/animals/{relative_file}')
            response['Cache-Control'] = 'public, max-age=604800'
            if response.status_code in (200, 206):
                response['Content-Type'] = content_type
                response['Content-Disposition'] = f'inline; filename="{target_file.name}"'
            return response
        except OSError:
            logger.exception('Failed to read animal audio %s', target_file.name)
            return Response({'error': 'Audio could not be loaded.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class CategoryViewSet(PublicCatalogCacheMixin, viewsets.ReadOnlyModelViewSet):
    queryset = Category.objects.filter(is_active=True).order_by('order', 'slug')
    serializer_class = CategorySerializer
    pagination_class = None
    permission_classes = [permissions.AllowAny]
    lookup_field = 'slug'


class LessonViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = LessonSerializer
    pagination_class = None
    permission_classes = [permissions.AllowAny]
    filter_backends = [filters.SearchFilter]
    search_fields = ['title', 'example_word', 'subtitle', 'phonetic']

    def get_queryset(self):
        queryset = Lesson.objects.filter(is_active=True)

        category = self.request.query_params.get('category')
        language = self.request.query_params.get('language')
        age_group = self.request.query_params.get('age_group')
        difficulty = self.request.query_params.get('difficulty')

        if category:
            queryset = queryset.filter(category=category)
        if language:
            queryset = queryset.filter(language__in=[language, 'all'])
        if age_group and not category:
            queryset = queryset.filter(age_group__in=[age_group, 'all'])
        if difficulty:
            try:
                diff_val = int(difficulty)
                if 0 <= diff_val <= 32767:
                    queryset = queryset.filter(difficulty=diff_val)
                else:
                    queryset = queryset.none()
            except (ValueError, TypeError):
                pass

        return queryset.order_by('order', 'id')

    def list(self, request, *args, **kwargs):
        etag = None
        if connection.vendor in ('postgresql', 'sqlite'):
            # Database triggers also capture bulk imports, migrations, and direct edits.
            with connection.cursor() as cursor:
                cursor.execute('SELECT revision FROM lessons_catalog_revision WHERE id = 1')
                revision, = cursor.fetchone()
            cache_variant = (
                'lesson-catalog-v1', os.environ.get('RENDER_GIT_COMMIT', ''), str(revision),
                request.build_absolute_uri(), request.accepted_renderer.format,
                settings.MEDIA_URL, getattr(settings, 'MEDIA_CDN_URL', ''),
            )
            etag = f'W/"{hashlib.sha256(repr(cache_variant).encode()).hexdigest()}"'

        if etag and request.META.get('HTTP_IF_NONE_MATCH') == etag:
            resp = Response(status=status.HTTP_304_NOT_MODIFIED)
        else:
            queryset = self.filter_queryset(self.get_queryset())
            data = self.get_serializer(queryset, many=True).data
            if not etag:
                etag = f'W/"{hashlib.sha256(JSONRenderer().render(data)).hexdigest()}"'
            if request.META.get('HTTP_IF_NONE_MATCH') == etag:
                resp = Response(status=status.HTTP_304_NOT_MODIFIED)
            else:
                resp = Response(data)
        resp['ETag'] = etag
        resp['Cache-Control'] = 'public, max-age=300'
        return resp

    @action(detail=False, methods=['get'], url_path='by-slug/(?P<stable_id>[^/.]+)')
    def get_by_stable_id(self, request, stable_id=None):
        try:
            lesson = Lesson.objects.get(stable_id=stable_id, is_active=True)
            serializer = self.get_serializer(lesson)
            return Response(serializer.data)
        except Lesson.DoesNotExist:
            return Response({'detail': 'Lesson not found.'}, status=404)


class CharacterAssetViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Manifest of shared 3D renders: GET /api/lessons/assets/ -> [{asset_key, url, ...}].
    Lets the app (or tooling) discover/prefetch renders and pick up new ones without a release.
    """
    serializer_class = CharacterAssetSerializer
    permission_classes = [permissions.AllowAny]
    lookup_field = 'asset_key'
    pagination_class = None

    def get_queryset(self):
        qs = CharacterAsset.objects.filter(is_active=True)
        category = self.request.query_params.get('category')
        if category:
            qs = qs.filter(category=category)
        return qs
