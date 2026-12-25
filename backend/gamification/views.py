from rest_framework import viewsets, permissions, status
from rest_framework.views import APIView
from rest_framework.response import Response
from config.catalog_cache import PublicCatalogCacheMixin
from django.db import transaction
from django.http import Http404
from django.utils import timezone
from django.utils.dateparse import parse_date
from .models import AdventureLevel, ChildWallet, DailyStreak
from .serializers import (
    AdventureLevelSerializer,
    ChildWalletSerializer,
    DailyStreakSerializer,
)
from child_profiles.models import ChildProfile
from child_profiles.utils import resolve_child_profile, parse_bounded_pk


class AdventureLevelViewSet(PublicCatalogCacheMixin, viewsets.ReadOnlyModelViewSet):
    queryset = AdventureLevel.objects.filter(is_active=True).order_by('level_number')
    serializer_class = AdventureLevelSerializer
    pagination_class = None
    permission_classes = [permissions.AllowAny]
    lookup_field = 'level_number'

    def get_object(self):
        # Bound level_number to 32-bit PositiveIntegerField range so huge numbers return 404, not DB DataError (500).
        raw = self.kwargs.get(self.lookup_field)
        if parse_bounded_pk(raw, lo=1, hi=2**31 - 1) is None:
            raise Http404('Adventure level not found.')
        return super().get_object()


class WalletView(APIView):
    """
    Returns wallet for a given child profile. Signed-in parents only; guests keep this on-device.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, child_id):
        child = resolve_child_profile(request, child_id)
        if not child:
            return Response({'detail': 'Child profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        wallet, _ = ChildWallet.objects.get_or_create(child_profile=child)
        return Response(ChildWalletSerializer(wallet).data)


class DailyStreakView(APIView):
    """
    Get or update daily streak for child. Signed-in parents only; guests keep this on-device.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, child_id):
        child = resolve_child_profile(request, child_id)
        if not child:
            return Response({'detail': 'Child profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        streak, _ = DailyStreak.objects.get_or_create(child_profile=child)
        return Response(DailyStreakSerializer(streak).data)

    def post(self, request, child_id):
        child = resolve_child_profile(request, child_id)
        if not child:
            return Response({'detail': 'Child profile not found.'}, status=status.HTTP_404_NOT_FOUND)

        today = timezone.localdate()
        raw_client_date = request.data.get('client_date') if isinstance(request.data, dict) else None
        parsed_client_date = parse_date(str(raw_client_date)) if isinstance(raw_client_date, str) else None
        effective_today = (
            parsed_client_date
            if parsed_client_date and abs((parsed_client_date - today).days) <= 1
            else today
        )
        with transaction.atomic():
            DailyStreak.objects.get_or_create(child_profile=child)
            streak = DailyStreak.objects.select_for_update().get(child_profile=child)

            if streak.last_active_date and (streak.last_active_date == effective_today or streak.last_active_date > effective_today):
                # Already checked in today (including when device timezone is slightly ahead of server UTC)
                pass
            elif streak.last_active_date and (effective_today - streak.last_active_date).days == 1:
                streak.current_streak += 1
                if streak.current_streak > streak.longest_streak:
                    streak.longest_streak = streak.current_streak
                streak.last_active_date = effective_today
                streak.save()
            else:
                streak.current_streak = 1
                if streak.longest_streak < 1:
                    streak.longest_streak = 1
                streak.last_active_date = effective_today
                streak.save()

        return Response(DailyStreakSerializer(streak).data)
