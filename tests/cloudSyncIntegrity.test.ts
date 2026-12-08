import { mergeServerProgress } from '../src/utils/progressMerge';
import type { CloudSyncResponse } from '../src/types/api';

function makeServerResponse(overrides: Partial<CloudSyncResponse> = {}): CloudSyncResponse {
  return {
    status: 'synchronized',
    server_time: '2026-12-08T00:00:00Z',
    child_profile_id: 1,
    adventure_level: 1,
    lessons: [],
    wallet: { total_coins: 50, total_stars: 0 },
    streak: { current_streak: 1, longest_streak: 1 },
    avatar: {},
    garden: [],
    ...overrides,
  };
}

describe('Group 1: Cloud sync and data integrity', () => {
  test('wrong-answer tombstone removes stale server/local item and allows re-recording later', () => {
    const localWithCleared = {
      coins: 50,
      stars: 0,
      adventureLevel: 1,
      completedLessons: [],
      coinsSpentTotal: 0,
      wrongAnswers: [],
      wrongAnswerTombstones: { 'q-1': 2000 },
    };
    const serverWithStale = makeServerResponse({
      wrong_answers: [{ id: 'q-1', prompt: '2+2', correctOption: '4', updatedAt: 1000 }],
    });
    expect(mergeServerProgress(localWithCleared, serverWithStale)).toBeNull();

    // Another device with stale local q-1 receives tombstone from server and deletes it
    const staleDevice = {
      coins: 50,
      stars: 0,
      adventureLevel: 1,
      completedLessons: [],
      coinsSpentTotal: 0,
      wrongAnswers: [{ id: 'q-1', prompt: '2+2', correctOption: '4', updatedAt: 1000 }],
    };
    const serverCleared = makeServerResponse({
      wrong_answers: [],
      wrong_answer_tombstones: { 'q-1': 2000 },
    });
    const mergedCleared = mergeServerProgress(staleDevice, serverCleared);
    expect(mergedCleared?.wrongAnswers).toEqual([]);
    expect(mergedCleared?.wrongAnswerTombstones).toEqual({ 'q-1': 2000 });

    // Re-recorded later with updatedAt > tombstone restores the question
    const serverReRecorded = makeServerResponse({
      wrong_answers: [{ id: 'q-1', prompt: '2+2', correctOption: '4', updatedAt: 3000 }],
      wrong_answer_tombstones: { 'q-1': 2000 },
    });
    const mergedReRecorded = mergeServerProgress(localWithCleared, serverReRecorded);
    expect(mergedReRecorded?.wrongAnswers?.map((w) => w.id)).toEqual(['q-1']);
  });

  test('garden inventory counter mode syncs both earning and spending across devices', () => {
    // Device A has 6 seeds and 14 water (earned 1 seed, 4 water). Device B spent 1 seed & 1 water on server -> server is (5, 13).
    const deviceA = {
      coins: 50,
      stars: 0,
      adventureLevel: 1,
      completedLessons: [],
      coinsSpentTotal: 0,
      seeds: 6,
      water: 14,
      seedsSpentTotal: 0,
      waterSpentTotal: 0,
      seedsBaseline: 5,
      waterBaseline: 10,
    };
    const serverAfterB = makeServerResponse({
      garden_state: {
        seeds: 5,
        water: 13,
        seeds_earned_total: 1,
        seeds_spent_total: 0,
        water_earned_total: 4,
        water_spent_total: 0,
        plants: [],
      },
    });
    const mergedA = mergeServerProgress(deviceA, serverAfterB);
    expect(mergedA?.seeds).toBe(5);
    expect(mergedA?.water).toBe(13);
    // Baseline adjusts so Device A does not re-claim already-acknowledged earnings
    expect(mergedA?.seedsBaseline).toBe(4);
    expect(mergedA?.waterBaseline).toBe(9);
  });
});

