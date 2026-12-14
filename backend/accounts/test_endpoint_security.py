"""
End-to-end API audit: every route under /api/ is classified as public or private.

- Private routes must answer 401 to every HTTP method when no token is sent.
- Public routes may be read anonymously, but never written (except the auth/answer endpoints).
- A route nobody classified fails the suite, so new endpoints cannot ship unreviewed.
- Deleting a child purges every row that references it (no orphans).
- Coins spent on the device are deducted once on sync (no refund, no double charge), per device.
- A device cannot raise the coin balance faster than the server-side earning allowance.
"""
from django.contrib.auth.models import User
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.db.models import ForeignKey, OneToOneField
from django.test import TestCase
from django.urls import URLResolver, get_resolver, reverse
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from child_profiles.models import ChildProfile
from gamification.models import (
    AdventureLevel, ChildAdventureProgress, ChildWallet, CoinTransaction, DailyStreak, DeviceCoinCounter,
    LuckySpinHistory,
)
from datetime import timedelta
from django.utils import timezone
from parent_controls.models import ScreenTimeLog, ScreenTimeSetting, WrongAnswerLog
from personalization.models import AvatarItem, ChildAvatar, GardenPlant
from progress.models import (
    DailyActivity, DailyCompetitionAward, DailyGameAttempt, DailyLeaderboardProfile, DailyLeagueMember,
    GameResult, LessonProgress,
)
from rewards.models import Reward

CHILD = {'child_id': 1}
PK = {'pk': 1}

# name -> reverse() kwargs
PRIVATE = {
    'user-me': {}, 'logout': {}, 'session': {}, 'delete-account': {}, 'change-password': {},
    'profile-list': {}, 'profile-detail': PK,
    'child-wallet': CHILD, 'child-streak': CHILD, 'child-spin': CHILD,
    'child-avatar': CHILD, 'purchase-avatar-item': CHILD,
    'garden-plants-list': {}, 'garden-plants-detail': PK,
    'reward-list': {}, 'reward-detail': PK,
    'cloud-sync': {}, 'mission-reward-claim': {},
    'lesson-progress-root-list': {}, 'lesson-progress-root-detail': PK,
    'lesson-progress-nested-list': {}, 'lesson-progress-nested-detail': PK,
    'game-results-root-list': {}, 'game-results-root-detail': PK,
    'game-results-nested-list': {}, 'game-results-nested-detail': PK,
    'daily-activity-list': {}, 'daily-activity-detail': PK,
    'daily-attempt': {}, 'daily-consent': {}, 'daily-family': {}, 'daily-trophies': {},
    'screen-time-settings': CHILD, 'screen-time-log': CHILD,
    'wrong-answers-list': {}, 'wrong-answers-detail': PK,
}

# Read-only public content. Writes must be refused (401/403/405).
PUBLIC_READ = {
    'lesson-list': {}, 'lesson-detail': PK, 'lesson-get-by-stable-id': {'stable_id': 'x'},
    'category-list': {}, 'category-detail': {'slug': 'x'},
    'character-asset-list': {}, 'character-asset-detail': {'asset_key': 'x'},
    'animal-audio': {'key': 'dog'},
    'question-list': {}, 'question-detail': PK, 'question-game-questions': {},
    'story-list': {}, 'story-detail': {'slug': 'x'},
    'rhyme-list': {}, 'rhyme-detail': {'slug': 'x'},
    'coloring-list': {}, 'coloring-detail': {'slug': 'x'},
    'worksheets-list': {}, 'worksheets-detail': {'slug': 'x'},
    'adventure-levels-list': {}, 'adventure-levels-detail': {'level_number': 1},
    'avatar-items-list': {}, 'avatar-items-detail': {'item_id': 'x'},
    'badges-list': {}, 'badges-detail': {'slug': 'x'},
    'stickers-list': {}, 'stickers-detail': {'slug': 'x'},
    'daily-board': {}, 'daily-winners': {},
}

# Public by design: they accept anonymous POSTs (credentials / answer checking).
PUBLIC_ACTIONS = {
    'register', 'register-send-otp', 'login', 'google-login', 'forgot-password', 'verify-reset-otp', 'reset-password',
    'question-submit-answer', 'api-root',
}

