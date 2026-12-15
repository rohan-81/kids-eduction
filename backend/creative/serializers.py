from rest_framework import serializers
from lessons.serializers import AbsoluteMediaUrlMixin
from .models import ColoringTemplate


class ColoringTemplateSerializer(AbsoluteMediaUrlMixin, serializers.ModelSerializer):
    absolute_media_fields = ('thumbnail',)

    class Meta:
        model = ColoringTemplate
        fields = [
            'slug',
            'title',
            'category',
            'svg_path',
            'view_box',
            'thumbnail',
            'difficulty',
            'default_color',
            'palette',
            'order',
            'is_active',
        ]
