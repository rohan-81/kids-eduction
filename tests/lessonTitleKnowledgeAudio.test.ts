const mockStorage = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (key: string) => mockStorage.get(key) ?? null),
  setItem: jest.fn(async (key: string, val: string) => {
    mockStorage.set(key, val);
  }),
  removeItem: jest.fn(async (key: string) => {
    mockStorage.delete(key);
  }),
  clear: jest.fn(async () => {
    mockStorage.clear();
  }),
}));

import * as fs from 'fs';
import * as path from 'path';
import { LESSONS, getLessonAudio, getLessonDisplayLabels } from '../src/data/lessons';
import { getLessonAgeAdaptation, getLessonSpeechPayload } from '../src/utils/ageDetailHelper';
import { mapBackendLesson } from '../src/services/apiService';
import { indicToPhoneticRoman } from '../src/services/audioService';

describe('Lesson Titles, Did You Know Knowledge & Drill Audio', () => {
  test('mapBackendLesson never leaks trilingual audio_prompt into audioPromptGu', () => {
    const mapped = mapBackendLesson({
      id: 101,
      stable_id: 'time-days-week',
      category: 'math-time',
      language: 'all',
      age_group: 'all',
      symbol: '📅',
      title: '7 Days of the Week • અઠવાડિયાના ૭ વાર • सप्ताह के ७ दिन',
      example_meaning: 'Seven days cycle',
      audio_prompt: 'Days of the Week ... અઠવાડિયાના સાત વાર ... सप्ताह के दिन',
      lesson_data: {},
    });

    expect(mapped.audioPromptGu).toBeUndefined();
    expect(mapped.audioPromptHi).toBeUndefined();
    expect(mapped.exampleMeaningGu).toBeUndefined();
    expect(mapped.exampleMeaningHi).toBeUndefined();
  });

  test('keeps localized phonics prompts with teaching pauses from the API', () => {
    const mapped = mapBackendLesson({
      stable_id: 'gu-bk-ki', category: 'gu-barakhadi', language: 'gu', symbol: 'કિ', title: 'કિ',
      audio_prompt: 'કિ ... ક ને હ્રસ્વ ઇ કિ',
      lesson_data: { audioPromptHi: 'कि ... क में छोटी इ की मात्रा कि' },
    });
    expect(getLessonAudio(mapped, 'gu').text).toBe('કિ ... ક ને હ્રસ્વ ઇ કિ');
    expect(getLessonAudio(mapped, 'hi').text).toBe('कि ... क में छोटी इ की मात्रा कि');
  });

  test('uses the curated recording key when an older API record drops the vowel', () => {
    const mapped = mapBackendLesson({
      stable_id: 'gu-bk-ki', category: 'gu-barakhadi', language: 'gu', symbol: 'કિ', title: 'કિ',
      audio_prompt: 'કિ ... ક ને હ્રસ્વ કિ',
    });
    expect(getLessonSpeechPayload(mapped, 'gu', '4-6').text).toBe('કિ ... ક ને હ્રસ્વ ઇ કિ');
  });

  test('time-days-week and time-months-year have clean single-language funFacts', () => {
    for (const id of ['time-days-week', 'time-months-year']) {
      const lesson = LESSONS.find((l) => l.id === id)!;
      expect(lesson).toBeDefined();
      for (const lang of ['gu', 'hi', 'en'] as const) {
        const { funFact } = getLessonAgeAdaptation(lesson, '6-8', lang);
        expect(funFact).toBeTruthy();
        expect(funFact).not.toContain('...');
        expect(funFact).not.toContain('•');
      }
    }
  });

  test('no bundled lesson funFact leaks trilingual ellipsis or robotic boilerplate', () => {
    for (const lesson of LESSONS) {
      for (const lang of ['gu', 'hi', 'en'] as const) {
        const { funFact } = getLessonAgeAdaptation(lesson, '6-8', lang);
        if (!funFact) continue;
        expect(funFact).not.toContain('...');
        expect(funFact).not.toContain('મહાવરો કરો');
        expect(funFact).not.toContain('practice pronunciation');
      }
    }
  });

  test('123, Kakko, Varnamala, and ABCD speak only their clean drill label without funFact narration', () => {
    const num2 = LESSONS.find((l) => l.id === 'num-2')!;
    const guKa = LESSONS.find((l) => l.id === 'gu-vyan-ka')!;
    const hiKa = LESSONS.find((l) => l.id === 'hi-vyan-ka')!;
    const enA = LESSONS.find((l) => l.id === 'en-alpha-a')!;

    for (const lesson of [num2, guKa, hiKa, enA]) {
      for (const lang of ['gu', 'hi', 'en'] as const) {
        const speech = getLessonSpeechPayload(lesson, lang, '6-8');
        const expected = getLessonAudio(lesson, lang);
        const { funFact } = getLessonAgeAdaptation(lesson, '6-8', lang);
        expect(speech).toEqual(expected);
        if (funFact && funFact.length > 20) {
          expect(speech.text).not.toContain(funFact);
        }
      }
    }
  });

  test('knowledge lessons expose separate labelText and knowledgeText for paused playback', () => {
    const banana = LESSONS.find((l) => l.id === 'fr-banana') || LESSONS.find((l) => l.title.toLowerCase().includes('banana'))!;
    expect(banana).toBeDefined();
    const enSpeech = getLessonSpeechPayload(banana, 'en', '6-8');
    expect(enSpeech.labelText).toBeTruthy();
    expect(enSpeech.knowledgeText).toBeTruthy();
    expect(enSpeech.labelText).not.toBe(enSpeech.knowledgeText);
  });

  test('indicToPhoneticRoman converts Gujarati and Hindi into readable Roman fallback', () => {
    expect(indicToPhoneticRoman('કમળ').toLowerCase()).toBe('kamala');
    expect(indicToPhoneticRoman('अनार').toLowerCase()).toBe('anaara');
    expect(indicToPhoneticRoman('૧ રૂપિયો').toLowerCase()).toBe('eka roopiyo');
  });

  test('all GK categories expose clean labelText and knowledgeText without excessive pauses', () => {
    const gkLessons = LESSONS.filter((l) => l.categoryId === 'gk' || l.categoryId.startsWith('gk-'));
    expect(gkLessons.length).toBeGreaterThan(0);

    for (const lesson of gkLessons) {
      for (const lang of ['gu', 'hi', 'en'] as const) {
        const speech = getLessonSpeechPayload(lesson, lang, '6-8');
        expect(speech.text).toBeTruthy();
        if (speech.labelText && speech.knowledgeText) {
          expect(speech.knowledgeText).not.toContain('...');
          expect(speech.labelText).not.toContain('...');
        }
      }
    }
  });

  test('card knowledge uses the right subject and story audio keeps the answer hidden', () => {
    const lesson = (id: string) => LESSONS.find((entry) => entry.id === id)!;
    expect(getLessonAgeAdaptation(lesson('obj-clock'), '6-8', 'en').funFact).toContain('wall clock');
    expect(getLessonAgeAdaptation(lesson('vowel-u'), '6-8', 'hi').funFact).toContain('स्वर');
    expect(getLessonAgeAdaptation(lesson('inv-zero'), '6-8', 'en').funFact).toContain('Brahmagupta');
    expect(getLessonSpeechPayload(lesson('prob-apple-add'), 'en', '6-8').text).toMatch(/How many apples.*\?$/);
  });

  test('vowel examples match spoken words and new knowledge is adapted by age', () => {
    const getLesson = (id: string) => LESSONS.find((lesson) => lesson.id === id)!;
    for (const [id, example] of [['vowel-e', 'Elephant'], ['vowel-o', 'Orange']]) {
      const lesson = getLesson(id);
      expect(getLessonDisplayLabels(lesson, 'en').secondaryBracket).toBe(example);
      expect(getLessonSpeechPayload(lesson, 'en', '6-8').text).toContain(example);
      expect(getLessonAgeAdaptation(lesson, '6-8', 'en').funFact?.toLowerCase()).toContain(example.toLowerCase());
    }

    for (const language of ['gu', 'hi', 'en'] as const) {
      const lesson = getLesson('water-ice');
      const junior = getLessonAgeAdaptation(lesson, '4-6', language).funFact;
      const older = getLessonAgeAdaptation(lesson, '6-8', language).funFact;
      expect(junior).toBeTruthy();
      expect(older).toBeTruthy();
      expect(junior).not.toBe(older);
    }
  });

  test('lesson detail preloads knowledge audio immediately and uses calibrated short pause', () => {
    const lessonDetailPath = path.join(__dirname, '../app/lessons/[id].tsx');
    const source = fs.readFileSync(lessonDetailPath, 'utf8').replace(/\r\n/g, '\n');
    expect(source).toContain('audioService.preloadSpeech(knowledgeText, audio.lang);');
    expect(source).toContain("const knowledgePauseMs = Platform.OS === 'web' ? 120 : 60;");
    expect(source).not.toContain('}, 250);');
  });
});

