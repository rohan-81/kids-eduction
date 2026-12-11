from django.test import TestCase
from importlib import import_module
from types import SimpleNamespace
from django.apps import apps
from questions.models import Question


class HindiQuestionMigrationTests(TestCase):
    def test_repairs_hindi_text_and_preserves_option_ids_and_gujarati_rows(self):
        values = {
            'question_text': 'इनમેં से ૮ - ३ का उत्तर चुनें',
            'question_type': 'math-quiz',
            'audio_text': '૮ - ३',
            'options': [{'id': '૫', 'label': '૫'}, {'id': '2', 'label': '૩'}],
            'correct_option_id': '૫',
            'correct_answer': '૫',
        }
        hindi = Question.objects.create(language='hi', **values)
        gujarati = Question.objects.create(language='gu', **values)
        migration = import_module('questions.migrations.0007_repair_hindi_question_script')
        migration.repair_hindi_questions(apps, SimpleNamespace(connection=SimpleNamespace(alias='default')))
        hindi.refresh_from_db()
        gujarati.refresh_from_db()
        self.assertEqual(hindi.question_text, 'इनमें से ८ - ३ का उत्तर चुनें')
        self.assertEqual(hindi.audio_text, '८ - ३')
        self.assertEqual(hindi.options[0], {'id': '૫', 'label': '५'})
        self.assertEqual(hindi.correct_answer, '૫')
        self.assertEqual(gujarati.question_text, values['question_text'])

class QuestionSecurityAndSubmissionTest(TestCase):
    def setUp(self):
        self.question = Question.objects.create(
            stable_id='q-sec-1',
            question_text='Find the letter K',
            question_type='find-letter',
            category='gujarati',
            language='gu',
            options=[{'id': '1', 'label': 'ક'}, {'id': '2', 'label': 'ખ'}],
            correct_answer='1',
            explanation='ક stands for Kamad',
            points=10,
        )

    def test_quiz_security_correct_answer_hidden(self):
        """CRITICAL SECURITY: Verify correct_answer is NEVER exposed in question list API"""
        res = self.client.get('/api/questions/')
        self.assertEqual(res.status_code, 200)
        raw = res.json()
        data = raw.get('results', []) if isinstance(raw, dict) else raw
        self.assertGreaterEqual(len(data), 1)
        # Verify correct_answer field is absent
        self.assertNotIn('correct_answer', data[0])

    def test_answer_submission_success(self):
        res = self.client.post('/api/questions/submit/', {
            'question_id': self.question.id,
            'selected_answer': '1',
        }, content_type='application/json')
        self.assertEqual(res.status_code, 200)
        json_data = res.json()
        self.assertTrue(json_data['is_correct'])
        self.assertEqual(json_data['points_awarded'], 10)

    def test_answer_submission_wrong(self):
        res = self.client.post('/api/questions/submit/', {
            'question_id': self.question.id,
            'selected_answer': '2',
        }, content_type='application/json')
        self.assertEqual(res.status_code, 200)
        json_data = res.json()
        self.assertFalse(json_data['is_correct'])
        self.assertEqual(json_data['points_awarded'], 0)

    def test_question_validation_catches_invalid_types_and_options(self):
        from questions.validation import validate_question_data
        from django.core.exceptions import ValidationError

        # Invalid type
        valid, errors, _ = validate_question_data({
            'question_type': 'completely-unknown-type',
            'question_text': 'Hello',
            'options': [{'id': '1', 'label': 'A'}],
            'correct_answer': '1',
        })
        self.assertFalse(valid)
        self.assertTrue(any('Invalid question_type' in e for e in errors))

        # Option mismatch
        valid, errors, _ = validate_question_data({
            'question_type': 'missing-letter',
            'question_text': 'Missing letter in word',
            'options': [{'id': '1', 'label': 'A'}, {'id': '2', 'label': 'B'}],
            'correct_answer': '99',
        })
        self.assertFalse(valid)
        self.assertTrue(any('does not match' in e for e in errors))

        # Model clean() raises ValidationError
        bad_q = Question(
            question_type='find-letter',
            question_text='Broken Question',
            options='not-a-list',
            correct_answer='1',
        )
        with self.assertRaises(ValidationError):
            bad_q.clean()


