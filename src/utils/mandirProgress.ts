import AsyncStorage from '@react-native-async-storage/async-storage';
import { getScopedStorageKey } from './dailyLocks';

export const MANDIR_PROGRESS_KEY = '@kidszone_mandir_progress';
/** Ledger for the quiz star and coins; pays once per child. */
export const MANDIR_REWARD_KEY = '@kidszone_mandir_rewards';

export interface MandirProgress {
  /** Opened items, e.g. "temple:somnath", "rushi:valmiki", "quiz". */
  done: string[];
  /** Items marked with the heart, same ids. */
  favs: string[];
}

export const EMPTY_MANDIR_PROGRESS: MandirProgress = { done: [], favs: [] };

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : [];

export function parseMandirProgress(raw: string | null): MandirProgress {
  try {
    const p = JSON.parse(raw || '{}');
    return { done: strings(p?.done), favs: strings(p?.favs) };
  } catch {
    return EMPTY_MANDIR_PROGRESS;
  }
}

/** How many of these ids were opened, e.g. countDone(done, 'temple', ['somnath', 'kedar']). */
export function countDone(done: readonly string[], kind: 'temple' | 'rushi', ids: readonly string[]): number {
  return ids.filter((id) => done.includes(`${kind}:${id}`)).length;
}

let queue: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();

export function onMandirProgressChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function updateMandirProgress(change: (p: MandirProgress) => MandirProgress): Promise<void> {
  const key = getScopedStorageKey(MANDIR_PROGRESS_KEY);
  const run = queue.then(async () => {
    const current = parseMandirProgress(await AsyncStorage.getItem(key));
    const next = change(current);
    if (next !== current) await AsyncStorage.setItem(key, JSON.stringify(next));
    listeners.forEach((l) => l());
  });
  queue = run.catch(() => {});
  return run.catch(() => {});
}

export async function clearMandirProgress(): Promise<void> {
  await updateMandirProgress(() => ({ done: [], favs: [] }));
}
