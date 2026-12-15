from django.test import TestCase
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from rest_framework import status
from child_profiles.models import ChildProfile


class GamificationEndpointTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(username='parent1', password='Password123!')
        self.child = ChildProfile.objects.create(parent=self.user, nickname='Aarav', age_group='4-6')

    def test_wallet_and_streak_require_authentication(self):
        self.assertEqual(self.client.get(f'/api/gamification/wallet/{self.child.id}/').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.get(f'/api/gamification/streak/{self.child.id}/').status_code, status.HTTP_401_UNAUTHORIZED)
