from django.utils import timezone
from django.utils.dateparse import parse_date
from django.db import transaction, models
from rest_framework import viewsets, status, permissions
from rest_framework.authentication import TokenAuthentication, SessionAuthentication
from rest_framework.views import APIView
from rest_framework.response import Response

from child_profiles.utils import resolve_child_profile, safe_int, parse_bounded_pk
from lessons.catalog import known_completion_ids
from lessons.models import Lesson
from .models import LessonProgress, GameResult, DailyActivity
from .serializers import LessonProgressSerializer, GameResultSerializer, DailyActivitySerializer

from gamification.models import ChildWallet, CoinTransaction, DeviceCoinCounter, DailyStreak, AdventureLevel, ChildAdventureProgress
from gamification.serializers import ChildWalletSerializer, DailyStreakSerializer
from personalization.models import ChildAvatar, GardenPlant
from personalization.serializers import ChildAvatarSerializer, GardenPlantSerializer
from parent_controls.models import ScreenTimeLog
from rewards.models import Reward

CERT_MILESTONES = (
    ('cert-first-steps', 'EXP'),
    ('cert-gu-varnamala', 'GUJ'),
    ('cert-en-alphabet', 'ENG'),
    ('cert-numbers-math', 'MTH'),
    ('cert-games-champion', 'BRN'),
    ('cert-all-round', 'SUP'),
)


def _evaluate_and_store_certificates(child, completed_slugs, total_stars, total_games_played, server_adv_level, is_reset=False):
    """Evaluates earned certificates from authoritative child progress and stores them in the parent's account."""
    if is_reset:
        Reward.objects.filter(child_profile=child, reward_type='certificate').delete()

    lesson_count = len(completed_slugs)
    gu_count = sum(1 for s in completed_slugs if s.startswith('gu-'))
    en_prefixes = ('en-alpha-', 'phonics-', 'word-', 'gram-', 'sent-', 'verb-')
    en_count = sum(1 for s in completed_slugs if s.startswith(en_prefixes))
    math_prefixes = ('num-', 'math-', 'ghadiya-', 'prob-')
    math_count = sum(1 for s in completed_slugs if s.startswith(math_prefixes))

    unlocked_map = {
        'cert-first-steps': lesson_count >= 5,
        'cert-gu-varnamala': gu_count >= 10,
        'cert-en-alphabet': en_count >= 10,
        'cert-numbers-math': math_count >= 10,
        'cert-games-champion': total_games_played >= 5 or server_adv_level >= 3,
        'cert-all-round': lesson_count >= 25 and total_stars >= 25,
    }

    existing = {
        r.title: r
        for r in Reward.objects.filter(child_profile=child, reward_type='certificate')
    }
    to_create = []
    for cert_id, _ in CERT_MILESTONES:
        if unlocked_map.get(cert_id) and cert_id not in existing:
            to_create.append(
                Reward(
                    child_profile=child,
                    reward_type='certificate',
                    title=cert_id,
                    icon='🎓',
                    points=0,
                )
            )
    if to_create:
        Reward.objects.bulk_create(to_create)
        existing = {
            r.title: r
            for r in Reward.objects.filter(child_profile=child, reward_type='certificate')
        }

    code_map = dict(CERT_MILESTONES)
    result = []
    for cert_id, _ in CERT_MILESTONES:
        rec = existing.get(cert_id)
        if rec:
            year = rec.earned_at.year if rec.earned_at else timezone.now().year
            serial = f"KZ-{year}-{code_map[cert_id]}-{str(child.id).zfill(4)}"
            result.append({
                'id': rec.title,
                'earned_at': rec.earned_at.isoformat() if rec.earned_at else timezone.now().isoformat(),
                'serial_number': serial,
            })
    return result

# Upper bounds for untrusted client input (audit P0-3).
MAX_LESSONS_PER_SYNC = 2000
MAX_STARS = 3
MAX_SCORE = 100_000
MAX_COINS = 10_000_000
MAX_STREAK_DAYS = 3650
MAX_SCREEN_MINUTES_PER_SYNC = 24 * 60
MAX_SLUG_LENGTH = 120
MAX_UNLOCKED_ITEMS = 500
SHOP_UNLOCK_KEYS = ('stickers', 'scene_backdrops', 'garden_decorations')
AVATAR_TEXT_FIELDS = ('base_avatar', 'equipped_hat', 'equipped_glasses', 'equipped_outfit', 'equipped_backpack')

from accounts.authentication import MultiDeviceTokenAuthentication

# Progress endpoints are only for signed-in parents: guest progress stays on the device.
AUTH_CLASSES = [MultiDeviceTokenAuthentication, SessionAuthentication]
PARENT_ONLY = [permissions.IsAuthenticated]


def _flag(value, default=True):
    """Lenient boolean for per-item flags: only explicit false-y values switch it off."""
    if value is None:
        return default
    if isinstance(value, bool):
        return value
    return str(value).strip().lower() not in ('false', '0', 'no', 'off', '')


DEVICE_SPEND = 'device_spend'
LEGACY_DEVICE_ID = 'legacy'
STARTER_COINS = 50

# Coin inflation guard (token bucket per wallet). Generous for real play: a child cannot earn
# faster than ~1,200 coins an hour in the app, and a long offline stretch is credited up to
# EARN_BUCKET_MAX at once (the rest catches up as the bucket refills).
EARN_RATE_PER_HOUR = 1200
EARN_BUCKET_MAX = 3000
EARN_PER_NEW_LESSON = 60

# Star bounds, see _star_ceiling.
STAR_BASE_ALLOWANCE = 300
STAR_DAILY_ALLOWANCE = 60
MAX_STAR_GAMES_PER_DAY = 50


def _clean_device_id(value):
    """A device id is an opaque client token: letters, digits, '-' and '_' only, at most 64 chars."""
    text = str(value or '').strip()[:64]
    cleaned = ''.join(ch for ch in text if ch.isascii() and (ch.isalnum() or ch in '-_'))
    return cleaned or LEGACY_DEVICE_ID


def _merge_shop_unlocks(existing, incoming):
    """Union of coin-shop unlocks per kind: ids are bounded strings, at most MAX_UNLOCKED_ITEMS each."""
    base = existing if isinstance(existing, dict) else {}
    inc = incoming if isinstance(incoming, dict) else {}
    merged = {}
    for key in SHOP_UNLOCK_KEYS:
        items = [v for v in (base.get(key) or []) if isinstance(v, str)][:MAX_UNLOCKED_ITEMS]
        seen = set(items)
        new_values = inc.get(key)
        for v in new_values if isinstance(new_values, list) else []:
            if not isinstance(v, str):
                continue
            v = v.strip()[:MAX_SLUG_LENGTH]
            if v and v not in seen and len(items) < MAX_UNLOCKED_ITEMS:
                items.append(v)
                seen.add(v)
        merged[key] = items
    return merged


