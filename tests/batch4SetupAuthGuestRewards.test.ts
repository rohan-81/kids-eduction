import * as fs from 'fs';
import * as path from 'path';
import { Platform } from 'react-native';
import { zipSync, strToU8 } from 'fflate/browser';
import { localizeAuthError } from '../src/utils/authErrorTranslators';
import { DEFAULT_PROGRESS } from '../src/services/storageService';
import { evaluateBadgeUnlocksAndBonuses } from '../src/data/badgesData';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

let downloadHandler: (url: string, dest: string) => Promise<{ status: number; uri: string }> = async () => ({
  status: 200,
  uri: '',
});
const mockFiles = new Map<string, Uint8Array>();

jest.mock('../src/services/nativeModules', () => ({
  loadFileSystemLegacy: () => ({
    documentDirectory: 'file:///docs/',
    cacheDirectory: 'file:///cache/',
    EncodingType: { Base64: 'base64' },
    makeDirectoryAsync: jest.fn(async () => undefined),
    getInfoAsync: jest.fn(async (uri: string) => ({
      exists: mockFiles.has(uri),
      size: mockFiles.get(uri)?.byteLength ?? 0,
    })),
    createDownloadResumable: jest.fn((url: string, dest: string) => ({
      downloadAsync: () => downloadHandler(url, dest),
      cancelAsync: jest.fn(async () => undefined),
    })),
    deleteAsync: jest.fn(async (uri: string) => {
      for (const k of Array.from(mockFiles.keys())) {
        if (k === uri || k.startsWith(uri)) mockFiles.delete(k);
      }
    }),
  }),
  loadFileSystemNext: () => ({
    File: class MockFile {
      uri: string;
      constructor(uri: string) {
        this.uri = uri;
      }
      get exists() {
        return mockFiles.has(this.uri);
      }
      async bytes() {
        const d = mockFiles.get(this.uri);
        if (!d) throw new Error('Missing temp zip');
        return d;
      }
      create() {}
      async write(data: Uint8Array) {
        mockFiles.set(this.uri, data);
      }
    },
    Directory: class MockDirectory {
      create() {}
    },
    Paths: { document: { uri: 'file:///docs/' } },
  }),
}));

jest.mock('../src/services/apiService', () => ({
  apiService: {
    fetchCategories: jest.fn(async () => []),
    fetchLessons: jest.fn(async () => []),
    fetchStories: jest.fn(async () => []),
    fetchBadges: jest.fn(async () => []),
    fetchRhymes: jest.fn(async () => []),
    fetchStickers: jest.fn(async () => []),
    fetchAdventureLevels: jest.fn(async () => []),
    fetchColoringTemplates: jest.fn(async () => []),
  },
}));

