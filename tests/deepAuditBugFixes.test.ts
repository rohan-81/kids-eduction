import * as fs from 'fs';
import * as path from 'path';

const mockStore: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => (k in mockStore ? mockStore[k] : null)),
  setItem: jest.fn(async (k: string, v: string) => {
    mockStore[k] = v;
  }),
  removeItem: jest.fn(async (k: string) => {
    delete mockStore[k];
  }),
  multiRemove: jest.fn(async (keys: string[]) => {
    keys.forEach((k) => delete mockStore[k]);
  }),
  getAllKeys: jest.fn(async () => Object.keys(mockStore)),
  clear: jest.fn(async () => {
    Object.keys(mockStore).forEach((k) => delete mockStore[k]);
  }),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { mergeServerProgress, mergeServerAvatar } from '../src/utils/progressMerge';
import type { CloudSyncResponse } from '../src/types/api';

const ROOT = path.resolve(__dirname, '..');
const readSrc = (relPath: string): string => fs.readFileSync(path.join(ROOT, relPath), 'utf8');

const makeCloudSync = (overrides: Partial<CloudSyncResponse> = {}): CloudSyncResponse => ({
  status: 'synchronized',
  server_time: '2026-11-30T10:00:00Z',
  child_profile_id: 1,
  adventure_level: 1,
  lessons: [],
  wallet: { total_coins: 50, total_stars: 0 },
  streak: { current_streak: 0, longest_streak: 0 },
  avatar: {},
  garden: [],
  ...overrides,
});

