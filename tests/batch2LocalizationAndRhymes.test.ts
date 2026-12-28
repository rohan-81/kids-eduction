import * as fs from 'fs';
import * as path from 'path';
import { GAME_QUESTIONS } from '../src/data/gamesData';
import { TEST_QUESTIONS, getRandomChallengeQuestions } from '../src/data/challengeData';
import { mapBackendGameQuestion } from '../src/services/apiService';

const ROOT = path.resolve(__dirname, '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('Batch 2 — Rhymes Layout, Balloon Translations & Multilingual Daily Challenge', () => {
  test('B01: Rhymes language tabs sit side-by-side on mobile with shrink-safe text so ગુજરાતી never clips', () => {
    const rhymesSrc = read('app/rhymes.tsx');
    expect(rhymesSrc).toMatch(/langTabBar:\s*\{[^}]*flexDirection:\s*'row'/);
    expect(rhymesSrc).toMatch(/langTabBar:\s*\{[^}]*flexWrap:\s*'nowrap'/);
    expect(rhymesSrc).toMatch(/langTabBtn:\s*\{[^}]*flex:\s*1/);
    expect(rhymesSrc).toContain('adjustsFontSizeToFit');
    expect(rhymesSrc).toContain('minimumFontScale={0.78}');
    expect(rhymesSrc).toContain('accessibilityLabel={tab.label}');
    expect(rhymesSrc).not.toContain('title={tab.label}');

    const clayBtnSrc = read('src/components/clay/ClayButton.tsx');
    expect(clayBtnSrc).toContain('numberOfLines?: number');
    expect(clayBtnSrc).toContain('numberOfLines={numberOfLines}');
  });

  test('B02: Rhymes song tiles keep full comma titles and wrap up to 3 lines', () => {
    const rhymesSrc = read('app/rhymes.tsx');
    expect(rhymesSrc).not.toContain(".split(',')[0]");
    expect(rhymesSrc).toContain('numberOfLines={3}');
  });

  test('B03: Gujarati and Hindi balloon-pop questions contain no English balloon parentheticals', () => {
    for (const lang of ['gu', 'hi'] as const) {
      const list = GAME_QUESTIONS['balloon-pop'][lang];
      expect(list.length).toBeGreaterThanOrEqual(12);
      for (const q of list) {
        expect(q.prompt).not.toMatch(/\([A-Za-z\s]*Balloon\)/i);
        expect(q.audioText).not.toMatch(/\([A-Za-z\s]*Balloon\)/i);
      }
    }

    // Valid number reading cues and English prompts remain intact
    const guFive = GAME_QUESTIONS['balloon-pop'].gu.find((q) => q.id === 'bp-gu-2');
    expect(guFive?.prompt).toContain('(પાંચ)');
    const enRed = GAME_QUESTIONS['balloon-pop'].en.find((q) => q.id === 'bp-en-1');
    expect(enRed?.prompt).toBe('Pop the RED Balloon!');

    // Backend JSON export also matches
    const exported = JSON.parse(read('backend/data_exports/kidszone_data.json'));
    const bpExported = exported.questions.filter(
      (q: any) => q.game_type === 'balloon-pop' && (q.language === 'gu' || q.language === 'hi')
    );
    expect(bpExported.length).toBeGreaterThanOrEqual(24);
    for (const q of bpExported) {
      expect(q.question_text).not.toMatch(/\([A-Za-z\s]*Balloon\)/i);
    }

    // API mapper strips legacy backend Balloon parentheticals on gu/hi while keeping en
    const mappedGu = mapBackendGameQuestion(
      {
        id: 1,
        question_type: 'balloon-pop',
        language: 'gu',
        question_text: 'લાલ ફુગ્ગો (Red Balloon) ફોડો!',
        options: [{ id: '1', label: 'લાલ' }, { id: '2', label: 'લીલો' }],
        correct_option_id: '1',
      },
      'balloon-pop',
      'gu'
    );
    expect(mappedGu?.prompt).toBe('લાલ ફુગ્ગો ફોડો!');

    const mappedEn = mapBackendGameQuestion(
      {
        id: 2,
        question_type: 'balloon-pop',
        language: 'en',
        question_text: 'Pop the (Red Balloon)!',
        options: [{ id: '1', label: 'Red' }, { id: '2', label: 'Green' }],
        correct_option_id: '1',
      },
      'balloon-pop',
      'en'
    );
    expect(mappedEn?.prompt).toBe('Pop the (Red Balloon)!');
  });

  test('B06: Daily Challenge has validated Gujarati, Hindi, and English content with consistent IDs and answer indexes', () => {
    const seenIds = new Set<string>();
    for (const q of TEST_QUESTIONS) {
      expect(seenIds.has(q.id)).toBe(false);
      seenIds.add(q.id);

      expect(q.subjectGu.trim().length).toBeGreaterThan(0);
      expect(q.subjectHi.trim().length).toBeGreaterThan(0);
      expect(q.subjectEn.trim().length).toBeGreaterThan(0);
      expect(q.promptGu.trim().length).toBeGreaterThan(0);
      expect(q.promptHi.trim().length).toBeGreaterThan(0);
      expect(q.promptEn.trim().length).toBeGreaterThan(0);

      expect(q.optionsGu.length).toBe(4);
      expect(q.optionsHi.length).toBe(4);
      expect(q.optionsEn.length).toBe(4);

      const guIdx = q.optionsGu.indexOf(q.correctAnswerGu);
      const hiIdx = q.optionsHi.indexOf(q.correctAnswerHi);
      const enIdx = q.optionsEn.indexOf(q.correctAnswerEn);
      expect(guIdx).toBeGreaterThanOrEqual(0);
      expect(hiIdx).toBe(guIdx);
      expect(enIdx).toBe(guIdx);
    }

    const sample = getRandomChallengeQuestions(5, 'all');
    expect(sample.length).toBe(5);
    for (const q of sample) {
      expect(q.optionsGu).toContain(q.correctAnswerGu);
      expect(q.optionsHi).toContain(q.correctAnswerHi);
      expect(q.optionsEn).toContain(q.correctAnswerEn);
    }

    // Exported backend dataset includes gu, hi, and en daily-challenge rows
    const exported = JSON.parse(read('backend/data_exports/kidszone_data.json'));
    const dcRows = exported.questions.filter((q: any) => q.game_type === 'daily-challenge');
    expect(dcRows.length).toBe(TEST_QUESTIONS.length * 3);
    const stableIds = new Set<string>();
    for (const row of dcRows) {
      expect(stableIds.has(row.stable_id)).toBe(false);
      stableIds.add(row.stable_id);
      const optIds = row.options.map((o: any) => o.id);
      expect(optIds).toContain(row.correct_option_id);
    }
    expect(dcRows.filter((q: any) => q.language === 'gu').length).toBe(TEST_QUESTIONS.length);
    expect(dcRows.filter((q: any) => q.language === 'hi').length).toBe(TEST_QUESTIONS.length);
    expect(dcRows.filter((q: any) => q.language === 'en').length).toBe(TEST_QUESTIONS.length);
  });
});

