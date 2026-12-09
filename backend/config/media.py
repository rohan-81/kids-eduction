"""Media file serving with HTTP Range support.

Story and rhyme MP3s are played straight from /media/ by the web app. Safari (iPhone/iPad) asks for
audio with `Range: bytes=...` and expects `206 Partial Content`; Django's static `serve()` always
answers 200 with the whole file, which can stop playback or seeking there. Path safety, 404s and
`If-Modified-Since` (304) are still handled by `serve()`.
"""
import logging
import re
import threading
from pathlib import Path

from django.conf import settings
from django.http import FileResponse, HttpResponse
from django.views.static import serve

from config.content_pack import SUPPORTED_PACK_VERSIONS, build_pack, pack_filename

logger = logging.getLogger(__name__)
_pack_build_lock = threading.Lock()
_pack_versions_by_filename = {pack_filename(version): version for version in SUPPORTED_PACK_VERSIONS}

_RANGE_RE = re.compile(r'^bytes=(\d*)-(\d*)$')


def _parse_range(header, size):
    """Returns (start, end) for one satisfiable byte range, 'unsatisfiable', or None to send the whole file."""
    match = _RANGE_RE.match((header or '').strip())
    if not match or size <= 0:
        return None  # missing, malformed or multi-range: whole file (allowed by RFC 9110)
    first, last = match.groups()
    if first == '' and last == '':
        return None
    if first == '':  # suffix range: the last N bytes
        length = int(last)
        if length == 0:
            return 'unsatisfiable'
        return max(0, size - length), size - 1
    start = int(first)
    end = min(int(last), size - 1) if last else size - 1
    if start >= size or start > end:
        return 'unsatisfiable'
    return start, end


def ensure_content_pack(path):
    """Builds the offline content pack on first request when this is the pack file and it is missing.

    The zip is not kept in git, and Render starts every deploy with an empty disk, so the first
    phone to ask builds it (a few seconds); later requests get the file. Keep previously
    published clients working by serving the same media layout under their versioned filename.
    """
    version = _pack_versions_by_filename.get(path)
    if version is None:
        return
    target = Path(settings.MEDIA_ROOT) / path
    if target.exists():
        return
    with _pack_build_lock:
        if target.exists():
            return
        try:
            build_pack(settings.MEDIA_ROOT, version)
        except OSError:
            logger.exception('Could not build the content pack')


def serve_media(request, path):
    """Serves a media file with long-lived cache headers, CORS for the web build, and byte ranges."""
    ensure_content_pack(path)
    response = serve(request, path, document_root=settings.MEDIA_ROOT)
    cache_control = f'public, max-age={settings.MEDIA_CACHE_MAX_AGE}'
    range_header = request.headers.get('Range')
    if_range = request.headers.get('If-Range')

    if (
        response.status_code == 200
        and isinstance(response, FileResponse)
        and range_header
        and (not if_range or if_range == response.get('Last-Modified'))
    ):
        size = int(response['Content-Length'])
        parsed = _parse_range(range_header, size)
        if parsed == 'unsatisfiable':
            response.close()
            response = HttpResponse(status=416)
            response['Content-Range'] = f'bytes */{size}'
        elif parsed is not None:
            start, end = parsed
            stream = response.file_to_stream
            stream.seek(start)
            body = stream.read(end - start + 1)
            partial = HttpResponse(body, status=206, content_type=response['Content-Type'])
            for header in ('Last-Modified', 'Content-Encoding'):
                if header in response:
                    partial[header] = response[header]
            partial['Content-Range'] = f'bytes {start}-{end}/{size}'
            response.close()
            response = partial

    response['Accept-Ranges'] = 'bytes'
    response['Cache-Control'] = cache_control
    response['Access-Control-Allow-Origin'] = '*'  # web build loads renders and audio cross-origin
    return response
