from datetime import timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone
from progress.models import GameResult


class Command(BaseCommand):
    help = 'Archive/delete GameResult rows older than N days (default: 180 days / 6 months).'

    def add_arguments(self, parser):
        parser.add_argument('--days', type=int, default=180, help='Retention window in days (default: 180)')
        parser.add_argument('--dry-run', action='store_true', help='Preview count without deleting rows')

    def handle(self, *args, **options):
        days = max(30, int(options['days']))
        cutoff = timezone.now() - timedelta(days=days)
        qs = GameResult.objects.filter(played_at__lt=cutoff)
        count = qs.count()
        if options['dry_run']:
            self.stdout.write(self.style.NOTICE(f'[DRY RUN] Would delete {count} GameResult rows older than {days} days.'))
            return
        deleted, _ = qs.delete()
        self.stdout.write(self.style.SUCCESS(f'Deleted {deleted} GameResult rows older than {days} days.'))

