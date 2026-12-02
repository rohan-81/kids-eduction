from rest_framework import serializers
from .models import Badge, Reward, Sticker


class StickerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Sticker
        fields = [
            'slug',
            'emoji',
            'category',
            'name_en',
            'name_gu',
            'name_hi',
            'default_unlocked',
            'order',
            'is_active',
        ]

class BadgeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Badge
        fields = [
            'slug',
            'title',
            'name_gu',
            'name_hi',
            'name_en',
            'description',
            'desc_gu',
            'desc_hi',
            'desc_en',
            'req_gu',
            'req_hi',
            'req_en',
            'icon',
            'reward_coins',
            'category',
            'requirement_type',
            'requirement_value',
            'order',
            'is_active',
        ]


class RewardSerializer(serializers.ModelSerializer):
    badge_details = BadgeSerializer(source='badge', read_only=True)
    points = serializers.IntegerField(min_value=0, max_value=100_000, required=False, default=0)

    class Meta:
        model = Reward
        fields = [
            'id',
            'child_profile',
            'badge',
            'badge_details',
            'reward_type',
            'title',
            'icon',
            'points',
            'earned_at',
        ]
        read_only_fields = ['id', 'child_profile', 'earned_at']

    def validate_reward_type(self, value):
        # Certificates are only awarded by the server's own milestone evaluation (CloudSyncView).
        if value.strip().lower() == 'certificate':
            raise serializers.ValidationError('Certificates are awarded automatically and cannot be created.')
        return value
