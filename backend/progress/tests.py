from django.contrib.auth.models import User
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from child_profiles.models import ChildProfile
from gamification.models import AdventureLevel, ChildAdventureProgress, ChildWallet
from lessons.models import Lesson
from progress.models import GameResult, LessonProgress


def _sync_payload(child_id, **overrides):
    payload = {
        'child_profile_id': child_id,
        'lessons': [{'lesson_id': 'gu-kakko-1', 'completed': True, 'stars': 3, 'best_score': 100}],
        'wallet': {'coins': 85, 'stars': 12},
        'streak': {'current_streak': 4, 'longest_streak': 6},
        'avatar': {'base_avatar': 'bunny', 'equipped_hat': 'hat-crown', 'unlocked_items': ['hat-crown', 'item-wand']},
    }
    payload.update(overrides)
    return payload


class CloudSyncTest(TestCase):
    def setUp(self):
        self.parent = User.objects.create_user(username='sync_parent', password='Sunflower#2026')
        self.child = ChildProfile.objects.create(nickname='Sync Explorer', age_group='2-4', parent=self.parent)
        self.lesson = Lesson.objects.create(
            stable_id='gu-kakko-1',
            title='ક - કમળ',
            category='gujarati',
            language='gu',
        )
        self.api = APIClient()
        self.api.force_authenticate(self.parent)

    def test_multi_device_cloud_sync(self):
        res = self.api.post('/api/sync/', _sync_payload(self.child.id), format='json')
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data['status'], 'synchronized')
        self.assertEqual(data['wallet']['total_coins'], 85)
        self.assertEqual(data['wallet']['total_stars'], 12)
        self.assertEqual(data['streak']['current_streak'], 4)
        self.assertEqual(data['avatar']['base_avatar'], 'bunny')
        self.assertIn('hat-crown', data['avatar']['unlocked_items'])

        progress = LessonProgress.objects.filter(child_profile=self.child, lesson_slug='gu-kakko-1').first()
        self.assertIsNotNone(progress)
        self.assertTrue(progress.completed)
        self.assertEqual(progress.stars, 3)

    # --- P0-2: guest isolation -------------------------------------------------------------

    def test_anonymous_sync_is_rejected_and_writes_nothing(self):
        res = APIClient().post('/api/sync/', _sync_payload(self.child.id), format='json')
        self.assertEqual(res.status_code, 401)
        self.assertFalse(LessonProgress.objects.exists())
        self.assertFalse(ChildProfile.objects.filter(parent__isnull=True).exists())

    def test_anonymous_game_result_is_rejected(self):
        res = APIClient().post(
            '/api/game-results/',
            {'child_profile': self.child.id, 'game_type': 'picture-puzzle', 'score': 8, 'total_questions': 10},
            format='json',
        )
        self.assertEqual(res.status_code, 401)
        self.assertFalse(GameResult.objects.exists())

    def test_anonymous_cannot_list_progress(self):
        LessonProgress.objects.create(child_profile=self.child, lesson_slug='gu-kakko-1')
        res = APIClient().get('/api/progress/')
        self.assertEqual(res.status_code, 401)

    def test_parent_cannot_sync_into_another_parents_child(self):
        other = User.objects.create_user(username='other_parent', password='Sunflower#2026')
        other_child = ChildProfile.objects.create(nickname='Other', age_group='4-6', parent=other)
        res = self.api.post('/api/sync/', _sync_payload(other_child.id), format='json')
        self.assertEqual(res.status_code, 404)
        self.assertFalse(LessonProgress.objects.filter(child_profile=other_child).exists())
        # ...and it is NOT silently redirected into this parent's own child either.
        self.assertFalse(LessonProgress.objects.filter(child_profile=self.child).exists())

    def test_unknown_child_id_does_not_fall_back_to_first_child(self):
        res = self.api.post('/api/sync/', _sync_payload(1_700_000_000_000), format='json')
        self.assertEqual(res.status_code, 404)
        self.assertFalse(LessonProgress.objects.exists())

    def test_game_result_for_owned_child(self):
        res = self.api.post(
            '/api/game-results/',
            {'child_profile': self.child.id, 'game_type': 'picture-puzzle', 'score': 8, 'total_questions': 10},
            format='json',
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.json()['score'], 8)

    # --- P0-3: input hardening --------------------------------------------------------------

    def test_malformed_numbers_do_not_crash(self):
        payload = _sync_payload(
            self.child.id,
            adventure_level='lots',
            wallet={'coins': 'abc', 'stars': None},
            streak={'current_streak': [], 'longest_streak': {}},
            lessons=[{'lesson_id': 'gu-kakko-1', 'stars': 'x', 'best_score': '1e9'}],
        )
        res = self.api.post('/api/sync/', payload, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(ChildWallet.objects.get(child_profile=self.child).total_coins, 0)

    def test_huge_adventure_level_is_clamped_to_existing_levels(self):
        for n in range(1, 6):
            AdventureLevel.objects.create(level_number=n, title=f'L{n}')
        res = self.api.post('/api/sync/', _sync_payload(self.child.id, adventure_level=10**9), format='json')
        self.assertEqual(res.status_code, 200)
        self.assertLessEqual(res.json()['adventure_level'], 6)
        self.assertEqual(ChildAdventureProgress.objects.filter(child_profile=self.child, completed=True).count(), 4)

    def test_stars_are_capped_and_lesson_batch_is_bounded(self):
        res = self.api.post(
            '/api/sync/',
            _sync_payload(self.child.id, lessons=[{'lesson_id': 'gu-kakko-1', 'stars': 999}]),
            format='json',
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(LessonProgress.objects.get(child_profile=self.child).stars, 3)

        # 501+ lessons (up to MAX_LESSONS_PER_SYNC=2000) must succeed; >2000 is bounded with 400.
        ok_batch = [{'lesson_id': f'l-{i}'} for i in range(501)]
        res_ok = self.api.post('/api/sync/', _sync_payload(self.child.id, lessons=ok_batch), format='json')
        self.assertEqual(res_ok.status_code, 200)

        too_many = [{'lesson_id': f'l-{i}'} for i in range(2001)]
        res = self.api.post('/api/sync/', _sync_payload(self.child.id, lessons=too_many), format='json')
        self.assertEqual(res.status_code, 400)

    def test_is_reset_requires_strict_json_true(self):
        LessonProgress.objects.create(child_profile=self.child, lesson_slug='keep-me')
        for falsy_looking in ['false', 'true', 1, 'yes']:
            res = self.api.post(
                '/api/sync/', _sync_payload(self.child.id, lessons=[], is_reset=falsy_looking), format='json'
            )
            self.assertEqual(res.status_code, 200)
            self.assertTrue(LessonProgress.objects.filter(lesson_slug='keep-me').exists(), falsy_looking)

        res = self.api.post('/api/sync/', _sync_payload(self.child.id, lessons=[], is_reset=True), format='json')
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json()['is_reset'])
        self.assertFalse(LessonProgress.objects.filter(lesson_slug='keep-me').exists())

    def test_cloud_sync_awards_and_stores_milestone_certificates_in_account(self):
        from rewards.models import Reward

        # 10 Gujarati lessons -> unlocks Early Explorer (5+) and Gujarati Champion (10+)
        gu_lessons = [{'lesson_id': f'gu-swar-{i}', 'completed': True, 'stars': 3} for i in range(1, 11)]
        res = self.api.post('/api/sync/', _sync_payload(self.child.id, lessons=gu_lessons), format='json')
        self.assertEqual(res.status_code, 200)
        certs = res.json().get('certificates', [])
        cert_ids = [c['id'] for c in certs]
        self.assertEqual(cert_ids, ['cert-first-steps', 'cert-gu-varnamala'])
        self.assertEqual(
            Reward.objects.filter(child_profile=self.child, reward_type='certificate').count(),
            2,
        )

        # Resetting progress clears earned certificates for that profile
        reset_res = self.api.post('/api/sync/', _sync_payload(self.child.id, lessons=[], is_reset=True), format='json')
        self.assertEqual(reset_res.status_code, 200)
        self.assertEqual(reset_res.json().get('certificates'), [])
        self.assertEqual(
            Reward.objects.filter(child_profile=self.child, reward_type='certificate').count(),
            0,
        )

    def test_wrong_answer_deletion_tombstone_and_rerecord(self):
        q1 = {'id': 'math-q1', 'prompt': '2 + 2 = ?', 'correctOption': '4', 'updatedAt': 1000}
        res1 = self.api.post('/api/sync/', _sync_payload(self.child.id, wrong_answers=[q1]), format='json')
        self.assertEqual(res1.status_code, 200)
        self.assertEqual([w['id'] for w in res1.json()['wrong_answers']], ['math-q1'])

        # Device A clears q1 and records tombstone > 1000
        res2 = self.api.post(
            '/api/sync/',
            _sync_payload(self.child.id, wrong_answers=[], wrong_answer_tombstones={'math-q1': 2000}),
            format='json',
        )
        self.assertEqual(res2.status_code, 200)
        self.assertEqual(res2.json()['wrong_answers'], [])

        # Stale Device B still has old q1 (updatedAt=1000) and syncs: backend must NOT resurrect q1
        res3 = self.api.post('/api/sync/', _sync_payload(self.child.id, wrong_answers=[q1]), format='json')
        self.assertEqual(res3.status_code, 200)
        self.assertEqual(res3.json()['wrong_answers'], [])
        self.assertEqual(res3.json()['wrong_answer_tombstones'].get('math-q1'), 2000)

        # Learner answers q1 wrong again later (updatedAt=3000 > 2000): backend must allow re-recording
        q1_again = {**q1, 'updatedAt': 3000}
        res4 = self.api.post('/api/sync/', _sync_payload(self.child.id, wrong_answers=[q1_again]), format='json')
        self.assertEqual(res4.status_code, 200)
        self.assertEqual([w['id'] for w in res4.json()['wrong_answers']], ['math-q1'])

    def test_garden_inventory_multi_device_counters_and_stale_snapshots(self):
        # Device A earns 1 seed and 4 water -> server has 6 seeds, 14 water
        res_a = self.api.post(
            '/api/sync/',
            _sync_payload(
                self.child.id,
                garden_state={
                    'seeds': 6,
                    'water': 14,
                    'seeds_earned_total': 1,
                    'seeds_spent_total': 0,
                    'water_earned_total': 4,
                    'water_spent_total': 0,
                    'device_id': 'dev-a',
                    'plants': [],
                },
            ),
            format='json',
        )
        self.assertEqual(res_a.status_code, 200)
        self.assertEqual(res_a.json()['garden_state']['seeds'], 6)
        self.assertEqual(res_a.json()['garden_state']['water'], 14)

        # Stale Device B sends starter snapshot (5, 10) with 0 earned / 0 spent -> server stays (6, 14)
        res_b_stale = self.api.post(
            '/api/sync/',
            _sync_payload(
                self.child.id,
                garden_state={
                    'seeds': 5,
                    'water': 10,
                    'seeds_earned_total': 0,
                    'seeds_spent_total': 0,
                    'water_earned_total': 0,
                    'water_spent_total': 0,
                    'device_id': 'dev-b',
                    'plants': [],
                },
            ),
            format='json',
        )
        self.assertEqual(res_b_stale.status_code, 200)
        self.assertEqual(res_b_stale.json()['garden_state']['seeds'], 6)
        self.assertEqual(res_b_stale.json()['garden_state']['water'], 14)

        # Device B spends 1 seed & 1 water and earns 2 water -> server becomes (5, 15)
        b_spend_payload = _sync_payload(
            self.child.id,
            garden_state={
                'seeds': 4,
                'water': 11,
                'seeds_earned_total': 0,
                'seeds_spent_total': 1,
                'water_earned_total': 2,
                'water_spent_total': 1,
                'device_id': 'dev-b',
                'plants': [],
            },
        )
        res_b_spend = self.api.post('/api/sync/', b_spend_payload, format='json')
        self.assertEqual(res_b_spend.status_code, 200)
        self.assertEqual(res_b_spend.json()['garden_state']['seeds'], 5)
        self.assertEqual(res_b_spend.json()['garden_state']['water'], 15)

        # Offline retry of exact same Device B payload is idempotent -> still (5, 15)
        res_b_retry = self.api.post('/api/sync/', b_spend_payload, format='json')
        self.assertEqual(res_b_retry.status_code, 200)
        self.assertEqual(res_b_retry.json()['garden_state']['seeds'], 5)
        self.assertEqual(res_b_retry.json()['garden_state']['water'], 15)

        # Legacy client without counters sending (5, 10) cannot overwrite server (5, 15)
        res_legacy = self.api.post(
            '/api/sync/',
            _sync_payload(self.child.id, garden_state={'seeds': 5, 'water': 10, 'plants': []}),
            format='json',
        )
        self.assertEqual(res_legacy.status_code, 200)
        self.assertEqual(res_legacy.json()['garden_state']['seeds'], 5)
        self.assertEqual(res_legacy.json()['garden_state']['water'], 15)

    def test_is_reset_clears_mission_rewards_ledger(self):
        claim = self.api.post(
            '/api/progress/mission-rewards/',
            {'child_profile_id': self.child.id, 'date': timezone.localdate().isoformat(), 'mission_ids': ['m-1'], 'device_id': 'dev-1'},
            format='json',
        )
        self.assertEqual(claim.status_code, 200)
        self.assertEqual(claim.json()['mission_ids'], ['m-1'])

        reset_res = self.api.post('/api/sync/', _sync_payload(self.child.id, lessons=[], is_reset=True), format='json')
        self.assertEqual(reset_res.status_code, 200)
        wallet = ChildWallet.objects.get(child_profile=self.child)
        self.assertNotIn('_mission_rewards', wallet.shop_unlocks or {})