METHODS = ('get', 'post', 'put', 'patch', 'delete')


def _api_route_names():
    def walk(patterns, prefix=''):
        for p in patterns:
            if isinstance(p, URLResolver):
                yield from walk(p.url_patterns, prefix + str(p.pattern))
            else:
                yield prefix + str(p.pattern), p.name

    return {name for path, name in walk(get_resolver().url_patterns) if path.startswith('api')}


def _child_related_rows(child):
    return {
        relation.related_model.__name__: relation.related_model.objects.filter(**{relation.field.attname: child.pk})
        for relation in ChildProfile._meta.related_objects
        if isinstance(relation.field, (ForeignKey, OneToOneField))
    }


def _seed_daily_competition(child):
    day = '2026-12-07'
    DailyLeaderboardProfile.objects.create(child=child, alias='Blue Bear 1')
    DailyGameAttempt.objects.create(
        child=child, day=day, game='count', age_group='6-8', hints=0, time_ms=2000,
        correct=True, stars=3, points=100,
    )
    DailyLeagueMember.objects.create(child=child, week=day, age_group='6-8')
    DailyCompetitionAward.objects.create(child=child, kind='trophy', key='test-trophy', day=day, game='count')


class EndpointClassificationTests(TestCase):
    def test_every_api_route_is_classified(self):
        known = set(PRIVATE) | set(PUBLIC_READ) | PUBLIC_ACTIONS
        unclassified = _api_route_names() - known
        self.assertEqual(unclassified, set(), 'New API routes must be added to PRIVATE or PUBLIC_READ')

    def test_private_routes_return_401_for_every_method(self):
        client = APIClient()
        failures = []
        for name, kwargs in PRIVATE.items():
            url = reverse(name, kwargs=kwargs)
            for method in METHODS:
                status = getattr(client, method)(url, {}, format='json').status_code
                if status != 401:
                    failures.append(f'{method.upper()} {url} -> {status}')
        self.assertEqual(failures, [])

    def test_public_content_is_readable_but_not_writable(self):
        client = APIClient()
        failures = []
        for name, kwargs in PUBLIC_READ.items():
            url = reverse(name, kwargs=kwargs)
            status = client.get(url).status_code
            if status not in (200, 404):
                failures.append(f'GET {url} -> {status}')
            for method in ('post', 'put', 'patch', 'delete'):
                status = getattr(client, method)(url, {}, format='json').status_code
                if status not in (401, 403, 405):
                    failures.append(f'{method.upper()} {url} -> {status}')
        self.assertEqual(failures, [])

    def test_malformed_query_params_never_500(self):
        client = APIClient()
        for url in (
            '/api/questions/?lesson_id=abc',
            '/api/questions/?difficulty=hard',
            '/api/lessons/?difficulty=x',
            '/api/questions/game-questions/?lesson_id=1%27--',
        ):
            self.assertEqual(client.get(url).status_code, 200, url)


class _ParentFixture(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='audit-parent', password='Password123!')
        self.token = Token.objects.create(user=self.user)
        self.client = APIClient()
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.token.key}')
        self.child = ChildProfile.objects.create(parent=self.user, nickname='Kid')


class MissionRewardClaimTests(_ParentFixture):
    def test_claim_survives_wallet_sync_and_only_first_device_is_authorized(self):
        from django.utils import timezone
        url = '/api/progress/mission-rewards/'
        claim = {
            'child_profile_id': self.child.pk,
            'mission_ids': ['m-1', 'm-2'],
            'date': timezone.localdate().isoformat(),
            'device_id': 'device_alpha',
        }
        self.assertEqual(self.client.post(url, claim, format='json').json(), {'mission_ids': ['m-1', 'm-2']})
        sync = self.client.post('/api/sync/', {
            'child_profile_id': self.child.pk,
            'daily_claims': {'mission_chest_date': claim['date']},
        }, format='json')
        self.assertEqual(sync.status_code, 200)
        other_device = self.client.post(url, {**claim, 'device_id': 'device_beta'}, format='json')
        self.assertEqual(other_device.json(), {'mission_ids': []})
        self.assertEqual(self.client.post(url, claim, format='json').json(), {'mission_ids': ['m-1', 'm-2']})


