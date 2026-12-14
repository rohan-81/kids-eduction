import type { AgeGroup } from '../types';
import type { DailyGame } from '../utils/dailyGames';
import { authService } from './authService';
import { safeGetApiBaseUrl } from './apiConfig';
import { readDailyResults, readDailySubmissions, settleDailySubmissions, type DailyResults, type DailySubmission } from './dailyGameStorage';

export interface DailyBoardEntry { rank: number; alias: string; points: number; time_ms?: number; country?: string }
export interface DailyCountryCount { country: string; players: number }
export interface DailyBoard {
  entries: DailyBoardEntry[]; players: number; my_place: number | null; level: number | null;
  my_points: number | null; would_place: number | null;
  my_time_ms?: number | null; my_hints?: number | null; my_entry?: DailyBoardEntry | null;
  active_now?: number; days_left?: number; played_today?: number;
  country_place?: number | null; country_players?: number;
  state_place?: number | null; state_players?: number;
  country_counts?: DailyCountryCount[];
}
export interface DailyWinner {
  game: DailyGame; golden: boolean; players: number; is_mine?: boolean;
  winner: (Omit<DailyBoardEntry, 'rank'>) | null;
}
export interface DailyTrophy { day: number; game: DailyGame; points: number }
export interface DailyAward { day: number; points: number; level: number; kind: 'win_badge' | 'league_badge' | 'league_trophy' }
export type BoardTab = 'world' | 'country' | 'state' | 'league';
export type BoardPeriod = 'today' | 'yesterday' | 'week';

async function request<T>(path: string, body?: object, headers = authService.getAuthHeaders()): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetch(safeGetApiBaseUrl() + '/daily/' + path, {
      headers, ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    });
    if (!response.ok) throw Object.assign(new Error('Daily game request failed'), { status: response.status });
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

export function getDailyBoard(age: AgeGroup, tab: BoardTab, period: BoardPeriod, child?: number, game?: DailyGame) {
  const params = new URLSearchParams({ age, tab, period });
  if (child) params.set('child', String(child));
  if (game) params.set('game', game);
  return request<DailyBoard>('board/?' + params.toString());
}

export function getDailyConsent(child: number) {
  return request<{ opted_in: boolean }>('consent/?child=' + child);
}

export function getDailyWinners(age: AgeGroup, period: 'today' | 'yesterday', child?: number) {
  const params = new URLSearchParams({ age, period });
  if (child) params.set('child', String(child));
  return request<{ winners: DailyWinner[] }>('winners/?' + params.toString());
}

export function getDailyTrophies(child: number) {
  return request<{ trophies: DailyTrophy[]; awards: DailyAward[] }>('trophies/?child=' + child);
}

export function setDailyConsent(child: number, optedIn: boolean, state = '') {
  let region = '';
  try { region = new Intl.Locale(Intl.DateTimeFormat().resolvedOptions().locale).region ?? ''; } catch {}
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
