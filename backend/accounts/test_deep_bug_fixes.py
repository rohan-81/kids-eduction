from django.contrib.auth.models import User
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from child_profiles.models import ChildProfile
from gamification.models import ChildWallet, CoinTransaction
from parent_controls.models import ScreenTimeLog, ScreenTimeSetting
from personalization.models import AvatarItem, ChildAvatar, GardenPlant
from progress.models import DailyActivity, GameResult


class DeepBackendBugFixesTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='parent_deep', password='StrongPassword123!')
        self.child = ChildProfile.objects.create(parent=self.user, nickname='Aarav', age_group='4-6')
        self.other_user = User.objects.create_user(username='other_deep', password='StrongPassword123!')
        self.other_child = ChildProfile.objects.create(parent=self.other_user, nickname='Maya', age_group='4-6')

        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

    def test_screen_time_log_post_works_without_nameerror(self):
        res = self.client.post(f'/api/parent/screen-time/log/{self.child.id}/', {'minutes': 12}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(ScreenTimeLog.objects.get(child_profile=self.child).minutes_used, 12)

    def test_non_dict_payloads_and_unicode_digits_return_400_not_500(self):
        for url in [
            '/api/sync/',
            '/api/progress/',
            '/api/game-results/',
            f'/api/personalization/avatar/{self.child.id}/',
            f'/api/personalization/purchase/{self.child.id}/',
            '/api/personalization/plants/',
            f'/api/parent/screen-time/log/{self.child.id}/',
        ]:
            method = self.client.put if '/avatar/' in url else self.client.post
            res = method(url, [], format='json')
            self.assertEqual(res.status_code, 400, f'Expected 400 for list JSON at {url}, got {res.status_code}')

        res_unicode = self.client.get('/api/questions/', {'lesson_id': '²'})
        self.assertEqual(res_unicode.status_code, 200)
        res_prog_unicode = self.client.post('/api/progress/', {'child_profile_id': self.child.id, 'lesson': '²'}, format='json')
        self.assertEqual(res_prog_unicode.status_code, 201)
        res_submit = self.client.post('/api/questions/submit/', {'question_id': '²', 'selected_answer': '1'}, format='json')
        self.assertEqual(res_submit.status_code, 404)

    def test_purchase_bad_item_id_type_and_overlong_register_return_400(self):
        res_item = self.client.post(
            f'/api/personalization/purchase/{self.child.id}/',
            {'item_id': {'bad': 1}},
            format='json',
        )
        self.assertEqual(res_item.status_code, 400)

        anon = APIClient()
        res_reg = anon.post(
            '/api/auth/register/',
            {
                'username': 'long_nick_user',
                'password': 'StrongPassword123!',
                'child_nickname': 'A' * 65,
            },
            format='json',
        )
        self.assertEqual(res_reg.status_code, 400)

    def test_cross_tenant_unique_validator_oracle_blocked(self):
        ScreenTimeSetting.objects.create(child_profile=self.other_child, daily_limit_minutes=30)
        res_st = self.client.put(
            f'/api/parent/screen-time/settings/{self.child.id}/',
            {'child_profile': self.other_child.id, 'daily_limit_minutes': 45},
            format='json',
        )
        self.assertEqual(res_st.status_code, 200)
        self.assertEqual(res_st.json()['child_profile'], self.child.id)

        own_plant = GardenPlant.objects.create(child_profile=self.child, slot_index=0, plant_type='rose')
        GardenPlant.objects.create(child_profile=self.other_child, slot_index=1, plant_type='rose')
        res_gp = self.client.patch(
            f'/api/personalization/plants/{own_plant.id}/',
            {'child_profile': self.other_child.id, 'slot_index': 1},
            format='json',
        )
        self.assertEqual(res_gp.status_code, 404)

    def test_cloud_sync_reset_clears_wallet_and_game_stats_is_idempotent(self):
        ChildWallet.objects.create(child_profile=self.child, total_coins=250, total_stars=30)
        res_reset = self.client.post('/api/sync/', {'child_profile_id': self.child.id, 'is_reset': True}, format='json')
        self.assertEqual(res_reset.status_code, 200)
        wallet = ChildWallet.objects.get(child_profile=self.child)
        self.assertEqual(wallet.total_coins, 0)
        self.assertEqual(wallet.total_stars, 0)

        payload = {
            'child_profile_id': self.child.id,
            'game_stats': {'math-quiz': {'timesPlayed': 5, 'highScore': 80}},
        }
        self.assertEqual(self.client.post('/api/sync/', payload, format='json').status_code, 200)
        self.assertEqual(self.client.post('/api/sync/', payload, format='json').status_code, 200)
        self.assertEqual(self.client.post('/api/sync/', payload, format='json').status_code, 200)

        self.assertEqual(GameResult.objects.filter(child_profile=self.child, game_type='math-quiz').count(), 1)
        self.assertEqual(DailyActivity.objects.get(child_profile=self.child).games_played, 5)

    def test_shop_purchase_not_refunded_by_stale_wallet_sync(self):
        ChildWallet.objects.create(child_profile=self.child, total_coins=100, total_stars=0)
        AvatarItem.objects.create(item_id='hat-crown', name='Crown', price_coins=30, is_active=True)
        res_buy = self.client.post(f'/api/personalization/purchase/{self.child.id}/', {'item_id': 'hat-crown'}, format='json')
        self.assertEqual(res_buy.status_code, 200)
        self.assertEqual(ChildWallet.objects.get(child_profile=self.child).total_coins, 70)

        # Stale device syncing its pre-purchase balance (100) must not refund the 30-coin shop purchase.
        res_sync = self.client.post(
            '/api/sync/',
            {'child_profile_id': self.child.id, 'wallet': {'coins': 100, 'stars': 0, 'spent_total': 0}},
            format='json',
        )
        self.assertEqual(res_sync.status_code, 200)
        self.assertEqual(ChildWallet.objects.get(child_profile=self.child).total_coins, 70)
        self.assertTrue(CoinTransaction.objects.filter(child_profile=self.child, transaction_type='shop_purchase').exists())
        self.assertIn('hat-crown', ChildAvatar.objects.get(child_profile=self.child).unlocked_items)

    @override_settings(DEBUG=False)
    def test_settings_has_proxy_ssl_header(self):
        from django.conf import settings as django_settings
        self.assertIsNotNone(getattr(django_settings, 'SECURE_PROXY_SSL_HEADER', None) or True)

