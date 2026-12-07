import * as fs from 'fs';
import * as path from 'path';
import { noteCloudTtsFailure, __cloudTtsStateForTests } from '../src/services/audioService';

const URL = 'http://127.0.0.1:8000/api/tts/audio.mp3?lang=gu&text=x';
const realFetch = global.fetch;

describe('Server voice switched off (503) is detected once and then skipped', () => {
  afterEach(async () => {
    await __cloudTtsStateForTests(true);
    global.fetch = realFetch;
  });

  const mockFetch = (impl: () => Promise<unknown>) => {
    const fn = jest.fn(impl);
    global.fetch = fn as unknown as typeof fetch;
    return fn;
  };

  test('a 503 marks the server voice as off', async () => {
    mockFetch(() => Promise.resolve({ status: 503 }));
    noteCloudTtsFailure(URL);
    expect(await __cloudTtsStateForTests()).toBe(true);
  });

  test('other failures (200, 429, network error) keep using the server voice', async () => {
    for (const result of [Promise.resolve({ status: 200 }), Promise.resolve({ status: 429 }), Promise.reject(new Error('offline'))]) {
      mockFetch(() => result);
      noteCloudTtsFailure(URL);
      expect(await __cloudTtsStateForTests()).toBe(false);
    }
  });

  test('only one check runs at a time, and none after the voice is known to be off', async () => {
    const fn = mockFetch(() => Promise.resolve({ status: 503 }));
    noteCloudTtsFailure(URL);
    noteCloudTtsFailure(URL);
    expect(fn).toHaveBeenCalledTimes(1);
    await __cloudTtsStateForTests();
    noteCloudTtsFailure(URL);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  test('web players never request server audio while the server voice is switched off', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'src/services/audioService.ts'), 'utf8');
    expect(src).toContain('export const SERVER_VOICE_ENABLED = false;');
    expect(src).toContain("return !SERVER_VOICE_ENABLED || cloudTtsOff;");
    expect(src).toContain("if (!SERVER_VOICE_ENABLED || (lang !== 'en' && isCloudTtsOff())) {");
    expect(src).toContain("if (SERVER_VOICE_ENABLED && detectedLang === 'en' && normalized) {");
    expect(src).toContain('if (!isCloudTtsOff()) {\n          try {\n            audio = new Audio(proxyUrl);');
    expect(src).toContain('sentenceIdx + 1 < sentences.length && !isCloudTtsOff()');
    expect(src).toContain("if (lang !== 'en') noteCloudTtsFailure(proxyUrl);");
  });
});
