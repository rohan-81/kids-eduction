from django.middleware.gzip import GZipMiddleware


class NonBinaryGZipMiddleware(GZipMiddleware):
    """Avoids compressing binary audio/image/video/model streams or mutating byte-range headers."""

    def process_response(self, request, response):
        if response.has_header('Content-Encoding') or response.has_header('Accept-Ranges'):
            return response
        content_type = (response.get('Content-Type') or '').lower()
        if content_type.startswith(('audio/', 'image/', 'video/', 'application/octet-stream', 'application/zip')):
            return response
        return super().process_response(request, response)



# Pages served by this backend (legal pages, admin, API) load scripts, styles and pictures only
# from this server. Inline styles stay allowed because the legal pages use them.
CONTENT_SECURITY_POLICY = '; '.join([
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "media-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
])

# The backend never needs the camera, microphone, location, payments or USB.
PERMISSIONS_POLICY = 'camera=(), microphone=(), geolocation=(), payment=(), usb=()'


class SecurityHeadersMiddleware:
    """Adds Content-Security-Policy and Permissions-Policy to every response."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        if not response.has_header('Content-Security-Policy'):
            response['Content-Security-Policy'] = CONTENT_SECURITY_POLICY
        if not response.has_header('Permissions-Policy'):
            response['Permissions-Policy'] = PERMISSIONS_POLICY
        return response
