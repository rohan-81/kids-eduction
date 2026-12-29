from datetime import date, datetime, timedelta
from io import StringIO
from unittest.mock import patch

from django.contrib.auth.models import User
from django.core.management import call_command
from rest_framework.test import APIClient, APITestCase

from child_profiles.models import ChildProfile
from gamification.models import ChildWallet
from .daily_games import EPOCH, IST, _ROLLED_DAYS, close_of_day, daily_answers, eligible_attempts, scores, today_ist, update_leagues, week_start, weekly_rows
from .models import DailyCompetitionAward, DailyGameAttempt, DailyGameStart, DailyLeaderboardProfile


class DailyGameTests(APITestCase):
    def setUp(self):
        _ROLLED_DAYS.clear()
        # Freeze the clock on a Tuesday so "yesterday" is in the same week, whatever day the tests run.
        # timezone.now is patched too, so played_at and self.day always agree.
        now = datetime(2026, 12, 15, 10, 0, tzinfo=IST)
        self.day = now.date()
        patcher = patch('progress.daily_games.today_ist', return_value=self.day)
        patcher.start()
        self.addCleanup(patcher.stop)
        now_patcher = patch('django.utils.timezone.now', return_value=now)
        now_patcher.start()
        self.addCleanup(now_patcher.stop)
        self.parent = User.objects.create_user('daily-parent')
        self.other = User.objects.create_user('daily-other')
        self.child = ChildProfile.objects.create(parent=self.parent, nickname='Private child name', age_group='6-8')
        self.client.force_authenticate(self.parent)

    def opt_in(self):
        self.client.post('/api/daily/consent/', {'child': self.child.id, 'opted_in': True}, format='json')

    def test_second_device_restores_result_and_duplicate_does_not_change_score(self):
        result = self.attempt()
        second = APIClient()
        second.force_authenticate(self.parent)
        restored = second.get(f'/api/daily/board/?game=count&age=6-8&child={self.child.id}')
        self.assertEqual(restored.status_code, 200, restored.data)
        self.assertEqual(restored.data['my_points'], result.data['points'])
        duplicate = second.post('/api/daily/attempt/', {
            'child': self.child.id, 'day': (self.day - EPOCH).days, 'game': 'count',
            'answer': '', 'hints': 0, 'retry': False, 'time_ms': 5000,
        }, format='json')
        self.assertFalse(duplicate.data['created'])
        self.assertEqual(duplicate.data['points'], result.data['points'])

    def test_streak_bonus_counts_each_qualifying_day_once_and_promotion_awards_once(self):
        self.opt_in()
        start = week_start(self.day)
        update_leagues(start)
        for day, games in [(start, ['count']), (start + timedelta(days=1), ['count', 'story']), (start + timedelta(days=3), ['count'])]:
            for game in games:
                DailyGameAttempt.objects.create(
                    child=self.child, day=day, game=game, age_group='6-8', points=100, time_ms=10000,
                    hints=0, correct=True, stars=5,
                )
        self.assertEqual(weekly_rows(eligible_attempts(), start).get()['points'], 410)
        following = start + timedelta(days=7)
        update_leagues(following)
        update_leagues(following)
        awards = DailyCompetitionAward.objects.filter(child=self.child)
        self.assertEqual(set(awards.values_list('kind', flat=True)), {'league_trophy', 'league_badge'})
        wallet = ChildWallet.objects.get(child_profile=self.child)
        self.assertEqual(wallet.total_coins, 50)
        self.assertIn('daily-league-1', wallet.shop_unlocks['stickers'])

    def test_daily_close_is_idempotent_and_does_not_award_late_upload(self):
        self.opt_in()
        previous = self.day - timedelta(days=1)
        for game in ('count', 'story', 'picture', 'scale', 'riddle', 'festival'):
            row = DailyGameAttempt.objects.create(
                child=self.child, day=previous, game=game, age_group='6-8', points=100, time_ms=10000,
                hints=0, correct=True, stars=5,
            )
            offset = 1 if game == 'festival' else -1
            DailyGameAttempt.objects.filter(pk=row.pk).update(played_at=close_of_day(previous) + timedelta(seconds=offset))
        call_command('roll_daily_leagues', stdout=StringIO())
        call_command('roll_daily_leagues', stdout=StringIO())
        awards = DailyCompetitionAward.objects.filter(child=self.child)
        self.assertEqual(awards.filter(kind='trophy').count(), 5)
        self.assertFalse(awards.filter(game='festival').exists())
        self.assertEqual(awards.filter(kind='win_badge').get().points, 5)

    def attempt(self, **overrides):
        _, answers = daily_answers(self.day, '6-8')
        DailyGameStart.objects.get_or_create(child=self.child, game=overrides.get('game', 'count'), day=self.day)
        return self.client.post('/api/daily/attempt/', {
            'child': self.child.id, 'day': (self.day - EPOCH).days, 'game': 'count',
            'answer': answers['count'], 'hints': 0, 'retry': False, 'time_ms': 2100, **overrides,
        }, format='json')

    def test_slow_answer_stays_correct_old_days_close_and_unstarted_games_stay_off_boards(self):
        slow = self.attempt(time_ms=90_000)
        self.assertEqual(slow.status_code, 200, slow.data)
        self.assertGreater(slow.data['stars'], 0)
        self.assertFalse(DailyGameAttempt.objects.get(child=self.child, game='count').flagged)
        old = self.client.post('/api/daily/attempt/', {
            'child': self.child.id, 'day': (self.day - EPOCH).days - 2, 'game': 'count',
            'answer': '', 'hints': 0, 'retry': False, 'time_ms': 5000,
        }, format='json')
        self.assertEqual(old.status_code, 400)
        _, answers = daily_answers(self.day, '6-8')
        unstarted = self.client.post('/api/daily/attempt/', {
            'child': self.child.id, 'day': (self.day - EPOCH).days, 'game': 'scale',
            'answer': answers.get('scale', ''), 'hints': 0, 'retry': False, 'time_ms': 5000,
        }, format='json')
        if unstarted.status_code == 200:
            self.assertTrue(DailyGameAttempt.objects.get(child=self.child, game='scale').flagged)
        started = self.client.post('/api/daily/start/', {
            'child': self.child.id, 'day': (self.day - EPOCH).days, 'game': 'count',
        }, format='json')
        self.assertEqual(started.status_code, 200)

    def test_deduplicates_attempt_and_computes_score_from_answer(self):
        first = self.attempt(stars=999, points=999)
        second = self.attempt(answer='')
        self.assertEqual(first.status_code, 200, first.data)
        self.assertEqual(second.status_code, 200, second.data)
        self.assertTrue(first.data['created'])
        self.assertFalse(second.data['created'])
        self.assertEqual(first.data['stars'], second.data['stars'])
        self.assertLess(first.data['points'], 201)
        self.assertEqual(DailyGameAttempt.objects.count(), 1)

    def test_requires_owner_and_only_lists_explicitly_opted_in_children(self):
        self.assertEqual(self.attempt().status_code, 200)
        path = '/api/daily/board/?game=count&age=6-8'
        self.assertEqual(self.client.get(path).data['entries'], [])
        consent = self.client.post('/api/daily/consent/', {'child': self.child.id, 'opted_in': True}, format='json')
        self.assertEqual(consent.status_code, 200, consent.data)
        self.client.force_authenticate(self.other)
        self.assertEqual(self.attempt().status_code, 404)
        self.assertEqual(self.client.get(path + '&child=' + str(self.child.id)).status_code, 404)
        self.client.force_authenticate(None)
        rows = self.client.get(path).data['entries']
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['display_name'], 'Private child name')
        self.assertNotIn('child_id', rows[0])

    def test_time_rules_by_age(self):
        self.assertEqual(scores(True, 0, False, 5000, '6-8', True)[0], 7)
        self.assertEqual(scores(True, 0, False, 5000, '2-4', True), (6, 200))
        self.assertEqual(scores(False, 0, False, 5000, '6-8', False), (0, 10))

    def test_age_restricted_game_and_future_date_are_rejected(self):
        self.child.age_group = '2-4'
        self.child.save(update_fields=['age_group'])
        self.assertEqual(self.attempt(game='map').status_code, 400)
        self.assertEqual(self.attempt(day=(self.day - EPOCH).days + 1).status_code, 400)

    def test_board_and_winners_return_aggregates_without_leaking_identity(self):
        self.client.post('/api/daily/consent/', {
            'child': self.child.id, 'opted_in': True, 'country': 'IN', 'state': 'IN-GJ',
        }, format='json')
        self.assertEqual(self.attempt().status_code, 200)
        board = self.client.get(f'/api/daily/board/?game=count&age=6-8&child={self.child.id}').data
        self.assertEqual(board['my_place'], 1)
        self.assertEqual(board['country_place'], 1)
        self.assertEqual(board['state_place'], 1)
        self.assertEqual(board['played_today'], 1)
        self.assertIsNotNone(board['my_entry'])
        self.assertEqual(board['country_counts'], [{'country': 'IN', 'players': 1}])
        self.assertGreaterEqual(board['days_left'], 1)
        self.assertLessEqual(board['days_left'], 7)
        winners = self.client.get(f'/api/daily/winners/?age=6-8&period=today&child={self.child.id}').data['winners']
        count_winner = next(item for item in winners if item['game'] == 'count')
        self.assertTrue(count_winner['is_mine'])
        self.assertEqual(count_winner['winner']['display_name'], 'Private child name')
        self.assertNotIn('child_id', str(winners))

    def test_seed_daily_demo_populates_boards_and_clears_cleanly(self):
        out = StringIO()
        call_command('seed_daily_demo', '--allow-production', stdout=out)
        self.assertGreater(DailyLeaderboardProfile.objects.count(), 0)
        self.client.force_authenticate(None)
        world = self.client.get('/api/daily/board/?age=2-4&tab=world&period=today').data
        league = self.client.get('/api/daily/board/?age=2-4&tab=league&period=week').data
        winners = self.client.get('/api/daily/winners/?age=2-4&period=today').data['winners']
        self.assertGreaterEqual(world['players'], 5)
        self.assertGreater(len(world['country_counts']), 1)
        self.assertGreaterEqual(league['players'], 5)
        self.assertTrue(any(item['winner'] is not None for item in winners))
        call_command('seed_daily_demo', '--clear', stdout=out)
        self.assertEqual(DailyLeaderboardProfile.objects.filter(child__parent__username__startswith='demo_daily_').count(), 0)

    def test_daily_reset_separates_today_from_yesterday_and_allows_fresh_attempts(self):
        self.client.post('/api/daily/consent/', {
            'child': self.child.id, 'opted_in': True, 'country': 'IN', 'state': 'IN-GJ',
        }, format='json')
        self.assertEqual(self.attempt().status_code, 200)

        next_day = self.day + timedelta(days=1)
        with patch('progress.daily_games.today_ist', return_value=next_day), patch(
            'django.utils.timezone.now', return_value=datetime(2026, 12, 16, 10, 0, tzinfo=IST)
        ):
            today_board = self.client.get(f'/api/daily/board/?game=count&age=6-8&period=today&child={self.child.id}').data
            yesterday_board = self.client.get(f'/api/daily/board/?game=count&age=6-8&period=yesterday&child={self.child.id}').data
            today_winners = self.client.get('/api/daily/winners/?age=6-8&period=today').data['winners']
            yesterday_winners = self.client.get('/api/daily/winners/?age=6-8&period=yesterday').data['winners']

            self.assertEqual(today_board['players'], 0)
            self.assertIsNone(today_board['my_place'])
            self.assertEqual(yesterday_board['players'], 1)
            self.assertEqual(yesterday_board['my_place'], 1)
            self.assertTrue(all(item['winner'] is None for item in today_winners))
            self.assertIsNotNone(next(item for item in yesterday_winners if item['game'] == 'count')['winner'])

            _, next_answers = daily_answers(next_day, '6-8')
            fresh = self.client.post('/api/daily/attempt/', {
                'child': self.child.id, 'day': (next_day - EPOCH).days, 'game': 'count',
                'answer': next_answers['count'], 'hints': 0, 'retry': False, 'time_ms': 3100,
            }, format='json')
            self.assertEqual(fresh.status_code, 200)
            self.assertTrue(fresh.data['created'])

    def test_all_time_pagination_rank_delta_next_gap_percentile_and_history(self):
        self.client.post('/api/daily/consent/', {
            'child': self.child.id, 'opted_in': True, 'country': 'IN', 'state': 'IN-GJ',
        }, format='json')
        other_child = ChildProfile.objects.create(parent=self.other, nickname='Private Two', age_group='6-8')
        other_client = APIClient()
        other_client.force_authenticate(self.other)
        other_client.post('/api/daily/consent/', {
            'child': other_child.id, 'opted_in': True, 'country': 'IN', 'state': 'IN-MH',
        }, format='json')

        # Old attempt (> 35 days ago) should appear in all_time, not week/today
        old_day = self.day - timedelta(days=45)
        DailyGameAttempt.objects.create(
            child=self.child, game='count', day=old_day, age_group='6-8',
            answer='1', hints=0, time_ms=4000, correct=True, stars=3, points=95,
        )
        # Yesterday within same week: other_child ahead on Monday (self.day is Tuesday 2026-12-15)
        yesterday = self.day - timedelta(days=1)
        DailyGameAttempt.objects.create(
            child=other_child, game='count', day=yesterday, age_group='6-8',
            answer='1', hints=0, time_ms=4000, correct=True, stars=3, points=90,
        )
        DailyGameAttempt.objects.create(
            child=self.child, game='count', day=yesterday, age_group='6-8',
            answer='1', hints=1, time_ms=5000, correct=True, stars=2, points=70,
        )
        # Today self.child overtakes other_child!
        self.assertEqual(self.attempt().status_code, 200)

        week_board = self.client.get(
            f'/api/daily/board/?age=6-8&tab=world&period=week&child={self.child.id}&page=1&page_size=1'
        ).data
        self.assertEqual(week_board['players'], 2)
        self.assertEqual(week_board['page'], 1)
        self.assertEqual(week_board['total_pages'], 2)
        self.assertTrue(week_board['has_more'])
        self.assertEqual(week_board['percentile'], 1)
        self.assertEqual(week_board['my_place'], 1)
        self.assertEqual(week_board['next_rank_gap'], 0)
        self.assertEqual(week_board['my_entry']['rank_delta'], 1)

        page2 = self.client.get(
            f'/api/daily/board/?age=6-8&tab=world&period=week&child={self.child.id}&page=2&page_size=1'
        ).data
        self.assertFalse(page2['has_more'])
        self.assertEqual(page2['entries'][0]['rank'], 2)
        self.assertEqual(page2['entries'][0]['rank_delta'], -1)

        all_time = self.client.get(
            f'/api/daily/board/?age=6-8&tab=world&period=all_time&child={self.child.id}'
        ).data
        self.assertGreater(all_time['my_points'], 200)

        filtered_state = self.client.get('/api/daily/board/?age=6-8&tab=state&period=week&state=IN-MH').data
        self.assertEqual(filtered_state['players'], 1)
        self.assertEqual(filtered_state['state_counts'][0]['state'], 'IN-GJ')

        winners = self.client.get(f'/api/daily/winners/?age=6-8&period=today&child={self.child.id}').data['winners']
        count_row = next(w for w in winners if w['game'] == 'count')
        self.assertEqual(count_row['status'], 'completed')
        self.assertEqual(count_row['my_attempt']['coins'], count_row['my_attempt']['stars'] * 5)

        trophies = self.client.get(f'/api/daily/trophies/?child={self.child.id}').data
        self.assertGreaterEqual(len(trophies['history']), 2)

        award = DailyCompetitionAward.objects.create(child=self.child, key='str-test', kind='trophy', day=self.day, game='count')
        self.assertIn('trophy', str(award))

    def test_health_endpoint_and_auto_daily_roll_on_winners_view(self):
        self.opt_in()
        previous = self.day - timedelta(days=1)
        row = DailyGameAttempt.objects.create(
            child=self.child, day=previous, game='count', age_group='6-8', points=110, time_ms=5000,
            hints=0, correct=True, stars=3,
        )
        DailyGameAttempt.objects.filter(pk=row.pk).update(played_at=close_of_day(previous) - timedelta(minutes=10))
        health = self.client.get('/api/health/')
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json()['status'], 'ok')

        _ROLLED_DAYS.clear()
        win_res = self.client.get('/api/daily/winners/?age=6-8&period=yesterday')
        self.assertEqual(win_res.status_code, 200)
        self.assertTrue(DailyCompetitionAward.objects.filter(child=self.child, kind='trophy', day=previous, game='count').exists())
