import json
import re
import secrets
from datetime import date, datetime, time, timedelta
from functools import lru_cache
from pathlib import Path
from zoneinfo import ZoneInfo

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
from .models import DailyCompetitionAward, DailyGameAttempt, DailyLeaderboardProfile, DailyLeagueMember


IST = ZoneInfo('Asia/Kolkata')
EPOCH = date(1970, 1, 1)
AGES = ('2-4', '4-6', '6-8')
GAMES = ('count', 'picture', 'story', 'scale', 'riddle', 'map', 'festival')


def today_ist():
    return timezone.localdate(timezone.now(), IST)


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


def daily_answers(day, age):
    path = Path(__file__).with_name('daily_answers.json')
    content = load_answer_bank(path, path.stat().st_mtime_ns)
    rows = content['bank'][age]
    index = ((day - EPOCH).days - content['startDay']) % len(rows)
    return rows[index]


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


def eligible_attempts():
    return DailyGameAttempt.objects.filter(
        flagged=False, child__is_active=True, child__daily_leaderboard__opted_in=True,
        day__gte=today_ist() - timedelta(days=35),
    )


def weekly_rows(attempts, start):
    previous = DailyGameAttempt.objects.filter(
        child_id=OuterRef('child_id'), age_group=OuterRef('age_group'), flagged=False,
        day=OuterRef('previous_day'),
    )
    return (
        attempts.filter(day__range=(start, start + timedelta(days=6)))
        .annotate(previous_day=Cast(F('day') - timedelta(days=1), DateField()))
        .annotate(continuing=Exists(previous))
        .values('child_id', 'child__daily_leaderboard__alias', 'child__daily_leaderboard__country')
        .annotate(points=Sum('points') + 10 * Count('day', distinct=True, filter=Q(continuing=True)),
                  correct=Count('id', filter=Q(correct=True)), hints=Sum('hints'), reached=Max('played_at'))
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
        if not week_start(now) <= day <= now:
            raise ValidationError('This game week has closed.')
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
        golden, answers = daily_answers(day, age)
        if game not in answers:
            raise ValidationError('This game is unavailable for this age group.')
        correct = answer == answers[game] and (age != '6-8' or time_ms < 60_000)
        stars, points = scores(correct, hints, retry, time_ms, age, game == golden)
        attempt, created = DailyGameAttempt.objects.get_or_create(
            child=child, game=game, day=day,
            defaults=dict(age_group=age, answer=answer, hints=hints, time_ms=time_ms, correct=correct,
                          stars=stars, points=points, flagged=time_ms < 1000),
        )
        return Response({'stars': attempt.stars, 'points': attempt.points, 'created': created})


class DailyBoardView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        params = request.query_params
        child = owned_child(request, params.get('child'), optional=True)
        age = age_for_child(child) if child else params.get('age', '2-4')
        game = params.get('game')
        tab = params.get('tab', 'world')
        period = params.get('period', 'today')
        if age not in AGES or tab not in ('world', 'country', 'state', 'league') or period not in ('today', 'yesterday', 'week'):
            raise ValidationError('Invalid leaderboard filters.')
        if game and game not in GAMES:
            raise ValidationError('Invalid game.')
        today = today_ist()
        start = week_start(today)
        base_attempts = eligible_attempts().filter(age_group=age)
        attempts = base_attempts
        profile = DailyLeaderboardProfile.objects.filter(child=child).first() if child else None
        membership = None
        if tab in ('country', 'state'):
            value = getattr(profile, tab, '') if profile else ''
            attempts = attempts.filter(**{'child__daily_leaderboard__' + tab: value}) if value else attempts.none()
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
        timed = bool(game and period != 'week')
        day = today if period == 'today' else today - timedelta(days=1)

        def build_ranked(qs):
            if period == 'week':
                return weekly_rows(qs, start)
            filtered = qs.filter(day=day, played_at__lt=close_of_day(day))
            if timed:
                return filtered.values(
                    'child_id', 'child__daily_leaderboard__alias', 'child__daily_leaderboard__country', 'points', 'time_ms',
                ).order_by('-points', 'time_ms', 'played_at', 'child_id')
            return weekly_rows(filtered, week_start(day))

        ranked = build_ranked(attempts)
        rows = list(ranked[:50])
        my_place = None
        would_place = None
        my_points = None
        my_time_ms = None
        my_hints = None
        my_entry = None
        country_place = None
        country_players = 0
        state_place = None
        state_players = 0
        if child and profile and profile.opted_in:
            for rank, row in enumerate(ranked.iterator(), start=1):
                if row['child_id'] == child.id:
                    my_place = rank
                    my_points = row['points']
                    my_time_ms = row.get('time_ms')
                    my_entry = {
                        'rank': rank,
                        'alias': row['child__daily_leaderboard__alias'],
                        'country': row['child__daily_leaderboard__country'],
                        'points': row['points'],
                        **({'time_ms': row['time_ms']} if timed and age == '6-8' else {}),
                    }
                    break
            if profile.country:
                c_ranked = build_ranked(
                    base_attempts.filter(child__daily_leaderboard__country=profile.country)
                    if not game else base_attempts.filter(game=game, child__daily_leaderboard__country=profile.country)
                )
                country_players = c_ranked.count()
                for rank, cid in enumerate(c_ranked.values_list('child_id', flat=True).iterator(), start=1):
                    if cid == child.id:
                        country_place = rank
                        break
            if profile.state:
                s_ranked = build_ranked(
                    base_attempts.filter(child__daily_leaderboard__state=profile.state)
                    if not game else base_attempts.filter(game=game, child__daily_leaderboard__state=profile.state)
                )
                state_players = s_ranked.count()
                for rank, cid in enumerate(s_ranked.values_list('child_id', flat=True).iterator(), start=1):
                    if cid == child.id:
                        state_place = rank
                        break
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
        country_scope = base_attempts if period == 'week' else base_attempts.filter(day=day, played_at__lt=close_of_day(day))
        if period == 'week':
            country_scope = country_scope.filter(day__range=(start, start + timedelta(days=6)))
        country_counts = [
            {'country': item['child__daily_leaderboard__country'], 'players': item['players']}
            for item in country_scope.exclude(child__daily_leaderboard__country='')
            .values('child__daily_leaderboard__country')
            .annotate(players=Count('child_id', distinct=True))
            .order_by('-players', 'child__daily_leaderboard__country')[:8]
        ]
        active_now = (
            eligible_attempts().filter(age_group=age, played_at__gte=timezone.now() - timedelta(minutes=30))
            .values('child_id').distinct().count()
        )
        played_today = DailyGameAttempt.objects.filter(child=child, day=today).count() if child else 0
        return Response({
            'entries': [
                {'rank': i, 'alias': row['child__daily_leaderboard__alias'],
                 'country': row['child__daily_leaderboard__country'], 'points': row['points'],
                 **({'time_ms': row['time_ms']} if timed and age == '6-8' else {})}
                for i, row in enumerate(rows, 1)
            ],
            'my_place': my_place,
            'my_points': my_points,
            'my_time_ms': my_time_ms,
            'my_hints': my_hints,
            'my_entry': my_entry,
            'would_place': would_place,
            'players': ranked.count(),
            'active_now': active_now,
            'level': membership.level if membership else None,
            'days_left': 7 - today.weekday(),
            'played_today': played_today,
            'country_place': country_place,
            'country_players': country_players,
            'state_place': state_place,
            'state_players': state_players,
            'country_counts': country_counts,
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
        day = today_ist() - timedelta(days=period == 'yesterday')
        golden, answers = daily_answers(day, age)
        attempts = eligible_attempts().filter(age_group=age, day=day, played_at__lt=close_of_day(day))
        winners = []
        for game in answers:
            game_attempts = attempts.filter(game=game)
            row = game_attempts.order_by('-points', 'time_ms', 'played_at', 'child_id').values(
                'child_id', 'points', 'time_ms', 'child__daily_leaderboard__alias', 'child__daily_leaderboard__country',
            ).first()
            winners.append({
                'game': game, 'golden': game == golden, 'players': game_attempts.count(),
                'is_mine': bool(child and row and row['child_id'] == child.id),
                'winner': {'alias': row['child__daily_leaderboard__alias'],
                           'country': row['child__daily_leaderboard__country'],
                           'points': row['points'],
                           'time_ms': row['time_ms'] if age == '6-8' else None} if row else None,
            })
        return Response({'winners': winners})


def close_daily_winners(day):
    if day >= today_ist():
        return
    attempts = eligible_attempts().filter(day=day, played_at__lt=close_of_day(day))
    for age in AGES:
        for game in GAMES:
            winner = attempts.filter(age_group=age, game=game).order_by('-points', 'time_ms', 'played_at', 'child_id').first()
            if not winner:
                continue
            # The public board respects current opt-in, while an earned private trophy remains earned.
            # Serialize milestone counting with other award writes for this child.
            with transaction.atomic():
                ChildProfile.objects.select_for_update().get(pk=winner.child_id)
                trophy_key = f'trophy:{day}:{age}:{game}'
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
        close_daily_winners(today - timedelta(days=1))
        candidates = eligible_attempts().filter(
            day__gte=today - timedelta(days=30), day__lt=today,
        )
        # Compare against the public winner at closing time, excluding later uploads.
        trophies = [{
            'day': (award.day - EPOCH).days, 'game': award.game, 'points': award.points,
        } for award in DailyCompetitionAward.objects.filter(child=child, kind='trophy', day__gte=today - timedelta(days=30))]
        saved = {(item['day'], item['game']) for item in trophies}
        for attempt in candidates.filter(child=child).order_by('-day', 'game'):
            cutoff = close_of_day(attempt.day)
            if attempt.played_at >= cutoff:
                continue
            if ((attempt.day - EPOCH).days, attempt.game) in saved:
                continue
            winner = candidates.filter(
                day=attempt.day, game=attempt.game, age_group=attempt.age_group, played_at__lt=cutoff,
            ).order_by('-points', 'time_ms', 'played_at', 'child_id').values_list('pk', flat=True).first()
            if winner == attempt.pk:
                trophies.append({'day': (attempt.day - EPOCH).days, 'game': attempt.game, 'points': attempt.points})
        trophies.sort(key=lambda trophy: (-trophy['day'], trophy['game']))
        extra = DailyCompetitionAward.objects.filter(child=child).exclude(kind='trophy').order_by('-day', 'id')
        return Response({'trophies': trophies, 'awards': [
            {'kind': item.kind, 'day': (item.day - EPOCH).days, 'points': item.points, 'level': item.level}
            for item in extra
        ]})
