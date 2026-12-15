import { countryDisplay, dailyAlias, dailyGameSubtitles, dailyLeagueLevels, dailyUiCopy, stateDisplay } from '../src/data/dailyBoardCopy';
import type { DailyResults } from '../src/services/dailyGameStorage';
import { computeRankPercentile, mergeBoardWithLocal, mergeWinnersWithLocal } from '../src/utils/dailyBoardLocal';
import { availableDailyGames, dailyClock, eligibleLeaveDay, goldenGame, nextDailyGame, questionIndex, scoreDailyGame, weekStart } from '../src/utils/dailyGames';

describe('today’s games', () => {
  test('rolls over at midnight in India and starts a new week on Monday', () => {
    const before = dailyClock(Date.parse('2026-12-13T18:29:59Z'));
    const after = dailyClock(Date.parse('2026-12-13T18:30:00Z'));
    expect(before.remainingSeconds).toBe(1);
    expect(before.weekday).toBe(6);
    expect(after.remainingSeconds).toBe(86400);
    expect(after.day).toBe(before.day + 1);
    expect(weekStart(after.day)).toBe(after.day);
  });

  test('selects deterministic content and a single rotating golden game', () => {
    const day = dailyClock(Date.parse('2026-12-11T08:00:00Z')).day;
    expect(questionIndex(day, 10)).toBe(0);
    expect(questionIndex(day - 1, 10)).toBe(9);
    expect(questionIndex(day + 10, 10)).toBe(0);
    expect(new Set([goldenGame(day), goldenGame(day + 1), goldenGame(day + 2)]).size).toBe(3);
  });

  test('continues to the next unplayed game, wraps, and treats zero stars as finished', () => {
    expect(nextDailyGame('count', { count: 3 })).toBe('picture');
    expect(nextDailyGame('count', { count: 3, picture: 0 })).toBe('story');
    expect(nextDailyGame('festival', { festival: 1, count: 0 })).toBe('picture');
    expect(nextDailyGame('picture', { count: 0, picture: 2, story: 1, scale: 1, festival: 1 }, '2-4')).toBeUndefined();
    expect(availableDailyGames('2-4')).toHaveLength(5);
    expect(availableDailyGames('4-6')).toHaveLength(7);
  });

  test.each([
    [true, 0, false, false, false, 3],
    [true, 1, false, false, false, 2],
    [true, 2, false, false, false, 1],
    [true, 0, true, false, false, 1],
    [true, 0, false, true, true, 7],
    [false, 0, false, true, true, 0],
  ])('scores %s, hints %i, retry %s, golden %s, speed %s', (correct, hints, retry, golden, speed, expected) => {
    expect(scoreDailyGame(correct, hints, retry, golden, speed)).toBe(expected);
  });

  test('a leave card covers an already missed day after play started', () => {
    const monday = dailyClock(Date.parse('2026-12-14T08:00:00Z')).day;
    const played = (day: number) => day === monday;
    expect(eligibleLeaveDay(monday + 1, played)).toBeUndefined();
    expect(eligibleLeaveDay(monday + 2, played)).toBe(monday + 1);
  });

  test('provides localized UI copy, subtitles, leagues, aliases, and country displays for gu, hi, and en', () => {
    for (const lang of ['gu', 'hi', 'en'] as const) {
      expect(dailyLeagueLevels[lang]).toHaveLength(6);
      expect(dailyUiCopy[lang].howToWinRules).toHaveLength(4);
      for (const game of availableDailyGames('6-8')) {
        expect(dailyGameSubtitles[lang][game].trim()).not.toBe('');
      }
      expect(dailyAlias('010200000012', lang).name).toBeTruthy();
      expect(countryDisplay('IN', lang).name).toBeTruthy();
    }
  });

  test('merges local daily progress into public boards and winners as You for guests', () => {
    const day = 20801;
    const baseBoard = {
      entries: [
        { rank: 1, alias: 'aaaa1111bbbb2222', points: 500 },
        { rank: 2, alias: 'cccc3333dddd4444', points: 250 },
      ],
      players: 2,
      my_place: null,
      level: null,
      my_points: null,
      would_place: null,
    };
    const merged = mergeBoardWithLocal(baseBoard, {
      todayDay: day,
      ageGroup: '2-4',
      period: 'today',
      results: { [day]: { count: 3, picture: 3, story: 3, scale: 3 } },
      meta: {},
    });
    expect(merged.isLocalPreview).toBe(true);
    expect(merged.board?.my_place).toBe(2);
    expect(merged.board?.entries.map(e => e.alias)).toContain(merged.myAliasKey);

    const winners = mergeWinnersWithLocal(
      [{ game: 'count', golden: false, players: 2, is_mine: false, winner: { alias: 'aaaa1111bbbb2222', points: 90, time_ms: 4500 } }],
      { targetDay: day, ageGroup: '2-4', results: { [day]: { count: 3 } }, meta: {} },
    );
    const countEntry = winners.find(item => item.game === 'count');
    expect(countEntry?.is_mine).toBe(true);
    expect(countEntry?.myAttempt?.points).toBeGreaterThanOrEqual(95);
  });

  test('resets daily completion, golden game, and today board cleanly on the next IST day', () => {
    const dayOne = dailyClock(Date.parse('2026-12-14T18:29:59Z')).day;
    const dayTwo = dailyClock(Date.parse('2026-12-14T18:30:00Z')).day;
    expect(dayTwo).toBe(dayOne + 1);

    const savedResults: DailyResults = { [dayOne]: { count: 3, picture: 3, story: 3, scale: 0, festival: 3 } };
    expect(availableDailyGames('2-4').filter(g => savedResults[dayOne]?.[g] === undefined)).toHaveLength(0);
    expect(availableDailyGames('2-4').filter(g => savedResults[dayTwo]?.[g] === undefined)).toHaveLength(5);
    expect(goldenGame(dayTwo, '2-4')).not.toBe(goldenGame(dayOne, '2-4'));

    const nextDayBoard = mergeBoardWithLocal(
      { entries: [], players: 0, my_place: null, level: null, my_points: null, would_place: null },
      { todayDay: dayTwo, ageGroup: '2-4', period: 'today', results: savedResults, meta: {} },
    );
    expect(nextDayBoard.isLocalPreview).toBe(false);
    expect(nextDayBoard.board?.my_place).toBeNull();
  });

  test('computes rank percentile accurately (never Top 99% for #1), next-player gap, all_time totals, and state display', () => {
    expect(computeRankPercentile(1, 1)).toBe(1);
    expect(computeRankPercentile(1, 10)).toBe(1);
    expect(computeRankPercentile(5, 10)).toBe(41);
    expect(computeRankPercentile(null, 10)).toBeNull();
    expect(stateDisplay('IN-GJ', 'en').name).toBe('Gujarat');

    const day = 20801;
    const allTime = mergeBoardWithLocal(
      {
        entries: [{ rank: 1, alias: 'aaaa1111bbbb2222', points: 400 }],
        players: 1,
        my_place: null,
        level: null,
        my_points: null,
        would_place: null,
      },
      {
        todayDay: day,
        ageGroup: '2-4',
        period: 'all_time',
        results: { [day - 40]: { count: 3 }, [day]: { picture: 3 } },
        meta: {},
      },
    );
    expect(allTime.board?.my_place).toBe(2);
    expect(allTime.board?.percentile).toBe(51);
    expect(allTime.board?.next_rank_gap).toBe(400 - (allTime.board?.my_points ?? 0) + 1);
  });
});
