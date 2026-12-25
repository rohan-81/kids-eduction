"""Safe HTTP cache header mixin for public AllowAny read-only catalog endpoints."""


class PublicCatalogCacheMixin:
    """Adds public Cache-Control headers on successful GET/HEAD responses only.

    Never apply this mixin to authenticated or per-child endpoints.
    """

    catalog_cache_seconds = 300

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        if (
            request.method in ('GET', 'HEAD')
            and response.status_code == 200
            and not response.has_header('Cache-Control')
        ):
            response['Cache-Control'] = f'public, max-age={self.catalog_cache_seconds}'
        return response

