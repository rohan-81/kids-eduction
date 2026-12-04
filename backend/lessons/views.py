from rest_framework import viewsets, permissions, filters, status
from rest_framework.views import APIView
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from django.http import HttpResponse, FileResponse
from django.db.models import Max
from django.conf import settings
from pathlib import Path
import hashlib
import asyncio
from concurrent.futures import ThreadPoolExecutor
import edge_tts
from functools import lru_cache
import re
import sys
import threading
import urllib.request
import base64
import json
import logging
from .models import Category, Lesson, CharacterAsset
from .serializers import CategorySerializer, LessonSerializer, CharacterAssetSerializer

logger = logging.getLogger(__name__)
_TTS_CACHE = {}
_TTS_CACHE_LOCK = threading.Lock()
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
        if not target_file.is_relative_to(media_dir) or not target_file.exists():
            target_file = (media_dir / f"{clean_key}.wav").resolve()
            content_type = 'audio/wav'

        if not target_file.is_relative_to(media_dir) or not target_file.exists():
            return Response({'error': f'Audio for animal "{clean_key}" not found'}, status=status.HTTP_404_NOT_FOUND)

        try:
            with open(target_file, 'rb') as f:
                content = f.read()

            response = HttpResponse(content, content_type=content_type)
            response['Cache-Control'] = 'public, max-age=604800'
            response['Content-Length'] = str(len(content))
            response['Accept-Ranges'] = 'bytes'
            response['Content-Disposition'] = f'inline; filename="{target_file.name}"'
            return response
        except OSError:
            logger.exception('Failed to read animal audio %s', target_file.name)
            return Response({'error': 'Audio could not be loaded.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

_CLOUD_TTS_URL = 'https://texttospeech.googleapis.com/v1/text:synthesize'
_CLOUD_TTS_AUTH_LOCK = threading.Lock()
_AUDIO_RANGE_RE = re.compile(r'bytes=([0-9]{0,16})-([0-9]{0,16})')


@lru_cache(maxsize=1)
def _cloud_tts_credentials():
    import google.auth

    credentials, _ = google.auth.default(scopes=['https://www.googleapis.com/auth/cloud-platform'])
    return credentials


def _cloud_tts_headers():
    from google.auth.transport.requests import Request

    headers = {'Content-Type': 'application/json'}
    with _CLOUD_TTS_AUTH_LOCK:
        credentials = _cloud_tts_credentials()
        credentials.before_request(Request(), 'POST', _CLOUD_TTS_URL, headers)
    return headers


async def _edge_mp3(text, voice):
    audio = bytearray()
    stream = edge_tts.Communicate(text, voice, connect_timeout=4, receive_timeout=6).stream()
    try:
        async for event in stream:
            if event['type'] == 'audio':
                audio.extend(event['data'])
                if len(audio) > 512 * 1024:
                    raise ValueError('TTS response exceeded the audio size limit')
    finally:
        await stream.aclose()
    return bytes(audio)


async def _edge_mp3_with_timeout(text, voice):
    return await asyncio.wait_for(_edge_mp3(text, voice), timeout=10)


def _run_coro_sync(coro):
    try:
        asyncio.get_running_loop()
    except RuntimeError:
        return asyncio.run(coro)
    with ThreadPoolExecutor(max_workers=1) as pool:
        return pool.submit(asyncio.run, coro).result()


def _trim_tts_text(text: str, max_chars: int) -> str:
    if len(text) <= max_chars:
        return text
    clipped = text[:max_chars]
    last_space = clipped.rfind(' ')
    if last_space >= max_chars // 2:
        return clipped[:last_space].rstrip()
    return clipped.rstrip()


def _google_mp3(text, locale, gender):
    payload = {
        'input': {'text': text},
        'voice': {'languageCode': locale, 'ssmlGender': gender.upper()},
        'audioConfig': {'audioEncoding': 'MP3'},
    }
    req = urllib.request.Request(
        _CLOUD_TTS_URL,
        method='POST',
        headers=_cloud_tts_headers(),
        data=json.dumps(payload).encode('utf-8'),
    )
    with urllib.request.urlopen(req, timeout=4.0) as res:
        encoded = json.loads(res.read(2 * 1024 * 1024)).get('audioContent')
    return base64.b64decode(encoded or '', validate=True)


def _mp3_response(content, range_header):
    size = len(content)
    response = HttpResponse(content, content_type='audio/mpeg')
    match = _AUDIO_RANGE_RE.fullmatch(range_header)
    if match and any(match.groups()):
        first, last = match.groups()
        start = int(first) if first else max(0, size - int(last))
        end = min(int(last), size - 1) if first and last else size - 1
        if start > end:
            response = HttpResponse(status=416)
            response['Content-Range'] = f'bytes */{size}'
            return response
        response = HttpResponse(content[start:end + 1], status=206, content_type='audio/mpeg')
        response['Content-Range'] = f'bytes {start}-{end}/{size}'
    response['Accept-Ranges'] = 'bytes'
    response['Cache-Control'] = 'public, max-age=604800'
    response['Content-Length'] = str(len(response.content))
    response['Content-Disposition'] = 'inline; filename="tts.mp3"'
    return response


class TTSAudioView(APIView):
    """Serve cached MP3 speech from Google Cloud or Microsoft Edge neural voices."""
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'tts'

    EDGE_VOICES = {
        'gu': ('gu-IN-DhwaniNeural', 'gu-IN-NiranjanNeural'),
        'hi': ('hi-IN-SwaraNeural', 'hi-IN-MadhurNeural'),
        'en': ('en-IN-NeerjaNeural', 'en-IN-PrabhatNeural', 'en-US-AriaNeural'),
    }
    MAX_TEXT_CHARS = 190
    MAX_CACHE_ENTRIES = 500

    def get(self, request):
        text = (request.query_params.get('text') or '').strip()
        lang = (request.query_params.get('lang') or 'gu').strip().lower()
        if not text:
            return Response({'error': 'text parameter is required'}, status=status.HTTP_400_BAD_REQUEST)
        if lang not in self.EDGE_VOICES:
            return Response({'error': 'Unsupported language.'}, status=status.HTTP_400_BAD_REQUEST)
        voices = self.EDGE_VOICES[lang]
        requested_voice = (request.query_params.get('voice') or 'female').strip()
        voice = {'female': voices[0], 'child': voices[0], 'male': voices[1]}.get(requested_voice, requested_voice)
        if voice not in voices:
            return Response({'error': 'Unsupported voice for this language.'}, status=status.HTTP_400_BAD_REQUEST)
        gender = 'male' if voice == voices[1] else 'female'
        text = _trim_tts_text(text, self.MAX_TEXT_CHARS)

        use_google = settings.GOOGLE_CLOUD_TTS_ENABLED
        cache_key = (use_google, voice, text)
        with _TTS_CACHE_LOCK:
            content = _TTS_CACHE.get(cache_key)
        if content is None:
            try:
                if use_google:
                    content = _google_mp3(text, voice.rsplit('-', 1)[0], gender)
                else:
                    content = _run_coro_sync(_edge_mp3_with_timeout(text, voice))
                if not content:
                    raise ValueError('Empty TTS response')
            except Exception:
                logger.warning('Cloud Text-to-Speech request failed')
                return Response({'error': 'Speech service unavailable.'}, status=status.HTTP_502_BAD_GATEWAY)
            with _TTS_CACHE_LOCK:
                if cache_key not in _TTS_CACHE and len(_TTS_CACHE) >= self.MAX_CACHE_ENTRIES:
                    _TTS_CACHE.pop(next(iter(_TTS_CACHE)))  # evict oldest (dicts keep insertion order)
                _TTS_CACHE[cache_key] = content

        return _mp3_response(content, request.headers.get('Range', ''))


_INDIAN_TTS_CACHE = {}
_INDIAN_TTS_CACHE_LOCK = threading.Lock()


def _synthesize_indian_english(text: str) -> bytes:
    """Synthesizes clear, child-friendly Indian English MP3 via edge-tts (Neerja)."""
    import edge_tts

    comm = edge_tts.Communicate(text, 'en-IN-NeerjaExpressiveNeural', rate='-16%')
    chunks = [c['data'] for c in comm.stream_sync() if c.get('type') == 'audio' and c.get('data')]
    return b''.join(chunks)


class IndianEnglishTTSView(APIView):
    """
    Streams natural Indian English (en-IN) narration for kids' lessons and prompts
    when the browser lacks an Indian English SpeechSynthesis voice.
    """
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'tts'

    MAX_TEXT_CHARS = 260
    MAX_CACHE_ENTRIES = 500

    def get(self, request):
        text = (request.query_params.get('text') or '').strip()
        lang = (request.query_params.get('lang') or 'en').strip().lower()
        if not text:
            return Response({'error': 'text parameter is required'}, status=status.HTTP_400_BAD_REQUEST)
        if lang != 'en':
            return Response({'error': 'Unsupported language.'}, status=status.HTTP_400_BAD_REQUEST)
        text = text[: self.MAX_TEXT_CHARS]

        is_testing = bool(getattr(settings, 'TESTING', False)) or ('test' in sys.argv)
        digest = hashlib.sha256(f'v2:{text}'.encode('utf-8')).hexdigest()

        with _INDIAN_TTS_CACHE_LOCK:
            content = _INDIAN_TTS_CACHE.get(digest)

        cache_file = None
        if not is_testing:
            cache_dir = (Path(settings.MEDIA_ROOT) / 'tts_cache' / 'en_in').resolve()
            candidate = (cache_dir / f'{digest}.mp3').resolve()
            if candidate.is_relative_to(cache_dir):
                cache_file = candidate
                if content is None and cache_file.exists():
                    try:
                        data = cache_file.read_bytes()
                        if len(data) > 200:
                            content = data
                    except OSError:
                        pass

        if content is None:
            try:
                content = _synthesize_indian_english(text)
                if not content or len(content) <= 200:
                    return Response({'error': 'Speech service unavailable.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
            except Exception:
                logger.warning('Indian English TTS synthesis failed')
                return Response({'error': 'Speech service unavailable.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

            with _INDIAN_TTS_CACHE_LOCK:
                if len(_INDIAN_TTS_CACHE) >= self.MAX_CACHE_ENTRIES:
                    _INDIAN_TTS_CACHE.pop(next(iter(_INDIAN_TTS_CACHE)))
                _INDIAN_TTS_CACHE[digest] = content

            if cache_file is not None:
                try:
                    cache_file.parent.mkdir(parents=True, exist_ok=True)
                    tmp = cache_file.with_suffix('.tmp.mp3')
                    tmp.write_bytes(content)
                    tmp.replace(cache_file)
                except OSError:
                    pass

        response = HttpResponse(content, content_type='audio/mpeg')
        response['Cache-Control'] = 'public, max-age=604800'
        response['Content-Length'] = str(len(content))
        response['Accept-Ranges'] = 'bytes'
        response['Access-Control-Allow-Origin'] = '*'
        response['Content-Disposition'] = 'inline; filename="indian_tts.mp3"'
        return response


class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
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
        queryset = self.filter_queryset(self.get_queryset())
        meta = queryset.aggregate(last_mod=Max('created_at'), max_id=Max('id'))
        count = queryset.count()
        etag_raw = f"{request.get_full_path()}|{count}|{meta.get('max_id') or 0}|{meta.get('last_mod') or ''}"
        etag = f'"{hashlib.md5(etag_raw.encode("utf-8")).hexdigest()}"'
        if request.META.get('HTTP_IF_NONE_MATCH') == etag:
            resp = Response(status=status.HTTP_304_NOT_MODIFIED)
            resp['ETag'] = etag
            resp['Cache-Control'] = 'public, max-age=300'
            return resp
        serializer = self.get_serializer(queryset, many=True)
        resp = Response(serializer.data)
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
