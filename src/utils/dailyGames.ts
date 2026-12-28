import type { AgeGroup } from '../types';

const DAY_MS = 86_400_000;
const IST_OFFSET_MS = 330 * 60_000;
export const DAILY_START_DAY = Math.floor(Date.UTC(2026, 11, 11) / DAY_MS);

export const DAILY_GAMES = ['count', 'picture', 'story', 'scale', 'riddle', 'map', 'festival'] as const;
export type DailyGame = typeof DAILY_GAMES[number];

export function availableDailyGames(age: AgeGroup) {
  return DAILY_GAMES.filter(game => age !== '2-4' || (game !== 'map' && game !== 'riddle'));
}

export function nextDailyGame(current: DailyGame, results: Partial<Record<DailyGame, number>>, age: AgeGroup = '6-8') {
  const games = availableDailyGames(age);
  const index = games.indexOf(current);
  return [...games.slice(index + 1), ...games.slice(0, Math.max(0, index))]
    .find(game => results[game] === undefined);
}

export function dailyClock(now = Date.now()) {
  const indiaTime = now + IST_OFFSET_MS;
  const day = Math.floor(indiaTime / DAY_MS);
  return {
    day,
    weekday: (day + 3) % 7,
    remainingSeconds: Math.ceil(((day + 1) * DAY_MS - indiaTime) / 1000),
  };
}

export const DAILY_VARIANT_MOD = 2520;

/**
 * Deterministic per-user daily question offset (coprime with 2520 so every user gets distinct
 * questions across count, picture, story, scale, riddle, map, and festival banks).
 * Matches backend `daily_user_offset(child_id)` identically for signed-in children.
 */
export function dailyUserOffset(seed: number | string): number {
  if (typeof seed === 'number' && Number.isFinite(seed) && seed > 0) {
    return (Math.floor(seed) * 17) % DAILY_VARIANT_MOD;
  }
  const str = String(seed || 'guest');
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = ((hash * 31) + str.charCodeAt(i)) % DAILY_VARIANT_MOD;
  }
  return (hash * 17) % DAILY_VARIANT_MOD;
}

export function questionIndex(day: number, size: number) {
  return ((day - DAILY_START_DAY) % size + size) % size;
}

export function goldenGame(day: number, age: AgeGroup = '6-8') {
  const games = availableDailyGames(age);
  return games[questionIndex(day, games.length)];
}

export const DAILY_COIN_LEDGER = '@kidszone_daily_coin_claims';
export const COINS_PER_DAILY_STAR = 5;

export function scoreDailyGame(correct: boolean, hints: number, retry: boolean, golden: boolean, speedBonus: boolean) {
  if (!correct) return 0;
  const base = retry ? 1 : 3 - Math.min(2, hints);
  return base * (golden ? 2 : 1) + Number(speedBonus);
}

export function weekStart(day: number) {
  return day - (day + 3) % 7;
}

export function eligibleLeaveDay(day: number, played: (day: number) => boolean) {
  const start = weekStart(day);
  for (let missed = day - 1; missed >= start; missed -= 1) {
    if (!played(missed) && played(missed - 1)) return missed;
  }
  return undefined;
}

export function completedDailyWeeks(today: number, played: (day: number) => boolean, firstPlayed: number) {
  const weeks: number[] = [];
  for (let start = weekStart(firstPlayed); start + 6 <= today; start += 7) {
    if (Array.from({ length: 7 }, (_, index) => played(start + index)).every(Boolean)) weeks.push(start);
  }
  return weeks;
}
