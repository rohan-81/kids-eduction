from django.contrib.auth.models import User
from django.test import Client, TestCase
from django.urls import reverse
from rest_framework.test import APIClient

from .models import WebAuthor
from .tests import _seed_reg_otp


class WebAuthorIsolationTests(TestCase):
    author_password = 'Copper!Forest^731'
    parent_password = 'Canvas!Orbit^902'

    def setUp(self):
        admin = User.objects.create_superuser('portaladmin', password='Twilight!Cloud^190')
        self.admin = Client()
        self.admin.force_login(admin)
        self.author_add = reverse('admin:accounts_webauthor_add')
        self.web = Client()
        self.mobile = APIClient()

    def register_author(self):
        response = self.admin.post(self.author_add, {
            'username': 'StoryMaker',
            'new_password': self.author_password,
            'is_active': 'on',
        })
        self.assertEqual(response.status_code, 302)
        return WebAuthor.objects.get(username='StoryMaker')

    def test_same_username_keeps_passwords_and_authorization_separate(self):
        author = self.register_author()
        self.assertNotEqual(author.password, self.author_password)
        self.assertTrue(author.check_password(self.author_password))
        _seed_reg_otp('parent@example.com')
        response = self.mobile.post('/api/auth/register/', {
            'username': 'StoryMaker', 'password': self.parent_password,
            'email': 'parent@example.com', 'parental_consent': True, 'otp': '654321', 'is_staff': True,
        }, format='json')
        self.assertEqual(response.status_code, 201)
        parent = User.objects.get(username__iexact='StoryMaker')
        self.assertFalse(parent.is_staff)
        self.assertNotEqual(parent.password, self.parent_password)
        self.assertTrue(parent.check_password(self.parent_password))

        browser_login = reverse('author-login')
        author_home = reverse('author-home')
        self.assertContains(self.web.post(browser_login, {
            'username': 'StoryMaker', 'password': self.parent_password,
        }), 'Invalid author username or password.')
        self.assertNotEqual(self.mobile.post('/api/auth/login/', {
            'username': 'StoryMaker', 'password': self.author_password,
        }, format='json').status_code, 200)

        self.assertRedirects(self.web.post(browser_login, {
            'username': 'storymaker', 'password': self.author_password,
        }), author_home)
        self.assertEqual(self.web.get('/api/auth/me/').status_code, 401)
        self.assertEqual(self.web.get('/api/profiles/').status_code, 401)
        mobile_login = self.mobile.post('/api/auth/login/', {
            'username': 'STORYMAKER', 'password': self.parent_password,
        }, format='json')
        self.assertEqual(mobile_login.status_code, 200)
        self.mobile.credentials(HTTP_AUTHORIZATION=f'Token {mobile_login.data["token"]}')
        self.assertEqual(self.mobile.get('/api/auth/me/').status_code, 200)
        self.assertRedirects(self.mobile.get(author_home), browser_login)
        parent_browser = Client()
        parent_browser.force_login(parent)
        self.assertRedirects(parent_browser.get(author_home), browser_login)
        self.assertRedirects(parent_browser.get(self.author_add), reverse('admin:login') + f'?next={self.author_add}')

    def test_author_registration_is_admin_only_and_validates_password_and_username(self):
        self.assertEqual(self.web.post(self.author_add, {}).status_code, 302)
        response = self.admin.post(self.author_add, {
            'username': 'StoryMaker', 'new_password': '123', 'is_active': 'on',
        })
        self.assertContains(response, 'This password is too short')
        self.assertFalse(WebAuthor.objects.exists())
        self.register_author()
        response = self.admin.post(self.author_add, {
            'username': 'storymaker', 'new_password': self.author_password, 'is_active': 'on',
        })
        self.assertEqual(response.status_code, 200)
        self.assertEqual(WebAuthor.objects.count(), 1)

    def test_author_password_change_revokes_other_sessions_and_logout_is_post_only(self):
        author = self.register_author()
        login = reverse('author-login')
        home = reverse('author-home')
        other = Client()
        for browser in (self.web, other):
            self.assertRedirects(browser.post(login, {
                'username': author.username, 'password': self.author_password,
            }), home)

        change = reverse('author-password-change')
        response = self.web.post(change, {
            'old_password': self.author_password, 'new_password1': '123', 'new_password2': '123',
        })
        self.assertContains(response, 'This password is too short')
        self.assertRedirects(self.web.post(change, {
            'old_password': self.author_password,
            'new_password1': 'Amber!Ocean^837',
            'new_password2': 'Amber!Ocean^837',
        }), home)
        self.assertRedirects(other.get(home), login)
        self.assertEqual(self.web.get(reverse('author-logout')).status_code, 405)
        self.assertRedirects(self.web.post(reverse('author-logout')), login)
        self.assertRedirects(self.web.get(home), login)

    def test_author_login_requires_csrf_and_limits_password_guesses(self):
        self.register_author()
        login = reverse('author-login')
        credentials = {'username': 'StoryMaker', 'password': 'Wrong!Password^703'}
        self.assertEqual(Client(enforce_csrf_checks=True).post(login, credentials).status_code, 403)
        for _ in range(10):
            self.assertContains(self.web.post(login, credentials), 'Invalid author username or password.')
        self.assertEqual(self.web.post(login, credentials).status_code, 429)

    def test_disabling_author_blocks_login_and_existing_session(self):
        author = self.register_author()
        login = reverse('author-login')
        home = reverse('author-home')
        credentials = {'username': author.username, 'password': self.author_password}
        self.assertRedirects(self.web.post(login, credentials), home)

        author.is_active = False
        author.save(update_fields=['is_active'])

        self.assertRedirects(self.web.get(home), login)
        self.assertContains(self.web.post(login, credentials), 'Invalid author username or password.')
