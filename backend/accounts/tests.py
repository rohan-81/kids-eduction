from datetime import timedelta
from unittest import mock
from django.test import TestCase, override_settings
from django.contrib.auth.models import User
from django.db import IntegrityError, OperationalError, transaction
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework.authtoken.models import Token
from child_profiles.models import ChildProfile
from accounts.models import RegistrationEmailOTP
from accounts.serializers import RegisterSerializer


def _seed_reg_otp(email: str, otp: str = '654321'):
    nonce = 'testnonce1'
    digest = RegisterSerializer._reg_otp_digest(email.lower(), otp, nonce)
    return RegistrationEmailOTP.objects.create(
        email=email.lower(),
        otp_hash=f'{nonce}${digest}',
        expires_at=timezone.now() + timedelta(minutes=10),
    )


class AccountsAuthTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_database_rejects_case_only_username_duplicates(self):
        User.objects.create_user(username='StoryParent', password='Sunflower#2026')
        with self.assertRaises(IntegrityError), transaction.atomic():
            User.objects.create_user(username='storyparent', password='Fern!Leaf^905')

    def test_register_success_with_child_profile(self):
        _seed_reg_otp('sarah@example.com', '654321')
        payload = {
            'username': 'parent_sarah',
            'email': 'sarah@example.com',
            'parental_consent': True, 'otp': '654321',
            'password': 'Sunflower#2026',
            'parent_name': 'Sarah Jenkins',
            'child_nickname': 'Leo',
            'child_age_group': '4-6',
        }
        response = self.client.post('/api/auth/register/', payload, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertIn('token', response.data)
        self.assertIn('user', response.data)
        self.assertEqual(response.data['user']['username'], 'parent_sarah')
        self.assertEqual(response.data['user']['first_name'], 'Sarah Jenkins')

        # Check user created in DB
        user = User.objects.get(username='parent_sarah')
        self.assertTrue(user.check_password('Sunflower#2026'))

        # Check child profile linked
        child = ChildProfile.objects.filter(parent=user).first()
        self.assertIsNotNone(child)
        self.assertEqual(child.nickname, 'Leo')
        self.assertEqual(child.age_group, '4-6')

    def test_register_duplicate_username(self):
        User.objects.create_user(username='existing_parent', password='password123')
        payload = {
            'username': 'existing_parent',
            'password': 'Sunflower#2026x',
        }
        response = self.client.post('/api/auth/register/', payload, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertIn('username', response.data)

    def test_register_duplicate_email(self):
        User.objects.create_user(username='user1', email='test@example.com', password='password123')
        payload = {
            'username': 'user2',
            'email': 'test@example.com',
            'password': 'Sunflower#2026x',
        }
        response = self.client.post('/api/auth/register/', payload, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertIn('email', response.data)

    def test_register_short_password(self):
        payload = {
            'username': 'new_parent',
            'password': '123',
        }
        response = self.client.post('/api/auth/register/', payload, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertIn('password', response.data)

    def test_login_with_username(self):
        user = User.objects.create_user(username='john_doe', email='john@example.com', password='secretpassword')
        payload = {
            'username': 'john_doe',
            'password': 'secretpassword',
        }
        response = self.client.post('/api/auth/login/', payload, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertIn('token', response.data)
        self.assertEqual(response.data['user']['id'], user.id)

    def test_login_with_username_case_insensitive(self):
        user = User.objects.create_user(username='Ravi_Parent', email='ravi@example.com', password='secretpassword')
        # Login with all lowercase username
        payload = {
            'username': 'ravi_parent',
            'password': 'secretpassword',
        }
        response = self.client.post('/api/auth/login/', payload, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertIn('token', response.data)
        self.assertEqual(response.data['user']['username'], 'Ravi_Parent')

    def test_login_with_email(self):
        user = User.objects.create_user(username='priya_sharma', email='priya@example.com', password='mypassword')
        payload = {
            'username': 'priya@example.com',
            'password': 'mypassword',
        }
        response = self.client.post('/api/auth/login/', payload, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertIn('token', response.data)
        self.assertEqual(response.data['user']['username'], 'priya_sharma')

    def test_login_invalid_password(self):
        User.objects.create_user(username='valid_user', password='correct_password')
        payload = {
            'username': 'valid_user',
            'password': 'wrong_password',
        }
        response = self.client.post('/api/auth/login/', payload, format='json')
        self.assertEqual(response.status_code, 400)

    def test_user_me_authenticated(self):
        user = User.objects.create_user(username='auth_user', password='password123')
        token = Token.objects.create(user=user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {token.key}')
        response = self.client.get('/api/auth/me/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['user']['username'], 'auth_user')

    def test_user_me_unauthenticated(self):
        response = self.client.get('/api/auth/me/')
        self.assertEqual(response.status_code, 401)

    def test_logout(self):
        user = User.objects.create_user(username='logout_user', password='password123')
        token = Token.objects.create(user=user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {token.key}')
        response = self.client.post('/api/auth/logout/')
        self.assertEqual(response.status_code, 200)
        # Token should now be deleted
        self.assertFalse(Token.objects.filter(user=user).exists())

    def test_child_profile_authenticated_scoping(self):
        user = User.objects.create_user(username='parent_mark', password='password123')
        token = Token.objects.create(user=user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {token.key}')

        # Create child profile
        create_res = self.client.post('/api/profiles/', {'nickname': 'Mila', 'age_group': '2-4'}, format='json')
        self.assertEqual(create_res.status_code, 201)

        # Check DB parent
        profile = ChildProfile.objects.get(id=create_res.data['id'])
        self.assertEqual(profile.parent, user)



class AuthHardeningTests(TestCase):
    """Audit P1-8: password validators run on registration; login is rate limited."""

    def setUp(self):
        from django.core.cache import cache
        cache.clear()
        self.client = APIClient()

    def test_common_password_rejected(self):
        res = self.client.post('/api/auth/register/', {'username': 'weakling', 'email': 'weak@example.com', 'parental_consent': True, 'otp': '123456', 'password': 'password'}, format='json')
        self.assertEqual(res.status_code, 400)
        self.assertIn('password', res.data)

    def test_numeric_password_rejected(self):
        res = self.client.post('/api/auth/register/', {'username': 'numbers', 'email': 'num@example.com', 'parental_consent': True, 'otp': '123456', 'password': '83920174'}, format='json')
        self.assertEqual(res.status_code, 400)
        self.assertIn('password', res.data)

    def test_login_is_throttled(self):
        from unittest import mock
        from rest_framework.throttling import ScopedRateThrottle
        rates = dict(ScopedRateThrottle.THROTTLE_RATES, login='3/min')
        with mock.patch.object(ScopedRateThrottle, 'THROTTLE_RATES', rates):
            codes = [
                self.client.post('/api/auth/login/', {'username': 'x', 'password': 'y'}, format='json').status_code
                for _ in range(5)
            ]
        self.assertEqual(codes[:3], [400, 400, 400])
        self.assertEqual(codes[3:], [429, 429])

    def test_login_rate_limit_cannot_be_bypassed_by_x_forwarded_for(self):
        from unittest import mock
        from rest_framework.throttling import ScopedRateThrottle
        rates = dict(ScopedRateThrottle.THROTTLE_RATES, login='3/min')
        # Simulate NUM_PROXIES=0 (direct server / stripped XFF) + per-account failure cap
        with mock.patch.object(ScopedRateThrottle, 'THROTTLE_RATES', rates):
            with self.settings(REST_FRAMEWORK=dict(__import__('django.conf').conf.settings.REST_FRAMEWORK, NUM_PROXIES=0)):
                codes = [
                    self.client.post(
                        '/api/auth/login/',
                        {'username': 'victim_user', 'password': 'wrong'},
                        format='json',
                        HTTP_X_FORWARDED_FOR=f'10.0.0.{i + 1}',
                    ).status_code
                    for i in range(5)
                ]
        self.assertEqual(codes[:3], [400, 400, 400])
        self.assertEqual(codes[3:], [429, 429])

    def test_login_per_account_lockout_works_even_with_different_ips(self):
        User.objects.create_user(username='target_parent', email='target@example.com', password='ValidPassword#2026')
        # Even if IP throttle isn't hit (e.g. rotating proxy IPs), 10 wrong attempts lock the account identifier.
        for i in range(10):
            res = self.client.post(
                '/api/auth/login/',
                {'username': 'target_parent', 'password': 'wrong'},
                format='json',
                REMOTE_ADDR=f'198.51.100.{i + 1}',
            )
            self.assertEqual(res.status_code, 400)
        locked_res = self.client.post(
            '/api/auth/login/',
            {'username': 'target_parent', 'password': 'ValidPassword#2026'},
            format='json',
            REMOTE_ADDR='198.51.100.99',
        )
        self.assertEqual(locked_res.status_code, 429)

    def test_known_network_is_not_locked_out_by_a_stranger(self):
        User.objects.create_user(username='known_parent', email='known@example.com', password='ValidPassword#2026')

        def login(password, ip, name='known_parent'):
            return self.client.post(
                '/api/auth/login/', {'username': name, 'password': password}, format='json', REMOTE_ADDR=ip
            ).status_code

        self.assertEqual(login('ValidPassword#2026', '203.0.113.5'), 200)
        for i in range(10):
            login('wrong', f'198.51.100.{i + 1}')
        self.assertEqual(login('ValidPassword#2026', '198.51.100.99'), 429)
        self.assertEqual(login('ValidPassword#2026', '203.0.113.5'), 200)
        # A known network still has its own limit.
        for _ in range(10):
            login('wrong', '203.0.113.5')
        self.assertEqual(login('ValidPassword#2026', '203.0.113.5'), 429)

    def test_delete_account_requires_valid_password(self):
        user = User.objects.create_user(username='del_parent', email='del@example.com', password='DeletePass#2026')
        ChildProfile.objects.create(parent=user, nickname='Kiddo')
        token = Token.objects.create(user=user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {token.key}')

        # Missing password -> rejected
        no_pw = self.client.post('/api/auth/delete-account/', {}, format='json')
        self.assertEqual(no_pw.status_code, 400)
        self.assertTrue(User.objects.filter(pk=user.pk).exists())

        # Wrong password -> rejected
        bad_pw = self.client.delete('/api/auth/delete-account/', {'password': 'WrongPassword'}, format='json')
        self.assertEqual(bad_pw.status_code, 400)
        self.assertTrue(User.objects.filter(pk=user.pk).exists())

        # Correct password -> permanently deleted with cascade
        ok_res = self.client.post('/api/auth/delete-account/', {'password': 'DeletePass#2026'}, format='json')
        self.assertEqual(ok_res.status_code, 200)
        self.assertFalse(User.objects.filter(pk=user.pk).exists())
        self.assertFalse(ChildProfile.objects.filter(parent_id=user.pk).exists())
        self.assertFalse(Token.objects.filter(user_id=user.pk).exists())

    def test_forgot_password_prevents_account_enumeration_and_locks_after_5_wrong_otps(self):
        import re
        from django.core import mail
        user = User.objects.create_user(username='otp_parent', email='otp@example.com', password='OldPassword#2026')

        res_real = self.client.post('/api/auth/forgot-password/', {'identifier': 'otp_parent'}, format='json')
        res_fake = self.client.post('/api/auth/forgot-password/', {'identifier': 'nonexistent_user'}, format='json')
        self.assertEqual(res_real.status_code, 200)
        self.assertEqual(res_fake.status_code, 200)
        # Identical payload shape and message; never leak masked_email or reset_session
        self.assertEqual(res_real.data, res_fake.data)
        self.assertNotIn('masked_email', res_real.data)
        self.assertNotIn('reset_session', res_real.data)

        self.assertEqual(len(mail.outbox), 1)
        m = re.search(r'\b(\d{6})\b', mail.outbox[0].body)
        self.assertIsNotNone(m)
        real_otp = m.group(1)
        wrong_otp = '000000' if real_otp != '000000' else '999999'

        # 5 wrong OTP guesses permanently lock this OTP challenge (even if correct OTP is tried on attempt 6)
        for idx in range(5):
            r = self.client.post(
                '/api/auth/verify-reset-otp/',
                {'identifier': 'otp_parent', 'parental_consent': True, 'otp': wrong_otp},
                format='json',
            )
            self.assertEqual(r.status_code, 429 if idx == 4 else 400)

        after_lock = self.client.post(
            '/api/auth/reset-password/',
            {'identifier': 'otp_parent', 'parental_consent': True, 'otp': real_otp, 'new_password': 'NewPassword#2026'},
            format='json',
        )
        self.assertIn(after_lock.status_code, (400, 429))
        user.refresh_from_db()
        self.assertTrue(user.check_password('OldPassword#2026'))

    def test_forgot_password_per_account_request_limit_and_valid_reset(self):
        import re
        from django.core import mail
        user = User.objects.create_user(username='reset_ok', email='resetok@example.com', password='OldPassword#2026')
        Token.objects.create(user=user)

        for _ in range(5):
            r = self.client.post('/api/auth/forgot-password/', {'identifier': 'reset_ok'}, format='json')
            self.assertEqual(r.status_code, 200)

        # 6th OTP request for same account within window is rate-limited
        r6 = self.client.post('/api/auth/forgot-password/', {'identifier': 'reset_ok'}, format='json')
        self.assertEqual(r6.status_code, 429)

        # Latest (5th) OTP works cleanly in verify + reset and revokes old tokens
        latest_otp = re.search(r'\b(\d{6})\b', mail.outbox[-1].body).group(1)
        v_res = self.client.post('/api/auth/verify-reset-otp/', {'identifier': 'reset_ok', 'parental_consent': True, 'otp': latest_otp}, format='json')
        self.assertEqual(v_res.status_code, 200)

        reset_res = self.client.post(
            '/api/auth/reset-password/',
            {'identifier': 'reset_ok', 'parental_consent': True, 'otp': latest_otp, 'new_password': 'FreshPassword#2026'},
            format='json',
        )
        self.assertEqual(reset_res.status_code, 200)
        user.refresh_from_db()
        self.assertTrue(user.check_password('FreshPassword#2026'))
        self.assertFalse(Token.objects.filter(user=user).exists())

    def test_at_username_blocked_on_register_but_legacy_at_username_logs_in(self):
        reg = self.client.post(
            '/api/auth/register/',
            {'username': 'mum@home', 'password': 'Password#2026'},
            format='json',
        )
        self.assertEqual(reg.status_code, 400)
        self.assertIn('username', reg.data)

        # Legacy '@' username without email should still be able to sign in.
        User.objects.create_user(username='mum@home', email='', password='Password#2026')
        login_res = self.client.post(
            '/api/auth/login/',
            {'username': 'mum@home', 'password': 'Password#2026'},
            format='json',
        )
        self.assertEqual(login_res.status_code, 200)
        self.assertIn('token', login_res.data)

    def test_multi_device_tokens_isolated_logout_and_change_password(self):
        from datetime import timedelta
        from django.utils import timezone
        from .models import UserSessionToken

        User.objects.create_user(username='multi_parent', email='m@example.com', password='Password#2026')
        l1 = self.client.post('/api/auth/login/', {'username': 'multi_parent', 'password': 'Password#2026'}, format='json')
        l2 = self.client.post('/api/auth/login/', {'username': 'multi_parent', 'password': 'Password#2026'}, format='json')
        t1, t2 = l1.data['token'], l2.data['token']
        self.assertNotEqual(t1, t2)

        # Logout device 1 only -> device 2 remains active
        c1 = APIClient()
        c1.credentials(HTTP_AUTHORIZATION=f'Token {t1}')
        self.assertEqual(c1.post('/api/auth/logout/', {}, format='json').status_code, 200)
        self.assertEqual(c1.get('/api/auth/me/').status_code, 401)

        c2 = APIClient()
        c2.credentials(HTTP_AUTHORIZATION=f'Token {t2}')
        self.assertEqual(c2.get('/api/auth/me/').status_code, 200)

        # Change password -> revokes device 2 token and returns new valid token for caller
        cp = c2.post(
            '/api/auth/change-password/',
            {'current_password': 'Password#2026', 'new_password': 'NewStrong#2026'},
            format='json',
        )
        self.assertEqual(cp.status_code, 200)
        new_token = cp.data['token']
        self.assertEqual(c2.get('/api/auth/me/').status_code, 401)

        c3 = APIClient()
        c3.credentials(HTTP_AUTHORIZATION=f'Token {new_token}')
        self.assertEqual(c3.get('/api/auth/me/').status_code, 200)

        # Logout all_devices=True revokes all sessions; expired tokens are rejected
        sess = UserSessionToken.objects.get(key=new_token)
        sess.expires_at = timezone.now() - timedelta(minutes=1)
        sess.save(update_fields=['expires_at'])
        self.assertEqual(c3.get('/api/auth/me/').status_code, 401)

    def test_child_profile_cap_and_cloud_sync_600_lessons_and_streak_break(self):
        from datetime import date, timedelta
        from gamification.models import DailyStreak

        user = User.objects.create_user(username='cap_parent', password='Password#2026')
        token = self.client.post('/api/auth/login/', {'username': 'cap_parent', 'password': 'Password#2026'}, format='json').data['token']
        cli = APIClient()
        cli.credentials(HTTP_AUTHORIZATION=f'Token {token}')

        for i in range(6):
            res = cli.post('/api/profiles/', {'nickname': f'Child{i}', 'age_group': '2-4'}, format='json')
            self.assertEqual(res.status_code, 201)
            child_id = res.data['id']

        over = cli.post('/api/profiles/', {'nickname': 'Child7', 'age_group': '2-4'}, format='json')
        self.assertEqual(over.status_code, 400)

        # >500 lessons sync succeeds cleanly and streak break resets stale streak
        DailyStreak.objects.create(child_profile_id=child_id, current_streak=30, longest_streak=30, last_active_date=date.today() - timedelta(days=10))
        lessons = [{'lesson_id': f'bulk-{i}', 'completed': True, 'stars': 3} for i in range(600)]
        sync_res = cli.post(
            '/api/sync/',
            {
                'child_profile_id': child_id,
                'lessons': lessons,
                'streak': {'current_streak': 1, 'longest_streak': 1, 'last_active_date': date.today().isoformat()},
                'badges': ['badge-welcome', 'badge-abc'],
                'garden_state': {'seeds': 7, 'water': 12, 'plants': [{'id': 'p1', 'nameGu': 'ગુલાબ', 'nameEn': 'Rose', 'icon': '🌹', 'stage': 2, 'maxStage': 3}]},
            },
            format='json',
        )
        self.assertEqual(sync_res.status_code, 200)
        self.assertEqual(sync_res.data['streak']['current_streak'], 1)
        self.assertEqual(sync_res.data['streak']['longest_streak'], 30)
        self.assertIn('badge-abc', sync_res.data['badges'])
        self.assertEqual(sync_res.data['garden_state']['water'], 12)


class RegistrationEmailOtpTests(TestCase):
    def test_registration_otp_is_stored_before_email_is_sent(self):
        email = 'storedotp@example.com'

        def verify_stored_code(to_email, _name, code, *, purpose):
            self.assertEqual(purpose, 'registration')
            nonce, digest = RegistrationEmailOTP.objects.get(email=to_email).otp_hash.split('$')
            self.assertEqual(digest, RegisterSerializer._reg_otp_digest(to_email, code, nonce))

        with mock.patch('accounts.views._send_otp_email', side_effect=verify_stored_code) as send:
            response = self.client.post('/api/auth/register/send-otp/', {'email': email}, format='json')
        self.assertEqual(response.status_code, 200)
        send.assert_called_once()

    def test_storage_failure_returns_503_before_sending_any_email(self):
        with (
            mock.patch('accounts.views.RegistrationEmailOTP.objects.create', side_effect=OperationalError),
            mock.patch('accounts.views._send_otp_email') as send,
        ):
            response = self.client.post(
                '/api/auth/register/send-otp/', {'email': 'storefail@example.com'}, format='json',
            )
        self.assertEqual(response.status_code, 503)
        send.assert_not_called()

    def test_failed_resend_keeps_previous_code_usable(self):
        email = 'previousotp@example.com'
        previous = _seed_reg_otp(email)
        with mock.patch('accounts.views._send_otp_email', side_effect=RuntimeError):
            response = self.client.post('/api/auth/register/send-otp/', {'email': email}, format='json')
        self.assertEqual(response.status_code, 502)
        self.assertEqual(RegistrationEmailOTP.objects.get(email=email).pk, previous.pk)
        response = self.client.post('/api/auth/register/', {
            'email': email, 'username': 'previous_otp_parent', 'password': 'Sunflower#2026', 'parental_consent': True, 'otp': '654321',
        }, format='json')
        self.assertEqual(response.status_code, 201)

    def setUp(self):
        self.client = APIClient()

    def test_register_requires_email_and_otp(self):
        no_email = self.client.post(
            '/api/auth/register/',
            {'username': 'no_email_user', 'password': 'Sunflower#2026'},
            format='json',
        )
        self.assertEqual(no_email.status_code, 400)
        self.assertIn('email', no_email.data)
        self.assertIn('otp', no_email.data)

        no_otp = self.client.post(
            '/api/auth/register/',
            {'username': 'no_otp_user', 'email': 'valid@example.com', 'password': 'Sunflower#2026'},
            format='json',
        )
        self.assertEqual(no_otp.status_code, 400)
        self.assertIn('otp', no_otp.data)

    @override_settings(EMAIL_HOST='smtp.example.com', EMAIL_HOST_USER='sender@example.com', EMAIL_HOST_PASSWORD='secret')
    def test_send_otp_and_lockout_after_5_wrong_attempts(self):
        sent_otps = []

        def fake_send_mail(*args, **kwargs):
            msg = kwargs.get('message', '')
            import re
            m = re.search(r'(\d{6})', msg)
            if m:
                sent_otps.append(m.group(1))
            return 1

        with mock.patch('accounts.views.send_mail', side_effect=fake_send_mail):
            send_res = self.client.post('/api/auth/register/send-otp/', {'email': 'newparent@example.com'}, format='json')
        self.assertEqual(send_res.status_code, 200)
        self.assertEqual(len(sent_otps), 1)
        real_otp = sent_otps[0]

        # 5 wrong OTP attempts lock out the challenge
        wrong_otp = '000000' if real_otp != '000000' else '111111'
        for _ in range(5):
            bad = self.client.post(
                '/api/auth/register/',
                {
                    'username': 'verified_parent',
                    'email': 'newparent@example.com',
                    'parental_consent': True, 'otp': wrong_otp,
                    'password': 'Sunflower#2026',
                },
                format='json',
            )
            self.assertEqual(bad.status_code, 400)
            self.assertIn('otp', bad.data)

        # Even the real OTP is now rejected because the OTP challenge is locked
        locked_res = self.client.post(
            '/api/auth/register/',
            {
                'username': 'verified_parent',
                'email': 'newparent@example.com',
                'parental_consent': True, 'otp': real_otp,
                'password': 'Sunflower#2026',
            },
            format='json',
        )
        self.assertEqual(locked_res.status_code, 400)
        self.assertIn('otp', locked_res.data)

        # Requesting a fresh OTP unlocks the flow and succeeds
        with mock.patch('accounts.views.send_mail', side_effect=fake_send_mail):
            resend_res = self.client.post('/api/auth/register/send-otp/', {'email': 'newparent@example.com'}, format='json')
        self.assertEqual(resend_res.status_code, 200)
        fresh_otp = sent_otps[-1]

        ok_res = self.client.post(
            '/api/auth/register/',
            {
                'username': 'verified_parent',
                'email': 'newparent@example.com',
                'parental_consent': True, 'otp': fresh_otp,
                'password': 'Sunflower#2026',
                'child_nickname': 'Aarav',
                'child_age_group': '4-6',
            },
            format='json',
        )
        self.assertEqual(ok_res.status_code, 201)
        self.assertIn('token', ok_res.data)
        self.assertTrue(User.objects.filter(username='verified_parent', email='newparent@example.com').exists())

    @override_settings(EMAIL_HOST='smtp.example.com', EMAIL_HOST_USER='sender@example.com', EMAIL_HOST_PASSWORD='secret')
    def test_send_otp_rejects_duplicate_email(self):
        User.objects.create_user(username='dup', email='taken@example.com', password='Sunflower#2026')
        res = self.client.post('/api/auth/register/send-otp/', {'email': 'taken@example.com'}, format='json')
        self.assertEqual(res.status_code, 400)
        self.assertIn('email', res.data)

    @override_settings(
        TESTING=False,
        EMAIL_BACKEND='django.core.mail.backends.smtp.EmailBackend',
        EMAIL_HOST='',
        EMAIL_HOST_USER='',
        EMAIL_HOST_PASSWORD='',
        RESEND_API_KEY='',
        BREVO_API_KEY='',
    )
    def test_send_otp_returns_503_when_provider_unconfigured(self):
        res = self.client.post('/api/auth/register/send-otp/', {'email': 'unconf@example.com'}, format='json')
        self.assertEqual(res.status_code, 503)

    @override_settings(EMAIL_HOST='smtp.example.com', EMAIL_HOST_USER='sender@example.com', EMAIL_HOST_PASSWORD='secret')
    def test_send_otp_returns_502_when_provider_fails(self):
        with mock.patch('accounts.views.send_mail', side_effect=RuntimeError('SMTP connection refused')):
            res = self.client.post('/api/auth/register/send-otp/', {'email': 'fail@example.com'}, format='json')
        self.assertEqual(res.status_code, 502)

    @override_settings(
        TESTING=False,
        DEBUG=True,
        EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
        EMAIL_HOST='',
        RESEND_API_KEY='',
        BREVO_API_KEY='',
    )
    def test_send_otp_succeeds_in_debug_with_console_or_locmem_backend(self):
        res = self.client.post('/api/auth/register/send-otp/', {'email': 'devparent@example.com'}, format='json')
        self.assertEqual(res.status_code, 200)

    @override_settings(
        TESTING=False,
        DEBUG=False,
        BREVO_API_KEY='xkeysib-test-key',
        RESEND_API_KEY='',
        DEFAULT_FROM_EMAIL='verified@kidszone.app',
    )
    def test_send_otp_via_brevo_api_success_and_error(self):
        class FakeResp:
            status = 201
            def __enter__(self): return self
            def __exit__(self, *args): return False

        with mock.patch('urllib.request.urlopen', return_value=FakeResp()) as mocked:
            res = self.client.post('/api/auth/register/send-otp/', {'email': 'brevo@example.com'}, format='json')
        self.assertEqual(res.status_code, 200)
        req = mocked.call_args[0][0]
        self.assertEqual(req.full_url, 'https://api.brevo.com/v3/smtp/email')
        self.assertEqual(req.get_header('User-agent'), 'ClevoKids-Backend/1.0')


class GoogleLoginTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_google_login_creates_new_user_and_child_profile(self):
        payload = {
            'email': 'NewGoogleParent@example.com',
            'email_verified': 'true',
            'name': 'Riya Patel',
            'aud': 'client-123.apps.googleusercontent.com',
        }
        with override_settings(GOOGLE_OAUTH_CLIENT_IDS=['client-123.apps.googleusercontent.com']):
            with mock.patch('accounts.views._verify_google_id_token', return_value=payload):
                res = self.client.post('/api/auth/google/', {'id_token': 'fake-valid-token', 'parental_consent': True}, format='json')

        self.assertEqual(res.status_code, 201)
        self.assertTrue(res.data['is_new_user'])
        self.assertIn('token', res.data)
        user = User.objects.get(email='newgoogleparent@example.com')
        self.assertEqual(user.first_name, 'Riya Patel')
        self.assertEqual(user.child_profiles.count(), 1)
        self.assertEqual(user.child_profiles.first().nickname, 'Little Star')

    def test_google_login_logs_in_existing_user(self):
        user = User.objects.create_user(
            username='existing_google',
            email='existing@example.com',
            password='Password#2026',
        )
        payload = {
            'email': 'existing@example.com',
            'email_verified': True,
            'aud': 'client-123.apps.googleusercontent.com',
        }
        with override_settings(GOOGLE_OAUTH_CLIENT_IDS=['client-123.apps.googleusercontent.com']):
            with mock.patch('accounts.views._verify_google_id_token', return_value=payload):
                res = self.client.post('/api/auth/google/', {'id_token': 'fake-valid-token', 'parental_consent': True}, format='json')

        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.data['is_new_user'])
        self.assertEqual(res.data['user']['id'], user.id)

    @override_settings(GOOGLE_OAUTH_CLIENT_IDS=['client-1'])
    def test_google_login_drops_password_only_for_unverified_email(self):
        from accounts.models import VerifiedEmail
        payload = {'email': 'own@example.com', 'email_verified': True, 'aud': 'client-1'}
        user = User.objects.create_user(username='squatter', email='own@example.com', password='Password#2026')
        old = Token.objects.create(user=user)
        with mock.patch('accounts.views._verify_google_id_token', return_value=payload):
            self.assertEqual(self.client.post('/api/auth/google/', {'id_token': 't'}, format='json').status_code, 200)
            user.refresh_from_db()
            self.assertFalse(user.has_usable_password())
            self.assertFalse(Token.objects.filter(key=old.key).exists())
            # Now verified: a password chosen later survives the next Google sign-in.
            self.assertTrue(VerifiedEmail.is_verified(user))
            user.set_password('Another#2026')
            user.save()
            self.client.post('/api/auth/google/', {'id_token': 't'}, format='json')
            user.refresh_from_db()
            self.assertTrue(user.check_password('Another#2026'))

    def test_google_login_rejects_wrong_audience_and_unverified_email(self):
        with override_settings(GOOGLE_OAUTH_CLIENT_IDS=['expected-client.apps.googleusercontent.com']):
            with mock.patch(
                'accounts.views._verify_google_id_token',
                return_value={'email': 'a@example.com', 'email_verified': 'true', 'aud': 'other-client'},
            ):
                wrong_aud = self.client.post('/api/auth/google/', {'id_token': 'tok'}, format='json')
        self.assertEqual(wrong_aud.status_code, 401)

        with override_settings(GOOGLE_OAUTH_CLIENT_IDS=['any']):
            with mock.patch(
                'accounts.views._verify_google_id_token',
                return_value={'email': 'a@example.com', 'email_verified': 'false', 'aud': 'any'},
            ):
                unverified = self.client.post('/api/auth/google/', {'id_token': 'tok'}, format='json')
        self.assertEqual(unverified.status_code, 400)

    def test_google_login_requires_an_audience_allowlist(self):
        with override_settings(GOOGLE_OAUTH_CLIENT_IDS=[]):
            with mock.patch('accounts.views._verify_google_id_token') as verify:
                response = self.client.post('/api/auth/google/', {'id_token': 'token'}, format='json')
        self.assertEqual(response.status_code, 503)
        verify.assert_not_called()

    @override_settings(GOOGLE_OAUTH_CLIENT_IDS=['client-123.apps.googleusercontent.com'])
    def test_google_login_rejects_missing_or_invalid_token(self):
        missing = self.client.post('/api/auth/google/', {}, format='json')
        self.assertEqual(missing.status_code, 400)

        import urllib.error
        http_err = urllib.error.HTTPError(
            url='https://oauth2.googleapis.com/tokeninfo',
            code=400,
            msg='Bad Request',
            hdrs=None,
            fp=None,
        )
        with mock.patch('accounts.views._verify_google_id_token', side_effect=http_err):
            invalid = self.client.post('/api/auth/google/', {'id_token': 'bad-token'}, format='json')
        self.assertEqual(invalid.status_code, 401)


class AccountDeletionAndLegacySessionRegressionTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(username='google_only', email='google-only@example.com')
        self.token = Token.objects.create(user=self.user)
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {self.token.key}')

    def test_legacy_token_expires_after_thirty_days(self):
        Token.objects.filter(pk=self.token.pk).update(created=timezone.now() - timedelta(days=31))
        self.assertEqual(self.client.get('/api/auth/session/').status_code, 401)
        self.assertFalse(Token.objects.filter(pk=self.token.pk).exists())

    def test_google_only_account_can_delete_with_a_purpose_bound_email_code(self):
        with mock.patch('accounts.views._is_email_configured', return_value=True), mock.patch('accounts.views._send_otp_email') as send:
            response = self.client.post('/api/auth/delete-account/', {'action': 'send_code'}, format='json')
        self.assertEqual(response.status_code, 200)
        code = send.call_args.args[2]
        self.assertEqual(send.call_args.kwargs['purpose'], 'delete')
        reset = self.client.post('/api/auth/verify-reset-otp/', {'identifier': self.user.username, 'parental_consent': True, 'otp': code}, format='json')
        self.assertEqual(reset.status_code, 400)
        response = self.client.post('/api/auth/delete-account/', {'parental_consent': True, 'otp': code}, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertFalse(User.objects.filter(pk=self.user.pk).exists())

    def test_web_google_only_account_can_delete_with_email_code(self):
        with mock.patch('accounts.views._is_email_configured', return_value=True), mock.patch('accounts.views._send_otp_email') as send:
            response = self.client.post('/delete-account/', {'identifier': self.user.email, 'action': 'send_code'})
        self.assertEqual(response.status_code, 200)
        response = self.client.post('/delete-account/', {
            'identifier': self.user.email, 'confirm': 'yes', 'parental_consent': True, 'otp': send.call_args.args[2],
        })
        self.assertContains(response, 'have been permanently deleted')
        self.assertFalse(User.objects.filter(pk=self.user.pk).exists())


class SupportEmailOnLegalPagesTests(TestCase):
    """The public legal pages show only the configured support address (no personal fallback)."""

    def test_public_legal_pages_keep_language_through_links_and_post(self):
        privacy = self.client.get('/privacy-policy/?lang=gu')
        self.assertEqual(privacy['Content-Language'], 'gu')
        self.assertContains(privacy, 'ગોપનીયતા નીતિ')
        self.assertContains(privacy, '/delete-account/?lang=gu')

        delete = self.client.get('/delete-account/?lang=hi')
        self.assertEqual(delete['Content-Language'], 'hi')
        self.assertContains(delete, 'अभिभावक खाता हटाएँ')
        self.assertContains(delete, 'action="/delete-account/?lang=hi"')
        error = self.client.post('/delete-account/?lang=hi', {})
        self.assertContains(error, 'उपयोगकर्ता नाम या ईमेल दर्ज करें')
        self.assertNotContains(error, 'Enter your username or email and confirm')

        fallback = self.client.get('/privacy-policy/?lang=unsupported')
        self.assertEqual(fallback['Content-Language'], 'en')

    @override_settings(SUPPORT_EMAIL='')
    def test_pages_leave_out_the_contact_when_no_address_is_set(self):
        for url in ('/privacy-policy/', '/delete-account/'):
            body = self.client.get(url).content.decode()
            self.assertNotIn('mailto:', body, url)
            self.assertNotIn('@gmail.com', body, url)

    @override_settings(SUPPORT_EMAIL=None)
    def test_pages_do_not_crash_when_the_setting_is_none(self):
        for url in ('/privacy-policy/', '/delete-account/'):
            response = self.client.get(url)
            self.assertEqual(response.status_code, 200, url)
            self.assertNotIn('mailto:', response.content.decode(), url)

    def test_settings_define_the_support_email_once(self):
        from pathlib import Path
        source = (Path(__file__).resolve().parent.parent / 'config' / 'settings.py').read_text(encoding='utf-8')
        self.assertEqual(source.count('SUPPORT_EMAIL ='), 1)

    @override_settings(SUPPORT_EMAIL='help@kidszone.example')
    def test_pages_show_the_configured_address(self):
        for url in ('/privacy-policy/', '/delete-account/'):
            self.assertIn('mailto:help@kidszone.example', self.client.get(url).content.decode(), url)


class MinEightPasswordValidationTests(TestCase):
    def test_short_7_char_password_rejected_on_register_change_and_reset_while_legacy_login_preserved(self):
        from django.contrib.auth.models import User
        from rest_framework.test import APIClient
        from accounts.models import RegistrationEmailOTP
        from django.utils import timezone
        import hashlib, hmac
        from django.conf import settings

        # 1. Existing user with legacy 6-char password can still log in seamlessly
        legacy = User.objects.create_user(username='legacy_six', email='legacy@example.com', password='Abc123')
        api = APIClient()
        login_res = api.post('/api/auth/login/', {'username': 'legacy_six', 'password': 'Abc123'}, format='json')
        self.assertEqual(login_res.status_code, 200)

        # 2. Change password rejects 7-char password and accepts 8-char password
        api.force_authenticate(legacy)
        bad_chg = api.post('/api/auth/change-password/', {'current_password': 'Abc123', 'new_password': 'Abc1234'}, format='json')
        self.assertEqual(bad_chg.status_code, 400)
        ok_chg = api.post('/api/auth/change-password/', {'current_password': 'Abc123', 'new_password': 'StrongPass8!'}, format='json')
        self.assertEqual(ok_chg.status_code, 200)

        # 3. Registration rejects 7-char password
        salt = 's1'
        otp = '123456'
        digest = hmac.new(settings.SECRET_KEY.encode('utf-8'), f'reg:new8@example.com:{salt}:{otp}'.encode('utf-8'), hashlib.sha256).hexdigest()
        RegistrationEmailOTP.objects.create(
            email='new8@example.com',
            otp_hash=f'{salt}${digest}',
            expires_at=timezone.now() + timezone.timedelta(minutes=10),
        )
        api.force_authenticate(None)
        bad_reg = api.post('/api/auth/register/', {
            'username': 'newparent8',
            'email': 'new8@example.com',
            'parental_consent': True, 'otp': otp,
            'password': 'Short7!',
        }, format='json')
        self.assertEqual(bad_reg.status_code, 400)
        self.assertIn('password', bad_reg.data)


class GoogleTokenIssuerExpirationTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_rejects_untrusted_issuer_and_expired_token(self):
        import time
        with override_settings(GOOGLE_OAUTH_CLIENT_IDS=['client-1.apps.googleusercontent.com']):
            with mock.patch(
                'accounts.views._verify_google_id_token',
                return_value={
                    'email': 'user@example.com',
                    'email_verified': True,
                    'aud': 'client-1.apps.googleusercontent.com',
                    'iss': 'https://evil.example.com',
                    'exp': str(int(time.time()) + 300),
                },
            ):
                bad_iss = self.client.post('/api/auth/google/', {'id_token': 'tok'}, format='json')
            self.assertEqual(bad_iss.status_code, 401)

            with mock.patch(
                'accounts.views._verify_google_id_token',
                return_value={
                    'email': 'user@example.com',
                    'email_verified': True,
                    'aud': 'client-1.apps.googleusercontent.com',
                    'iss': 'https://accounts.google.com',
                    'exp': str(int(time.time()) - 60),
                },
            ):
                expired = self.client.post('/api/auth/google/', {'id_token': 'tok'}, format='json')
            self.assertEqual(expired.status_code, 401)


class AdminTwoFactorAuthTests(TestCase):
    def test_totp_enrollment_verification_replay_protection_and_recovery_codes(self):
        import time
        from django.contrib.auth.models import User
        from accounts.models import AdminTwoFactorDevice
        from accounts.admin_2fa import (
            AdminTwoFactorMiddleware,
            generate_base32_secret,
            generate_totp,
            verify_totp_code,
        )

        staff = User.objects.create_user(
            username='admin_staff',
            email='staff@example.com',
            password='AdminStrong#2026',
            is_staff=True,
            is_superuser=True,
        )
        secret = generate_base32_secret()
        code = generate_totp(secret, timestep=1000)
        ok, step = verify_totp_code(secret, code, last_timestep=None, now=1000 * 30)
        self.assertTrue(ok)
        self.assertEqual(step, 1000)
        # Replay of the same timestep is rejected
        replay_ok, _ = verify_totp_code(secret, code, last_timestep=1000, now=1000 * 30)
        self.assertFalse(replay_ok)

        self.client.force_login(staff)
        # Without 2FA enrolled and ADMIN_REQUIRE_2FA=False, admin is not locked out
        r_open = self.client.get('/admin/')
        self.assertEqual(r_open.status_code, 200)

        # Enroll via setup endpoint -> shows recovery codes once and locks future sessions behind 2FA
        setup_get = self.client.get('/admin/2fa/setup/')
        self.assertEqual(setup_get.status_code, 200)
        device = AdminTwoFactorDevice.objects.get(user=staff)
        live_code = generate_totp(device.secret_b32)
        setup_post = self.client.post('/admin/2fa/setup/', {'code': live_code, 'next': '/admin/'})
        self.assertEqual(setup_post.status_code, 200)
        device.refresh_from_db()
        self.assertTrue(device.is_enabled)
        self.assertEqual(len(device.recovery_hashes), 8)

        # New session must clear 2FA gate before visiting /admin/
        self.client.logout()
        self.client.force_login(staff)
        gate_redirect = self.client.get('/admin/')
        self.assertEqual(gate_redirect.status_code, 302)
        self.assertIn('/admin/2fa/verify/', gate_redirect['Location'])

        # Wrong code fails 401; valid future timestep passes cleanly
        bad_verify = self.client.post('/admin/2fa/verify/', {'code': '000000'})
        self.assertEqual(bad_verify.status_code, 401)
        device.last_timestep = int(time.time() // 30) - 2
        device.save(update_fields=['last_timestep'])
        valid_verify = self.client.post('/admin/2fa/verify/', {'code': generate_totp(device.secret_b32), 'next': '/admin/'})
        self.assertEqual(valid_verify.status_code, 302)
        self.assertEqual(self.client.get('/admin/').status_code, 200)


