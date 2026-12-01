import fs from 'fs';
import path from 'path';

const mockStore: Record<string, string> = {};

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => mockStore[k] ?? null),
    setItem: jest.fn(async (k: string, v: string) => {
      mockStore[k] = v;
    }),
    removeItem: jest.fn(async (k: string) => {
      delete mockStore[k];
    }),
  },
}));

import { CERTIFICATE_MILESTONES, evaluateEarnedCertificates } from '../src/data/certificatesData';
import { mergeServerProgress } from '../src/utils/progressMerge';
import { storageService } from '../src/services/storageService';
import type { CloudSyncResponse } from '../src/types/api';

describe('Milestone-earned Account Certificates', () => {
  beforeEach(() => {
    Object.keys(mockStore).forEach((k) => delete mockStore[k]);
    storageService.setUser(null);
    storageService.setProfile(1);
  });

  test('new learner with zero progress earns 0 certificates', () => {
    const earned = evaluateEarnedCertificates({ completedLessons: [], stars: 0, adventureLevel: 1, gameStats: {} });
    expect(earned).toEqual([]);
  });

  test('unlocks Early Explorer after 5 completed lessons via storageService and persists in account progress', async () => {
    storageService.setUser(42);
    storageService.setProfile(101);
    for (let i = 1; i <= 4; i++) {
      await storageService.markLessonCompleted(`an-animal-${i}`);
    }
    let prog = await storageService.getProgress();
    expect(prog.earnedCertificates).toEqual([]);

    await storageService.markLessonCompleted('an-animal-5');
    prog = await storageService.getProgress();
    expect(prog.earnedCertificates?.map((c) => c.id)).toEqual(['cert-first-steps']);
    expect(prog.earnedCertificates?.[0].serialNumber).toMatch(/^KZ-\d{4}-EXP-0101$/);
  });

  test('unlocks subject, game, and all-round milestone certificates as child advances', () => {
    const guLessons = Array.from({ length: 10 }, (_, i) => `gu-swar-${i + 1}`);
    const enLessons = Array.from({ length: 10 }, (_, i) => `en-alpha-${i + 1}`);
    const mathLessons = Array.from({ length: 10 }, (_, i) => `num-${i + 1}`);

    const earned = evaluateEarnedCertificates(
      {
        completedLessons: [...guLessons, ...enLessons, ...mathLessons],
        stars: 30,
        adventureLevel: 3,
        gameStats: {},
      },
      [],
      '77'
    );

    expect(earned.map((e) => e.id)).toEqual(CERTIFICATE_MILESTONES.map((m) => m.id));
  });

  test('mergeServerProgress adopts account-stored certificates from CloudSyncResponse', () => {
    const serverResp: CloudSyncResponse = {
      status: 'synchronized',
      server_time: '2026-12-01T10:00:00Z',
      child_profile_id: 55,
      adventure_level: 2,
      lessons: [
        { lesson_slug: 'gu-swar-1', completed: true, stars: 3, best_score: 100 },
        { lesson_slug: 'gu-swar-2', completed: true, stars: 3, best_score: 100 },
        { lesson_slug: 'gu-swar-3', completed: true, stars: 3, best_score: 100 },
        { lesson_slug: 'gu-swar-4', completed: true, stars: 3, best_score: 100 },
        { lesson_slug: 'gu-swar-5', completed: true, stars: 3, best_score: 100 },
      ],
      wallet: { total_coins: 100, total_stars: 10 },
      streak: { current_streak: 2, longest_streak: 2 },
      avatar: {},
      garden: [],
      certificates: [
        {
          id: 'cert-first-steps',
          earned_at: '2026-11-30T09:00:00Z',
          serial_number: 'KZ-2026-EXP-0055',
        },
      ],
    };

    const merged = mergeServerProgress(
      { coins: 50, stars: 0, adventureLevel: 1, completedLessons: [], coinsSpentTotal: 0, earnedCertificates: [] },
      serverResp
    );
    expect(merged?.earnedCertificates).toEqual([
      {
        id: 'cert-first-steps',
        earnedAt: '2026-11-30T09:00:00Z',
        serialNumber: 'KZ-2026-EXP-0055',
      },
    ]);
  });

  test('Certificate screen locks identity and achievement subjects to verified account progress', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'certificate.tsx'), 'utf8');
    expect(src).not.toContain('TextInput');
    expect(src).not.toContain('Add Custom Subject');
    expect(src).toContain('evaluateEarnedCertificates');
    expect(src).toContain('verifiedStudentName');
  });
});
