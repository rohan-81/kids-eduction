import json
from unittest import mock
from django.test import override_settings
from django.test import TestCase
from lessons.models import Category, Lesson

class LessonModelAndAPITest(TestCase):
    def setUp(self):
        self.cat = Category.objects.create(
            slug='gujarati',
            title='Gujarati Vowels',
            title_gujarati='સ્વર',
            title_hindi='स्वर',
            icon='📚',
        )
        self.lesson = Lesson.objects.create(
            stable_id='gu-vowel-1',
            title='અ - અનાનસ',
            category='gujarati',
            language='gu',
            age_group='2-4',
            difficulty=1,
            symbol='અ',
            example_word='અનાનસ',
            example_meaning='Pineapple',
        )

    def test_unicode_preservation(self):
        self.assertEqual(self.cat.title_gujarati, 'સ્વર')
        self.assertEqual(self.cat.title_hindi, 'स्वर')
        self.assertEqual(self.lesson.symbol, 'અ')
        self.assertEqual(self.lesson.example_word, 'અનાનસ')

    def test_lesson_filter_api(self):
        res = self.client.get('/api/lessons/?category=gujarati&language=gu')
        self.assertEqual(res.status_code, 200)
        data = res.json()
        results = data.get('results', []) if isinstance(data, dict) else data
        self.assertGreaterEqual(len(results), 1)
        self.assertEqual(results[0]['symbol'], 'અ')


