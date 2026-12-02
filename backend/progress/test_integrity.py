"""
Regressions from the live QA pass: coins lost on sign-up, refunds by a newly connected device,
double charging upgrading clients, and progress forged with made-up lesson ids.
"""
from datetime import timedelta

from django.contrib.auth.models import User
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from child_profiles.models import ChildProfile
from gamification.models import ChildWallet
from progress.models import LessonProgress
from rewards.models import Reward


class _SyncCase(TestCase):
    def setUp(self):
        self.parent = User.objects.create_user(username='integrity', password='Sunflower#2026')
        self.child = ChildProfile.objects.create(nickname='Asha', age_group='4-6', parent=self.parent)
        self.api = APIClient()
        self.api.force_authenticate(self.parent)

    def sync(self, **payload):
        res = self.api.post('/api/sync/', {'child_profile_id': self.child.id, **payload}, format='json')
        self.assertEqual(res.status_code, 200, res.content)
        return res.json()

    def wallet(self, device, coins, spent=0, earned=0, stars=0):
        return {'coins': coins, 'stars': stars, 'spent_total': spent, 'earned_total': earned, 'device_id': device}

    @staticmethod
    def shown_on_device(state, earned, spent=0):
        """The balance the app displays after a sync (mergeServerProgress, counter mode)."""
        return (
            state['wallet']['total_coins']
            + max(0, earned - state['coins_earned_total'])
            - max(0, spent - state['coins_spent_total'])
        )


class SignUpCoinsTests(_SyncCase):
    def test_guest_balance_above_the_cap_survives_sign_up(self):
        state = self.sync(wallet=self.wallet('phone', 5000, earned=4950))
        self.assertEqual(state['wallet']['total_coins'], 3000)
        self.assertEqual(self.shown_on_device(state, 4950), 5000)
        # The held-back part is credited as the allowance refills, and never more than that.
        for _ in range(3):
            ChildWallet.objects.filter(child_profile=self.child).update(
                earn_bucket_at=timezone.now() - timedelta(hours=3)
            )
            state = self.sync(wallet=self.wallet('phone', 5000, earned=4950))
            self.assertEqual(self.shown_on_device(state, 4950), 5000)
        self.assertEqual(state['wallet']['total_coins'], 5000)

    def test_guest_who_also_spent_coins_keeps_the_exact_balance(self):
        # Earned 4950 + starter 50, spent 4000 in the shops: 1000 left.
        state = self.sync(wallet=self.wallet('phone', 1000, spent=4000, earned=4950))
        self.assertEqual(state['wallet']['total_coins'], 1000)
        self.assertEqual(self.shown_on_device(state, 4950, 4000), 1000)


class LateDeviceTests(_SyncCase):
    def _two_devices_spend_fifty(self):
        ChildWallet.objects.create(child_profile=self.child, total_coins=100)
        self.sync(wallet=self.wallet('a', 100, earned=50))
        self.sync(wallet=self.wallet('b', 100))
        self.sync(wallet=self.wallet('a', 70, spent=30, earned=50))
        state = self.sync(wallet=self.wallet('b', 80, spent=20))
        self.assertEqual(state['wallet']['total_coins'], 50)

    def test_third_device_with_a_stale_balance_refunds_nothing(self):
        self._two_devices_spend_fifty()
        state = self.sync(wallet=self.wallet('c', 100))
        self.assertEqual(state['wallet']['total_coins'], 50)
        self.assertEqual(self.shown_on_device(state, 0), 50)

    def test_third_device_still_contributes_its_own_unsynced_earnings(self):
        self._two_devices_spend_fifty()
        state = self.sync(wallet=self.wallet('c', 115, earned=15))  # stale 100 + 15 earned offline
        self.assertEqual(state['wallet']['total_coins'], 65)

    def test_old_clients_without_a_device_id_cannot_refund_either(self):
        self._two_devices_spend_fifty()
        state = self.sync(wallet={'coins': 100, 'stars': 0, 'spent_total': 0})
        self.assertEqual(state['wallet']['total_coins'], 50)