describe('Deep Audit Bug Fixes (Phases 2-4)', () => {
  beforeEach(async () => {
    jest.resetModules();
    await AsyncStorage.clear();
  });

  test('progressMerge: adoptServerCoinsWhenFresh adopts sub-50 server balance when local wallet is untouched', async () => {
    const { storageService } = require('../src/services/storageService');
    const def = await storageService.getProgress();
    const serverPayload = makeCloudSync({
      wallet: { total_stars: 10, total_coins: 15 },
      lessons: [{ lesson_slug: 'l1', completed: true, stars: 1, best_score: 100 }],
      adventure_level: 1,
    });
    const merged = mergeServerProgress(def, serverPayload, { adoptServerCoinsWhenFresh: true });
    expect(merged?.coins).toBe(15);

    // Without adoptServerCoinsWhenFresh and with completed local lessons, keep higher local coins
    const activeLocal = { ...def, coins: 80, completedLessons: ['l0'] };
    const mergedActive = mergeServerProgress(activeLocal, serverPayload, { adoptServerCoinsWhenFresh: false });
    expect(mergedActive?.coins).toBe(80);
  });

  test('progressMerge: mergeServerAvatar preserves explicit Fox selection on server', () => {
    const localDefault = {
      currentAvatar: { character: '🦁', hat: '👑', accessory: '🎒' },
    };
    expect(
      mergeServerAvatar(
        localDefault,
        makeCloudSync({
          avatar: { base_avatar: '🦊', equipped_hat: '👑', equipped_backpack: '🎒' },
        })
      )?.currentAvatar?.character
    ).toBe('🦊');
    expect(
      mergeServerAvatar(
        localDefault,
        makeCloudSync({
          avatar: { base_avatar: 'fox', equipped_hat: '👑', equipped_backpack: '🎒' },
        })
      )?.currentAvatar?.character
    ).toBe('🦊');
  });

  test('storageService: reconcilePrimaryProfile prevents profile id aliasing on delete or reorder', async () => {
    const { storageService } = require('../src/services/storageService');
    await storageService.setPrimaryProfileId(2);
    const profilesA = [
      { id: 1, nickname: 'Aarav', age_group: '4-6', avatar: '🦁' },
      { id: 2, nickname: 'Pari', age_group: '2-4', avatar: '🐰' },
    ];
    expect(String(await storageService.reconcilePrimaryProfile(profilesA))).toBe('2');

    // Suppose profile 2 was deleted remotely and only profile 1 remains:
    const remaining = [{ id: 1, nickname: 'Aarav', age_group: '4-6', avatar: '🦁' }];
    const reconciled = await storageService.reconcilePrimaryProfile(remaining);
    expect(reconciled).toBe(1);
    expect(await storageService.getPrimaryProfileId()).toBe(1);
  });

  test('storageService: mutateProgress serializes concurrent coin updates without losing deltas', async () => {
    const { storageService } = require('../src/services/storageService');
    storageService.setUser('user@test.com');
    storageService.setProfile(1);
    await Promise.all([
      storageService.mutateProgress((p: { coins: number }) => ({ patch: { coins: p.coins + 10 }, result: true })),
      storageService.mutateProgress((p: { coins: number }) => ({ patch: { coins: p.coins + 25 }, result: true })),
      storageService.mutateProgress((p: { coins: number }) => ({ patch: { coins: p.coins + 5 }, result: true })),
    ]);
    const finalProgress = await storageService.getProgress();
    // Default coins = 50; 50 + 10 + 25 + 5 = 90
    expect(finalProgress.coins).toBe(90);
  });

  test('sessionService: verifyBackendSession treats explicit is_active:false as invalid and handles concurrent endSession', async () => {
    const { sessionService } = require('../src/services/sessionService');
    const origFetch = global.fetch;
    global.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ is_active: false }),
    })) as unknown as typeof fetch;

    try {
      (sessionService as unknown as { currentSession: unknown }).currentSession = {
        id: 'sess-1',
        deviceId: 'dev-1',
        userType: 'parent',
        startTime: Date.now(),
        lastActivity: Date.now(),
        isActive: true,
        expiryTime: Date.now() + 60000,
      };
      const res = await sessionService.verifyBackendSession('tok');
      expect(res.isValid).toBe(false);
    } finally {
      global.fetch = origFetch;
      await sessionService.endSession();
    }
  });

  test('screenWellnessService: caps background/sleep elapsed delta to 120s per tick', async () => {
    const { getTodayDateKey } = require('../src/services/storageService');
    const { screenWellnessService } = require('../src/services/screenWellnessService');
    const svc = screenWellnessService as unknown as {
      isAppActive: boolean;
      lastActiveCheckpointMs: number | null;
      dailyDateKey: string;
      todaySeconds: number;
      commitActiveElapsedTime: (fallback: number) => void;
    };
    svc.isAppActive = true;
    svc.dailyDateKey = getTodayDateKey();
    svc.todaySeconds = 0;
    // Simulate OS sleeping for 3 hours (10,800 seconds)
    svc.lastActiveCheckpointMs = Date.now() - 10800 * 1000;
    svc.commitActiveElapsedTime(0);
    expect(svc.todaySeconds).toBeLessThanOrEqual(120);
    expect(svc.todaySeconds).toBeGreaterThanOrEqual(119);
  });

  test('print CSS is isolated to certificate screen and cleaned up on unmount', () => {
    const layoutSrc = readSrc('app/_layout.tsx');
    expect(layoutSrc).not.toContain('visibility: hidden');
    expect(layoutSrc).not.toContain('#certificate-print-canvas');

    const certSrc = readSrc('app/certificate.tsx');
    expect(certSrc).toContain('certificate-print-exclusive-styles');
    expect(certSrc).toMatch(/document\.getElementById\(styleId\)\?\.remove\(\)/);
  });

  test('audio fallback prevents infinite Web Audio <-> SpeechSynthesis recursion', () => {
    const audioSrc = readSrc('src/services/audioService.ts');
    expect(audioSrc).toContain('allowFallback: boolean = true');
    expect(audioSrc).toMatch(/speakWebSynthesis\([\s\S]*false[\s\S]*\)/);
    expect(audioSrc).toMatch(/if \(allowFallback &&/);
  });

  test('cross-screen consistency and modal safeguards remain intact', () => {
    // 1. Confetti sits above sibling content
    expect(readSrc('src/components/common/ConfettiCelebration.tsx')).toContain('zIndex: 999');
    // 2. GuestNameModal syncs initialAgeGroup on visibility open
    expect(readSrc('src/components/common/GuestNameModal.tsx')).toContain('setSelectedAge(initialAgeGroup)');
    // 3. Parents screen supports female 3D avatar and unified badge definition count
    const parentsSrc = readSrc('app/parents.tsx');
    expect(parentsSrc).toContain('getAvatarImageSource');
    expect(parentsSrc).toContain('BADGE_DEFINITIONS');
    expect(parentsSrc).toContain("progress.currentAvatar?.hat ?? '👑'");
    // 4. Avatar & Profile preserve raw names without overwriting with transliterated glyphs
    expect(readSrc('app/avatar.tsx')).toContain('setTempFirstName(progress.firstName || \'\')');
    expect(readSrc('app/profile.tsx')).toContain('setNameInput(progress.childName || \'\')');
    // 5. Drawing screen uses refs cleanly in PanResponder and TracingCanvas avoids double completion
    const drawingSrc = readSrc('app/drawing.tsx');
    expect(drawingSrc).toContain('getShapeTargetDots(selectedShapeRef.current)');
    expect(drawingSrc).toContain('onPanResponderTerminate');
    expect(drawingSrc).toContain("touchAction: 'none'");
    expect(readSrc('src/components/TracingCanvas.tsx')).toMatch(/const handleManualDone = \(\) => \{\s*if \(completedRef\.current\) return;/);
    // 6. Games fallback for empty pool, single puzzle reward per session, rhyme resume
    const gamesSrc = readSrc('app/games/[type].tsx');
    expect(gamesSrc).toContain('awardedPuzzlesRef');
    expect(gamesSrc).toContain('setQuestionsReady(true)');
    expect(readSrc('app/rhymes.tsx')).toContain('rhymeAudioService.resume()');
    expect(readSrc('app/missions.tsx')).toContain('chestBusyRef');
  });
});
