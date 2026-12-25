from datetime import timedelta
import hashlib
import random

from django.contrib.auth.hashers import make_password
from django.contrib.auth.models import User
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from child_profiles.models import ChildProfile
from progress.daily_games import AGES, close_of_day, daily_answers, scores, today_ist, week_start
from progress.models import DailyGameAttempt, DailyLeaderboardProfile, DailyLeagueMember

DEMO_PREFIX = 'demo_daily_'

DEMO_PROFILES = [
    ('in_guj_1', 'Demo Star 1', 'IN', 'IN-GJ'),
    ('in_guj_2', 'Demo Star 2', 'IN', 'IN-GJ'),
    ('in_guj_3', 'Demo Star 3', 'IN', 'IN-GJ'),
    ('in_mh_1', 'Demo Star 4', 'IN', 'IN-MH'),
    ('in_dl_1', 'Demo Star 5', 'IN', 'IN-DL'),
    ('us_1', 'Demo Star 6', 'US', 'US-CA'),
    ('us_2', 'Demo Star 7', 'US', 'US-TX'),
    ('gb_1', 'Demo Star 8', 'GB', 'GB-LND'),
    ('ca_1', 'Demo Star 9', 'CA', 'CA-ON'),
    ('au_1', 'Demo Star 10', 'AU', 'AU-NSW'),
]


def deterministic_alias(seed_key):
    return hashlib.sha256(seed_key.encode('utf-8')).hexdigest()[:16]


class Command(BaseCommand):
    help = 'Seed (or clear) synthetic demo leaderboard players and attempts for Daily Games.'

    def add_arguments(self, parser):
        parser.add_argument('--clear', action='store_true', help='Remove all synthetic demo daily players.')
        parser.add_argument('--refresh', action='store_true', help='Replace existing demo attempts with fresh scores.')
        parser.add_argument('--allow-production', action='store_true',
                            help='Required to add demo players when DEBUG is off (live server).')

    def _clear_demo_data(self):
        demo_users = User.objects.filter(username__startswith=DEMO_PREFIX)
        demo_children = ChildProfile.objects.filter(parent__in=demo_users)
        a_count, _ = DailyGameAttempt.objects.filter(child__in=demo_children).delete()
        l_count, _ = DailyLeagueMember.objects.filter(child__in=demo_children).delete()
        p_count, _ = DailyLeaderboardProfile.objects.filter(child__in=demo_children).delete()
        # Delete ChildProfile & User safely even on DBs missing optional cascade tables.
        try:
            with transaction.atomic():
                demo_children.delete()
                demo_users.delete()
        except Exception:
            pass
        return a_count + l_count + p_count

    @transaction.atomic
    def handle(self, *args, **options):
        if not options['clear'] and not settings.DEBUG and not options['allow_production']:
            raise CommandError('Demo players would appear on the live boards. '
                               'Run this on a test server, or pass --allow-production on purpose.')
        if options['clear']:
            deleted = self._clear_demo_data()
            self.stdout.write(self.style.SUCCESS(f'Removed demo daily data ({deleted} daily records).'))
            return
        if options['refresh']:
            self._clear_demo_data()

        today = today_ist()
        start = week_start(today)
        yesterday = today - timedelta(days=1)
        target_days = sorted({d for d in (today, yesterday, start) if d <= today})
        rng = random.Random(20261214)
        now = timezone.now()
        unusable = make_password(None)

        user_specs = []
        for age in AGES:
            for idx, (slug, nickname, country, state) in enumerate(DEMO_PROFILES):
                user_specs.append((age, idx, slug, f'{DEMO_PREFIX}{age}_{slug}', f'{nickname} ({age})', country, state))

        User.objects.bulk_create(
            [User(username=username, password=unusable) for _, _, _, username, _, _, _ in user_specs],
            ignore_conflicts=True,
        )
        users_by_name = dict(
            User.objects.filter(username__in=[item[3] for item in user_specs]).values_list('username', 'id')
        )

        existing_children = {
            c.parent_id: c
            for c in ChildProfile.objects.filter(parent_id__in=users_by_name.values())
        }
        new_children = [
            ChildProfile(parent_id=users_by_name[username], nickname=nickname, age_group=age, is_active=True)
            for age, _, _, username, nickname, _, _ in user_specs
            if users_by_name[username] not in existing_children
        ]
        if new_children:
            ChildProfile.objects.bulk_create(new_children)
        children_by_parent = {
            c.parent_id: c
            for c in ChildProfile.objects.filter(parent_id__in=users_by_name.values())
        }

        lb_rows = []
        league_rows = []
        attempt_rows = []
        demo_child_ids = []
        for age, idx, slug, username, _, country, state in user_specs:
            child = children_by_parent[users_by_name[username]]
            demo_child_ids.append(child.id)
            lb_rows.append(DailyLeaderboardProfile(
                child=child,
                alias=deterministic_alias(f'alias:{age}:{slug}'),
                opted_in=True,
                consented_at=now,
                country=country,
                state=state,
            ))
            league_rows.append(DailyLeagueMember(week=start, child=child, age_group=age, level=0, group=0))

            for day in target_days:
                golden, answers = daily_answers(day, age)
                for game_idx, (game, answer_key) in enumerate(answers.items()):
                    if day == today and idx >= 7 and (game_idx + idx) % 2 == 0:
                        continue
                    # Rotate top speeds and hint counts across players so different children win different games.
                    game_turn = (idx + game_idx) % len(DEMO_PROFILES)
                    hints = 0 if game_turn < 3 else (1 if game_turn < 7 else 2)
                    retry = idx >= 8 and game_idx % 2 == 1
                    time_ms = 4100 + game_turn * 980 + rng.randint(120, 780)
                    star_count, pts = scores(True, hints, retry, time_ms, age, game == golden)
                    attempt_rows.append(DailyGameAttempt(
                        child=child,
                        game=game,
                        day=day,
                        age_group=age,
                        answer=answer_key,
                        hints=hints,
                        time_ms=time_ms,
                        correct=True,
                        stars=star_count,
                        points=pts,
                        flagged=False,
                    ))

        created_profiles = len(DailyLeaderboardProfile.objects.bulk_create(lb_rows, ignore_conflicts=True))
        DailyLeagueMember.objects.bulk_create(league_rows, ignore_conflicts=True)
        created_attempts = len(DailyGameAttempt.objects.bulk_create(attempt_rows, ignore_conflicts=True))

        # Backdate non-today attempts before close_of_day so Yesterday's Winners & cutoff filters include them.
        for day in target_days:
            if day < today:
                DailyGameAttempt.objects.filter(child_id__in=demo_child_ids, day=day).update(
                    played_at=close_of_day(day) - timedelta(hours=2)
                )

        self.stdout.write(
            self.style.SUCCESS(
                f'Demo daily data ready: +{created_profiles} leaderboard profiles, +{created_attempts} game attempts across {", ".join(AGES)}.'
            )
        )
