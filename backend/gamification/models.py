from django.db import models
from child_profiles.models import ChildProfile

class AdventureLevel(models.Model):
    level_number = models.PositiveIntegerField(primary_key=True)
    world_name = models.CharField(max_length=60, default='World 1')
    title = models.CharField(max_length=120)
    required_stars = models.PositiveIntegerField(default=0)
    reward_coins = models.PositiveIntegerField(default=10)
    reward_stars = models.PositiveIntegerField(default=3)
    questions_data = models.JSONField(default=list, blank=True, help_text="Level-specific challenges or question list")
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['level_number']

    def __str__(self):
        return f"Level {self.level_number}: {self.title} ({self.world_name})"


class ChildAdventureProgress(models.Model):
    child_profile = models.ForeignKey(ChildProfile, on_delete=models.CASCADE, related_name='adventure_progress')
    level = models.ForeignKey(AdventureLevel, on_delete=models.CASCADE, related_name='player_progress')
    completed = models.BooleanField(default=False)
    stars_earned = models.PositiveSmallIntegerField(default=0)
    unlocked = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['level__level_number']
        unique_together = ('child_profile', 'level')

    def __str__(self):
        return f"{self.child_profile} - Level {self.level.level_number}: {self.stars_earned}★"


class ChildWallet(models.Model):
    child_profile = models.OneToOneField(ChildProfile, on_delete=models.CASCADE, related_name='wallet')
    total_coins = models.PositiveIntegerField(default=0)
    total_stars = models.PositiveIntegerField(default=0)
    # Earning allowance for coins reported by devices during sync (token bucket, see
    # progress.views.CloudSyncView). Caps how fast a client can raise the balance, so a
    # tampered payload cannot mint coins. Existing wallets start with a full bucket.
    earn_bucket = models.PositiveIntegerField(default=3000)
    earn_bucket_at = models.DateTimeField(null=True, blank=True)
    # Coin-shop purchases ({'stickers': [...], 'scene_backdrops': [...], 'garden_decorations': [...]}),
    # merged as a union across devices so an item bought on one device appears on the others.
    shop_unlocks = models.JSONField(default=dict, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.child_profile.nickname}'s Wallet: {self.total_coins} Coins, {self.total_stars} Stars"


class CoinTransaction(models.Model):
    TRANSACTION_TYPES = [
        ('lesson_reward', 'Lesson Completion Reward'),
        ('game_reward', 'Game Victory Reward'),
        ('shop_purchase', 'Shop Purchase'),
        ('device_spend', 'In-App Spending (synced)'),
        ('lucky_spin', 'Lucky Wheel Spin'),
        ('daily_streak', 'Daily Streak Bonus'),
        ('adventure_reward', 'Adventure Level Reward'),
        ('manual_adjustment', 'Parent or Admin Adjustment'),
    ]

    child_profile = models.ForeignKey(ChildProfile, on_delete=models.CASCADE, related_name='coin_transactions')
    amount = models.IntegerField(help_text="Positive for addition, negative for deduction")
    transaction_type = models.CharField(max_length=50, choices=TRANSACTION_TYPES, default='lesson_reward')
    description = models.CharField(max_length=255, blank=True)
    # Device that reported a synced spend ('' for server-side and pre-device-tracking rows).
    device_id = models.CharField(max_length=64, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.child_profile}: {self.amount:+d} coins ({self.transaction_type})"


class DailyStreak(models.Model):
    child_profile = models.OneToOneField(ChildProfile, on_delete=models.CASCADE, related_name='streak')
    current_streak = models.PositiveIntegerField(default=0)
    longest_streak = models.PositiveIntegerField(default=0)
    last_active_date = models.DateField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.child_profile.nickname}: {self.current_streak} days streak"


class LuckySpinHistory(models.Model):
    child_profile = models.ForeignKey(ChildProfile, on_delete=models.CASCADE, related_name='spin_history')
    prize_type = models.CharField(max_length=50, default='coins')
    prize_value = models.PositiveIntegerField(default=0)
    spun_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-spun_at']

    def __str__(self):
        return f"{self.child_profile}: Won {self.prize_value} {self.prize_type}"


class DeviceCoinCounter(models.Model):
    """
    Lifetime coin counters of one device for one child, as acknowledged by the server.

    Each device reports only its own lifetime `spent_total` and `earned_total`; the server applies
    the growth of each counter exactly once. Offline purchases and earnings on several devices are
    therefore summed instead of one device's balance overwriting another's. `earned_total` only
    advances by what the earning allowance granted, so a capped remainder is credited later.
    """
    child_profile = models.ForeignKey(ChildProfile, on_delete=models.CASCADE, related_name='device_coin_counters')
    device_id = models.CharField(max_length=64)
    spent_total = models.PositiveIntegerField(default=0)
    earned_total = models.PositiveIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('child_profile', 'device_id')

    def __str__(self):
        return f"{self.child_profile} @ {self.device_id}: +{self.earned_total} / -{self.spent_total}"