class ChildDeletionPurgeTests(_ParentFixture):
    def test_deleting_a_child_leaves_no_orphan_rows(self):
        child = self.child
        level = AdventureLevel.objects.create(level_number=1, title='L1')
        ChildAdventureProgress.objects.create(child_profile=child, level=level)
        ChildWallet.objects.create(child_profile=child, total_coins=5)
        CoinTransaction.objects.create(child_profile=child, amount=5)
        DeviceCoinCounter.objects.create(child_profile=child, device_id='phone', spent_total=5)
        DailyStreak.objects.create(child_profile=child)
        LuckySpinHistory.objects.create(child_profile=child)
        ScreenTimeSetting.objects.create(child_profile=child)
        ScreenTimeLog.objects.create(child_profile=child, date='2026-01-01')
        WrongAnswerLog.objects.create(child_profile=child, question_text='q', user_answer='a', correct_answer='b')
        ChildAvatar.objects.create(child_profile=child)
        GardenPlant.objects.create(child_profile=child)
        LessonProgress.objects.create(child_profile=child, lesson_slug='l1')
        GameResult.objects.create(child_profile=child, game_type='quiz')
        DailyActivity.objects.create(child_profile=child, date='2026-01-01')
        Reward.objects.create(child_profile=child)
        _seed_daily_competition(child)

        # Every model pointing at ChildProfile must be covered by the fixture above.
        related = _child_related_rows(child)
        for model_name, rows in related.items():
            self.assertTrue(rows.exists(), f'fixture misses {model_name}')

        response = self.client.delete(f'/api/profiles/{child.id}/')
        self.assertEqual(response.status_code, 204)

        self.assertFalse(ChildProfile.objects.filter(id=child.id).exists())
        leftovers = {name: rows.count() for name, rows in related.items()}
        self.assertEqual({k: v for k, v in leftovers.items() if v}, {})

    def test_cannot_delete_another_parents_child(self):
        other = User.objects.create_user(username='other-parent', password='Password123!')
        foreign = ChildProfile.objects.create(parent=other, nickname='Not yours')
        self.assertEqual(self.client.delete(f'/api/profiles/{foreign.id}/').status_code, 404)
        self.assertTrue(ChildProfile.objects.filter(id=foreign.id).exists())


