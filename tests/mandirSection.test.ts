import * as fs from 'fs';
import * as path from 'path';
import {
  FACT_LABELS, FAMOUS_TEMPLES, JYOTIRLINGAS, RUSHIS, RUSHI_ART, RUSHI_GROUPS, STATES, STORY_ART, TEMPLES, TEMPLE_ART, getTemple, templeTitle, templesIn,
} from '../src/data/mandir';
import { firstLetters, rushiRows } from '../src/data/mandir/gallery';
import { makeMandirQuiz } from '../src/data/mandir/quiz';
import { countDone, parseMandirProgress } from '../src/utils/mandirProgress';

const GUJARATI = /[\u0A80-\u0AFF]/;
const DEVANAGARI = /[\u0900-\u097F]/;

function eachText(value: unknown, at: string, visit: (at: string, t: Record<string, string>) => void): void {
  if (!value || typeof value !== 'object') return;
  if ('gu' in value) return visit(at, value as Record<string, string>);
  for (const [k, v] of Object.entries(value)) eachText(v, `${at}.${k}`, visit);
}

describe('Mandir Darshan data', () => {
  it('has text in all three languages, each in its own script', () => {
    let count = 0;
    eachText({ TEMPLES, STATES, RUSHIS, RUSHI_GROUPS, FACT_LABELS, titles: TEMPLES.map(templeTitle) }, 'data', (at, t) => {
      count += 1;
      for (const lang of ['gu', 'hi', 'en']) if (!t[lang]?.trim()) throw new Error(`${at}.${lang} is empty`);
      if (/^[\d,]+$/.test(t.gu)) return;
      if (!GUJARATI.test(t.gu) || DEVANAGARI.test(t.gu)) throw new Error(`${at}.gu script: ${t.gu}`);
      if (!DEVANAGARI.test(t.hi) || GUJARATI.test(t.hi)) throw new Error(`${at}.hi script: ${t.hi}`);
      if (GUJARATI.test(t.en) || DEVANAGARI.test(t.en)) throw new Error(`${at}.en script: ${t.en}`);
    });
    expect(count).toBeGreaterThan(400);
  });

  it('has 12 jyotirlingas, 10 famous temples and 64 rushis with unique ids and art', () => {
    expect([JYOTIRLINGAS.length, FAMOUS_TEMPLES.length, RUSHIS.length]).toEqual([12, 10, 64]);
    expect([templesIn('chardham').length, templesIn('gujarat').length]).toEqual([4, 6]);
    expect(new Set(TEMPLES.map((t) => t.id)).size).toBe(22);
    expect(new Set(RUSHIS.map((r) => r.id)).size).toBe(64);
    for (const t of TEMPLES) expect(t.id in TEMPLE_ART && t.storyArt in STORY_ART).toBe(true);
    for (const r of RUSHIS) expect(r.id in RUSHI_ART && r.storyArt in STORY_ART && r.facts.length >= 2).toBe(true);
    const src = fs.readFileSync(path.join(__dirname, '../src/data/mandir/art.ts'), 'utf8');
    for (const [, file] of src.matchAll(/require\('([^']+)'\)/g)) expect(fs.existsSync(path.join(__dirname, '../src/data/mandir', file))).toBe(true);
  });

  it('puts every jyotirlinga on the map and explains the disputed ones', () => {
    for (const t of JYOTIRLINGAS) expect(t.at).toBeDefined();
    for (const id of ['vaidya', 'nagesh', 'bhima']) {
      expect(getTemple(id)?.note).toBeDefined();
      expect(getTemple(id)?.state).toBeUndefined();
    }
  });

  it('builds quizzes with four states and one right answer', () => {
    for (let run = 0; run < 50; run += 1) {
      const quiz = makeMandirQuiz();
      expect(new Set(quiz.map((q) => q.temple.id)).size).toBe(5);
      for (const q of quiz) {
        expect(new Set(q.options).size).toBe(4);
        expect(q.options[q.answer]).toBe(q.temple.state);
      }
    }
  });

  it('shows every rushi once in the gallery and under a letter', () => {
    const rows = rushiRows(RUSHIS, true);
    expect(rows.filter((r) => r.type === 'title')).toHaveLength(Object.keys(RUSHI_GROUPS).length);
    expect(rows.flatMap((r) => (r.type === 'cards' ? r.rushis : []))).toEqual([...RUSHIS]);
    expect(new Set(rows.map((r) => r.key)).size).toBe(rows.length);
    for (const lang of ['gu', 'hi', 'en'] as const) {
      const letters = firstLetters(lang);
      expect(RUSHIS.every((r) => letters.some((l) => r.name[lang].startsWith(l)))).toBe(true);
    }
  });

  it('reads saved progress safely', () => {
    expect(parseMandirProgress('not json')).toEqual({ done: [], favs: [] });
    const p = parseMandirProgress('{"done":["temple:kedar","temple:kedar",3],"favs":["rushi:vyas"]}');
    expect(p).toEqual({ done: ['temple:kedar'], favs: ['rushi:vyas'] });
    expect(countDone(p.done, 'temple', ['kedar', 'kashi'])).toBe(1);
  });
});
