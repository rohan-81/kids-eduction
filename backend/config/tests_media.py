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
        Path(self.tmp.name, 'audio', 'animals').mkdir(parents=True)
        Path(self.tmp.name, 'audio', 'animals', 'lion.mp3').write_bytes(PAYLOAD)
        Path(self.tmp.name, 'audio', 'animals', 'camel.wav').write_bytes(PAYLOAD)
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

    def test_animal_audio_api_serves_the_requested_byte_range(self):
        for key, mime in (('lion', 'audio/mpeg'), ('camel', 'audio/wav')):
            response = self.client.get(f'/api/lessons/animal-audio/{key}/', HTTP_RANGE='bytes=5-19')
            self.assertEqual(response.status_code, 206)
            self.assertEqual(response['Content-Range'], 'bytes 5-19/1024')
            self.assertEqual(response['Content-Type'], mime)
            self.assertEqual(response['Cache-Control'], 'public, max-age=604800')
            self.assertEqual(self.body(response), PAYLOAD[5:20])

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


class ContentPackOnDemandTests(SimpleTestCase):
    """The 30 MB offline pack is not in git: the server builds it the first time it is asked for."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        root = Path(self.tmp.name)
        for rel, data in (('characters/3d_lion.webp', b'lion'), ('stories/audio/story-crow/page_1_gu.mp3', b'mp3'),
                          ('lessons/not_in_pack.txt', b'x')):
            (root / rel).parent.mkdir(parents=True, exist_ok=True)
            (root / rel).write_bytes(data)
        self.override = override_settings(MEDIA_ROOT=self.tmp.name, MEDIA_CACHE_MAX_AGE=60)
        self.override.enable()

    def tearDown(self):
        self.override.disable()
        self.tmp.cleanup()

    def body(self, response):
        data = b''.join(response.streaming_content) if response.streaming else response.content
        response.close()  # Windows cannot delete a temp folder while the file is still open
        return data

    def test_missing_current_pack_is_built_and_served(self):
        import io
        import json
        import zipfile
        from config.content_pack import PACK_VERSION

        self.assertFalse((Path(self.tmp.name) / f'content_pack_{PACK_VERSION}.zip').exists())
        response = self.client.get(f'/media/content_pack_{PACK_VERSION}.zip')
        self.assertEqual(response.status_code, 200)
        archive = zipfile.ZipFile(io.BytesIO(self.body(response)))
        names = set(archive.namelist())
        self.assertEqual(names, {'characters/3d_lion.webp', 'stories/audio/story-crow/page_1_gu.mp3', 'manifest.json'})
        self.assertEqual(json.loads(archive.read('manifest.json')), {'version': PACK_VERSION, 'file_count': 2})
        # Stored, not deflated: phones unpack it without slow decompression.
        self.assertTrue(all(i.compress_type == zipfile.ZIP_STORED for i in archive.infolist()))
        # A second request is served from the file that was just written (no stray temp files).
        again = self.client.get(f'/media/content_pack_{PACK_VERSION}.zip')
        self.assertEqual(again.status_code, 200)
        self.body(again)
        self.assertEqual([p.name for p in Path(self.tmp.name).glob('.*.tmp')], [])

    def test_legacy_pack_is_served_with_the_requested_manifest_version(self):
        import io
        import json
        import zipfile

        response = self.client.get('/media/content_pack_v1.zip')
        self.assertEqual(response.status_code, 200)
        with zipfile.ZipFile(io.BytesIO(self.body(response))) as archive:
            self.assertEqual(json.loads(archive.read('manifest.json')), {'version': 'v1', 'file_count': 2})
            self.assertEqual(archive.read('characters/3d_lion.webp'), b'lion')

    def test_unsupported_pack_versions_are_not_built(self):
        self.assertEqual(self.client.get('/media/content_pack_v999.zip').status_code, 404)
        self.assertFalse((Path(self.tmp.name) / 'content_pack_v999.zip').exists())

    def test_other_missing_files_still_404_and_never_build_a_pack(self):
        from config.content_pack import PACK_VERSION
        self.assertEqual(self.client.get('/media/characters/missing.webp').status_code, 404)
        self.assertFalse((Path(self.tmp.name) / f'content_pack_{PACK_VERSION}.zip').exists())

    def test_existing_pack_is_not_rebuilt(self):
        from config.content_pack import PACK_VERSION
        pack = Path(self.tmp.name) / f'content_pack_{PACK_VERSION}.zip'
        pack.write_bytes(b'PREBUILT')
        response = self.client.get(f'/media/content_pack_{PACK_VERSION}.zip')
        self.assertEqual(self.body(response), b'PREBUILT')

    def test_script_and_server_share_supported_versions(self):
        script = (Path(__file__).resolve().parent.parent / 'scripts' / 'build_content_pack.py').read_text(encoding='utf8')
        self.assertIn('from config.content_pack import SUPPORTED_PACK_VERSIONS, build_pack', script)