const ROOT = path.resolve(__dirname, '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('Batch 4 — Setup Retries/Timeouts, 8-Char Passwords & Guest Rewards', () => {
  const prevOs = Platform.OS;

  beforeEach(() => {
    Object.assign(Platform, { OS: 'android' });
    mockFiles.clear();
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    return AsyncStorage.clear();
  });

  afterAll(() => {
    Object.assign(Platform, { OS: prevOs });
  });

  test('B10: Retries transient 503 cold-start failure with backoff and succeeds; skips retries on 404', async () => {
    const { contentPackService } = require('../src/services/contentPackService');
    const validZip = zipSync({
      'manifest.json': strToU8('{"version":"v2"}'),
      'stories/p1.webp': new Uint8Array([1, 2, 3, 4]),
    });

    let calls = 0;
    downloadHandler = async (_url, dest) => {
      calls += 1;
      if (calls <= 2) {
        return { status: 503, uri: dest };
      }
      mockFiles.set(dest, validZip);
      return { status: 200, uri: dest };
    };

    const progressEvents: any[] = [];
    const okRes = await contentPackService.downloadAndInstallPack(
      (p: any) => progressEvents.push(p),
      { retryDelaysMs: [5, 5], requestTimeoutMs: 500 }
    );
    expect(okRes.success).toBe(true);
    expect(calls).toBe(3);
    expect(progressEvents.some((p) => p.retryAttempt === 1 && p.statusHint === 'waking_server')).toBe(true);

    // Non-transient HTTP 404 stops without unnecessary retry backoff
    let fourOhFourCalls = 0;
    downloadHandler = async () => {
      fourOhFourCalls += 1;
      return { status: 404, uri: '' };
    };
    const notFoundRes = await contentPackService.downloadAndInstallPack(undefined, {
      retryDelaysMs: [5, 5],
      requestTimeoutMs: 500,
    });
    expect(notFoundRes.success).toBe(false);
    expect(fourOhFourCalls).toBe(1);
    // Existing installed pack remains intact after failed refresh
    expect(mockFiles.has('file:///docs/kidszone_pack_v2/manifest.json')).toBe(true);
  });

  test('B10: Bounded request timeout and corrupted non-ZIP archive rejection work cleanly', async () => {
    const { contentPackService } = require('../src/services/contentPackService');

    // Timeout triggers clean retry exhaustion
    downloadHandler = () => new Promise(() => {});
    const timedOut = await contentPackService.downloadAndInstallPack(undefined, {
      retryDelaysMs: [5],
      requestTimeoutMs: 30,
    });
    expect(timedOut.success).toBe(false);
    expect(timedOut.error).toMatch(/timed out/i);

    // Corrupted HTML payload instead of ZIP is rejected before extraction
    downloadHandler = async (_url, dest) => {
      mockFiles.set(dest, strToU8('<html>502 Bad Gateway</html>'));
      return { status: 200, uri: dest };
    };
    const corrupt = await contentPackService.downloadAndInstallPack(undefined, {
      retryDelaysMs: [5],
      requestTimeoutMs: 200,
    });
    expect(corrupt.success).toBe(false);
    expect(corrupt.error).toMatch(/corrupted|invalid content pack/i);
  });

  test('B09: Frontend password validation enforces minimum 8 characters across register, login reset, settings & translations', () => {
    expect(read('app/register.tsx')).toContain('password.length < 8');
    expect(read('app/login.tsx')).toContain('newResetPassword.length < 8');
    expect(read('app/settings.tsx')).toContain('newPw.length < 8');

    expect(localizeAuthError('Ensure this field has at least 8 characters.', 'en')).toContain('8 characters');
    expect(localizeAuthError('Ensure this field has at least 8 characters.', 'gu')).toContain('૮ અક્ષર');
    expect(localizeAuthError('Ensure this field has at least 8 characters.', 'hi')).toContain('८ अक्षरों');
  });

  test('B19: Fresh guest rewards start with 0/24 stickers and only initial welcome badge without bogus unlocks', () => {
    expect(DEFAULT_PROGRESS.unlockedStickers).toEqual([]);
    expect(DEFAULT_PROGRESS.earnedBadges).toEqual(['badge-welcome']);
    expect(DEFAULT_PROGRESS.rewardedBadges).toEqual(['badge-welcome']);
    expect(DEFAULT_PROGRESS.coins).toBe(50);
    expect(DEFAULT_PROGRESS.stars).toBe(0);

    // Completing English A-H lessons must not unlock Math, Wildlife, or Little Artist badges
    const afterEnglish = evaluateBadgeUnlocksAndBonuses({
      ...DEFAULT_PROGRESS,
      completedLessons: ['en-a', 'en-b', 'en-c', 'en-d', 'en-e', 'en-f', 'en-g', 'en-h'],
    });
    expect(afterEnglish.earnedBadges).not.toContain('badge-math-wizard');
    expect(afterEnglish.earnedBadges).not.toContain('badge-animal-lover');
    expect(afterEnglish.earnedBadges).not.toContain('badge-creative-artist');
  });
});
