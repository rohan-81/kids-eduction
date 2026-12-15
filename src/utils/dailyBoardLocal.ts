import type { BoardPeriod, DailyBoard, DailyBoardEntry, DailyWinner } from '../services/dailyGameApi';
import type { DailyGameMeta, DailyMetaMap, DailyResults } from '../services/dailyGameStorage';
import type { AgeGroup } from '../types';
import { availableDailyGames, goldenGame, weekStart, type DailyGame } from './dailyGames';

export interface LocalGameSummary {
  stars: number;
  points: number;
  time_ms?: number;
  hints?: number;
  coins?: number;
}

export const LOCAL_USER_ALIAS = '000000000001';

export function computeRankPercentile(place: number | null | undefined, total: number | null | undefined): number | null {
  if (!place || !total || place <= 0 || total <= 0) return null;
  if (place <= 1 || total <= 1) return 1;
  return Math.max(1, Math.min(99, Math.floor(((place - 1) * 100) / total) + 1));
}

export function getLocalGameAttempt(
  game: DailyGame,
  day: number,
  ageGroup: AgeGroup,
  results: DailyResults,
  meta: DailyMetaMap,
): LocalGameSummary | undefined {
  const m: DailyGameMeta | undefined = meta[day]?.[game];
  if (m) return { stars: m.stars, points: m.points, time_ms: m.time_ms, hints: m.hints, coins: m.stars * 5 };
  const stars = results[day]?.[game];
  if (stars === undefined) return undefined;
  const isGolden = goldenGame(day, ageGroup) === game;
  const points = stars > 0 ? (60 + Math.min(2, Math.max(0, stars - 1)) * 10 + 15) * (isGolden ? 2 : 1) : 10;
  return { stars, points, coins: stars * 5 };
}

export function getLocalPeriodPoints(
  period: BoardPeriod,
  day: number,
  ageGroup: AgeGroup,
  results: DailyResults,
  meta: DailyMetaMap,
  game?: DailyGame,
): { played: number; points: number; time_ms?: number } {
  const allowed = availableDailyGames(ageGroup);
  const start = weekStart(day);
  const days = period === 'all_time'
    ? Object.keys(results).map(Number).filter(d => !Number.isNaN(d) && d <= day)
    : period === 'yesterday'
      ? [day - 1]
      : period === 'today'
        ? [day]
        : Array.from({ length: 7 }, (_, i) => start + i).filter(d => d <= day);

  let played = 0;
  let points = 0;
  let timeSum = 0;
  let hasTime = true;
  for (const d of days) {
    const dayGames = game ? (allowed.includes(game) ? [game] : []) : allowed;
    for (const g of dayGames) {
      const summary = getLocalGameAttempt(g, d, ageGroup, results, meta);
      if (!summary) continue;
      played += 1;
      points += summary.points;
      if (summary.time_ms !== undefined) timeSum += summary.time_ms;
      else hasTime = false;
    }
  }
  return { played, points, ...(played > 0 && hasTime ? { time_ms: timeSum } : {}) };
}

export function mergeBoardWithLocal(
  board: DailyBoard | undefined,
  opts: {
    todayDay: number;
    ageGroup: AgeGroup;
    period: BoardPeriod;
    game?: DailyGame;
    results: DailyResults;
    meta: DailyMetaMap;
  },
): { board: DailyBoard | undefined; myAliasKey?: string; isLocalPreview: boolean } {
  if (!board) return { board: undefined, isLocalPreview: false };
  if (board.my_entry) {
    return { board, myAliasKey: board.my_entry.alias, isLocalPreview: false };
  }

  const local = getLocalPeriodPoints(opts.period, opts.todayDay, opts.ageGroup, opts.results, opts.meta, opts.game);
  if (local.played === 0) {
    return { board, isLocalPreview: false };
  }

  const myEntry: DailyBoardEntry = {
    rank: 1,
    alias: LOCAL_USER_ALIAS,
    points: local.points,
    country: board.selected_country || 'IN',
    ...(local.time_ms !== undefined ? { time_ms: local.time_ms } : {}),
  };

  const combined = [...board.entries.filter(item => item.alias !== LOCAL_USER_ALIAS), myEntry].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (a.time_ms !== undefined && b.time_ms !== undefined && a.time_ms !== b.time_ms) return a.time_ms - b.time_ms;
    return a.alias === LOCAL_USER_ALIAS ? 1 : b.alias === LOCAL_USER_ALIAS ? -1 : 0;
  });

  const ranked = combined.map((entry, idx) => ({ ...entry, rank: idx + 1 }));
  const mineRanked = ranked.find(item => item.alias === LOCAL_USER_ALIAS) ?? myEntry;
  const totalPlayers = Math.max(board.players + 1, ranked.length);
  const above = mineRanked.rank > 1 ? ranked[mineRanked.rank - 2] : undefined;
  const nextRankGap = mineRanked.rank === 1 || !above ? 0 : Math.max(1, (above.points - mineRanked.points) + 1);

  return {
    board: {
      ...board,
      entries: ranked,
      my_entry: mineRanked,
      my_place: mineRanked.rank,
      my_points: local.points,
      would_place: mineRanked.rank,
      next_rank_gap: nextRankGap,
      percentile: computeRankPercentile(mineRanked.rank, totalPlayers),
      players: totalPlayers,
    },
    myAliasKey: LOCAL_USER_ALIAS,
    isLocalPreview: true,
  };
}

export interface LocalAwareWinner extends DailyWinner {
  myAttempt?: LocalGameSummary;
}

export function mergeWinnersWithLocal(
  winners: DailyWinner[] | undefined,
  opts: {
    targetDay: number;
    ageGroup: AgeGroup;
    results: DailyResults;
    meta: DailyMetaMap;
  },
): LocalAwareWinner[] {
  const allowed = availableDailyGames(opts.ageGroup);
  const byGame = new Map((winners ?? []).map(item => [item.game, item]));
  return allowed.map(game => {
    const existing = byGame.get(game) ?? {
      game,
      golden: goldenGame(opts.targetDay, opts.ageGroup) === game,
      players: 0,
      is_mine: false,
      winner: null,
    };
    const serverAttempt = existing.my_attempt;
    const localAttempt = getLocalGameAttempt(game, opts.targetDay, opts.ageGroup, opts.results, opts.meta);
    const myAttempt: LocalGameSummary | undefined = serverAttempt
      ? {
          stars: serverAttempt.stars,
          points: serverAttempt.points,
          time_ms: serverAttempt.time_ms,
          hints: serverAttempt.hints,
          coins: serverAttempt.coins,
        }
      : localAttempt;
    if (!myAttempt) return existing;
    const w = existing.winner;
    const beatsLeader = existing.is_mine || !w || myAttempt.points > w.points
      || (myAttempt.points === w.points && myAttempt.time_ms !== undefined && w.time_ms !== undefined && myAttempt.time_ms < w.time_ms);
    if (beatsLeader && !existing.is_mine) {
      return {
        ...existing,
        status: 'completed',
        players: existing.players + 1,
        is_mine: true,
        myAttempt,
        winner: {
          alias: LOCAL_USER_ALIAS,
          country: 'IN',
          points: myAttempt.points,
          stars: myAttempt.stars,
          hints: myAttempt.hints,
          ...(myAttempt.time_ms !== undefined ? { time_ms: myAttempt.time_ms, duration_ms: myAttempt.time_ms } : {}),
        },
      };
    }
    return { ...existing, status: 'completed', myAttempt };
  });
}

