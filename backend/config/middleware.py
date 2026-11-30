from django.middleware.gzip import GZipMiddleware


class NonBinaryGZipMiddleware(GZipMiddleware):
    """Avoids compressing binary audio/image streams or mutating byte-range headers."""

    def process_response(self, request, response):
        content_type = (response.get('Content-Type') or '').lower()
        if content_type.startswith(('audio/', 'image/', 'video/')) or response.has_header('Accept-Ranges'):
            return response
        return super().process_response(request, response)

