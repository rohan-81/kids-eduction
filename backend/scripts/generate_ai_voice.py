"""
Generates story narration MP3s with Google Cloud Text-to-Speech.

Two engines: "chirp" (Chirp 3 HD, clear and steady) and "gemini" (Gemini-TTS, told to read like a
storyteller; Google lists Gujarati as Preview for it). Gemini also needs the Vertex AI User role.

Google bills per character, so nothing is sent unless --go is given. Every run without it only
prints what would be generated and how many characters that is.

Needs Application Default Credentials (gcloud auth application-default login) for a Google Cloud
project with the Text-to-Speech API and billing enabled.

Usage:
    python backend/scripts/generate_ai_voice.py --sample        # plan: one page in each candidate voice
    python backend/scripts/generate_ai_voice.py --sample --go   # writes voice_samples/
    python backend/scripts/generate_ai_voice.py --lang gu --voice chirp:Aoede --go   # replaces story MP3s

After replacing MP3s: bump the story audio cache version (?v= in src/services/audioService.ts and
kidszone_audio/v in src/services/storyAudioResolver.ts) and run build_content_pack.py.
"""
import argparse
import base64
import json
import re
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
DATA_FILE = BACKEND_DIR / 'data_exports' / 'kidszone_data.json'
STORY_AUDIO_DIR = BACKEND_DIR / 'media' / 'stories' / 'audio'
SAMPLE_DIR = BACKEND_DIR.parent / 'voice_samples'

API = 'https://texttospeech.googleapis.com/v1beta1'  # v1beta1 documents MP3_64_KBPS; plain MP3 is only 32 kbps
LOCALES = {'gu': 'gu-IN', 'hi': 'hi-IN', 'en': 'en-IN'}
TEXT_KEYS = {'gu': 'textGu', 'hi': 'textHi', 'en': 'textEn'}
CANDIDATES = ['chirp:Aoede', 'chirp:Kore', 'chirp:Leda', 'gemini:Aoede', 'gemini:Sulafat']
GEMINI_MODEL = 'gemini-2.5-pro-tts'
GEMINI_PROMPT = (
    'Read this {language} story aloud to children aged 3 to 7 like a warm, loving storyteller. '
    'Speak slowly with very clear, native {language} pronunciation, natural emotion and a short pause '
    'between sentences. Read exactly the given words.'
)
LANGUAGE_NAMES = {'gu': 'Gujarati', 'hi': 'Hindi', 'en': 'Indian English'}
DEFAULT_RATE = 0.9  # a little slower than normal speech, for young listeners


def story_pages(lang: str):
    """Yields (story id, page number, text) for every story page in one language."""
    stories = json.loads(DATA_FILE.read_text(encoding='utf-8'))['stories']
    for story in stories:
        for scene in story['scenes']:
            text = (scene.get(TEXT_KEYS[lang]) or '').strip()
            if text:
                yield story['id'], scene['page'], text


def chirp_name(lang: str, voice: str) -> str:
    return f'{LOCALES[lang]}-Chirp3-HD-{voice}'


def with_pauses(text: str) -> str:
    """Chirp 3 HD markup: a natural pause between sentences (not after the last one)."""
    return re.sub(r'([.!?\u0964]["\u201d\u2019\']?)\s+(?=\S)', r'\1 [pause] ', text)


def build_request(lang: str, choice: str, text: str, rate: float) -> dict:
    engine, voice = choice.split(':')
    if engine == 'gemini':
        # Speed comes from the prompt: Google does not document speakingRate for Gemini-TTS.
        return {
            'input': {'prompt': GEMINI_PROMPT.format(language=LANGUAGE_NAMES[lang]), 'text': text},
            'voice': {'languageCode': LOCALES[lang], 'name': voice, 'modelName': GEMINI_MODEL},
            'audioConfig': {'audioEncoding': 'MP3_64_KBPS'},
        }
    return {
        'input': {'markup': with_pauses(text)},
        'voice': {'languageCode': LOCALES[lang], 'name': chirp_name(lang, voice)},
        'audioConfig': {'audioEncoding': 'MP3_64_KBPS', 'speakingRate': rate},
    }


