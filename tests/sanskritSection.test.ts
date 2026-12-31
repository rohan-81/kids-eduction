import * as fs from 'fs';
import * as path from 'path';
import {
  CHARACTERS,
  GITA_LESSONS,
  NAME_ALPHABET,
  SANSKRIT_ART,
  SANSKRIT_WORDS,
  SHLOKAS,
  SHLOK_GROUPS,
  SOURCE_LABELS,
  STOTRAS,
  SUBHASHITAS,
  VEDIC_LESSONS,
  WORD_GROUPS,
  makeVedicPractice,
  solveVedic,
  subhashitaIndexForDay,
  vedicPool,
} from '../src/data/sanskrit';
import { makeSanskritQuiz } from '../src/data/sanskrit/quiz';
import { parseSanskritProgress, shiftDay, streakOf, weekOf } from '../src/utils/sanskritProgress';
import { pronunciation, speakable, toGujarati, toRoman } from '../src/utils/sanskritText';

const GUJARATI = /[\u0A80-\u0AFF]/;
const DEVANAGARI = /[\u0900-\u097F]/;
const ALL = { SHLOKAS, SHLOK_GROUPS, STOTRAS, GITA_LESSONS, SUBHASHITAS, SANSKRIT_WORDS, WORD_GROUPS, CHARACTERS, SOURCE_LABELS, VEDIC_LESSONS };

/** Walks the data and calls back for every { gu, hi, en } object and every `art` key. */
function walk(value: unknown, at: string, visit: (at: string, key: string, v: unknown) => void): void {
  if (!value || typeof value !== 'object') return;
  for (const [key, v] of Object.entries(value)) {
    visit(`${at}.${key}`, key, v);
    walk(v, `${at}.${key}`, visit);
  }
}

