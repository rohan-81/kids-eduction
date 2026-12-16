from django.urls import path, include
from rest_framework.routers import DefaultRouter, SimpleRouter
from .views import LessonProgressViewSet, GameResultViewSet, DailyActivityViewSet, CloudSyncView, MissionRewardClaimView
from .daily_games import DailyAttemptView, DailyBoardView, DailyConsentView, DailyStartView, DailyFamilyView, DailyTrophiesView, DailyWinnersView

router = SimpleRouter()
router.register(r'lessons', LessonProgressViewSet, basename='lesson-progress-nested')
router.register(r'games', GameResultViewSet, basename='game-results-nested')
router.register(r'activity', DailyActivityViewSet, basename='daily-activity')

# Root router for backward compatibility with existing frontend endpoints
root_router = DefaultRouter()
root_router.register(r'progress', LessonProgressViewSet, basename='lesson-progress-root')
root_router.register(r'game-results', GameResultViewSet, basename='game-results-root')

urlpatterns = [
    path('daily/start/', DailyStartView.as_view(), name='daily-start'),
    path('daily/attempt/', DailyAttemptView.as_view(), name='daily-attempt'),
    path('daily/board/', DailyBoardView.as_view(), name='daily-board'),
    path('daily/consent/', DailyConsentView.as_view(), name='daily-consent'),
    path('daily/family/', DailyFamilyView.as_view(), name='daily-family'),
    path('daily/winners/', DailyWinnersView.as_view(), name='daily-winners'),
    path('daily/trophies/', DailyTrophiesView.as_view(), name='daily-trophies'),
    path('progress/mission-rewards/', MissionRewardClaimView.as_view(), name='mission-reward-claim'),
    path('sync/', CloudSyncView.as_view(), name='cloud-sync'),
    path('progress/', include(router.urls)),
    path('', include(root_router.urls)),
]
