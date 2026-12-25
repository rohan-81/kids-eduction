from rest_framework import viewsets, permissions
from config.catalog_cache import PublicCatalogCacheMixin
from .models import Rhyme
from .serializers import RhymeSerializer

class RhymeViewSet(PublicCatalogCacheMixin, viewsets.ReadOnlyModelViewSet):
    queryset = Rhyme.objects.filter(is_active=True).order_by('order', 'slug')
    serializer_class = RhymeSerializer
    pagination_class = None
    permission_classes = [permissions.AllowAny]
    lookup_field = 'slug'