describe('Sanskrit section data', () => {
  it('has text in all three languages, each in its own script', () => {
    let count = 0;
    walk(ALL, 'data', (at, _key, v) => {
      if (!v || typeof v !== 'object' || !('gu' in v || 'hi' in v || 'en' in v)) return;
      const t = v as Record<string, string>;
      count += 1;
      for (const lang of ['gu', 'hi', 'en']) if (!t[lang]?.trim()) throw new Error(`${at}.${lang} is empty`);
      if (!GUJARATI.test(t.gu) || DEVANAGARI.test(t.gu.replace(/[।॥]/g, ''))) throw new Error(`${at}.gu script: ${t.gu}`);
      if (!DEVANAGARI.test(t.hi) || GUJARATI.test(t.hi)) throw new Error(`${at}.hi script: ${t.hi}`);
      if (GUJARATI.test(t.en) || DEVANAGARI.test(t.en)) throw new Error(`${at}.en script: ${t.en}`);
    });
    expect(count).toBeGreaterThan(200);
  });

  it('keeps Sanskrit in Devanagari and points only to bundled art', () => {
    walk(ALL, 'data', (at, key, v) => {
      if (key === 'sa' || key === 'sutra' || key === 'name') {
        if (typeof v === 'string' && (!DEVANAGARI.test(v) || GUJARATI.test(v))) throw new Error(`${at}: ${v}`);
      }
      if (key === 'lines') expect((v as string[]).every((l) => DEVANAGARI.test(l) && !GUJARATI.test(l) && !/[A-Za-z]/.test(l))).toBe(true);
      if (/^(art|storyArt)$/.test(key)) for (const a of Array.isArray(v) ? v : [v]) if (!(String(a) in SANSKRIT_ART)) throw new Error(`${at}: ${a}`);
    });
    const src = fs.readFileSync(path.join(__dirname, '../src/data/sanskrit/art.ts'), 'utf8');
    for (const [, file] of src.matchAll(/require\('([^']+)'\)/g)) expect(fs.existsSync(path.join(__dirname, '../src/data/sanskrit', file))).toBe(true);
  });

  it('uses unique ids and unique lines inside a verse', () => {
    for (const list of [SHLOKAS, STOTRAS, GITA_LESSONS, SUBHASHITAS, SANSKRIT_WORDS, CHARACTERS, VEDIC_LESSONS]) {
      expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
    }
    for (const v of [...SHLOKAS, ...GITA_LESSONS, ...SUBHASHITAS, ...STOTRAS.flatMap((s) => s.verses)]) {
      expect(new Set(v.lines).size).toBe(v.lines.length);
      expect(v.lines[v.lines.length - 1]).toContain('॥');
    }
  });

  it('matches every letter to a name that starts with it', () => {
    for (const script of ['sa', 'gu'] as const) {
      const letters = NAME_ALPHABET[script].map(([l]) => l);
      expect(new Set(letters).size).toBe(letters.length);
      for (const [letter, id] of NAME_ALPHABET[script]) {
        const c = CHARACTERS.find((x) => x.id === id);
        expect(c).toBeDefined();
        expect((script === 'gu' ? c!.name.gu : c!.sa).startsWith(letter)).toBe(true);
      }
    }
  });

  it('has valid Gita word orders and quiz answers', () => {
    for (const l of GITA_LESSONS) {
      expect([...l.anvaya].sort((a, b) => a - b)).toEqual(l.words.map((_, i) => i));
      expect(l.quiz.options.length).toBeGreaterThanOrEqual(3);
      expect(l.quiz.options[l.quiz.answer]).toBeDefined();
      expect(new Set(l.quiz.options.map((o) => o.label.en)).size).toBe(l.quiz.options.length);
    }
  });

  it('builds quizzes whose answer is always the right option', () => {
    for (let run = 0; run < 50; run += 1) {
      for (const q of makeSanskritQuiz('words')) {
        const word = SANSKRIT_WORDS.find((w) => w.sa === q.sa)!;
        expect(q.options).toHaveLength(4);
        expect(q.options[q.answer].label).toEqual(word.meaning);
        expect(new Set(q.options.map((o) => o.label.en)).size).toBe(4);
      }
      for (const q of makeSanskritQuiz('gita')) {
        const l = GITA_LESSONS.find((x) => x.lines[0] === q.sa)!;
        expect(q.options[q.answer]).toBe(l.quiz.options[l.quiz.answer]);
      }
    }
  });
});

describe('Vedic maths', () => {
  it('squares numbers ending in 5', () => {
    expect(solveVedic('ekadhikena', 35, 35).answer).toBe(1225);
    for (let n = 1; n <= 9; n += 1) {
      const a = n * 10 + 5;
      const s = solveVedic('ekadhikena', a, a);
      expect(s.answer).toBe(a * a);
      expect(s.parts).toEqual([String(n * (n + 1)), '25']);
    }
  });

  it('joins the pieces of every possible sum into the real answer', () => {
    for (const { id } of VEDIC_LESSONS) {
      for (const [a, b] of vedicPool(id)) {
        const s = solveVedic(id, a, b);
        expect(s.answer).toBe(id === 'nikhilam' ? a - b : a * b);
        expect(Number(s.parts.join(''))).toBe(s.answer);
        for (const step of s.steps) {
          const [left, value] = step.calc.split(' = ');
          const js = left.replace(/×/g, '*').replace(/−/g, '-');
          expect(Function(`return ${js}`)()).toBe(Number(value));
        }
      }
    }
  });

  it('makes five different sums with one right option each', () => {
    for (const { id, example } of VEDIC_LESSONS) {
      for (let run = 0; run < 50; run += 1) {
        const sums = makeVedicPractice(id);
        expect(new Set(sums.map((s) => s.question)).size).toBe(5);
        expect(sums.map((s) => s.question)).not.toContain(solveVedic(id, example[0], example[1]).question);
        for (const s of sums) {
          expect(new Set(s.options).size).toBe(3);
          expect(s.options.filter((o) => o === s.answer)).toHaveLength(1);
        }
      }
    }
  });
});

describe('Sanskrit helpers', () => {
  it('writes pronunciation in Gujarati and English letters', () => {
    expect(toGujarati('वक्रतुण्ड महाकाय')).toBe('વક્રતુંડ મહાકાય');
    expect(toGujarati('ते सङ्गोऽस्त्वकर्मणि ॥')).toBe('તે સંગોઽસ્ત્વકર્મણિ ॥');
    expect(toRoman('वक्रतुण्ड महाकाय')).toBe('vakratunda mahaakaaya');
    expect(toRoman('गजः')).toBe('gajah');
    expect(pronunciation('गजः', 'hi')).toBe('');
    for (const v of [...SHLOKAS, ...GITA_LESSONS]) for (const l of v.lines) expect(DEVANAGARI.test(toRoman(l))).toBe(false);
  });

  it('removes marks the voice should not read', () => {
    expect(speakable('मधुराधिपतेरखिलं मधुरम् ॥२॥')).toBe('मधुराधिपतेरखिलं मधुरम्');
  });

  it('counts the streak and the week by local dates', () => {
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28');
    expect(streakOf(['2026-12-28', '2026-12-29'], '2026-12-30')).toBe(2);
    expect(streakOf(['2026-12-27', '2026-12-28'], '2026-12-30')).toBe(0);
    const week = weekOf(['2026-12-28', '2026-12-30'], '2026-12-30'); // a Wednesday
    expect(week.map((d) => d.done)).toEqual([true, false, true, false, false, false, false]);
    expect(week.findIndex((d) => d.today)).toBe(2);
    expect(parseSanskritProgress('not json')).toEqual({ done: [], days: [] });
  });

  it('shows one verse a day in turn', () => {
    const a = subhashitaIndexForDay(new Date(2026, 11, 30, 0, 5));
    expect(subhashitaIndexForDay(new Date(2026, 11, 30, 23, 55))).toBe(a);
    expect(subhashitaIndexForDay(new Date(2026, 11, 31, 0, 5))).toBe((a + 1) % SUBHASHITAS.length);
  });
});