class MediaUrlAndCharacterAssetTest(TestCase):
    """3D renders served from /media/characters/ with absolute URLs in API responses."""

    def setUp(self):
        from lessons.models import CharacterAsset
        Lesson.objects.create(
            stable_id='an-lion', title='Lion', category='animals', language='en',
            example_image='characters/3d_lion.webp',
        )
        Lesson.objects.create(
            stable_id='gu-swar-1', title='અ', category='gu-varnamala', language='gu',
            example_image='https://images.unsplash.com/photo-1550258987?w=600',
        )
        CharacterAsset.objects.create(asset_key='3d_lion', image_file='characters/3d_lion.webp', category='animals')
        CharacterAsset.objects.create(asset_key='3d_old', image_file='characters/3d_old.webp', is_active=False)

    def test_lesson_example_image_is_absolute(self):
        res = self.client.get('/api/lessons/by-slug/an-lion/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()['example_image'], 'http://testserver/media/characters/3d_lion.webp')

    def test_external_urls_are_untouched(self):
        res = self.client.get('/api/lessons/by-slug/gu-swar-1/')
        self.assertEqual(res.json()['example_image'], 'https://images.unsplash.com/photo-1550258987?w=600')

    def test_emoji_values_are_never_turned_into_urls(self):
        from lessons.media_urls import absolute_media_url
        self.assertEqual(absolute_media_url('🦅'), '🦅')
        self.assertEqual(absolute_media_url('☀️ 🦅 🏜️'), '☀️ 🦅 🏜️')
        self.assertEqual(absolute_media_url('/media/stories/crow.png'), '/media/stories/crow.png')

    def test_cdn_setting_rewrites_media_urls(self):
        from django.test import override_settings
        from lessons.media_urls import absolute_media_url
        with override_settings(MEDIA_CDN_URL='https://cdn.kidszone.app/media/'):
            self.assertEqual(absolute_media_url('characters/3d_lion.webp'), 'https://cdn.kidszone.app/media/characters/3d_lion.webp')

    def test_asset_manifest_lists_active_assets_unpaginated(self):
        res = self.client.get('/api/lessons/assets/')
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIsInstance(data, list)
        self.assertEqual([a['asset_key'] for a in data], ['3d_lion'])
        self.assertEqual(data[0]['url'], 'http://testserver/media/characters/3d_lion.webp')

    def test_assets_route_is_not_swallowed_by_lesson_detail(self):
        res = self.client.get('/api/lessons/assets/3d_lion/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()['asset_key'], '3d_lion')

    def test_webp_media_is_served_with_image_content_type(self):
        import mimetypes
        self.assertEqual(mimetypes.guess_type('x.webp')[0], 'image/webp')


@override_settings(GOOGLE_CLOUD_TTS_ENABLED=True)
class TTSProxyHardeningTest(TestCase):
    """Audit P1-6: the TTS proxy validates language and does not leak upstream errors."""

    def test_unsupported_language_is_rejected_without_upstream_call(self):
        with mock.patch('lessons.views.urllib.request.urlopen') as urlopen:
            res = self.client.get('/api/tts/', {'text': 'hello', 'lang': 'en&q=evil'})
        self.assertEqual(res.status_code, 400)
        urlopen.assert_not_called()

    @override_settings(GOOGLE_CLOUD_TTS_ENABLED=True)
    def test_upstream_error_is_not_echoed(self):
        with mock.patch('lessons.views._cloud_tts_headers', return_value={}), mock.patch(
            'lessons.views.urllib.request.urlopen', side_effect=OSError('secret internal detail'),
        ):
            res = self.client.get('/api/tts/', {'text': 'namaste unique-1', 'lang': 'hi'})
        self.assertEqual(res.status_code, 502)
        self.assertNotIn('secret internal detail', res.content.decode())

    @override_settings(GOOGLE_CLOUD_TTS_ENABLED=True)
    def test_language_and_text_are_sent_in_a_json_request(self):
        fake = mock.MagicMock()
        fake.__enter__.return_value.read.return_value = b'{"audioContent":"SUQz"}'
        with mock.patch('lessons.views._cloud_tts_headers', return_value={'authorization': 'Bearer test'}), mock.patch(
            'lessons.views.urllib.request.urlopen', return_value=fake,
        ) as urlopen:
            res = self.client.get('/api/tts/', {'text': 'a&tl=xx unique-2', 'lang': 'gu'})
        self.assertEqual(res.status_code, 200)
        request = urlopen.call_args.args[0]
        self.assertEqual(request.full_url, 'https://texttospeech.googleapis.com/v1/text:synthesize')
        self.assertEqual(request.get_method(), 'POST')
        payload = json.loads(request.data)
        self.assertEqual(payload['voice']['languageCode'], 'gu-IN')
        self.assertEqual(payload['input']['text'], 'a&tl=xx unique-2')
        self.assertEqual(res.content, b'ID3')

    @override_settings(GOOGLE_CLOUD_TTS_ENABLED=False)
    def test_neural_fallback_streams_and_caches_each_voice(self):
        async def stream():
            yield {'type': 'SentenceBoundary', 'text': 'એક બે ત્રણ'}
            yield {'type': 'audio', 'data': b'ID3'}
            yield {'type': 'audio', 'data': b'audio'}

        with mock.patch('lessons.views.edge_tts.Communicate') as communicate:
            communicate.return_value.stream.side_effect = stream
            for lang, text, voice, expected in (
                ('gu', 'એક બે ત્રણ', 'female', 'gu-IN-DhwaniNeural'),
                ('gu', 'એક બે ત્રણ', 'male', 'gu-IN-NiranjanNeural'),
                ('hi', 'एक दो तीन', 'female', 'hi-IN-SwaraNeural'),
                ('hi', 'एक दो तीन', 'male', 'hi-IN-MadhurNeural'),
                ('en', 'One two three', 'en-US-AriaNeural', 'en-US-AriaNeural'),
            ):
                params = {'lang': lang, 'text': text, 'voice': voice}
                for _ in range(2):
                    response = self.client.get('/api/tts/audio.mp3', params)
                    self.assertEqual(response.status_code, 200)
                    self.assertEqual(response['Content-Type'], 'audio/mpeg')
                    self.assertEqual(response['Cache-Control'], 'public, max-age=604800')
                    self.assertEqual(response.content, b'ID3audio')
                self.assertEqual(communicate.call_args.args, (text, expected))
            partial = self.client.get('/api/tts/audio.mp3', params, HTTP_RANGE='bytes=0-1')
            self.assertEqual(partial.status_code, 206)
            self.assertEqual(partial['Content-Range'], 'bytes 0-1/8')
            self.assertEqual(partial.content, b'ID')
            self.assertEqual(communicate.call_count, 5)

    @override_settings(GOOGLE_CLOUD_TTS_ENABLED=False)
    def test_neural_provider_failure_is_sanitized_and_not_cached(self):
        with mock.patch('lessons.views.edge_tts.Communicate', side_effect=OSError('private detail')) as communicate:
            params = {'lang': 'hi', 'text': 'नमस्ते बच्चे'}
            for _ in range(2):
                response = self.client.get('/api/tts/audio.mp3', params)
                self.assertEqual(response.status_code, 502)
                self.assertNotIn(b'private detail', response.content)
            self.assertEqual(communicate.call_count, 2)

    @override_settings(GOOGLE_CLOUD_TTS_ENABLED=False)
    def test_voice_for_another_language_is_rejected_before_synthesis(self):
        with mock.patch('lessons.views.edge_tts.Communicate') as communicate:
            response = self.client.get('/api/tts/audio.mp3', {
                'lang': 'gu', 'text': 'નમસ્તે', 'voice': 'hi-IN-SwaraNeural',
            })
        self.assertEqual(response.status_code, 400)
        communicate.assert_not_called()


class IndianEnglishTTSTest(TestCase):
    def test_rejects_empty_text_or_non_english_lang(self):
        self.assertEqual(self.client.get('/api/tts/indian.mp3', {'text': ''}).status_code, 400)
        self.assertEqual(self.client.get('/api/tts/indian.mp3', {'text': 'hello', 'lang': 'gu'}).status_code, 400)

    def test_streams_indian_english_mp3_and_hides_synthesis_errors(self):
        from unittest import mock

        fake_mp3 = b'\xff\xf3d\xc4' + (b'\x00' * 300)
        with mock.patch('lessons.views._synthesize_indian_english', return_value=fake_mp3):
            res = self.client.get('/api/tts/indian.mp3', {'text': 'Pure water unique 1'})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res['Content-Type'], 'audio/mpeg')
        self.assertEqual(res.content, fake_mp3)

        with mock.patch('lessons.views._synthesize_indian_english', side_effect=RuntimeError('secret edge error')):
            err_res = self.client.get('/api/tts/indian.mp3', {'text': 'Pure water unique 2'})
        self.assertEqual(err_res.status_code, 503)
        self.assertNotIn('secret edge error', err_res.content.decode())