class WrongAnswerLoggingTest(TestCase):
    """Regression: the old ownership check read child.user (no such field) and silently failed."""

    def setUp(self):
        from django.contrib.auth.models import User
        from rest_framework.test import APIClient
        from child_profiles.models import ChildProfile
        self.question = Question.objects.create(
            stable_id='q-log-1', question_text='Pick K', question_type='find-letter', category='gujarati',
            language='gu', options=[{'id': '1', 'label': 'ક'}, {'id': '2', 'label': 'ખ'}], correct_answer='1',
        )
        self.parent = User.objects.create_user(username='log_parent', password='Password123!')
        self.other = User.objects.create_user(username='log_other', password='Password123!')
        self.child = ChildProfile.objects.create(parent=self.parent, nickname='A', age_group='2-4')
        self.other_child = ChildProfile.objects.create(parent=self.other, nickname='B', age_group='2-4')
        self.api = APIClient()

    def _submit(self, child_id):
        return self.api.post('/api/questions/submit/', {
            'question_id': self.question.id, 'selected_answer': '2', 'child_profile_id': child_id,
        }, format='json')

    def test_owner_wrong_answer_is_logged(self):
        from parent_controls.models import WrongAnswerLog
        self.api.force_authenticate(self.parent)
        self.assertEqual(self._submit(self.child.id).status_code, 200)
        self.assertEqual(WrongAnswerLog.objects.filter(child_profile=self.child).count(), 1)

    def test_anonymous_or_foreign_child_is_never_logged(self):
        from parent_controls.models import WrongAnswerLog
        self.assertEqual(self._submit(self.other_child.id).status_code, 200)  # anonymous
        self.api.force_authenticate(self.parent)
        self.assertEqual(self._submit(self.other_child.id).status_code, 200)  # foreign child
        self.assertFalse(WrongAnswerLog.objects.exists())


class OddOneOutIntegrityTest(TestCase):
    def test_game_questions_excludes_blank_correct_option_id(self):
        Question.objects.create(
            stable_id='oo-valid-1',
            question_text='Valid?',
            question_type='odd-one-out',
            category='logic',
            language='en',
            options=[{'id': '1', 'label': 'Apple'}, {'id': '2', 'label': 'Car'}],
            correct_answer='2',
            correct_option_id='2',
        )
        Question.objects.create(
            stable_id='oo-broken-1',
            question_text='Broken?',
            question_type='odd-one-out',
            category='logic',
            language='en',
            options=[{'id': '1', 'label': 'Apple'}, {'id': '2', 'label': 'Car'}],
            correct_answer='',
            correct_option_id='',
        )
        res = self.client.get('/api/questions/game-questions/', {'question_type': 'odd-one-out'})
        self.assertEqual(res.status_code, 200)
        ids = [q['stable_id'] for q in res.json()]
        self.assertIn('oo-valid-1', ids)
        self.assertNotIn('oo-broken-1', ids)


class BalloonAndChallengeMigrationTests(TestCase):
    def test_removes_english_balloon_suffixes_for_gu_hi_and_backfills_daily_challenge(self):
        gu_q = Question.objects.create(
            stable_id='bp-gu-test',
            question_type='balloon-pop',
            language='gu',
            question_text='લાલ ફુગ્ગો (Red Balloon) ફોડો!',
            audio_text='લાલ ફુગ્ગો (Red Balloon) ફોડો',
            options=[{'id': '1', 'label': 'લાલ'}, {'id': '2', 'label': 'લીલો'}],
            correct_answer='1',
            correct_option_id='1',
        )
        hi_q = Question.objects.create(
            stable_id='bp-hi-test',
            question_type='balloon-pop',
            language='hi',
            question_text='पीला गुब्बारा (Yellow Balloon) फोड़ो!',
            audio_text='पीला गुब्बारा फोड़ो',
            options=[{'id': '1', 'label': 'नीला'}, {'id': '2', 'label': 'पीला'}],
            correct_answer='2',
            correct_option_id='2',
        )
        en_q = Question.objects.create(
            stable_id='bp-en-test',
            question_type='balloon-pop',
            language='en',
            question_text='Pop the (Red Balloon)!',
            options=[{'id': '1', 'label': 'Red'}, {'id': '2', 'label': 'Green'}],
            correct_answer='1',
            correct_option_id='1',
        )
        dc_gu = Question.objects.create(
            stable_id='t-1',
            question_type='daily-challenge',
            language='gu',
            question_text='old',
            options=['ક', 'ખ', 'ગ', 'ઘ'],
            correct_answer='ક',
        )

        migration = import_module('questions.migrations.0008_repair_balloon_and_daily_challenge')
        schema_editor = SimpleNamespace(connection=SimpleNamespace(alias='default'))
        migration.repair_balloon_and_daily_challenge(apps, schema_editor)
        # Re-run to confirm idempotency
        migration.repair_balloon_and_daily_challenge(apps, schema_editor)

        gu_q.refresh_from_db()
        hi_q.refresh_from_db()
        en_q.refresh_from_db()
        dc_gu.refresh_from_db()

        self.assertEqual(gu_q.question_text, 'લાલ ફુગ્ગો ફોડો!')
        self.assertEqual(gu_q.audio_text, 'લાલ ફુગ્ગો ફોડો')
        self.assertEqual(gu_q.correct_option_id, '1')
        self.assertEqual(hi_q.question_text, 'पीला गुब्बारा फोड़ो!')
        self.assertEqual(hi_q.correct_option_id, '2')
        self.assertEqual(en_q.question_text, 'Pop the (Red Balloon)!')

        self.assertGreaterEqual(Question.objects.filter(question_type='daily-challenge', language='gu').count(), 25)
        self.assertGreaterEqual(Question.objects.filter(question_type='daily-challenge', language='hi').count(), 25)
        self.assertGreaterEqual(Question.objects.filter(question_type='daily-challenge', language='en').count(), 25)
        self.assertEqual(dc_gu.correct_option_id, '1')

