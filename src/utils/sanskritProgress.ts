import AsyncStorage from '@react-native-async-storage/async-storage';
import { getTodayDateKey } from '../services/storageService';
import { getScopedStorageKey } from './dailyLocks';

export const SANSKRIT_PROGRESS_KEY = '@kidszone_sanskrit_progress';
/** Ledger for stars and coins; each item pays once per child. */
export const SANSKRIT_REWARD_KEY = '@kidszone_sanskrit_rewards';

export interface SanskritProgress {
  /** Finished items, e.g. "shlok:guru", "gita:effort", "vedic:urdhva". */
  done: string[];
  /** Local dates (YYYY-MM-DD) with recitation practice, oldest first. */
  days: string[];
}

export const EMPTY_SANSKRIT_PROGRESS: SanskritProgress = { done: [], days: [] };

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

export function parseSanskritProgress(raw: string | null): SanskritProgress {
  try {
    const p = JSON.parse(raw || '{}');
    return { done: strings(p?.done), days: strings(p?.days).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort() };
  } catch {
    return EMPTY_SANSKRIT_PROGRESS;
  }
}

/** Moves a YYYY-MM-DD key by whole days (noon avoids daylight-saving jumps). */
export function shiftDay(key: string, by: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d + by, 12);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Days in a row up to today; still counts yesterday's run until today is over. */
export function streakOf(days: readonly string[], today: string = getTodayDateKey()): number {
  const set = new Set(days);
  let day = set.has(today) ? today : shiftDay(today, -1);
  let n = 0;
  while (set.has(day)) {
    n += 1;
    day = shiftDay(day, -1);
  }
  return n;
}

/** Monday to Sunday of this week: practised or not, and which one is today. */
export function weekOf(days: readonly string[], today: string = getTodayDateKey()): { done: boolean; today: boolean }[] {
  const [y, m, d] = today.split('-').map(Number);
  const fromMonday = (new Date(y, m - 1, d, 12).getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => {
    const key = shiftDay(today, i - fromMonday);
    return { done: days.includes(key), today: key === today };
  });
}

let queue: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();

export function onSanskritProgressChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function updateSanskritProgress(change: (p: SanskritProgress) => SanskritProgress): Promise<void> {
  const key = getScopedStorageKey(SANSKRIT_PROGRESS_KEY);
  const run = queue.then(async () => {
    const current = parseSanskritProgress(await AsyncStorage.getItem(key));
    const next = change(current);
    if (next !== current) await AsyncStorage.setItem(key, JSON.stringify(next));
    listeners.forEach((l) => l());
  });
  queue = run.catch(() => {});
  return run.catch(() => {});
}

export async function clearSanskritProgress(): Promise<void> {
  await updateSanskritProgress(() => ({ done: [], days: [] }));
}

export const SANSKRIT_COINS = 10;
