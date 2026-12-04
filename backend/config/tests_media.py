import tempfile
from pathlib import Path

from django.test import SimpleTestCase, override_settings
from django.urls import resolve

from config.media import _parse_range, serve_media

PAYLOAD = bytes(range(256)) * 4  # 1024 bytes


class MediaRangeTests(SimpleTestCase):
    """Story/rhyme MP3s must answer byte-range requests (Safari audio needs 206)."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        Path(self.tmp.name, 'stories').mkdir()
        Path(self.tmp.name, 'stories', 'page_1_gu.mp3').write_bytes(PAYLOAD)
        self.override = override_settings(MEDIA_ROOT=self.tmp.name, MEDIA_CACHE_MAX_AGE=60)
        self.override.enable()

    def tearDown(self):
        self.override.disable()
        self.tmp.cleanup()

    def get(self, **headers):
        return self.client.get('/media/stories/page_1_gu.mp3', **headers)

    def body(self, response):
        return b''.join(response.streaming_content) if response.streaming else response.content

    def test_media_route_uses_the_range_aware_view(self):
        self.assertIs(resolve('/media/stories/page_1_gu.mp3').func, serve_media)

    def test_whole_file_without_range(self):
        response = self.get()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.body(response), PAYLOAD)
        self.assertEqual(response['Accept-Ranges'], 'bytes')
        self.assertEqual(response['Cache-Control'], 'public, max-age=60')
        self.assertEqual(response['Access-Control-Allow-Origin'], '*')

    def test_first_bytes(self):
        response = self.get(HTTP_RANGE='bytes=0-99')
        self.assertEqual(response.status_code, 206)
        self.assertEqual(response['Content-Range'], 'bytes 0-99/1024')
        self.assertEqual(response['Content-Length'], '100')
        self.assertEqual(response['Content-Type'], 'audio/mpeg')
        self.assertEqual(self.body(response), PAYLOAD[:100])

    def test_open_ended_and_suffix_ranges(self):
        response = self.get(HTTP_RANGE='bytes=1000-')
        self.assertEqual((response.status_code, response['Content-Range']), (206, 'bytes 1000-1023/1024'))
        self.assertEqual(self.body(response), PAYLOAD[1000:])
        response = self.get(HTTP_RANGE='bytes=-24')
        self.assertEqual((response.status_code, response['Content-Range']), (206, 'bytes 1000-1023/1024'))
        response = self.get(HTTP_RANGE='bytes=900-5000')
        self.assertEqual(response['Content-Range'], 'bytes 900-1023/1024')

    def test_unsatisfiable_range(self):
        response = self.get(HTTP_RANGE='bytes=5000-6000')
        self.assertEqual(response.status_code, 416)
        self.assertEqual(response['Content-Range'], 'bytes */1024')

    def test_malformed_multi_range_and_stale_if_range_get_the_whole_file(self):
        for headers in ({'HTTP_RANGE': 'bytes=a-b'}, {'HTTP_RANGE': 'bytes=0-1,5-9'},
                        {'HTTP_RANGE': 'bytes=0-9', 'HTTP_IF_RANGE': 'Wed, 01 Jan 2020 00:00:00 GMT'}):
            response = self.get(**headers)
            self.assertEqual(response.status_code, 200, headers)
            self.assertEqual(self.body(response), PAYLOAD)

    def test_missing_file_and_path_escape_are_404(self):
        self.assertEqual(self.client.get('/media/stories/nope.mp3').status_code, 404)
        self.assertIn(self.client.get('/media/../config/settings.py').status_code, (400, 404))

    def test_parse_range_edges(self):
        self.assertIsNone(_parse_range('bytes=-', 10))
        self.assertEqual(_parse_range('bytes=-0', 10), 'unsatisfiable')
        self.assertEqual(_parse_range('bytes=-50', 10), (0, 9))
        self.assertEqual(_parse_range('bytes=5-2', 10), 'unsatisfiable')