def _valid_date_str(value):
    if not isinstance(value, str):
        return None
    cleaned = value.strip()
    if len(cleaned) != 10:
        return None
    parsed = parse_date(cleaned)
    return parsed.isoformat() if parsed else None


def _merge_daily_claims(existing_unlocks, incoming_claims):
    """Monotonically tracks daily once-per-day claim dates inside ChildWallet.shop_unlocks['_daily_claims']."""
    base = existing_unlocks.get('_daily_claims') if isinstance(existing_unlocks, dict) else {}
    if not isinstance(base, dict):
        base = {}
    inc = incoming_claims if isinstance(incoming_claims, dict) else {}
    merged = {}

    for field in ('mystery_date', 'challenge_date', 'mission_chest_date'):
        a = _valid_date_str(base.get(field))
        b = _valid_date_str(inc.get(field))
        winner = max(a, b) if (a and b) else (a or b)
        if winner:
            merged[field] = winner

    base_ch = _valid_date_str(base.get('challenge_date'))
    inc_ch = _valid_date_str(inc.get('challenge_date'))
    merged_ch = merged.get('challenge_date')
    if merged_ch:
        if inc_ch == merged_ch and inc.get('challenge_score') is not None:
            score_src = inc
        elif base_ch == merged_ch and base.get('challenge_score') is not None:
            score_src = base
        else:
            score_src = inc if inc_ch == merged_ch else base
        ch_total = safe_int(score_src.get('challenge_total'), default=5, lo=1, hi=50)
        ch_score = safe_int(score_src.get('challenge_score'), default=0, lo=0, hi=ch_total)
        if score_src.get('challenge_score') is not None:
            merged['challenge_score'] = ch_score
            merged['challenge_total'] = ch_total

    return merged


def _safe_client_date(raw_value):
    """Accept a client YYYY-MM-DD local date within +-1 day of server UTC date (prevents TZ off-by-one)."""
    server_today = timezone.localdate()
    parsed = parse_date(str(raw_value)) if raw_value else None
    if parsed and abs((parsed - server_today).days) <= 1:
        return parsed
    return server_today


def _merge_badges(existing_unlocks, incoming_badges, key='_badges'):
    base = existing_unlocks.get(key) if isinstance(existing_unlocks, dict) else []
    items = [str(b)[:80] for b in (base if isinstance(base, list) else []) if isinstance(b, str)][:200]
    seen = set(items)
    for b in incoming_badges if isinstance(incoming_badges, list) else []:
        if not isinstance(b, str):
            continue
        clean = b.strip()[:80]
        if clean and clean not in seen and len(items) < 200:
            items.append(clean)
            seen.add(clean)
    return items


def _merge_garden_state(existing_unlocks, incoming_garden, fallback_device_id=''):
    base = existing_unlocks.get('_garden_state') if isinstance(existing_unlocks, dict) else {}
    if not isinstance(base, dict):
        base = {}
    base_has_state = any(k in base for k in ('seeds', 'water', 'plants'))
    base_seeds = safe_int(base.get('seeds'), default=5, lo=0, hi=5000)
    base_water = safe_int(base.get('water'), default=10, lo=0, hi=5000)
    base_devices = dict(base.get('_devices')) if isinstance(base.get('_devices'), dict) else {}

    inc = incoming_garden if isinstance(incoming_garden, dict) else {}
    device_id = str(inc.get('device_id') or fallback_device_id or '').strip()[:80]
    has_counters = bool(device_id) and any(
        k in inc for k in ('seeds_earned_total', 'seeds_spent_total', 'water_earned_total', 'water_spent_total')
    )

    if has_counters:
        raw_dev = base_devices.get(device_id) if isinstance(base_devices.get(device_id), dict) else {}
        prev_se = safe_int(raw_dev.get('seeds_earned'), default=0, lo=0, hi=100000)
        prev_ss = safe_int(raw_dev.get('seeds_spent'), default=0, lo=0, hi=100000)
        prev_we = safe_int(raw_dev.get('water_earned'), default=0, lo=0, hi=100000)
        prev_ws = safe_int(raw_dev.get('water_spent'), default=0, lo=0, hi=100000)

        inc_se = safe_int(inc.get('seeds_earned_total'), default=prev_se, lo=0, hi=100000)
        inc_ss = safe_int(inc.get('seeds_spent_total'), default=prev_ss, lo=0, hi=100000)
        inc_we = safe_int(inc.get('water_earned_total'), default=prev_we, lo=0, hi=100000)
        inc_ws = safe_int(inc.get('water_spent_total'), default=prev_ws, lo=0, hi=100000)

        seeds = min(5000, max(0, base_seeds + max(0, inc_se - prev_se) - max(0, inc_ss - prev_ss)))
        water = min(5000, max(0, base_water + max(0, inc_we - prev_we) - max(0, inc_ws - prev_ws)))

        base_devices[device_id] = {
            'seeds_earned': max(prev_se, inc_se),
            'seeds_spent': max(prev_ss, inc_ss),
            'water_earned': max(prev_we, inc_we),
            'water_spent': max(prev_ws, inc_ws),
        }
        if len(base_devices) > 32:
            # Keep the most recent 32 devices so shop_unlocks stays bounded
            for old_key in list(base_devices.keys())[:-32]:
                del base_devices[old_key]
    else:
        if 'seeds' in inc:
            inc_seeds = safe_int(inc.get('seeds'), default=base_seeds, lo=0, hi=5000)
            seeds = max(base_seeds, inc_seeds) if base_has_state else inc_seeds
        else:
            seeds = base_seeds
        if 'water' in inc:
            inc_water = safe_int(inc.get('water'), default=base_water, lo=0, hi=5000)
            water = max(base_water, inc_water) if base_has_state else inc_water
        else:
            water = base_water

    plants_by_id = {}
    for src in (base.get('plants'), inc.get('plants')):
        if not isinstance(src, list):
            continue
        for p in src[:50]:
            if not isinstance(p, dict):
                continue
            pid = str(p.get('id') or '')[:60]
            if not pid:
                continue
            stage = safe_int(p.get('stage'), default=0, lo=0, hi=10)
            max_stage = safe_int(p.get('maxStage'), default=3, lo=1, hi=10)
            prev = plants_by_id.get(pid)
            if prev is None or stage >= prev['stage']:
                plants_by_id[pid] = {
                    'id': pid,
                    'nameGu': str(p.get('nameGu') or '')[:80],
                    'nameHi': str(p.get('nameHi') or '')[:80],
                    'nameEn': str(p.get('nameEn') or '')[:80],
                    'icon': str(p.get('icon') or '🌱')[:16],
                    'stage': stage,
                    'maxStage': max_stage,
                }
    out = {'seeds': seeds, 'water': water, 'plants': list(plants_by_id.values())}
    if base_devices:
        out['_devices'] = base_devices
    return out


