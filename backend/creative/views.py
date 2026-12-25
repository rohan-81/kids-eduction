from rest_framework import viewsets, permissions
from config.catalog_cache import PublicCatalogCacheMixin
from .models import ColoringTemplate
from .serializers import ColoringTemplateSerializer

class ColoringTemplateViewSet(PublicCatalogCacheMixin, viewsets.ReadOnlyModelViewSet):
    queryset = ColoringTemplate.objects.filter(is_active=True).order_by('order', 'slug')
    serializer_class = ColoringTemplateSerializer
    pagination_class = None
    permission_classes = [permissions.AllowAny]
    lookup_field = 'slug'