class WalletSpendSyncTests(_ParentFixture):
    def sync(self, coins, spent_total, **extra):
        payload = {'child_profile_id': self.child.id, 'wallet': {'coins': coins, 'stars': 0, 'spent_total': spent_total}}
        payload.update(extra)
        return self.client.post('/api/sync/', payload, format='json').json()

    def test_device_purchase_is_not_refunded_by_sync(self):
        ChildWallet.objects.create(child_profile=self.child, total_coins=100)
        state = self.sync(coins=50, spent_total=50)
        self.assertEqual(state['wallet']['total_coins'], 50)
        self.assertEqual(state['coins_spent_total'], 50)

    def test_resending_the_same_spend_is_idempotent(self):
        ChildWallet.objects.create(child_profile=self.child, total_coins=100)
        self.sync(coins=50, spent_total=50)
        state = self.sync(coins=50, spent_total=50)
        self.assertEqual(state['wallet']['total_coins'], 50)
        self.assertEqual(CoinTransaction.objects.filter(child_profile=self.child, transaction_type='device_spend').count(), 1)

    def test_offline_earnings_and_spending_both_survive(self):
        ChildWallet.objects.create(child_profile=self.child, total_coins=100)
        # Offline: earned 20, spent 50 -> device balance 70.
        state = self.sync(coins=70, spent_total=50)
        self.assertEqual(state['wallet']['total_coins'], 70)

    def test_other_device_earnings_are_kept_when_this_device_spends(self):
        ChildWallet.objects.create(child_profile=self.child, total_coins=130)  # another device earned 30
        state = self.sync(coins=50, spent_total=50)  # this device: 100 - 50
        self.assertEqual(state['wallet']['total_coins'], 80)

    def test_reset_clears_the_spend_ledger(self):
        ChildWallet.objects.create(child_profile=self.child, total_coins=100)
        self.sync(coins=50, spent_total=50)
        self.sync(coins=50, spent_total=0, is_reset=True)
        state = self.sync(coins=20, spent_total=30)  # fresh lifetime counter after the reset
        self.assertEqual(state['wallet']['total_coins'], 20)

    # ---- multi-device offline spending (per-device counters) ----
    def sync_device(self, device, coins, spent_total, earned_total=0):
        wallet = {'coins': coins, 'stars': 0, 'spent_total': spent_total, 'earned_total': earned_total, 'device_id': device}
        return self.client.post('/api/sync/', {'child_profile_id': self.child.id, 'wallet': wallet}, format='json').json()

    def _two_devices_online(self, balance=100):
        ChildWallet.objects.create(child_profile=self.child, total_coins=balance)
        self.sync_device('tablet-A', coins=balance, spent_total=0)
        self.sync_device('phone-B', coins=balance, spent_total=0)

    def test_offline_spends_on_two_devices_are_summed(self):
        self._two_devices_online()
        # Both go offline from 100: A spends 30, B spends 20.
        self.sync_device('tablet-A', coins=70, spent_total=30)
        state = self.sync_device('phone-B', coins=80, spent_total=20)
        self.assertEqual(state['wallet']['total_coins'], 50)
        self.assertEqual(state['coins_spent_total'], 20)  # B's own counter
        self.assertEqual(state['coins_spent_all_devices'], 50)
        # Resending either device's counters changes nothing.
        self.sync_device('tablet-A', coins=70, spent_total=30)
        state = self.sync_device('phone-B', coins=80, spent_total=20)
        self.assertEqual(state['wallet']['total_coins'], 50)
        self.assertEqual(CoinTransaction.objects.filter(child_profile=self.child, transaction_type='device_spend').count(), 2)

    def test_offline_earnings_and_spends_on_two_devices_all_count(self):
        self._two_devices_online()
        # A: earns 40, spends 30. B: earns 15, spends 20.
        self.sync_device('tablet-A', coins=110, spent_total=30, earned_total=40)
        state = self.sync_device('phone-B', coins=95, spent_total=20, earned_total=15)
        self.assertEqual(state['wallet']['total_coins'], 100 + 40 + 15 - 30 - 20)
        self.assertEqual(state['coins_earned_total'], 15)

    def test_counter_mode_client_cannot_mint_coins(self):
        self._two_devices_online()
        state = self.sync_device('tablet-A', coins=9_999_999, spent_total=0, earned_total=9_999_999)
        self.assertLessEqual(state['wallet']['total_coins'], 100 + 3000)
        self.assertLessEqual(state['coins_earned_total'], 3000)  # remainder is not acknowledged yet
        # Inflating only the balance (without earnings) is ignored in counter mode.
        before = state['wallet']['total_coins']
        state = self.sync_device('phone-B', coins=9_999_999, spent_total=0, earned_total=0)
        self.assertEqual(state['wallet']['total_coins'], before)

    def test_upgrading_device_is_not_charged_twice_for_legacy_spend(self):
        ChildWallet.objects.create(child_profile=self.child, total_coins=100)
        self.sync(coins=60, spent_total=40)  # old client, no device id
        # The same device upgrades: its counter (40 + 10 new) arrives with a device id.
        state = self.sync(coins=50, spent_total=50, device_id='tablet-A')
        self.assertEqual(state['wallet']['total_coins'], 50)  # only the new 10 is deducted

    def test_device_id_is_sanitised(self):
        ChildWallet.objects.create(child_profile=self.child, total_coins=100)
        self.sync(coins=90, spent_total=10, device_id='<script>"x"</script>' * 10)
        ids = list(DeviceCoinCounter.objects.filter(child_profile=self.child).values_list('device_id', flat=True))
        self.assertEqual(len(ids), 1)
        self.assertTrue(len(ids[0]) <= 64 and all(c.isalnum() or c in '-_' for c in ids[0]))

    # ---- coin inflation guard ----
    def test_client_cannot_mint_coins_beyond_the_earning_allowance(self):
        ChildWallet.objects.create(child_profile=self.child, total_coins=100)
        state = self.sync(coins=9_999_999, spent_total=0)
        self.assertEqual(state['wallet']['total_coins'], 100 + 3000)  # one full bucket at most
        state = self.sync(coins=9_999_999, spent_total=0)
        self.assertLessEqual(state['wallet']['total_coins'], 100 + 3000 + 5)  # bucket is empty now

    def test_allowance_refills_over_time(self):
        ChildWallet.objects.create(child_profile=self.child, total_coins=0)
        self.sync(coins=9_999_999, spent_total=0)
        wallet = ChildWallet.objects.get(child_profile=self.child)
        wallet.earn_bucket_at = timezone.now() - timedelta(minutes=30)
        wallet.save()
        state = self.sync(coins=9_999_999, spent_total=0)
        self.assertAlmostEqual(state['wallet']['total_coins'], 3000 + 600, delta=5)

    def test_normal_play_is_never_capped(self):
        ChildWallet.objects.create(child_profile=self.child, total_coins=100)
        state = self.sync(coins=340, spent_total=0)
        self.assertEqual(state['wallet']['total_coins'], 340)

    def test_newly_completed_lessons_extend_the_allowance(self):
        wallet = ChildWallet.objects.create(child_profile=self.child, total_coins=0, earn_bucket=0)
        wallet.earn_bucket_at = timezone.now()
        wallet.save()
        lessons = [{'lesson_id': f'gu-vyan-{k}', 'completed': True} for k in ('ka', 'kha', 'ga')]
        state = self.sync(coins=1000, spent_total=0, lessons=lessons)
        self.assertAlmostEqual(state['wallet']['total_coins'], 180, delta=2)  # 3 x 60

    def test_reset_cannot_set_an_inflated_balance(self):
        ChildWallet.objects.create(child_profile=self.child, total_coins=100)
        state = self.sync(coins=9_999_999, spent_total=0, is_reset=True)
        self.assertEqual(state['wallet']['total_coins'], 50)

    # ---- coin-shop unlocks follow the child across devices ----
    def sync_unlocks(self, unlocks, **extra):
        payload = {'child_profile_id': self.child.id, 'shop_unlocks': unlocks}
        payload.update(extra)
        return self.client.post('/api/sync/', payload, format='json').json()

    def test_shop_unlocks_are_unioned_across_devices(self):
        self.sync_unlocks({'scene_backdrops': ['space'], 'garden_decorations': ['swing']})
        state = self.sync_unlocks({'scene_backdrops': ['ocean'], 'stickers': ['st-panda']})
        self.assertEqual(sorted(state['shop_unlocks']['scene_backdrops']), ['ocean', 'space'])
        self.assertEqual(state['shop_unlocks']['garden_decorations'], ['swing'])
        self.assertEqual(state['shop_unlocks']['stickers'], ['st-panda'])
        # A device that sends nothing still receives everything.
        state = self.client.post('/api/sync/', {'child_profile_id': self.child.id}, format='json').json()
        self.assertEqual(sorted(state['shop_unlocks']['scene_backdrops']), ['ocean', 'space'])

    def test_shop_unlocks_are_sanitised_and_bounded(self):
        state = self.sync_unlocks({
            'scene_backdrops': ['space', 'space', 42, None, '  ', 'x' * 500],
            'unknown_kind': ['hack'],
            'garden_decorations': 'not-a-list',
        })
        backdrops = state['shop_unlocks']['scene_backdrops']
        self.assertEqual(backdrops[0], 'space')
        self.assertEqual(len(backdrops), 2)
        self.assertTrue(all(len(b) <= 120 for b in backdrops))
        self.assertNotIn('unknown_kind', state['shop_unlocks'])
        self.assertEqual(state['shop_unlocks']['garden_decorations'], [])
        state = self.sync_unlocks({'stickers': [f's{i}' for i in range(800)]})
        self.assertEqual(len(state['shop_unlocks']['stickers']), 500)

    def test_reset_clears_shop_unlocks(self):
        self.sync_unlocks({'scene_backdrops': ['space']})
        state = self.sync_unlocks({}, is_reset=True)
        self.assertEqual(state['shop_unlocks']['scene_backdrops'], [])

    def test_many_lessons_sync_in_constant_queries(self):
        lessons = [{'lesson_id': f'l-{i}', 'completed': True, 'stars': 2} for i in range(200)]
        with CaptureQueriesContext(connection) as ctx:
            self.client.post('/api/sync/', {'child_profile_id': self.child.id, 'lessons': lessons}, format='json')
        self.assertLess(len(ctx.captured_queries), 40)  # was ~2 queries per lesson (400+)
        self.assertEqual(LessonProgress.objects.filter(child_profile=self.child).count(), 200)
        # Second sync upgrades stars without new rows.
        lessons[0]['stars'] = 3
        self.client.post('/api/sync/', {'child_profile_id': self.child.id, 'lessons': lessons}, format='json')
        self.assertEqual(LessonProgress.objects.get(child_profile=self.child, lesson_slug='l-0').stars, 3)
        self.assertEqual(LessonProgress.objects.filter(child_profile=self.child).count(), 200)


