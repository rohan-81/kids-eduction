import type { AgeGroup } from '../types';
import type { DailyGame } from '../utils/dailyGames';
import { authService } from './authService';
import { safeGetApiBaseUrl } from './apiConfig';
import { readDailyResults, readDailySubmissions, settleDailySubmissions, type DailyResults, type DailySubmission } from './dailyGameStorage';

export interface DailyBoardEntry {
  rank: number;
  alias: string;
  display_name?: string;
  points: number;
  time_ms?: number;
  country?: string;
  state?: string;
  correct?: number;
  hints?: number;
  rank_delta?: number | null;
}
export interface DailyCountryCount { country: string; players: number }
export interface DailyStateCount { state: string; players: number }
export interface DailyBoard {
  entries: DailyBoardEntry[];
  players: number;
  my_place: number | null;
  level: number | null;
  my_points: number | null;
  would_place: number | null;
  my_time_ms?: number | null;
  my_hints?: number | null;
  my_entry?: DailyBoardEntry | null;
  next_rank_gap?: number | null;
  percentile?: number | null;
  page?: number;
  page_size?: number;
  total_pages?: number;
  has_more?: boolean;
  active_now?: number;
  days_left?: number;
  promo_spots?: number;
  demotion_start_rank?: number | null;
  played_today?: number;
  selected_country?: string;
  selected_state?: string;
  country_place?: number | null;
  country_players?: number;
  state_place?: number | null;
  state_players?: number;
  country_counts?: DailyCountryCount[];
  state_counts?: DailyStateCount[];
}
export interface DailyAttemptDetail {
  points: number;
  stars: number;
  coins: number;
  time_ms: number;
  hints: number;
  correct: boolean;
  played_at?: string;
}
export interface DailyWinner {
  game: DailyGame;
  golden: boolean;
  question_count?: number;
  players: number;
  is_mine?: boolean;
  status?: 'completed' | 'play';
  my_attempt?: DailyAttemptDetail | null;
  winner: (Omit<DailyBoardEntry, 'rank'> & { stars?: number; hints?: number; correct?: boolean; duration_ms?: number }) | null;
}
export interface DailyTrophy { day: number; game: DailyGame; points: number }
export interface DailyAward { day: number; points: number; level: number; kind: 'win_badge' | 'league_badge' | 'league_trophy' }
export interface DailyHistoryItem extends DailyAttemptDetail {
  day: number;
  game: DailyGame;
}
export type BoardTab = 'world' | 'country' | 'state' | 'league';
export type BoardPeriod = 'today' | 'yesterday' | 'week' | 'all_time';

async function request<T>(path: string, body?: object, headers = authService.getAuthHeaders()): Promise<T> {
  const maxAttempts = body ? 1 : 2;
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const response = await fetch(safeGetApiBaseUrl() + '/daily/' + path, {
        headers, ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
        signal: controller.signal,
      });
      if (!response.ok) throw Object.assign(new Error('Daily game request failed'), { status: response.status });
      return await response.json();
    } catch (error) {
      lastError = error;
      const status = typeof error === 'object' && error !== null && 'status' in error ? Number(error.status) : 0;
      if (status && status < 500) throw error;
      if (attempt < maxAttempts) continue;
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError;
}

export async function getDailyBoard(
  age: AgeGroup | 'all',
  tab: BoardTab,
  period: BoardPeriod,
  child?: number,
  game?: DailyGame,
  opts?: { page?: number; pageSize?: number; country?: string; state?: string },
) {
  const buildQuery = (childId?: number) => {
    const params = new URLSearchParams({ age, tab, period });
    if (childId) params.set('child', String(childId));
    if (game) params.set('game', game);
    if (opts?.page) params.set('page', String(opts.page));
    if (opts?.pageSize) params.set('page_size', String(opts.pageSize));
    if (opts?.country) params.set('country', opts.country);
    if (opts?.state) params.set('state', opts.state);
    return 'board/?' + params.toString();
  };
  try {
    return await request<DailyBoard>(buildQuery(child));
  } catch (error) {
    const status = typeof error === 'object' && error !== null && 'status' in error ? Number(error.status) : 0;
    if (child && [400, 401, 403, 404].includes(status)) {
      return request<DailyBoard>(buildQuery(undefined), undefined, {});
    }
    throw error;
  }
}

/** Tells the server when a child opens today's game, so play time is measured on the server. */
export function markDailyStart(child: number, day: number, game: DailyGame) {
  if (!child || !authService.isAuthenticated()) return Promise.resolve();
  return request<{ ok: boolean }>('start/', { child, day, game }).then(() => undefined).catch(() => undefined);
}

export function getDailyConsent(child: number) {
  return request<{ opted_in: boolean }>('consent/?child=' + child);
}

export function getDailyWinners(age: AgeGroup, period: 'today' | 'yesterday', child?: number) {
  const params = new URLSearchParams({ age, period });
  if (child) params.set('child', String(child));
  return request<{ winners: DailyWinner[]; day?: number }>('winners/?' + params.toString());
}

export function getDailyTrophies(child: number) {
  return request<{ trophies: DailyTrophy[]; awards: DailyAward[]; history?: DailyHistoryItem[] }>('trophies/?child=' + child);
}

export function setDailyConsent(child: number, optedIn: boolean, state = '') {
  let region = '';
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions();
    if (resolved.timeZone === 'Asia/Kolkata' || resolved.timeZone === 'Asia/Calcutta') {
      region = 'IN';
    } else {
      region = new Intl.Locale(resolved.locale).region ?? '';
    }
  } catch {}
  return request<{ opted_in: boolean }>('consent/', {
    child, opted_in: optedIn, country: state ? state.slice(0, 2) : region.length === 2 ? region : '', state,
  });
}

export function getDailyFamilyStars() {
  return request<{ children: { id: number; nickname: string; stars: number }[] }>('family/');
}

const inFlight = new Map<string, Promise<DailyResults>>();

export function syncDailyResults(scope: string, child: number) {
  if (!child || !authService.isAuthenticated()) return readDailyResults(scope);
  const existing = inFlight.get(scope);
  if (existing) return existing;
  const headers = authService.getAuthHeaders();
  const task = (async () => {
    const pending = await readDailySubmissions(scope);
    const completed: DailySubmission[] = [];
    const remote: DailyResults = {};
    for (const submission of pending) {
      try {
        const receipt = await request<{ stars: number }>('attempt/', { ...submission, child }, headers);
        remote[submission.day] = { ...remote[submission.day], [submission.game]: receipt.stars };
        completed.push(submission);
      } catch (error) {
        if (typeof error === 'object' && error !== null && 'status' in error && [400, 404].includes(Number(error.status))) {
          completed.push(submission);
          continue;
        }
        break;
      }
    }
    const confirmed = await settleDailySubmissions(scope, completed, remote);
    try {
      const response = await request<{ results: DailyResults }>('attempt/?child=' + child, undefined, headers);
      return await settleDailySubmissions(scope, [], response.results);
    } catch {
      return confirmed;
    }
  })().finally(() => inFlight.delete(scope));
  inFlight.set(scope, task);
  return task;
}
