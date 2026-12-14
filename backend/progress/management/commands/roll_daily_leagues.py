from datetime import timedelta

from django.core.management.base import BaseCommand
from progress.daily_games import close_daily_winners, today_ist, update_leagues, week_start


class Command(BaseCommand):
    help = 'Assign opted-in children to their current IST weekly daily-game leagues.'

    def handle(self, *args, **options):
        today = today_ist()
        close_daily_winners(today - timedelta(days=1))
        start = week_start(today)
        update_leagues(start)
        self.stdout.write(self.style.SUCCESS(f'Daily leagues assigned for {start}.'))
