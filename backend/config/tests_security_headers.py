from django.test import TestCase

from config.middleware import CONTENT_SECURITY_POLICY, PERMISSIONS_POLICY


class SecurityHeadersTest(TestCase):
    """Every page and API answer carries a content security policy and a permissions policy."""

    def test_legal_pages_send_both_headers(self):
        for path in ('/privacy-policy/', '/delete-account/'):
            response = self.client.get(path)
            self.assertEqual(response.status_code, 200, path)
            self.assertEqual(response['Content-Security-Policy'], CONTENT_SECURITY_POLICY)
            self.assertEqual(response['Permissions-Policy'], PERMISSIONS_POLICY)

    def test_api_answers_send_both_headers(self):
        response = self.client.get('/api/stories/')
        self.assertIn('Content-Security-Policy', response)
        self.assertIn('Permissions-Policy', response)

    def test_policy_blocks_outside_scripts_and_framing(self):
        self.assertIn("script-src 'self'", CONTENT_SECURITY_POLICY)
        self.assertIn("frame-ancestors 'none'", CONTENT_SECURITY_POLICY)
        self.assertIn("object-src 'none'", CONTENT_SECURITY_POLICY)
        self.assertNotIn('unsafe-eval', CONTENT_SECURITY_POLICY)
        for feature in ('camera=()', 'microphone=()', 'geolocation=()'):
            self.assertIn(feature, PERMISSIONS_POLICY)

    def test_legal_pages_need_no_scripts(self):
        # The policy allows no inline scripts, so the legal pages must not use any.
        for path in ('/privacy-policy/', '/delete-account/'):
            self.assertNotIn(b'<script', self.client.get(path).content, path)