def _serialize_garden_state(stored_garden, device_id=''):
    if not isinstance(stored_garden, dict):
        return None
    out = {
        'seeds': safe_int(stored_garden.get('seeds'), default=5, lo=0, hi=5000),
        'water': safe_int(stored_garden.get('water'), default=10, lo=0, hi=5000),
        'plants': stored_garden.get('plants') if isinstance(stored_garden.get('plants'), list) else [],
    }
    devices = stored_garden.get('_devices')
    clean_dev = str(device_id or '').strip()[:80]
    if clean_dev and isinstance(devices, dict) and isinstance(devices.get(clean_dev), dict):
        rec = devices[clean_dev]
        out['seeds_earned_total'] = safe_int(rec.get('seeds_earned'), default=0, lo=0, hi=100000)
        out['seeds_spent_total'] = safe_int(rec.get('seeds_spent'), default=0, lo=0, hi=100000)
        out['water_earned_total'] = safe_int(rec.get('water_earned'), default=0, lo=0, hi=100000)
        out['water_spent_total'] = safe_int(rec.get('water_spent'), default=0, lo=0, hi=100000)
    return out


def _merge_wrong_answers(existing_unlocks, incoming_wrong, incoming_tombstones=None):
    base = existing_unlocks.get('_wrong_answers') if isinstance(existing_unlocks, dict) else []
    base_list = base if isinstance(base, list) else []
    base_tomb = existing_unlocks.get('_wrong_answer_tombstones') if isinstance(existing_unlocks, dict) else {}

    tombstones = {}
    for src in (base_tomb, incoming_tombstones):
        if not isinstance(src, dict):
            continue
        for k, v in src.items():
            wid = str(k or '')[:80]
            if not wid:
                continue
            ts = safe_int(v, default=0, lo=0, hi=2**50)
            if ts > tombstones.get(wid, -1):
                tombstones[wid] = ts
    if len(tombstones) > 200:
        # Keep the 200 newest tombstones
        sorted_items = sorted(tombstones.items(), key=lambda kv: kv[1], reverse=True)[:200]
        tombstones = dict(sorted_items)

    if incoming_wrong is None and incoming_tombstones is None:
        return [w for w in base_list if isinstance(w, dict) and tombstones.get(str(w.get('id') or '')[:80], -1) < safe_int(w.get('updatedAt'), default=0, lo=0, hi=2**50)], tombstones

    by_id = {}
    for source in (incoming_wrong if isinstance(incoming_wrong, list) else [], base_list):
        for w in source:
            if not isinstance(w, dict):
                continue
            wid = str(w.get('id') or '')[:80]
            if not wid:
                continue
            w_ts = safe_int(w.get('updatedAt'), default=0, lo=0, hi=2**50)
            prev = by_id.get(wid)
            if prev is None or w_ts > prev[0]:
                entry = {
                    'id': wid,
                    'prompt': str(w.get('prompt') or '')[:300],
                    'correctOption': str(w.get('correctOption') or '')[:160],
                    **({'hint': str(w['hint'])[:240]} if w.get('hint') else {}),
                    **({'language': str(w['language'])[:10]} if w.get('language') else {}),
                    **({'gameType': str(w['gameType'])[:40]} if w.get('gameType') else {}),
                    **({'updatedAt': w_ts} if w_ts > 0 else {}),
                }
                by_id[wid] = (w_ts, entry)

    out = []
    for wid, (w_ts, entry) in by_id.items():
        if tombstones.get(wid, -1) >= w_ts:
            continue
        out.append(entry)
        if len(out) >= 100:
            break
    return out, tombstones


def _legacy_device_spend(child):
    """Coins already deducted for clients that share one account-wide counter (no device id)."""
    total = CoinTransaction.objects.filter(
        child_profile=child, transaction_type=DEVICE_SPEND, device_id__in=('', LEGACY_DEVICE_ID)
    ).aggregate(s=models.Sum('amount'))['s']
    return -(total or 0)


def _refill_earn_bucket(wallet, new_completed_lessons=0):
    """Refills the wallet's earning allowance for the time since it was last used and returns it."""
    now = timezone.now()
    if wallet.earn_bucket_at is None:
        bucket = EARN_BUCKET_MAX
    else:
        elapsed_h = max(0.0, (now - wallet.earn_bucket_at).total_seconds() / 3600)
        bucket = min(EARN_BUCKET_MAX, wallet.earn_bucket + int(elapsed_h * EARN_RATE_PER_HOUR))
    wallet.earn_bucket_at = now
    return bucket + max(0, int(new_completed_lessons)) * EARN_PER_NEW_LESSON


def _star_ceiling(child, known_lessons):
    """
    The most stars this child can plausibly have: what the server's own records support (real
    lessons, games, adventure levels), plus an allowance for rewards only the device sees (mystery
    box, missions, drawing, colouring). Game counts are device-reported, so they are bounded too.
    """
    days = max(0, (timezone.now() - child.created_at).days) + 1
    games = DailyActivity.objects.filter(child_profile=child).aggregate(s=models.Sum('games_played'))['s'] or 0
    levels = ChildAdventureProgress.objects.filter(child_profile=child, completed=True).count()
    return (
        STAR_BASE_ALLOWANCE
        + STAR_DAILY_ALLOWANCE * days
        + min(games, MAX_STAR_GAMES_PER_DAY * days)
        + MAX_STARS * (known_lessons + levels)
    )


def _recorded_device_spend(child):
    """Coins the server has already deducted for this child's in-app spending (lifetime)."""
    total = CoinTransaction.objects.filter(child_profile=child, transaction_type=DEVICE_SPEND).aggregate(
        s=models.Sum('amount')
    )['s']
    return -(total or 0)


def _profile_not_found():
    return Response({'error': 'Child profile not found for this account.'}, status=status.HTTP_404_NOT_FOUND)


