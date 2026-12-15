from django.contrib import admin
from .models import ColoringTemplate

@admin.register(ColoringTemplate)
class ColoringTemplateAdmin(admin.ModelAdmin):
    list_display = ('slug', 'title', 'category', 'difficulty', 'default_color', 'order', 'is_active')
    search_fields = ('slug', 'title', 'category')
    list_filter = ('category', 'difficulty', 'is_active')