def synthesize(session, body: dict) -> bytes:
    response = session.post(f'{API}/text:synthesize', timeout=120, json=body)
    if response.status_code == 400 and 'encoding' in response.text.lower():
        # This voice does not offer 64 kbps: take the standard MP3 and say so.
        print(' (32 kbps)', end='')
        body = {**body, 'audioConfig': {**body['audioConfig'], 'audioEncoding': 'MP3'}}
        response = session.post(f'{API}/text:synthesize', timeout=120, json=body)
    if response.status_code != 200:
        raise RuntimeError(f'Google returned {response.status_code}: {response.text[:400]}')
    audio = base64.b64decode(response.json().get('audioContent') or '')
    if len(audio) < 1000:
        raise RuntimeError('Google returned empty audio')
    return audio


def voice_choice(value: str) -> str:
    if not re.fullmatch(r'(chirp|gemini):[A-Z][a-z]+', value):
        raise argparse.ArgumentTypeError('use chirp:NAME or gemini:NAME, e.g. chirp:Aoede')
    return value


def build_jobs(args):
    """Returns a list of (output path, voice choice, text)."""
    if args.sample:
        story_id, page, text = next(story_pages(args.lang))
        return [
            (SAMPLE_DIR / f'{story_id}_{page}_{args.lang}_{c.replace(":", "_")}.mp3', c, text)
            for c in CANDIDATES
        ]
    return [
        (STORY_AUDIO_DIR / story_id / f'page_{page}_{args.lang}.mp3', args.voice, text)
        for story_id, page, text in story_pages(args.lang)
    ]


def open_session():
    try:
        import google.auth
        from google.auth.transport.requests import AuthorizedSession
    except ImportError:
        sys.exit('google-auth is missing (it is not an app dependency). Run: pip install "google-auth[requests]"')
    try:
        credentials, project = google.auth.default(scopes=['https://www.googleapis.com/auth/cloud-platform'])
    except google.auth.exceptions.DefaultCredentialsError:
        sys.exit('No Google Cloud login found. Run: gcloud auth application-default login')
    session = AuthorizedSession(credentials)
    quota_project = getattr(credentials, 'quota_project_id', None) or project
    if quota_project:
        session.headers['x-goog-user-project'] = quota_project
    return session


def main():
    parser = argparse.ArgumentParser(description='Generate story narration with Google voices.')
    parser.add_argument('--lang', choices=sorted(LOCALES), default='gu')
    parser.add_argument('--voice', type=voice_choice, help='Voice for all pages, e.g. chirp:Aoede or gemini:Aoede')
    parser.add_argument('--rate', type=float, default=DEFAULT_RATE, help='Chirp speed (0.25 to 2.0)')
    parser.add_argument('--sample', action='store_true', help='One page in each candidate voice, to choose by ear')
    parser.add_argument('--go', action='store_true', help='Really call Google (billed) and write the files')
    args = parser.parse_args()
    if not args.sample and not args.voice:
        parser.error('choose --sample, or --voice NAME after listening to the samples')

    jobs = build_jobs(args)
    print(f'{len(jobs)} files, {sum(len(j[2]) for j in jobs)} characters, speed {args.rate}')
    if not args.go:
        for path, choice, _ in jobs[:5]:
            print(' ', choice, '->', path.relative_to(BACKEND_DIR.parent).as_posix())
        print('Nothing sent. Add --go to generate.')
        return

    session = open_session()
    # Generate everything first, so a failure half way never leaves stories in two different voices.
    results = []
    for path, choice, text in jobs:
        try:
            results.append((path, synthesize(session, build_request(args.lang, choice, text, args.rate))))
            print('.', end='', flush=True)
        except RuntimeError as exc:
            if not args.sample:
                sys.exit(f'\n{path.name}: {exc}\nNo files were written.')
            print(f'\nSkipped {choice}: {exc}')  # one unavailable voice must not hide the other samples
    print()
    for path, audio in results:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(audio)
    print(f'Wrote {len(results)} files.')


if __name__ == '__main__':
    main()
