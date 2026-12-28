import json
import re
import secrets
import threading
from datetime import date, datetime, time, timedelta
from functools import lru_cache
from pathlib import Path
from zoneinfo import ZoneInfo

from django.conf import settings
from django.db import transaction
from django.db.models import Count, DateField, Exists, F, Max, OuterRef, Q, Sum
from django.db.models.functions import Cast
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from child_profiles.models import ChildProfile
from gamification.models import ChildWallet, CoinTransaction
from .models import DailyCompetitionAward, DailyGameAttempt, DailyGameStart, DailyLeaderboardProfile, DailyLeagueMember


IST = ZoneInfo('Asia/Kolkata')
EPOCH = date(1970, 1, 1)
AGES = ('2-4', '4-6', '6-8')
GAMES = ('count', 'picture', 'story', 'scale', 'riddle', 'map', 'festival')


def today_ist():
    return timezone.localdate(timezone.now(), IST)


_ROLLED_DAYS = {}
_ROLL_LOCK = threading.Lock()


def ensure_daily_roll():
    """Lazily rolls yesterday's winners and weekly leagues once per IST day (zero-cost cron fallback)."""
    today = today_ist()
    db_key = str(settings.DATABASES.get('default', {}).get('NAME', 'default'))
    if _ROLLED_DAYS.get(db_key) == today:
        return
    with _ROLL_LOCK:
        if _ROLLED_DAYS.get(db_key) == today:
            return
        close_daily_winners(today - timedelta(days=1))
        update_leagues(week_start(today))
        # Mark done only after both succeed so transient DB errors retry on the next call.
        _ROLLED_DAYS[db_key] = today


def week_start(day):
    return day - timedelta(days=day.weekday())


def close_of_day(day):
    return datetime.combine(day + timedelta(days=1), time.min, IST)


def owned_child(request, child_id, optional=False):
    if optional and not child_id:
        return None
    if not request.user.is_authenticated:
        raise ValidationError('Sign in to use a child profile.')
    if not str(child_id).isdigit() or len(str(child_id)) > 10:
        raise ValidationError('Invalid child profile.')
    return get_object_or_404(ChildProfile, pk=child_id, parent=request.user, is_active=True)


@lru_cache(maxsize=1)
def load_answer_bank(path, modified):
    return json.loads(path.read_text(encoding='utf-8'))


def daily_user_offset(child_id):
    return (int(child_id) * 17) % 2520


def daily_answers(day, age, variant=0):
    path = Path(__file__).with_name('daily_answers.json')
    content = load_answer_bank(path, path.stat().st_mtime_ns)
    rows = content['bank'][age]
    base_index = ((day - EPOCH).days - content['startDay']) % len(rows)
    golden = rows[base_index][0]
    offset = int(variant) % len(rows)
    return golden, rows[(base_index + offset) % len(rows)][1]


def age_for_child(child):
    return child.age_group if child.age_group in AGES else '2-4'


