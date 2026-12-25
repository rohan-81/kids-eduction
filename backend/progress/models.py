from django.db import models
from django.utils import timezone
from child_profiles.models import ChildProfile
from lessons.models import Lesson

class LessonProgress(models.Model):
    child_profile = models.ForeignKey(ChildProfile, on_delete=models.CASCADE, related_name='lesson_progress', null=True, blank=True)
    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name='user_progress', null=True, blank=True)
    lesson_slug = models.CharField(max_length=120, blank=True, db_index=True, help_text="Frontend lesson ID or slug")
    completed = models.BooleanField(default=True)
    stars = models.PositiveSmallIntegerField(default=3)
    best_score = models.IntegerField(default=1)
    times_played = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']
        unique_together = ('child_profile', 'lesson_slug')

    def __str__(self):
        title = self.lesson.title if self.lesson else self.lesson_slug
        return f"{self.child_profile}: {title} ({self.stars}★)"


class GameResult(models.Model):
    child_profile = models.ForeignKey(ChildProfile, on_delete=models.CASCADE, related_name='game_results', null=True, blank=True)
    game_type = models.CharField(max_length=60, db_index=True)
    score = models.IntegerField(default=0)
    total_questions = models.IntegerField(default=5)
    time_spent_seconds = models.PositiveIntegerField(default=0)
    played_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-played_at']

    def __str__(self):
        return f"{self.game_type}: {self.score}/{self.total_questions} ({self.child_profile})"


class DailyActivity(models.Model):
    child_profile = models.ForeignKey(ChildProfile, on_delete=models.CASCADE, related_name='daily_activities')
    date = models.DateField(db_index=True)
    lessons_completed = models.PositiveIntegerField(default=0)
    games_played = models.PositiveIntegerField(default=0)
    minutes_active = models.PositiveIntegerField(default=0)
    stars_earned = models.PositiveIntegerField(default=0)
    coins_earned = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-date']
        unique_together = ('child_profile', 'date')


class DailyLeaderboardProfile(models.Model):
    child = models.OneToOneField(ChildProfile, on_delete=models.CASCADE, related_name='daily_leaderboard')
    alias = models.CharField(max_length=24, unique=True)
    opted_in = models.BooleanField(default=False)
    consented_at = models.DateTimeField(null=True, blank=True)
    country = models.CharField(max_length=2, blank=True)
    state = models.CharField(max_length=8, blank=True)

    class Meta:
        indexes = [models.Index(fields=['opted_in', 'country', 'state'], name='daily_profile_scope_idx')]


class DailyGameStart(models.Model):
    """When the server first saw a child open a daily game, so play time is not taken on trust."""
    child = models.ForeignKey(ChildProfile, on_delete=models.CASCADE, related_name='daily_game_starts')
    game = models.CharField(max_length=20)
    day = models.DateField()
    started_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['child', 'game', 'day'], name='unique_daily_game_start')]


class DailyGameAttempt(models.Model):
    child = models.ForeignKey(ChildProfile, on_delete=models.CASCADE, related_name='daily_game_attempts')
    game = models.CharField(max_length=20)
    day = models.DateField()
    age_group = models.CharField(max_length=10)
    answer = models.CharField(max_length=32, blank=True)
    hints = models.PositiveSmallIntegerField()
    time_ms = models.PositiveIntegerField()
    correct = models.BooleanField()
    stars = models.PositiveSmallIntegerField()
    points = models.PositiveSmallIntegerField()
    flagged = models.BooleanField(default=False)
    played_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['child', 'game', 'day'], name='unique_daily_game_attempt')]
        indexes = [
            models.Index(fields=['day', 'game', 'age_group'], name='daily_game_rank_idx'),
            models.Index(fields=['age_group', 'flagged', 'day'], name='daily_game_age_day_idx'),
        ]


class DailyLeagueMember(models.Model):
    child = models.ForeignKey(ChildProfile, on_delete=models.CASCADE)
    week = models.DateField()
    age_group = models.CharField(max_length=10)
    level = models.PositiveSmallIntegerField(default=0)
    group = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['week', 'child'], name='unique_daily_league_week_child')]
        indexes = [models.Index(fields=['week', 'age_group', 'level', 'group'], name='daily_league_group_idx')]


class DailyCompetitionAward(models.Model):
    child = models.ForeignKey(ChildProfile, on_delete=models.CASCADE, related_name='daily_competition_awards')
    key = models.CharField(max_length=50)
    kind = models.CharField(max_length=20)
    day = models.DateField()
    game = models.CharField(max_length=20, blank=True)
    points = models.PositiveIntegerField(default=0)
    level = models.PositiveSmallIntegerField(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['child', 'key'], name='unique_daily_competition_award'),
            models.UniqueConstraint(fields=['key'], condition=models.Q(kind='trophy'), name='unique_daily_winner_award'),
        ]
        indexes = [models.Index(fields=['child', 'kind', 'day'], name='daily_award_history_idx')]

    def __str__(self):
        return f"{self.child} [{self.kind}] {self.key} ({self.day})"