class AvatarPurchaseTests(_ParentFixture):
    def setUp(self):
        super().setUp()
        AvatarItem.objects.create(item_id='crown', name='Crown', price_coins=30)
        ChildWallet.objects.create(child_profile=self.child, total_coins=100)

    def test_double_tap_purchase_charges_once(self):
        url = f'/api/personalization/purchase/{self.child.id}/'
        self.assertEqual(self.client.post(url, {'item_id': 'crown'}, format='json').status_code, 200)
        self.assertEqual(self.client.post(url, {'item_id': 'crown'}, format='json').status_code, 200)
        self.assertEqual(ChildWallet.objects.get(child_profile=self.child).total_coins, 70)
        self.assertEqual(CoinTransaction.objects.filter(child_profile=self.child).count(), 1)

    def test_avatar_put_rejects_non_strings_and_clips_long_values(self):
        url = f'/api/personalization/avatar/{self.child.id}/'
        self.assertEqual(self.client.put(url, {'base_avatar': {'x': 1}}, format='json').status_code, 400)
        response = self.client.put(url, {'base_avatar': 'a' * 500, 'unlocked_items': ['hat', {'bad': 1}]}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()['base_avatar']), 50)
        self.assertEqual(response.json()['unlocked_items'], ['hat'])


class BackendBugFixRegressionTests(_ParentFixture):
    def test_nested_progress_routes_not_shadowed(self):
        for url in ('/api/progress/lessons/', '/api/progress/games/', '/api/progress/activity/'):
            res = self.client.get(url)
            self.assertEqual(res.status_code, 200, f'Expected 200 for {url}, got {res.status_code}')

    def test_animal_audio_path_traversal_rejected(self):
        res = self.client.get('/api/lessons/animal-audio/../../settings.py/')
        self.assertIn(res.status_code, (400, 404))
        res_direct = self.client.get('/api/lessons/animal-audio/..%5C..%5Csettings/')
        self.assertEqual(res_direct.status_code, 400)

    def test_unbounded_int_params_do_not_500(self):
        res_q = self.client.get('/api/questions/game-questions/', {'lesson_id': '9' * 40, 'difficulty': '9' * 20})
        self.assertEqual(res_q.status_code, 200)
        res_l = self.client.get('/api/lessons/', {'difficulty': '9' * 20})
        self.assertEqual(res_l.status_code, 200)

    def test_garden_plant_idor_returns_404(self):
        other_user = User.objects.create_user(username='other_parent', password='x')
        other_child = ChildProfile.objects.create(parent=other_user, nickname='Other')
        res = self.client.post(
            '/api/personalization/garden/',
            {'child_profile_id': other_child.id, 'slot_index': 0, 'plant_type': 'rose', 'stage': 'seed', 'water_count': 1},
            format='json',
        )
        self.assertEqual(res.status_code, 404)

    def test_login_ignores_session_csrf(self):
        csrf_user = User.objects.create_user(username='csrf_parent', password='StrongPassword123!')
        csrf_client = APIClient(enforce_csrf_checks=True)
        csrf_client.force_login(csrf_user)
        res = csrf_client.post('/api/auth/login/', {'username': 'csrf_parent', 'password': 'StrongPassword123!'}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertIn('token', res.json())

    def test_cloud_sync_reset_and_game_stats_and_last_active(self):
        GardenPlant.objects.create(child_profile=self.child, slot_index=0, plant_type='tulip', stage='seedling', water_count=3)
        ChildAvatar.objects.create(child_profile=self.child, base_avatar='boy', unlocked_items=['crown'])
        res_reset = self.client.post(
            '/api/sync/',
            {'child_profile_id': self.child.id, 'is_reset': True},
            format='json',
        )
        self.assertEqual(res_reset.status_code, 200)
        self.assertEqual(GardenPlant.objects.filter(child_profile=self.child).count(), 0)
        self.assertEqual(ChildAvatar.objects.get(child_profile=self.child).unlocked_items, [])

        res_sync = self.client.post(
            '/api/sync/',
            {
                'child_profile_id': self.child.id,
                'streak': 4,
                'last_active_date': '2026-11-26',
                'game_stats': {'math-quiz': {'highScore': 95, 'timesPlayed': 3}},
            },
            format='json',
        )
        self.assertEqual(res_sync.status_code, 200)
        self.assertEqual(GameResult.objects.filter(child_profile=self.child, game_type='math-quiz').count(), 1)
        self.assertEqual(GameResult.objects.get(child_profile=self.child, game_type='math-quiz').score, 95)


class AccountDeletionPurgeTests(_ParentFixture):
    def test_delete_account_purges_user_token_children_and_all_related_data(self):
        child = self.child
        level = AdventureLevel.objects.create(level_number=1, title='L1')
        ChildAdventureProgress.objects.create(child_profile=child, level=level)
        ChildWallet.objects.create(child_profile=child, total_coins=50)
        CoinTransaction.objects.create(child_profile=child, amount=50)
        DeviceCoinCounter.objects.create(child_profile=child, device_id='web', spent_total=10)
        DailyStreak.objects.create(child_profile=child)
        LuckySpinHistory.objects.create(child_profile=child)
        ScreenTimeSetting.objects.create(child_profile=child)
        ScreenTimeLog.objects.create(child_profile=child, date='2026-12-03')
        WrongAnswerLog.objects.create(child_profile=child, question_text='q', user_answer='a', correct_answer='b')
        ChildAvatar.objects.create(child_profile=child)
        GardenPlant.objects.create(child_profile=child)
        LessonProgress.objects.create(child_profile=child, lesson_slug='gu-swar-a', completed=True)
        GameResult.objects.create(child_profile=child, game_type='quiz', score=5)
        DailyActivity.objects.create(child_profile=child, date='2026-12-03', games_played=1)
        Reward.objects.create(child_profile=child, reward_type='badge', title='Starter', icon='*', points=10)
        _seed_daily_competition(child)
        related = _child_related_rows(child)
        for model_name, rows in related.items():
            self.assertTrue(rows.exists(), f'fixture misses {model_name}')

        # Wrong password must fail without deleting anything
        bad_res = self.client.post('/api/auth/delete-account/', {'password': 'wrong-password'}, format='json')
        self.assertEqual(bad_res.status_code, 400)
        self.assertTrue(User.objects.filter(pk=self.user.pk).exists())

        # Valid deletion requires the parent's password
        res = self.client.post('/api/auth/delete-account/', {'password': 'Password123!'}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertFalse(User.objects.filter(pk=self.user.pk).exists())
        self.assertFalse(Token.objects.filter(key=self.token.key).exists())
        self.assertFalse(ChildProfile.objects.filter(pk=child.pk).exists())
        leftovers = {name: rows.count() for name, rows in related.items()}
        self.assertEqual({k: v for k, v in leftovers.items() if v}, {})
        # Old token must no longer authenticate
        self.assertEqual(self.client.get('/api/auth/me/').status_code, 401)

    def test_delete_http_method_supported_with_matching_password(self):
        res = self.client.delete('/api/auth/delete-account/', {'password': 'Password123!'}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertFalse(User.objects.filter(pk=self.user.pk).exists())
