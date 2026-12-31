/**
 * Vedic maths: four sutras with a worked example and generated practice sums.
 * Teacher check: `sutra`, `meaning` and which trick each sutra is used for.
 */
import type { Tri } from './types';

export type VedicId = 'nikhilam' | 'ekadhikena' | 'ekanyunena' | 'urdhva';

export interface VedicStep {
  text: Tri;
  calc: string;
}

export interface VedicWorked {
  question: string;
  steps: readonly VedicStep[];
  /** The two or three pieces that are written side by side, e.g. ['12', '25']. */
  parts: readonly string[];
  answer: number;
}

export interface VedicLesson {
  id: VedicId;
  level: 1 | 2;
  sutra: string;
  title: Tri;
  meaning: Tri;
  /** Small sample shown on the list card. */
  badge: string;
  example: readonly [number, number];
}

const t = (gu: string, hi: string, en: string): Tri => ({ gu, hi, en });

export const VEDIC_LESSONS: readonly VedicLesson[] = [
  {
    id: 'nikhilam', level: 1, sutra: 'निखिलं नवतश्चरमं दशतः', badge: '100−36', example: [100, 36],
    title: t('100માંથી બાદબાકી', '100 में से घटाना', 'Take away from 100'),
    meaning: t('બધા 9માંથી, છેલ્લો 10માંથી', 'सब 9 में से, आख़िरी 10 में से', 'All from 9, the last from 10'),
  },
  {
    id: 'ekadhikena', level: 1, sutra: 'एकाधिकेन पूर्वेण', badge: '35 × 35', example: [35, 35],
    title: t('5 વાળી સંખ્યાનો વર્ગ', '5 वाली संख्या का वर्ग', 'Squares ending in 5'),
    meaning: t('પહેલાંના અંક કરતાં એક વધારે', 'पहले वाले अंक से एक अधिक', 'One more than the one before'),
  },
  {
    id: 'ekanyunena', level: 2, sutra: 'एकन्यूनेन पूर्वेण', badge: '47 × 99', example: [47, 99],
    title: t('99 સાથે ગુણાકાર', '99 से गुणा', 'Multiply by 99'),
    meaning: t('પહેલાંની સંખ્યા કરતાં એક ઓછું', 'पहले वाली संख्या से एक कम', 'One less than the one before'),
  },
  {
    id: 'urdhva', level: 2, sutra: 'ऊर्ध्वतिर्यग्भ्याम्', badge: '12 × 13', example: [12, 13],
    title: t('ઊભો અને ત્રાંસો ગુણાકાર', 'खड़ा और तिरछा गुणा', 'Up-down and crosswise'),
    meaning: t('ઊભું અને ત્રાંસું', 'खड़ा और तिरछा', 'Vertically and crosswise'),
  },
];

export const getVedicLesson = (id: string | undefined): VedicLesson | undefined => VEDIC_LESSONS.find((l) => l.id === id);

