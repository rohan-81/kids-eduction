import type { SanskritArtKey } from './art';
import { GITA_LESSONS } from './gita';
import type { Tri } from './types';
import { SANSKRIT_WORDS } from './words';

export interface SanskritQuestion {
  sa: string;
  options: readonly { label: Tri; art: SanskritArtKey }[];
  answer: number;
  why: Tri;
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Five questions; options are shuffled and `answer` points to the right one. */
export function makeSanskritQuiz(kind: 'words' | 'gita', random: () => number = Math.random, count = 5): SanskritQuestion[] {
  if (kind === 'gita') {
    return shuffled(GITA_LESSONS, random)
      .slice(0, count)
      .map((l) => {
        const right = l.quiz.options[l.quiz.answer];
        const options = shuffled(l.quiz.options, random);
        return { sa: l.lines[0], options, answer: options.indexOf(right), why: l.quiz.why };
      });
  }
  return shuffled(SANSKRIT_WORDS, random)
    .slice(0, count)
    .map((w) => {
      // "Fruit" is also true for a mango, so the basket never appears next to a single fruit.
      const others = SANSKRIT_WORDS.filter((x) => x.id !== w.id && !((w.id === 'phala' || x.id === 'phala') && x.group === w.group));
      const options = shuffled([w, ...shuffled(others, random).slice(0, 3)], random);
      return {
        sa: w.sa,
        options: options.map((o) => ({ label: o.meaning, art: o.art })),
        answer: options.indexOf(w),
        why: { gu: `${w.sa} એટલે ${w.meaning.gu}.`, hi: `${w.sa} यानी ${w.meaning.hi}।`, en: `${w.sa} means ${w.meaning.en}.` },
      };
    });
}