def scores(correct, hints, retry, time_ms, age, golden):
    if not correct:
        return 0, 10
    stars = (1 if retry else 3 - hints) * (2 if golden else 1)
    if age == '6-8' and time_ms < 20_000:
        stars += 1
    speed = max(0, 20 - time_ms * 20 // 30_000) if age == '6-8' else 20
    points = (60 + (2 - hints) * 10 + speed) * (2 if golden else 1)
    return stars, points


def eligible_attempts(include_all_time=False):
    qs = DailyGameAttempt.objects.filter(
        flagged=False, child__is_active=True, child__daily_leaderboard__opted_in=True,
    )
    if not include_all_time:
        qs = qs.filter(day__gte=today_ist() - timedelta(days=35))
    return qs


def compute_percentile(place, total):
    if not place or not total or place <= 1 or total <= 1:
        return 1
    return max(1, min(99, ((place - 1) * 100) // total + 1))


def weekly_rows(attempts, start):
    previous = DailyGameAttempt.objects.filter(
        child_id=OuterRef('child_id'), age_group=OuterRef('age_group'), flagged=False,
        day=OuterRef('previous_day'),
    )
    return (
        attempts.filter(day__range=(start, start + timedelta(days=6)))
        .annotate(previous_day=Cast(F('day') - timedelta(days=1), DateField()))
        .annotate(continuing=Exists(previous))
        .values(
            'child_id',
            'child__nickname',
            'child__daily_leaderboard__alias',
            'child__daily_leaderboard__country',
            'child__daily_leaderboard__state',
        )
        .annotate(points=Sum('points') + 10 * Count('day', distinct=True, filter=Q(continuing=True)),
                  correct=Count('id', filter=Q(correct=True)), hints=Sum('hints'), reached=Max('played_at'))
        .order_by('-points', '-correct', 'hints', 'reached', 'child_id')
    )


def all_time_rows(attempts):
    return (
        attempts
        .values(
            'child_id',
            'child__nickname',
            'child__daily_leaderboard__alias',
            'child__daily_leaderboard__country',
            'child__daily_leaderboard__state',
        )
        .annotate(
            points=Sum('points'),
            correct=Count('id', filter=Q(correct=True)),
            hints=Sum('hints'),
            reached=Max('played_at'),
        )
        .order_by('-points', '-correct', 'hints', 'reached', 'child_id')
    )


@transaction.atomic
def update_leagues(start):
    profiles = list(DailyLeaderboardProfile.objects.select_for_update().filter(
        opted_in=True, child__is_active=True,
    ).select_related('child').order_by('child_id'))
    existing = {row.child_id: row for row in DailyLeagueMember.objects.filter(week=start)}
    occupancy = {}
    for row in existing.values():
        key = (row.age_group, row.level, row.group)
        occupancy[key] = occupancy.get(key, 0) + 1
    previous_week = start - timedelta(days=7)
    previous = {row.child_id: row for row in DailyLeagueMember.objects.filter(week=previous_week)}
    rankings = {}
    for profile in profiles:
        if profile.child_id in existing:
            continue
        age = age_for_child(profile.child)
        prior = previous.get(profile.child_id)
        level = prior.level if prior and prior.age_group == age else 0
        if prior and prior.age_group == age:
            key = (prior.age_group, prior.level, prior.group)
            if key not in rankings:
                cohort = DailyLeagueMember.objects.filter(
                    week=previous_week, age_group=key[0], level=key[1], group=key[2],
                ).values('child_id')
                rankings[key] = list(weekly_rows(eligible_attempts().filter(child_id__in=cohort), previous_week)
                                     .values_list('child_id', flat=True))
            ranked = rankings[key]
            if ranked and ranked[0] == profile.child_id:
                DailyCompetitionAward.objects.get_or_create(
                    child=profile.child, key=f'league-trophy:{previous_week}',
                    defaults={'kind': 'league_trophy', 'day': previous_week, 'level': prior.level},
                )
            if profile.child_id in ranked[:5]:
                level = min(5, level + 1)
            elif age != '2-4' and len(ranked) > 5 and profile.child_id in ranked[max(5, len(ranked) - 5):]:
                level = max(0, level - 1)
        group = 0
        while occupancy.get((age, level, group), 0) >= 30:
            group += 1
        DailyLeagueMember.objects.create(child=profile.child, week=start, age_group=age, level=level, group=group)
        if prior and prior.age_group == age and level > prior.level:
            DailyCompetitionAward.objects.get_or_create(
                child=profile.child, key=f'league-badge:{start}',
                defaults={'kind': 'league_badge', 'day': start, 'level': level},
            )
            wallet, _ = ChildWallet.objects.select_for_update().get_or_create(child_profile=profile.child)
            unlocks = dict(wallet.shop_unlocks or {})
            stickers = set(unlocks.get('stickers') or [])
            stickers.add(f'daily-league-{level}')
            unlocks['stickers'] = sorted(stickers)
            ChildWallet.objects.filter(pk=wallet.pk).update(
                total_coins=F('total_coins') + 50, shop_unlocks=unlocks, updated_at=timezone.now(),
            )
            CoinTransaction.objects.create(
                child_profile=profile.child, amount=50, transaction_type='daily_streak',
                description=f'Daily league promotion on {start.isoformat()}',
            )
        occupancy[(age, level, group)] = occupancy.get((age, level, group), 0) + 1


class DailyConsentView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        child = owned_child(request, request.query_params.get('child'))
        profile = DailyLeaderboardProfile.objects.filter(child=child).first()
        return Response({'opted_in': bool(profile and profile.opted_in)})

    def post(self, request):
        child = owned_child(request, request.data.get('child'))
        opted_in = request.data.get('opted_in')
        if not isinstance(opted_in, bool):
            raise ValidationError('Choose whether to join the board.')
        country = str(request.data.get('country', '')).upper()
        state = str(request.data.get('state', '')).upper()
        if country and not re.fullmatch('[A-Z]{2}', country):
            raise ValidationError('Invalid country.')
        if state and (not country or not re.fullmatch(country + '-[A-Z0-9]{1,4}', state)):
            raise ValidationError('Invalid region.')
        profile, _ = DailyLeaderboardProfile.objects.get_or_create(
            child=child, defaults={'alias': secrets.token_hex(8)},
        )
        profile.opted_in = opted_in
        profile.consented_at = timezone.now() if opted_in else None
        profile.country = country if opted_in else ''
        profile.state = state if opted_in else ''
        profile.save(update_fields=['opted_in', 'consented_at', 'country', 'state'])
        return Response({'opted_in': profile.opted_in})


START_GRACE_MS = 3_000
READING_MS = 12_000
MAX_LIVE_MS = 10 * 60_000


def server_checked_time(child, game, day, age, client_ms):
    """Return the play time to score, and whether it can be trusted for ranking.

    The phone's own time can only be shortened by up to a few seconds of network delay
    compared with what the server saw. Games with no recorded start, or sent much later
    (offline play), still earn stars but stay off the boards.
    """
    start = DailyGameStart.objects.filter(child=child, game=game, day=day).first()
    if start is None:
        return client_ms, False
    elapsed = int((timezone.now() - start.started_at).total_seconds() * 1000)
    if elapsed > MAX_LIVE_MS:
        return client_ms, False
    reading = READING_MS if age == '6-8' else 0
    floor = max(0, elapsed - START_GRACE_MS - reading)
    return max(client_ms, floor), True


class DailyStartView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        data = request.data
        child = owned_child(request, data.get('child'))
        try:
            day = EPOCH + timedelta(days=int(data.get('day', -1)))
        except (TypeError, ValueError, OverflowError):
            raise ValidationError('Invalid day.')
        if day != today_ist() or data.get('game') not in GAMES:
            raise ValidationError('Invalid game start.')
        DailyGameStart.objects.get_or_create(child=child, game=data['game'], day=day)
        return Response({'ok': True})


class DailyAttemptView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        child = owned_child(request, request.query_params.get('child'))
        today = today_ist()
        results = {}
        for day, game, stars in DailyGameAttempt.objects.filter(
            child=child, day__gte=today - timedelta(days=35),
        ).values_list('day', 'game', 'stars'):
            results.setdefault((day - EPOCH).days, {})[game] = stars
        return Response({'results': results})

    def post(self, request):
        data = request.data
        child = owned_child(request, data.get('child'))
        now = today_ist()
        try:
            day = EPOCH + timedelta(days=int(data.get('day', -1)))
        except (TypeError, ValueError, OverflowError):
            raise ValidationError('Invalid day.')
        # Today only, plus yesterday so a game played offline just before midnight can still sync.
        if not now - timedelta(days=1) <= day <= now:
            raise ValidationError('This game day has closed.')
        game = data.get('game')
        answer = data.get('answer')
        hints = data.get('hints')
        retry = data.get('retry')
        time_ms = data.get('time_ms')
        if (game not in GAMES or not isinstance(answer, str)
                or not re.fullmatch(r'(?:[0-9]{1,2}(?:,[0-9]{1,2}){0,3})?', answer)
                or type(hints) is not int or not 0 <= hints <= 2 or type(retry) is not bool
                or type(time_ms) is not int or not 0 <= time_ms <= 86_400_000):
            raise ValidationError('Invalid game attempt.')
        age = age_for_child(child)
        variant_raw = data.get('variant', None)
        if variant_raw is None:
            # Backwards compatible with older APK builds that do not send per-user variant.
            variant = 0
        else:
            if type(variant_raw) is not int or variant_raw != daily_user_offset(child.id):
                raise ValidationError('Invalid question variant.')
            variant = variant_raw
        golden, answers = daily_answers(day, age, variant=variant)
        if game not in answers:
            raise ValidationError('This game is unavailable for this age group.')
        # A slow answer only loses the speed bonus; it is never marked wrong.
        correct = answer == answers[game]
        time_ms, trusted = server_checked_time(child, game, day, age, time_ms)
        stars, points = scores(correct, hints, retry, time_ms, age, game == golden)
        attempt, created = DailyGameAttempt.objects.get_or_create(
            child=child, game=game, day=day,
            defaults=dict(age_group=age, answer=answer, hints=hints, time_ms=time_ms, correct=correct,
                          stars=stars, points=points, flagged=time_ms < 1000 or not trusted),
        )
        if created and attempt.stars > 0:
            wallet, _ = ChildWallet.objects.get_or_create(child_profile=child)
            ChildWallet.objects.filter(pk=wallet.pk).update(total_stars=F('total_stars') + attempt.stars)
        return Response({'stars': attempt.stars, 'points': attempt.points, 'created': created})


class DailyBoardView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        params = request.query_params
        child = owned_child(request, params.get('child'), optional=True)
        requested_age = params.get('age')
        tab = params.get('tab', 'world')
        period = params.get('period', 'today')
        if tab == 'league':
            age = age_for_child(child) if child else (requested_age if requested_age in AGES else '2-4')
        elif requested_age == 'all':
            age = 'all'
        elif requested_age in AGES:
            age = requested_age
        elif child:
            age = age_for_child(child)
        else:
            age = requested_age or '2-4'
        game = params.get('game')
        if age not in (*AGES, 'all') or tab not in ('world', 'country', 'state', 'league') or period not in ('today', 'yesterday', 'week', 'all_time'):
            raise ValidationError('Invalid leaderboard filters.')
        if game and game not in GAMES:
            raise ValidationError('Invalid game.')
        country_param = str(params.get('country', '') or '').strip().upper()
        state_param = str(params.get('state', '') or '').strip().upper()
        if country_param and not re.fullmatch('[A-Z]{2}', country_param):
            raise ValidationError('Invalid country filter.')
        if state_param and not re.fullmatch('[A-Z]{2}-[A-Z0-9]{1,4}', state_param):
            raise ValidationError('Invalid state filter.')
        try:
            page = max(1, int(params.get('page', 1)))
        except (TypeError, ValueError):
            page = 1
        try:
            page_size = max(1, min(50, int(params.get('page_size', 50))))
        except (TypeError, ValueError):
            page_size = 50
        today = today_ist()
        start = week_start(today)
        base_attempts = eligible_attempts(include_all_time=(period == 'all_time'))
        if age != 'all':
            base_attempts = base_attempts.filter(age_group=age)
        attempts = base_attempts
        profile = DailyLeaderboardProfile.objects.filter(child=child).first() if child else None
        membership = None
        selected_country = country_param or (getattr(profile, 'country', '') if profile else '')
        selected_state = state_param or (getattr(profile, 'state', '') if profile else '')
        if tab == 'country':
            attempts = attempts.filter(child__daily_leaderboard__country=selected_country) if selected_country else attempts.none()
        elif tab == 'state':
            attempts = attempts.filter(child__daily_leaderboard__state=selected_state) if selected_state else attempts.none()
        elif tab == 'world' and country_param:
            attempts = attempts.filter(child__daily_leaderboard__country=country_param)
        if tab == 'league':
            if profile and profile.opted_in:
                membership = DailyLeagueMember.objects.filter(week=start, child=child).first()
                if membership is None:
                    update_leagues(start)
                    membership = DailyLeagueMember.objects.filter(week=start, child=child).first()
            preview_level = membership.level if membership else 0
            preview_group = membership.group if membership else 0
            cohort = DailyLeagueMember.objects.filter(
                week=start, age_group=age, level=preview_level, group=preview_group,
            ).values('child_id')
            attempts = attempts.filter(child_id__in=cohort)
            period = 'week'
        if game:
            attempts = attempts.filter(game=game)
        timed = bool(game and period in ('today', 'yesterday'))
        day = today if period == 'today' else today - timedelta(days=1)

        def build_ranked(qs):
            if period == 'all_time':
                return all_time_rows(qs)
            if period == 'week':
                return weekly_rows(qs, start)
            filtered = qs.filter(day=day, played_at__lt=close_of_day(day))
            if timed:
                return filtered.values(
                    'child_id', 'child__nickname', 'child__daily_leaderboard__alias', 'child__daily_leaderboard__country',
                    'child__daily_leaderboard__state', 'points', 'time_ms', 'hints', 'correct',
                ).order_by('-points', 'time_ms', 'played_at', 'child_id')
            return weekly_rows(filtered, week_start(day))

        ranked = build_ranked(attempts)
        offset = (page - 1) * page_size
        all_rows = list(ranked[:500]) if offset + page_size <= 500 else None
        if all_rows is not None and len(all_rows) < 500:
            total_players = len(all_rows)
            rows = all_rows[offset:offset + page_size]
        else:
            total_players = ranked.count()
            rows = list(ranked[offset:offset + page_size])
        total_pages = max(1, (total_players + page_size - 1) // page_size) if total_players else 1
        has_more = offset + len(rows) < total_players

        prev_rank_map = {}
        if period in ('week', 'all_time') and total_players > 0:
            prev_qs = attempts.filter(day__lt=today)
            if period == 'week' and today > start:
                prev_ranked = weekly_rows(prev_qs, start)
            elif period == 'all_time':
                prev_ranked = all_time_rows(prev_qs)
            else:
                prev_ranked = None
            if prev_ranked is not None:
                for p_rank, cid in enumerate(prev_ranked.values_list('child_id', flat=True), start=1):
                    prev_rank_map[cid] = p_rank

        my_place = None
        would_place = None
        my_points = None
        my_time_ms = None
        my_hints = None
        my_entry = None
        next_rank_gap = None
        country_place = None
        country_players = 0
        state_place = None
        state_players = 0
        if child and profile and profile.opted_in:
            scan_iter = enumerate(all_rows, start=1) if (all_rows is not None and len(all_rows) < 500) else enumerate(ranked.iterator(), start=1)
            prev_points = None
            for rank, row in scan_iter:
                if row['child_id'] == child.id:
                    my_place = rank
                    my_points = row['points']
                    my_time_ms = row.get('time_ms')
                    next_rank_gap = 0 if rank == 1 or prev_points is None else max(1, (prev_points - row['points']) + 1)
                    prev_r = prev_rank_map.get(child.id)
                    my_entry = {
                        'rank': rank,
                        'alias': row['child__daily_leaderboard__alias'],
                        'display_name': row.get('child__nickname') or '',
                        'country': row['child__daily_leaderboard__country'],
                        'state': row.get('child__daily_leaderboard__state', ''),
                        'points': row['points'],
                        'correct': int(row.get('correct') or 0),
                        'hints': int(row.get('hints') or 0),
                        'rank_delta': (prev_r - rank) if prev_r is not None else None,
                        **({'time_ms': row['time_ms']} if timed and age == '6-8' else {}),
                    }
                    break
                prev_points = row['points']
            active_country = selected_country or profile.country
            if active_country:
                if tab == 'world' and not country_param and all_rows is not None and len(all_rows) < 500:
                    c_rows = [r for r in all_rows if r.get('child__daily_leaderboard__country') == active_country]
                    country_players = len(c_rows)
                    for rank, r in enumerate(c_rows, start=1):
                        if r['child_id'] == child.id:
                            country_place = rank
                            break
                else:
                    c_ranked = build_ranked(
                        base_attempts.filter(child__daily_leaderboard__country=active_country)
                        if not game else base_attempts.filter(game=game, child__daily_leaderboard__country=active_country)
                    )
                    c_ids = list(c_ranked.values_list('child_id', flat=True))
                    country_players = len(c_ids)
                    if child.id in c_ids:
                        country_place = c_ids.index(child.id) + 1
            active_state = selected_state or profile.state
            if active_state:
                if tab == 'world' and not country_param and all_rows is not None and len(all_rows) < 500:
                    s_rows = [r for r in all_rows if r.get('child__daily_leaderboard__state') == active_state]
                    state_players = len(s_rows)
                    for rank, r in enumerate(s_rows, start=1):
                        if r['child_id'] == child.id:
                            state_place = rank
                            break
                else:
                    s_ranked = build_ranked(
                        base_attempts.filter(child__daily_leaderboard__state=active_state)
                        if not game else base_attempts.filter(game=game, child__daily_leaderboard__state=active_state)
                    )
                    s_ids = list(s_ranked.values_list('child_id', flat=True))
                    state_players = len(s_ids)
                    if child.id in s_ids:
                        state_place = s_ids.index(child.id) + 1
        own_attempt = None
        if child and timed:
            own_attempt = DailyGameAttempt.objects.filter(child=child, day=day, game=game).first()
            if own_attempt:
                my_points = own_attempt.points
                my_time_ms = own_attempt.time_ms
                my_hints = own_attempt.hints
                if (not profile or not profile.opted_in) and not own_attempt.flagged and tab == 'world':
                    day_attempts = attempts.filter(day=day, played_at__lt=close_of_day(day))
                    would_place = 1 + day_attempts.filter(
                        Q(points__gt=own_attempt.points)
                        | Q(points=own_attempt.points, time_ms__lt=own_attempt.time_ms)
                        | Q(points=own_attempt.points, time_ms=own_attempt.time_ms, played_at__lt=own_attempt.played_at)
                    ).count()
        if tab == 'world' and not country_param and not game and all_rows is not None and len(all_rows) < 500:
            c_map = {}
            s_map = {}
            for r in all_rows:
                c_code = r.get('child__daily_leaderboard__country') or ''
                s_code = r.get('child__daily_leaderboard__state') or ''
                if c_code:
                    c_map.setdefault(c_code, set()).add(r['child_id'])
                if s_code and (not selected_country or c_code == selected_country):
                    s_map.setdefault(s_code, set()).add(r['child_id'])
            country_counts = [
                {'country': code, 'players': len(cids)}
                for code, cids in sorted(c_map.items(), key=lambda kv: (-len(kv[1]), kv[0]))[:8]
            ]
            state_counts = [
                {'state': code, 'players': len(cids)}
                for code, cids in sorted(s_map.items(), key=lambda kv: (-len(kv[1]), kv[0]))[:8]
            ]
        else:
            if period == 'all_time':
                country_scope = base_attempts
            elif period == 'week':
                country_scope = base_attempts.filter(day__range=(start, start + timedelta(days=6)))
            else:
                country_scope = base_attempts.filter(day=day, played_at__lt=close_of_day(day))
            country_counts = [
                {'country': item['child__daily_leaderboard__country'], 'players': item['players']}
                for item in country_scope.exclude(child__daily_leaderboard__country='')
                .values('child__daily_leaderboard__country')
                .annotate(players=Count('child_id', distinct=True))
                .order_by('-players', 'child__daily_leaderboard__country')[:8]
            ]
            state_base = country_scope.exclude(child__daily_leaderboard__state='')
            if selected_country:
                state_base = state_base.filter(child__daily_leaderboard__country=selected_country)
            state_counts = [
                {'state': item['child__daily_leaderboard__state'], 'players': item['players']}
                for item in state_base.values('child__daily_leaderboard__state')
                .annotate(players=Count('child_id', distinct=True))
                .order_by('-players', 'child__daily_leaderboard__state')[:8]
            ]
        active_qs = eligible_attempts().filter(played_at__gte=timezone.now() - timedelta(minutes=30))
        if age != 'all':
            active_qs = active_qs.filter(age_group=age)
        active_now = active_qs.values('child_id').distinct().count()
        played_today = DailyGameAttempt.objects.filter(child=child, day=today).count() if child else 0
        demotion_start_rank = (
            max(6, total_players - 4)
            if tab == 'league' and age != '2-4' and total_players > 5
            else None
        )
        return Response({
            'entries': [
                {
                    'rank': i,
                    'alias': row['child__daily_leaderboard__alias'],
                    'display_name': row.get('child__nickname') or '',
                    'country': row['child__daily_leaderboard__country'],
                    'state': row.get('child__daily_leaderboard__state', ''),
                    'points': row['points'],
                    'correct': int(row.get('correct') or 0),
                    'hints': int(row.get('hints') or 0),
                    'rank_delta': (
                        (prev_rank_map[row['child_id']] - i)
                        if row['child_id'] in prev_rank_map
                        else None
                    ),
                    **({'time_ms': row['time_ms']} if timed and age == '6-8' else {}),
                }
                for i, row in enumerate(rows, offset + 1)
            ],
            'my_place': my_place,
            'my_points': my_points,
            'my_time_ms': my_time_ms,
            'my_hints': my_hints,
            'my_entry': my_entry,
            'would_place': would_place,
            'next_rank_gap': next_rank_gap,
            'percentile': compute_percentile(my_place, total_players) if my_place and total_players else None,
            'players': total_players,
            'page': page,
            'page_size': page_size,
            'total_pages': total_pages,
            'has_more': has_more,
            'active_now': active_now,
            'level': membership.level if membership else None,
            'days_left': 7 - today.weekday(),
            'promo_spots': 5,
            'demotion_start_rank': demotion_start_rank,
            'played_today': played_today,
            'selected_country': selected_country,
            'selected_state': selected_state,
            'country_place': country_place,
            'country_players': country_players,
            'state_place': state_place,
            'state_players': state_players,
            'country_counts': country_counts,
            'state_counts': state_counts,
        })


class DailyFamilyView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        today = today_ist()
        children = ChildProfile.objects.filter(parent=request.user, is_active=True)
        stars = dict(DailyGameAttempt.objects.filter(child__in=children, day__range=(week_start(today), today))
                     .values('child_id').annotate(total=Sum('stars')).values_list('child_id', 'total'))
        return Response({'children': [
            {'id': child.id, 'nickname': child.nickname, 'stars': stars.get(child.id, 0)} for child in children
        ]})


class DailyWinnersView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        child = owned_child(request, request.query_params.get('child'), optional=True)
        age = age_for_child(child) if child else request.query_params.get('age', '2-4')
        period = request.query_params.get('period', 'today')
        if age not in AGES or period not in ('today', 'yesterday'):
            raise ValidationError('Invalid winners filters.')
        if period == 'yesterday':
            ensure_daily_roll()
        day = today_ist() - timedelta(days=period == 'yesterday')
        golden, answers = daily_answers(day, age)
        attempts = eligible_attempts().filter(age_group=age, day=day, played_at__lt=close_of_day(day))
        own_by_game = {}
        if child:
            for att in DailyGameAttempt.objects.filter(child=child, day=day):
                own_by_game[att.game] = att
        all_win_rows = list(
            attempts.filter(game__in=list(answers.keys()))
            .order_by('game', '-points', 'time_ms', 'played_at', 'child_id')
            .values(
                'game', 'child_id', 'child__nickname', 'points', 'time_ms', 'stars', 'hints', 'correct',
                'child__daily_leaderboard__alias', 'child__daily_leaderboard__country',
            )
        )
        winner_by_game = {}
        count_by_game = {}
        for r in all_win_rows:
            g = r['game']
            count_by_game[g] = count_by_game.get(g, 0) + 1
            if g not in winner_by_game:
                winner_by_game[g] = r
        winners = []
        for game in answers:
            row = winner_by_game.get(game)
            my_att = own_by_game.get(game)
            winners.append({
                'game': game,
                'golden': game == golden,
                'question_count': 1,
                'players': count_by_game.get(game, 0),
                'is_mine': bool(child and row and row['child_id'] == child.id),
                'status': 'completed' if my_att else 'play',
                'my_attempt': {
                    'points': my_att.points,
                    'stars': my_att.stars,
                    'coins': my_att.stars * 5,
                    'time_ms': my_att.time_ms,
                    'hints': my_att.hints,
                    'correct': my_att.correct,
                    'played_at': my_att.played_at.isoformat(),
                } if my_att else None,
                'winner': {
                    'alias': row['child__daily_leaderboard__alias'],
                    'display_name': row.get('child__nickname') or '',
                    'country': row['child__daily_leaderboard__country'],
                    'points': row['points'],
                    'stars': row['stars'],
                    'hints': row['hints'],
                    'correct': row['correct'],
                    'duration_ms': row['time_ms'],
                    'time_ms': row['time_ms'] if age == '6-8' else None,
                } if row else None,
            })
        return Response({'winners': winners, 'day': (day - EPOCH).days})


def close_daily_winners(day):
    if day >= today_ist():
        return
    attempts = (
        eligible_attempts()
        .select_related('child')
        .filter(day=day, played_at__lt=close_of_day(day), age_group__in=AGES, game__in=GAMES)
        .order_by('age_group', 'game', '-points', 'time_ms', 'played_at', 'child_id')
    )
    winners_by_slot = {}
    for att in attempts:
        slot = (att.age_group, att.game)
        if slot not in winners_by_slot:
            winners_by_slot[slot] = att
    if not winners_by_slot:
        return
    existing_keys = set(
        DailyCompetitionAward.objects.filter(kind='trophy', day=day).values_list('key', flat=True)
    )
    for (age, game), winner in winners_by_slot.items():
        trophy_key = f'trophy:{day}:{age}:{game}'
        if trophy_key in existing_keys:
            continue
        # The public board respects current opt-in, while an earned private trophy remains earned.
        # Serialize milestone counting with other award writes for this child.
        with transaction.atomic():
            ChildProfile.objects.select_for_update().get(pk=winner.child_id)
            _, created = DailyCompetitionAward.objects.get_or_create(
                kind='trophy', key=trophy_key,
                defaults={'child': winner.child, 'day': day, 'game': game, 'points': winner.points},
            )
            if not created:
                continue
            total = DailyCompetitionAward.objects.filter(child=winner.child, kind='trophy').count()
            for milestone in (5, 10, 25):
                if total >= milestone:
                    DailyCompetitionAward.objects.get_or_create(
                        child=winner.child, key=f'wins:{milestone}',
                        defaults={'kind': 'win_badge', 'day': day, 'points': milestone},
                    )


class DailyTrophiesView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        child = owned_child(request, request.query_params.get('child'))
        today = today_ist()
        ensure_daily_roll()
        window_start = today - timedelta(days=30)
        candidates = eligible_attempts().filter(day__gte=window_start, day__lt=today)
        # Compare against the public winner at closing time, excluding later uploads.
        trophies = [{
            'day': (award.day - EPOCH).days, 'game': award.game, 'points': award.points,
        } for award in DailyCompetitionAward.objects.filter(child=child, kind='trophy', day__gte=window_start)]
        saved = {(item['day'], item['game']) for item in trophies}
        child_attempts = [
            att for att in candidates.filter(child=child).order_by('-day', 'game')
            if att.played_at < close_of_day(att.day) and ((att.day - EPOCH).days, att.game) not in saved
        ]
        if child_attempts:
            slots = {(att.day, att.game, att.age_group) for att in child_attempts}
            days = {d for d, _, _ in slots}
            games = {g for _, g, _ in slots}
            ages = {a for _, _, a in slots}
            winner_pk_by_slot = {}
            for att_pk, att_day, att_game, att_age, att_played_at in candidates.filter(
                day__in=days, game__in=games, age_group__in=ages,
            ).order_by('day', 'game', 'age_group', '-points', 'time_ms', 'played_at', 'child_id').values_list(
                'pk', 'day', 'game', 'age_group', 'played_at'
            ):
                slot = (att_day, att_game, att_age)
                if slot in slots and slot not in winner_pk_by_slot and att_played_at < close_of_day(att_day):
                    winner_pk_by_slot[slot] = att_pk
            for attempt in child_attempts:
                if winner_pk_by_slot.get((attempt.day, attempt.game, attempt.age_group)) == attempt.pk:
                    trophies.append({'day': (attempt.day - EPOCH).days, 'game': attempt.game, 'points': attempt.points})
        trophies.sort(key=lambda trophy: (-trophy['day'], trophy['game']))
        extra = DailyCompetitionAward.objects.filter(child=child).exclude(kind='trophy').order_by('-day', 'id')
        history = [
            {
                'day': (att.day - EPOCH).days,
                'game': att.game,
                'points': att.points,
                'stars': att.stars,
                'coins': att.stars * 5,
                'time_ms': att.time_ms,
                'hints': att.hints,
                'correct': att.correct,
                'played_at': att.played_at.isoformat(),
            }
            for att in DailyGameAttempt.objects.filter(
                child=child, day__gte=today - timedelta(days=30),
            ).order_by('-day', '-played_at')[:60]
        ]
        return Response({
            'trophies': trophies,
            'awards': [
                {'kind': item.kind, 'day': (item.day - EPOCH).days, 'points': item.points, 'level': item.level}
                for item in extra
            ],
            'history': history,
        })
