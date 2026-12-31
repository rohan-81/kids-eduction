import { STATES, TEMPLES, type StateId, type Temple } from './temples';

export interface MandirQuestion {
  temple: Temple;
  options: readonly StateId[];
  /** Index of the right state in `options`. */
  answer: number;
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** "Where is this temple?" with four states. Temples whose place is disputed or double are never asked. */
export function makeMandirQuiz(random: () => number = Math.random, count = 5): MandirQuestion[] {
  const askable = TEMPLES.filter((t): t is Temple & { state: StateId } => !!t.state);
  const states = Object.keys(STATES) as StateId[];
  return shuffled(askable, random)
    .slice(0, count)
    .map((temple) => {
      const others = shuffled(states.filter((s) => s !== temple.state), random).slice(0, 3);
      const options = shuffled([temple.state, ...others], random);
      return { temple, options, answer: options.indexOf(temple.state) };
    });
}
