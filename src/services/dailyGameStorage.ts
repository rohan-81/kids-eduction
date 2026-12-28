import AsyncStorage from '@react-native-async-storage/async-storage';
import { dailyClock, eligibleLeaveDay, weekStart, type DailyGame } from '../utils/dailyGames';

export type DailyResults = Record<number, Partial<Record<DailyGame, number>>>;
export interface DailyGameMeta {
  stars: number;
  points: number;
  time_ms: number;
  hints: number;
}
export type DailyMetaMap = Record<number, Partial<Record<DailyGame, DailyGameMeta>>>;
export interface DailySubmission {
  day: number;
  game: DailyGame;
  answer: string;
  hints: number;
  retry: boolean;
  time_ms: number;
  variant?: number;
}
type StoredDaily = { version: 2; results: DailyResults; pending: DailySubmission[]; meta?: DailyMetaMap };

const storageKey = (scope: string) => `@kidszone_daily_games_v1:${scope}`;
let writes: Promise<unknown> = Promise.resolve();

async function readDaily(scope: string): Promise<StoredDaily> {
  const saved = await AsyncStorage.getItem(storageKey(scope));
  const parsed = saved ? JSON.parse(saved) as StoredDaily | DailyResults : {};
  return 'version' in parsed && parsed.version === 2 ? parsed : { version: 2, results: parsed as DailyResults, pending: [] };
}

export async function readDailyResults(scope: string): Promise<DailyResults> {
  return (await readDaily(scope)).results;
}

export async function readDailyMeta(scope: string): Promise<DailyMetaMap> {
  return (await readDaily(scope)).meta ?? {};
}

export async function readDailySubmissions(scope: string) {
  return (await readDaily(scope)).pending;
}

export function settleDailySubmissions(scope: string, completed: DailySubmission[], remote: DailyResults = {}) {
  const task = writes.then(async () => {
    const stored = await readDaily(scope);
    for (const [day, games] of Object.entries(remote)) {
      stored.results[Number(day)] = { ...stored.results[Number(day)], ...games };
    }
    stored.pending = stored.pending.filter(item => !completed.some(done => done.day === item.day && done.game === item.game));
    await AsyncStorage.setItem(storageKey(scope), JSON.stringify(stored));
    return stored.results;
  });
  writes = task.catch(() => {});
  return task;
}

export async function readLeaveDays(scope: string): Promise<number[]> {
  const saved = await AsyncStorage.getItem(`${storageKey(scope)}:leave`);
  return saved ? JSON.parse(saved) as number[] : [];
}

export function redeemDailyLeaveCard(scope: string, day: number) {
  const write = writes.then(async () => {
    if (dailyClock().day !== day) return undefined;
    const [results, leaveDays] = await Promise.all([readDailyResults(scope), readLeaveDays(scope)]);
    if (dailyClock().day !== day) return undefined;
    if (leaveDays.some(missed => weekStart(missed) === weekStart(day))) return undefined;
    const missed = eligibleLeaveDay(day, date => !!results[date]);
    if (missed === undefined) return undefined;
    const updated = [...leaveDays, missed];
    await AsyncStorage.setItem(`${storageKey(scope)}:leave`, JSON.stringify(updated));
    return updated;
  });
  writes = write.catch(() => {});
  return write;
}

export function saveDailyResult(
  scope: string,
  day: number,
  game: DailyGame,
  stars: number,
  submission?: Omit<DailySubmission, 'day' | 'game'>,
  meta?: DailyGameMeta,
) {
  const write = writes.then(async () => {
    if (dailyClock().day !== day) return false;
    const stored = await readDaily(scope);
    const { results } = stored;
    if (dailyClock().day !== day || results[day]?.[game] !== undefined) return false;
    results[day] = { ...results[day], [game]: stars };
    if (meta) {
      stored.meta = stored.meta ?? {};
      stored.meta[day] = { ...stored.meta[day], [game]: meta };
    }
    if (submission) stored.pending.push({ ...submission, day, game });
    await AsyncStorage.setItem(storageKey(scope), JSON.stringify(stored));
    return true;
  });
  writes = write.catch(() => {});
  return write;
}