class _ParentScopedQuerysetMixin:
    """Read access limited to the requesting parent's children; writes only via create()."""
    authentication_classes = AUTH_CLASSES
    permission_classes = PARENT_ONLY
    http_method_names = ['get', 'post', 'head', 'options']
    model = None
    order_by = '-id'

    def get_queryset(self):
        queryset = self.model.objects.filter(child_profile__parent=self.request.user).order_by(self.order_by)
        profile_id = self.request.query_params.get('profile_id') or self.request.query_params.get('child_id')
        if profile_id:
            queryset = queryset.filter(child_profile_id=safe_int(profile_id, default=-1, lo=-1, hi=2**62))
        return queryset


class LessonProgressViewSet(_ParentScopedQuerysetMixin, viewsets.ModelViewSet):
    serializer_class = LessonProgressSerializer
    model = LessonProgress
    order_by = '-updated_at'

    def create(self, request, *args, **kwargs):
        if not isinstance(request.data, dict):
            return Response({'error': 'Expected a JSON object.'}, status=status.HTTP_400_BAD_REQUEST)
        profile_id = request.data.get('child_profile') or request.data.get('child_profile_id')
        lesson_slug = str(request.data.get('lesson_slug') or request.data.get('lesson') or request.data.get('lesson_id') or '')[:MAX_SLUG_LENGTH]

        if not lesson_slug:
            return Response({'error': 'lesson or lesson_slug field is required.'}, status=status.HTTP_400_BAD_REQUEST)

        child = resolve_child_profile(request, profile_id)
        if not child:
            return _profile_not_found()

        parsed_lesson_pk = parse_bounded_pk(lesson_slug)
        lesson_obj = Lesson.objects.filter(id=parsed_lesson_pk).first() if parsed_lesson_pk is not None else None
        if not lesson_obj:
            lesson_obj = Lesson.objects.filter(stable_id=lesson_slug).first()

        completed = _flag(request.data.get('completed'), True)
        stars = safe_int(request.data.get('stars'), default=MAX_STARS if completed else 0, lo=0, hi=MAX_STARS)
        best_score = safe_int(request.data.get('best_score'), default=1, lo=0, hi=MAX_SCORE)

        with transaction.atomic():
            progress, created = LessonProgress.objects.select_for_update().get_or_create(
                child_profile=child,
                lesson_slug=lesson_slug,
                defaults={
                    'lesson': lesson_obj,
                    'completed': completed,
                    'stars': stars,
                    'best_score': best_score,
                    'times_played': 1,
                }
            )
            was_completed_before = not created and progress.completed
            if not created:
                progress.completed = progress.completed or completed
                progress.stars = max(progress.stars, stars)
                progress.best_score = max(progress.best_score, best_score)
                progress.times_played += 1
                if lesson_obj and not progress.lesson:
                    progress.lesson = lesson_obj
                progress.save()

            if completed and not was_completed_before:
                activity, _ = DailyActivity.objects.select_for_update().get_or_create(
                    child_profile=child, date=timezone.localdate()
                )
                activity.lessons_completed += 1
                activity.stars_earned += stars
                activity.save()

        return Response(LessonProgressSerializer(progress).data, status=status.HTTP_200_OK if not created else status.HTTP_201_CREATED)


class GameResultViewSet(_ParentScopedQuerysetMixin, viewsets.ModelViewSet):
    serializer_class = GameResultSerializer
    model = GameResult
    order_by = '-played_at'

    def create(self, request, *args, **kwargs):
        if not isinstance(request.data, dict):
            return Response({'error': 'Expected a JSON object.'}, status=status.HTTP_400_BAD_REQUEST)
        profile_id = request.data.get('child_profile') or request.data.get('child_profile_id')
        child = resolve_child_profile(request, profile_id)
        if not child:
            return _profile_not_found()

        game_type = str(request.data.get('game_type') or 'quiz')[:60]
        total_questions = safe_int(request.data.get('total_questions'), default=5, lo=0, hi=1000)
        score = safe_int(request.data.get('score'), default=0, lo=0, hi=max(total_questions, 0) or 1000)
        time_spent = safe_int(request.data.get('time_spent_seconds'), default=0, lo=0, hi=24 * 3600)

        with transaction.atomic():
            result = GameResult.objects.create(
                child_profile=child,
                game_type=game_type,
                score=score,
                total_questions=total_questions,
                time_spent_seconds=time_spent,
            )
            activity, _ = DailyActivity.objects.select_for_update().get_or_create(
                child_profile=child, date=timezone.localdate()
            )
            activity.games_played += 1
            activity.save()

        return Response(GameResultSerializer(result).data, status=status.HTTP_201_CREATED)