/** Solves one sum the way the sutra teaches it. */
export function solveVedic(id: VedicId, a: number, b: number): VedicWorked {
  if (id === 'nikhilam') {
    const tens = Math.floor(b / 10);
    const ones = b % 10;
    return {
      question: `100 − ${b}`,
      steps: [
        { text: t('પહેલો અંક 9માંથી', 'पहला अंक 9 में से', 'First digit from 9'), calc: `9 − ${tens} = ${9 - tens}` },
        { text: t('છેલ્લો અંક 10માંથી', 'आख़िरी अंक 10 में से', 'Last digit from 10'), calc: `10 − ${ones} = ${10 - ones}` },
      ],
      parts: [String(9 - tens), String(10 - ones)],
      answer: 100 - b,
    };
  }
  if (id === 'ekadhikena') {
    const n = Math.floor(a / 10);
    return {
      question: `${a} × ${a}`,
      steps: [
        { text: t(`${n} પછીનો અંક ${n + 1}`, `${n} के बाद का अंक ${n + 1}`, `The number after ${n} is ${n + 1}`), calc: `${n} × ${n + 1} = ${n * (n + 1)}` },
        { text: t('છેલ્લા 5નો વર્ગ', 'आख़िरी 5 का वर्ग', 'Square of the last 5'), calc: '5 × 5 = 25' },
      ],
      parts: [String(n * (n + 1)), '25'],
      answer: a * a,
    };
  }
  if (id === 'ekanyunena') {
    const right = 99 - (a - 1);
    return {
      question: `${a} × 99`,
      steps: [
        { text: t('એક ઓછું કરો', 'एक कम करो', 'Make it one less'), calc: `${a} − 1 = ${a - 1}` },
        { text: t('99માંથી બાદ કરો', '99 में से घटाओ', 'Take that from 99'), calc: `99 − ${a - 1} = ${right}` },
      ],
      parts: [String(a - 1), String(right)],
      answer: a * 99,
    };
  }
  const [a1, a0, b1, b0] = [Math.floor(a / 10), a % 10, Math.floor(b / 10), b % 10];
  return {
    question: `${a} × ${b}`,
    steps: [
      { text: t('જમણા અંક ઊભા', 'दाएँ अंक खड़े', 'Right digits, up-down'), calc: `${a0} × ${b0} = ${a0 * b0}` },
      { text: t('ત્રાંસા ગુણી ઉમેરો', 'तिरछा गुणा कर जोड़ो', 'Cross multiply and add'), calc: `${a1}×${b0} + ${a0}×${b1} = ${a1 * b0 + a0 * b1}` },
      { text: t('ડાબા અંક ઊભા', 'बाएँ अंक खड़े', 'Left digits, up-down'), calc: `${a1} × ${b1} = ${a1 * b1}` },
    ],
    parts: [String(a1 * b1), String(a1 * b0 + a0 * b1), String(a0 * b0)],
    answer: a * b,
  };
}

export interface VedicSum extends VedicWorked {
  options: readonly number[];
}

/** Every sum a lesson can ask. The pieces always join without a carry, so the trick works as taught. */
export function vedicPool(id: VedicId): readonly [number, number][] {
  const out: [number, number][] = [];
  if (id === 'nikhilam') {
    for (let b = 11; b < 90; b += 1) if (b % 10 !== 0) out.push([100, b]);
  } else if (id === 'ekadhikena') {
    for (let n = 1; n <= 9; n += 1) out.push([n * 10 + 5, n * 10 + 5]);
  } else if (id === 'ekanyunena') {
    for (let a = 12; a <= 89; a += 1) out.push([a, 99]);
  } else {
    for (let a = 11; a <= 32; a += 1) {
      for (let b = 11; b <= 32; b += 1) {
        const [a1, a0, b1, b0] = [Math.floor(a / 10), a % 10, Math.floor(b / 10), b % 10];
        if (a0 && b0 && a0 * b0 < 10 && a1 * b0 + a0 * b1 < 10) out.push([a, b]);
      }
    }
  }
  return out;
}

const pick = <T,>(items: readonly T[], random: () => number): T => items[Math.floor(random() * items.length)];

/** `count` different practice sums (never the worked example), each with 3 different options. */
export function makeVedicPractice(id: VedicId, count = 5, random: () => number = Math.random): VedicSum[] {
  const lesson = getVedicLesson(id);
  const pool = vedicPool(id).filter(([a, b]) => !lesson || a !== lesson.example[0] || b !== lesson.example[1]);
  const sums: VedicSum[] = [];
  while (sums.length < count && pool.length) {
    const chosen = pick(pool, random);
    pool.splice(pool.indexOf(chosen), 1);
    const solved = solveVedic(id, chosen[0], chosen[1]);
    const near = [10, -10, 100, -100, 20, 1].map((d) => solved.answer + d).filter((n) => n > 0);
    const options = [solved.answer];
    while (options.length < 3) {
      const wrong = near.splice(Math.floor(random() * near.length), 1)[0];
      if (!options.includes(wrong)) options.push(wrong);
    }
    for (let i = options.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    sums.push({ ...solved, options });
  }
  return sums;
}
