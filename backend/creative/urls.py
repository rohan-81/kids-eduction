from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ColoringTemplateViewSet

router = DefaultRouter()
router.register(r'coloring', ColoringTemplateViewSet, basename='coloring')

urlpatterns = [
    path('', include(router.urls)),
]