class UpgradeLedgerTests(_SyncCase):
    def test_spend_synced_by_the_old_app_is_not_charged_again_after_the_upgrade(self):
        self.sync(wallet={'coins': 100, 'stars': 0, 'spent_total': 0})
        self.sync(wallet={'coins': 60, 'stars': 0, 'spent_total': 40})
        state = self.sync(wallet=self.wallet('new-app', 50, spent=50, earned=50))
        self.assertEqual(state['coins_spent_all_devices'], 50)
        self.assertEqual(state['wallet']['total_coins'], 50)

    def test_old_app_keeps_earning_and_spending_after_adopting_the_account_balance(self):
        self.sync(wallet=self.wallet('new-app', 100, earned=50))
        self.sync(wallet=self.wallet('new-app', 70, spent=30, earned=50))
        state = self.sync(wallet={'coins': 50, 'stars': 0, 'spent_total': 0})
        self.assertEqual((state['wallet']['total_coins'], state['coins_spent_total']), (70, 30))
        # The old app adopted 70 coins / 30 spent, then earned 10 and spent 5.
        state = self.sync(wallet={'coins': 75, 'stars': 0, 'spent_total': 35})
        self.assertEqual(state['wallet']['total_coins'], 75)
        self.assertEqual(state['coins_spent_all_devices'], 35)


class ForgedProgressTests(_SyncCase):
    def fake(self, count=30, batch=0):
        return [
            {'lesson_id': f'{p}fake-{batch}-{i}', 'completed': True, 'stars': 3}
            for p in ('gu-', 'en-alpha-', 'num-') for i in range(count // 3)
        ]

    def test_made_up_lessons_earn_no_certificates_and_are_not_echoed(self):
        state = self.sync(lessons=self.fake(), wallet=self.wallet('a', 50, stars=99))
        self.assertEqual(state['certificates'], [])
        # The app evaluates certificates from the lessons it receives, so fakes must not come back.
        self.assertEqual(state['lessons'], [])

    def test_made_up_lessons_posted_one_by_one_earn_no_certificates(self):
        for i in range(6):
            self.api.post('/api/progress/', {'child_profile': self.child.id, 'lesson_slug': f'gu-x{i}'}, format='json')
        self.assertEqual(LessonProgress.objects.filter(child_profile=self.child).count(), 6)
        self.assertEqual(self.sync()['certificates'], [])

    def test_real_lessons_stories_and_rhymes_count(self):
        ids = ['gu-vyan-ka', 'gu-vyan-kha', 'en-alpha-a', 'story-crow', 'rhyme-twinkle']
        state = self.sync(lessons=[{'lesson_id': i, 'completed': True} for i in ids])
        self.assertEqual([c['id'] for c in state['certificates']], ['cert-first-steps'])
        self.assertEqual({row['lesson_slug'] for row in state['lessons']}, set(ids))

    def test_made_up_lessons_do_not_raise_the_coin_cap(self):
        self.sync(wallet=self.wallet('a', 50))
        for batch in range(3):
            state = self.sync(lessons=self.fake(499, batch), wallet=self.wallet('a', 0, earned=100_000 * (batch + 1)))
        self.assertLessEqual(state['wallet']['total_coins'], 3050)

    def test_stars_are_bounded_by_what_the_child_can_have_earned(self):
        state = self.sync(wallet=self.wallet('a', 50, stars=9_999_999))
        self.assertLess(state['wallet']['total_stars'], 1000)
        state = self.sync(
            wallet=self.wallet('a', 50, stars=9_999_999),
            game_stats={f'g{i}': {'timesPlayed': 10_000, 'highScore': 1} for i in range(50)},
        )
        self.assertLess(state['wallet']['total_stars'], 1000)
        state = self.sync(is_reset=True, lessons=[], wallet=self.wallet('a', 50, stars=9_999_999))
        self.assertLess(state['wallet']['total_stars'], 1000)

    def test_normal_star_counts_are_untouched(self):
        self.assertEqual(self.sync(wallet=self.wallet('a', 50, stars=120))['wallet']['total_stars'], 120)

    def test_certificates_cannot_be_created_through_the_rewards_endpoint(self):
        for kind in ('certificate', ' Certificate ', 'CERTIFICATE'):
            res = self.api.post(
                '/api/rewards/',
                {'child_profile': self.child.id, 'reward_type': kind, 'title': 'cert-games-champion', 'icon': 'x'},
                format='json',
            )
            self.assertIn(res.status_code, (400, 403), kind)
        self.assertFalse(Reward.objects.exists())
        self.assertEqual(self.sync()['certificates'], [])
        ok = self.api.post(
            '/api/rewards/', {'child_profile': self.child.id, 'reward_type': 'badge', 'title': 'B', 'icon': '⭐'}, format='json'
        )
        self.assertEqual(ok.status_code, 201)