class DailyActivityViewSet(_ParentScopedQuerysetMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = DailyActivitySerializer
    model = DailyActivity
    order_by = '-date'


MISSION_REWARD_IDS = {'m-1', 'm-2', 'm-3', 'm-4'}


class MissionRewardClaimView(APIView):
    authentication_classes = [MultiDeviceTokenAuthentication, SessionAuthentication]
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        child = resolve_child_profile(request, request.data.get('child_profile_id'))
        if not child:
            return _profile_not_found()
        date = request.data.get('date')
        ids = request.data.get('mission_ids')
        device = _clean_device_id(request.data.get('device_id'))
        try:
            valid_date = _valid_date_str(date) and _safe_client_date(date).isoformat() == date
        except ValueError:
            valid_date = False
        if (
            not valid_date or device == LEGACY_DEVICE_ID or not isinstance(ids, list)
            or not 1 <= len(ids) <= len(MISSION_REWARD_IDS)
            or any(not isinstance(item, str) or item not in MISSION_REWARD_IDS for item in ids)
        ):
            return Response({'error': 'Invalid mission claim.'}, status=400)

        with transaction.atomic():
            wallet, _ = ChildWallet.objects.select_for_update().get_or_create(child_profile=child)
            unlocks = wallet.shop_unlocks if isinstance(wallet.shop_unlocks, dict) else {}
            ledger = unlocks.get('_mission_rewards', {})
            ledger = {day: owners for day, owners in ledger.items() if _safe_client_date(day).isoformat() == day}
            owners = ledger.setdefault(date, {})
            allowed = []
            for mission_id in dict.fromkeys(ids):
                if owners.setdefault(mission_id, device) == device:
                    allowed.append(mission_id)
            wallet.shop_unlocks = {**unlocks, '_mission_rewards': ledger}
            wallet.save(update_fields=['shop_unlocks', 'updated_at'])

        return Response({'mission_ids': allowed})


class CloudSyncView(APIView):
    """
    Multi-Device Cloud Synchronization endpoint (signed-in parents only).
    Accepts batched offline progress, merges conflicts deterministically using max values,
    supports explicit progress reset, and returns the authoritative server state.
    """
    authentication_classes = AUTH_CLASSES
    permission_classes = PARENT_ONLY

    def post(self, request):
        if not isinstance(request.data, dict):
            return Response({'error': 'Expected a JSON object.'}, status=status.HTTP_400_BAD_REQUEST)
        child = resolve_child_profile(request, request.data.get('child_profile_id'))
        if not child:
            return _profile_not_found()

        # Destructive: only an explicit JSON `true` resets (form "false" used to be truthy).
        is_reset = request.data.get('is_reset') is True

        lessons_batch = request.data.get('lessons') or []
        if not isinstance(lessons_batch, list):
            return Response({'error': 'lessons must be a list.'}, status=status.HTTP_400_BAD_REQUEST)
        if len(lessons_batch) > MAX_LESSONS_PER_SYNC:
            return Response(
                {'error': f'At most {MAX_LESSONS_PER_SYNC} lessons per sync.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        max_level = AdventureLevel.objects.aggregate(m=models.Max('level_number'))['m'] or 1
        adv_level_in = safe_int(request.data.get('adventure_level'), default=1, lo=1, hi=max_level)

        with transaction.atomic():
            if is_reset:
                LessonProgress.objects.filter(child_profile=child).delete()
                GameResult.objects.filter(child_profile=child).delete()
                DailyActivity.objects.filter(child_profile=child).delete()
                ChildAdventureProgress.objects.filter(child_profile=child).delete()
                GardenPlant.objects.filter(child_profile=child).delete()
                CoinTransaction.objects.filter(child_profile=child).delete()

            # Acquire per-child wallet row lock first so concurrent syncs serialize cleanly
            # before computing new_completed_lessons, wallet allowance, or certificates.
            wallet_data = request.data.get('wallet')
            wallet, _ = ChildWallet.objects.select_for_update().get_or_create(child_profile=child)

            # 1. Lessons: one read + bulk writes instead of 1-2 queries per lesson (500-lesson syncs).
            incoming = {}
            for item in lessons_batch:
                if not isinstance(item, dict):
                    continue
                slug = str(item.get('lesson_id') or item.get('lesson_slug') or '')[:MAX_SLUG_LENGTH]
                if not slug:
                    continue
                completed = _flag(item.get('completed'), True)
                stars = safe_int(item.get('stars'), default=MAX_STARS, lo=0, hi=MAX_STARS)
                best_score = safe_int(item.get('best_score'), default=1, lo=0, hi=MAX_SCORE)
                prev = incoming.get(slug)
                if prev:
                    completed, stars, best_score = (
                        prev[0] or completed, max(prev[1], stars), max(prev[2], best_score)
                    )
                incoming[slug] = (completed, stars, best_score)

            new_completed_lessons = 0
            if incoming:
                existing = {
                    rec.lesson_slug: rec
                    for rec in LessonProgress.objects.filter(child_profile=child, lesson_slug__in=list(incoming))
                }
                to_update = []
                now = timezone.now()
                for slug, (completed, stars, best_score) in incoming.items():
                    rec = existing.get(slug)
                    if rec is None:
                        continue
                    merged = (rec.completed or completed, max(rec.stars, stars), max(rec.best_score, best_score))
                    if merged != (rec.completed, rec.stars, rec.best_score):
                        rec.completed, rec.stars, rec.best_score = merged
                        rec.updated_at = now  # bulk_update skips auto_now
                        to_update.append(rec)
                if to_update:
                    LessonProgress.objects.bulk_update(to_update, ['completed', 'stars', 'best_score', 'updated_at'])
                # Unknown ids are stored (a newer app may know content this server does not have yet)
                # but never extend the earning allowance.
                new_completed_lessons = len(
                    known_completion_ids(slug for slug, (c, _, _) in incoming.items() if c and slug not in existing)
                )
                LessonProgress.objects.bulk_create(
                    [
                        LessonProgress(child_profile=child, lesson_slug=slug, completed=c, stars=st, best_score=b)
                        for slug, (c, st, b) in incoming.items()
                        if slug not in existing
                    ],
                    ignore_conflicts=True,
                )

            completed_slugs = known_completion_ids(
                LessonProgress.objects.filter(child_profile=child, completed=True).values_list('lesson_slug', flat=True)
            )

            # 2. Wallet
            device_id = _clean_device_id(
                (wallet_data.get('device_id') if isinstance(wallet_data, dict) else None) or request.data.get('device_id')
            )
            device_spent = 0
            device_earned = None
            if is_reset:
                # The ledger (all CoinTransactions) was cleared above; per-device counters restart too.
                DeviceCoinCounter.objects.filter(child_profile=child).delete()
                wallet.earn_bucket = EARN_BUCKET_MAX
                wallet.earn_bucket_at = timezone.now()
            recorded_spent = 0 if is_reset else _recorded_device_spend(child)
            if isinstance(wallet_data, dict):
                local_coins = safe_int(wallet_data.get('coins'), default=0, lo=0, hi=MAX_COINS)
                local_stars = min(
                    safe_int(wallet_data.get('stars'), default=0, lo=0, hi=MAX_COINS),
                    _star_ceiling(child, len(completed_slugs)),
                )
                if is_reset:
                    # A reset starts the child over: never more than the starter allowance.
                    wallet.total_coins = min(local_coins, STARTER_COINS)
                    wallet.total_stars = local_stars
                else:
                    # Coins spent on this device. `spent_total` is THIS device's lifetime counter and is
                    # compared with the counter stored for the same device, so resending is a no-op and
                    # offline purchases on two devices are both deducted (summed), never overwritten.
                    # Old apps send no device id: they all share the account-wide total and adopt it
                    # from `coins_spent_total`, so for them it is compared with the whole ledger.
                    spent_total = safe_int(wallet_data.get('spent_total'), default=0, lo=0, hi=MAX_COINS)
                    shares_counter = device_id == LEGACY_DEVICE_ID
                    counter, created = None, False
                    if shares_counter:
                        already_applied = recorded_spent
                    else:
                        counter, created = DeviceCoinCounter.objects.select_for_update().get_or_create(
                            child_profile=child, device_id=device_id
                        )
                        if created:
                            # An upgraded app still carries the shared total it used to report. Treat that
                            # much of its counter as applied so it is not charged twice.
                            counter.spent_total = min(spent_total, _legacy_device_spend(child))
                        already_applied = counter.spent_total
                    newly_spent = max(0, spent_total - already_applied)
                    if newly_spent:
                        CoinTransaction.objects.create(
                            child_profile=child,
                            amount=-newly_spent,
                            transaction_type=DEVICE_SPEND,
                            device_id=device_id,
                            description='Coins spent in the app (synced)',
                        )
                        recorded_spent += newly_spent
                        wallet.total_coins = max(0, wallet.total_coins - newly_spent)
                    if counter:
                        counter.spent_total = max(counter.spent_total, spent_total)

                    earned_raw = None if shares_counter else wallet_data.get('earned_total')
                    earned_total = safe_int(earned_raw, default=0, lo=0, hi=MAX_COINS)
                    if earned_raw is not None and not created:
                        # Counter mode (current clients): the device reports its lifetime earnings, so the
                        # balance is the ledger (previous balance + new earnings - new spends).
                        requested_gain = max(0, earned_total - counter.earned_total)
                    else:
                        # Old clients, and a device's first contact: there is no earned counter to compare
                        # yet. Compare GROSS totals (balance + everything spent), so a stale balance from a
                        # device that missed other devices' purchases brings nothing back.
                        shop_spent = -(
                            CoinTransaction.objects.filter(
                                child_profile=child, transaction_type='shop_purchase'
                            ).aggregate(s=models.Sum('amount'))['s']
                            or 0
                        )
                        has_server_history = (
                            recorded_spent > 0
                            or shop_spent > 0
                            or LessonProgress.objects.filter(child_profile=child).exists()
                        )
                        # A fresh install's starter allowance (50 coins, 0 spent, 0 lessons) is not earnings.
                        is_fresh_device_starter = (
                            spent_total == 0 and local_coins == STARTER_COINS and not lessons_batch
                        )
                        if (has_server_history and is_fresh_device_starter) or (
                            shop_spent > 0 and local_coins == wallet.total_coins + shop_spent
                        ):
                            requested_gain = 0
                        else:
                            requested_gain = max(
                                0, (local_coins + spent_total) - (wallet.total_coins + recorded_spent)
                            )

                    # Coin inflation guard: a device may only raise the balance by what the child could
                    # plausibly have earned (time-based allowance + real lessons newly completed). What is
                    # held back stays unacknowledged in the device's earned counter, so the app keeps
                    # showing it and later syncs credit it as the allowance refills.
                    credited = 0
                    if requested_gain:
                        allowance = _refill_earn_bucket(wallet, new_completed_lessons)
                        credited = min(requested_gain, allowance)
                        wallet.total_coins += credited
                        wallet.earn_bucket = min(EARN_BUCKET_MAX, allowance - credited)
                    if earned_raw is not None:
                        counter.earned_total = max(
                            counter.earned_total, earned_total - (requested_gain - credited)
                        )
                    if counter:
                        counter.save()
                        device_spent, device_earned = counter.spent_total, counter.earned_total
                    else:
                        device_spent = recorded_spent
                    wallet.total_stars = max(wallet.total_stars, local_stars)
                wallet.save()
            elif is_reset:
                wallet.total_coins = 0
                wallet.total_stars = 0
                wallet.save()

            # 2b. Coin-shop unlocks, daily claim dates, badges, garden state & wrong answers
            incoming_unlocks = request.data.get('shop_unlocks')
            incoming_daily = request.data.get('daily_claims')
            incoming_badges = request.data.get('badges')
            incoming_rewarded_badges = request.data.get('rewarded_badges')
            incoming_garden_state = request.data.get('garden_state')
            incoming_wrong = request.data.get('wrong_answers')
            incoming_wrong_tombstones = request.data.get('wrong_answer_tombstones')
            sync_device_id = (
                (wallet_data.get('device_id') if isinstance(wallet_data, dict) else None)
                or (incoming_garden_state.get('device_id') if isinstance(incoming_garden_state, dict) else None)
                or ''
            )
            has_unlock_updates = any(
                x is not None
                for x in (
                    incoming_unlocks,
                    incoming_daily,
                    incoming_badges,
                    incoming_rewarded_badges,
                    incoming_garden_state,
                    incoming_wrong,
                    incoming_wrong_tombstones,
                )
            )
            if is_reset or has_unlock_updates:
                base_unlocks = {} if is_reset else (wallet.shop_unlocks if isinstance(wallet.shop_unlocks, dict) else {})
                merged_unlocks = _merge_shop_unlocks(base_unlocks, incoming_unlocks)
                if not is_reset and isinstance(incoming_unlocks, dict):
                    from rewards.models import Sticker
                    prev_stickers = set(base_unlocks.get('stickers') or [])
                    new_stickers = [s for s in merged_unlocks.get('stickers', []) if s not in prev_stickers]
                    if new_stickers:
                        paid_stickers_count = Sticker.objects.filter(slug__in=new_stickers, default_unlocked=False).count()
                        if paid_stickers_count > 0 and wallet.total_coins < paid_stickers_count * 10 and not wallet_data:
                            return Response(
                                {'detail': 'Not enough coins to unlock paid sticker(s).'},
                                status=status.HTTP_400_BAD_REQUEST,
                            )
                merged_daily = _merge_daily_claims(base_unlocks, incoming_daily)
                if merged_daily:
                    merged_unlocks['_daily_claims'] = merged_daily
                merged_badges = _merge_badges(base_unlocks, incoming_badges, '_badges')
                if merged_badges:
                    merged_unlocks['_badges'] = merged_badges
                merged_rewarded_badges = _merge_badges(base_unlocks, incoming_rewarded_badges, '_rewarded_badges')
                if merged_rewarded_badges:
                    merged_unlocks['_rewarded_badges'] = merged_rewarded_badges
                merged_garden_state = (
                    {'seeds': 5, 'water': 10, 'plants': []}
                    if is_reset
                    else _merge_garden_state(base_unlocks, incoming_garden_state, fallback_device_id=sync_device_id)
                )
                if merged_garden_state.get('plants') or incoming_garden_state is not None or is_reset:
                    merged_unlocks['_garden_state'] = merged_garden_state
                if is_reset:
                    merged_wrong, merged_wrong_tombstones = [], {}
                else:
                    merged_wrong, merged_wrong_tombstones = _merge_wrong_answers(
                        base_unlocks, incoming_wrong, incoming_wrong_tombstones
                    )
                if merged_wrong or incoming_wrong is not None or is_reset:
                    merged_unlocks['_wrong_answers'] = merged_wrong
                if merged_wrong_tombstones or incoming_wrong_tombstones is not None or is_reset:
                    merged_unlocks['_wrong_answer_tombstones'] = merged_wrong_tombstones
                if not is_reset and isinstance(wallet.shop_unlocks, dict) and '_mission_rewards' in wallet.shop_unlocks:
                    merged_unlocks['_mission_rewards'] = wallet.shop_unlocks['_mission_rewards']
                wallet.shop_unlocks = merged_unlocks
                wallet.save(update_fields=['shop_unlocks', 'updated_at'])

            # 3. Daily streak (respects client local YYYY-MM-DD and resets broken streaks after missed days)
            streak_data = request.data.get('streak')
            client_today = _safe_client_date(
                request.data.get('local_date')
                or (streak_data.get('last_active_date') if isinstance(streak_data, dict) else None)
            )
            DailyStreak.objects.get_or_create(child_profile=child)
            streak = DailyStreak.objects.select_for_update().get(child_profile=child)
            if isinstance(streak_data, dict):
                local_curr = safe_int(streak_data.get('current_streak'), default=0, lo=0, hi=MAX_STREAK_DAYS)
                local_long = safe_int(streak_data.get('longest_streak'), default=local_curr, lo=0, hi=MAX_STREAK_DAYS)
                local_long = max(local_long, local_curr)
                parsed_last_date = _safe_client_date(streak_data.get('last_active_date')) if streak_data.get('last_active_date') else None
                effective_date = parsed_last_date or client_today
                if is_reset:
                    streak.current_streak = max(local_curr, 1)
                    streak.longest_streak = max(local_long, 1)
                    streak.last_active_date = effective_date
                else:
                    gap_days = (effective_date - streak.last_active_date).days if streak.last_active_date else 0
                    if gap_days > 1:
                        # Streak broke during offline gap; do not cling to stale streak count.
                        streak.current_streak = max(1, local_curr)
                    else:
                        streak.current_streak = max(streak.current_streak, local_curr)
                    streak.longest_streak = max(streak.longest_streak, local_long, streak.current_streak)
                    if not streak.last_active_date or effective_date > streak.last_active_date:
                        streak.last_active_date = effective_date
                streak.save()
            elif is_reset:
                streak.current_streak = 1
                streak.longest_streak = 1
                streak.last_active_date = client_today
                streak.save()

            # 4. Avatar
            avatar_data = request.data.get('avatar')
            ChildAvatar.objects.get_or_create(child_profile=child)
            avatar = ChildAvatar.objects.select_for_update().get(child_profile=child)
            if isinstance(avatar_data, dict):
                for field in AVATAR_TEXT_FIELDS:
                    if field in avatar_data:
                        setattr(avatar, field, str(avatar_data[field] or '')[:ChildAvatar._meta.get_field(field).max_length])
                incoming_unlocked = avatar_data.get('unlocked_items')
                if is_reset:
                    clean_items = sorted({str(i)[:60] for i in (incoming_unlocked or [])[:MAX_UNLOCKED_ITEMS]}) if isinstance(incoming_unlocked, list) else []
                    avatar.unlocked_items = clean_items
                elif isinstance(incoming_unlocked, list) and incoming_unlocked:
                    from personalization.models import AvatarItem
                    current_items = set(avatar.unlocked_items or [])
                    incoming_clean = [str(i)[:60] for i in incoming_unlocked[:MAX_UNLOCKED_ITEMS]]
                    new_items = [i for i in incoming_clean if i not in current_items]
                    if new_items:
                        paid_items = list(AvatarItem.objects.filter(item_id__in=new_items, is_active=True, price_coins__gt=0))
                        item_cost = sum(p.price_coins for p in paid_items)
                        if item_cost > 0 and wallet.total_coins < item_cost and not wallet_data:
                            return Response(
                                {'detail': f'Not enough coins to unlock avatar item(s). Need {item_cost}.'},
                                status=status.HTTP_400_BAD_REQUEST,
                            )
                    current_items.update(incoming_clean)
                    avatar.unlocked_items = sorted(current_items)[:MAX_UNLOCKED_ITEMS]
                avatar.save()
            elif is_reset:
                avatar.unlocked_items = []
                avatar.save()

            # 5. Screen time & daily limit (only allocate/lock rows when client sends screen_time)
            from parent_controls.models import ScreenTimeSetting
            screen_time_data = request.data.get('screen_time')
            if isinstance(screen_time_data, dict):
                screen_setting, _ = ScreenTimeSetting.objects.get_or_create(child_profile=child)
                screen_log, _ = ScreenTimeLog.objects.select_for_update().get_or_create(
                    child_profile=child, date=client_today
                )
                mins = safe_int(screen_time_data.get('minutes_used'), default=0, lo=0, hi=MAX_SCREEN_MINUTES_PER_SYNC)
                if mins > screen_log.minutes_used:
                    screen_log.minutes_used = mins
                    screen_log.save()
                if 'daily_limit_minutes' in screen_time_data:
                    limit_in = safe_int(screen_time_data.get('daily_limit_minutes'), default=screen_setting.daily_limit_minutes, lo=0, hi=1440)
                    if limit_in != screen_setting.daily_limit_minutes:
                        screen_setting.daily_limit_minutes = limit_in
                        screen_setting.save(update_fields=['daily_limit_minutes', 'updated_at'])
                screen_minutes_out = screen_log.minutes_used
                screen_limit_out = screen_setting.daily_limit_minutes
            else:
                screen_minutes_out = (
                    ScreenTimeLog.objects.filter(child_profile=child, date=client_today)
                    .values_list('minutes_used', flat=True)
                    .first()
                    or 0
                )
                screen_limit_out = (
                    ScreenTimeSetting.objects.filter(child_profile=child)
                    .values_list('daily_limit_minutes', flat=True)
                    .first()
                )
                if screen_limit_out is None:
                    screen_limit_out = 30

            # 5b. Offline game stats sync (batched lookup/write; avoids per-game N+1 queries)
            game_stats_data = request.data.get('game_stats')
            if isinstance(game_stats_data, dict):
                total_device_played = 0
                parsed_stats = {}
                for raw_game_type, st in list(game_stats_data.items())[:50]:
                    if not isinstance(st, dict):
                        continue
                    gtype = str(raw_game_type or '')[:60]
                    if not gtype:
                        continue
                    device_played = safe_int(st.get('timesPlayed'), default=0, lo=0, hi=10_000)
                    device_high = safe_int(st.get('highScore'), default=0, lo=0, hi=MAX_SCORE)
                    total_device_played += device_played
                    prev = parsed_stats.get(gtype)
                    if prev is None:
                        parsed_stats[gtype] = (device_played, device_high)
                    else:
                        parsed_stats[gtype] = (max(prev[0], device_played), max(prev[1], device_high))

                if parsed_stats:
                    best_by_type = {}
                    for res in GameResult.objects.filter(
                        child_profile=child, game_type__in=list(parsed_stats.keys())
                    ).order_by('game_type', '-score', '-id'):
                        if res.game_type not in best_by_type:
                            best_by_type[res.game_type] = res

                    to_create = []
                    to_update = []
                    for gtype, (device_played, device_high) in parsed_stats.items():
                        existing_result = best_by_type.get(gtype)
                        if not existing_result and device_played > 0:
                            to_create.append(GameResult(
                                child_profile=child,
                                game_type=gtype,
                                score=device_high,
                                total_questions=max(device_high, 10),
                            ))
                        elif existing_result and device_high > existing_result.score:
                            existing_result.score = device_high
                            to_update.append(existing_result)
                    if to_create:
                        GameResult.objects.bulk_create(to_create)
                    if to_update:
                        GameResult.objects.bulk_update(to_update, ['score'])

                server_games_recorded = (
                    DailyActivity.objects.filter(child_profile=child).aggregate(s=models.Sum('games_played'))['s'] or 0
                )
                delta_played = max(0, total_device_played - server_games_recorded)
                if delta_played > 0:
                    act, _ = DailyActivity.objects.select_for_update().get_or_create(
                        child_profile=child, date=client_today
                    )
                    act.games_played += delta_played
                    act.save()

            # 6. Adventure progress: bounded set-based writes (no per-level loop driven by client input)
            if adv_level_in > 1:
                completed_levels = list(AdventureLevel.objects.filter(level_number__lt=adv_level_in))
                ChildAdventureProgress.objects.filter(child_profile=child, level__in=completed_levels).update(
                    completed=True, unlocked=True
                )
                existing_ids = set(
                    ChildAdventureProgress.objects.filter(child_profile=child).values_list('level_id', flat=True)
                )
                ChildAdventureProgress.objects.bulk_create(
                    [
                        ChildAdventureProgress(
                            child_profile=child, level=lvl, completed=True, unlocked=True, stars_earned=3
                        )
                        for lvl in completed_levels
                        if lvl.pk not in existing_ids
                    ],
                    ignore_conflicts=True,
                )
                curr_lvl = AdventureLevel.objects.filter(level_number=adv_level_in).first()
                if curr_lvl:
                    p_curr, _ = ChildAdventureProgress.objects.get_or_create(child_profile=child, level=curr_lvl)
                    if not p_curr.unlocked:
                        p_curr.unlocked = True
                        p_curr.save(update_fields=['unlocked', 'updated_at'])

            all_progress = list(LessonProgress.objects.filter(child_profile=child))
            # The app evaluates certificates from the lessons it receives: never send invented ids back.
            known_slugs = known_completion_ids(rec.lesson_slug for rec in all_progress)
            all_progress = [rec for rec in all_progress if rec.lesson_slug in known_slugs]
            all_plants = list(GardenPlant.objects.filter(child_profile=child))
            max_adv = ChildAdventureProgress.objects.filter(child_profile=child, completed=True).aggregate(
                models.Max('level__level_number')
            )['level__level_number__max'] or 0
            server_adv_level = max(max_adv + 1, adv_level_in)

            total_games_played = (
                DailyActivity.objects.filter(child_profile=child).aggregate(s=models.Sum('games_played'))['s'] or 0
            )
            certificates_data = _evaluate_and_store_certificates(
                child,
                completed_slugs,
                wallet.total_stars,
                total_games_played,
                server_adv_level,
                is_reset=is_reset,
            )

            game_stats_out = {}
            for row in (
                GameResult.objects.filter(child_profile=child)
                .values('game_type')
                .annotate(highScore=models.Max('score'), timesPlayed=models.Count('id'))
            ):
                if row['game_type']:
                    game_stats_out[row['game_type']] = {
                        'highScore': row['highScore'] or 0,
                        'timesPlayed': row['timesPlayed'] or 0,
                    }

            stored_unlocks = wallet.shop_unlocks if isinstance(wallet.shop_unlocks, dict) else {}

        return Response({
            'status': 'synchronized',
            'is_reset': is_reset,
            'server_time': timezone.now().isoformat(),
            'child_profile_id': child.id,
            'adventure_level': server_adv_level,
            'lessons': LessonProgressSerializer(all_progress, many=True).data,
            'wallet': ChildWalletSerializer(wallet).data,
            # This device's own lifetime spend (what it should keep sending); the account-wide
            # total across every device is reported separately.
            'coins_spent_total': device_spent,
            'coins_spent_all_devices': recorded_spent,
            # This device's acknowledged lifetime earnings (None when no wallet was sent).
            'coins_earned_total': device_earned,
            'shop_unlocks': _merge_shop_unlocks(stored_unlocks, None),
            'daily_claims': _merge_daily_claims(stored_unlocks, None),
            'badges': stored_unlocks.get('_badges') if isinstance(stored_unlocks.get('_badges'), list) else [],
            'rewarded_badges': stored_unlocks.get('_rewarded_badges') if isinstance(stored_unlocks.get('_rewarded_badges'), list) else [],
            'garden_state': _serialize_garden_state(
                stored_unlocks.get('_garden_state'),
                device_id=(
                    (wallet_data.get('device_id') if isinstance(wallet_data, dict) else None)
                    or (incoming_garden_state.get('device_id') if isinstance(incoming_garden_state, dict) else None)
                    or ''
                ),
            ),
            'wrong_answers': stored_unlocks.get('_wrong_answers') if isinstance(stored_unlocks.get('_wrong_answers'), list) else [],
            'wrong_answer_tombstones': stored_unlocks.get('_wrong_answer_tombstones') if isinstance(stored_unlocks.get('_wrong_answer_tombstones'), dict) else {},
            'screen_time': {
                'minutes_used': screen_minutes_out,
                'daily_limit_minutes': screen_limit_out,
            },
            'game_stats': game_stats_out,
            'streak': DailyStreakSerializer(streak).data,
            'avatar': ChildAvatarSerializer(avatar).data,
            'garden': GardenPlantSerializer(all_plants, many=True).data,
            'certificates': certificates_data,
        }, status=status.HTTP_200_OK)
