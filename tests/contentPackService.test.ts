import { Platform } from 'react-native';
import { zipSync, strToU8 } from 'fflate/browser';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const mockFiles = new Map<string, Uint8Array>();
let failOnFileWrite: string | null = null;
let mockDownloadShouldFail = false;
let mockUseModernDownload = false;
let mockProgressDelays: number[] = [];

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
    createDownloadResumable: jest.fn((_url: string, dest: string) => ({
      downloadAsync: async () => {
        if (mockDownloadShouldFail) throw new Error('Network error');
        const zip = zipSync({
          'manifest.json': strToU8('{"version":"v2"}'),
          'stories/p1.webp': new Uint8Array([1, 2, 3, 4]),
        });
        mockFiles.set(dest, zip);
        return { status: 200, uri: dest };
      },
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
      static get downloadFileAsync() {
        if (!mockUseModernDownload) return undefined;
        return async (_url: string, file: { uri: string }, options: {
          onProgress: (event: { bytesWritten: number; totalBytes: number }) => void;
          signal: AbortSignal;
        }) => {
          for (const [index, delay] of mockProgressDelays.entries()) {
            await new Promise<void>((resolve) => setTimeout(resolve, delay));
            if (options.signal.aborted) throw new Error('Download timed out');
            options.onProgress({ bytesWritten: index + 1, totalBytes: mockProgressDelays.length + 1 });
          }
          const zip = zipSync({
            'manifest.json': strToU8('{"version":"v2"}'),
            'stories/p1.webp': new Uint8Array([1, 2, 3, 4]),
          });
          mockFiles.set(file.uri, zip);
          options.onProgress({ bytesWritten: zip.length, totalBytes: zip.length });
          return { size: zip.length };
        };
      }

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
        if (failOnFileWrite && this.uri.endsWith(failOnFileWrite)) {
          throw new Error('Disk full');
        }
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

describe('Group 3.4: contentPackService streaming unpack, failure, cancel, retry', () => {
  const previousOS = Platform.OS;

  beforeEach(() => {
    Object.assign(Platform, { OS: 'android' });
    mockFiles.clear();
    failOnFileWrite = null;
    mockDownloadShouldFail = false;
    mockUseModernDownload = false;
    mockProgressDelays = [];
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    return AsyncStorage.clear();
  });

  afterAll(() => {
    Object.assign(Platform, { OS: previousOS });
  });

  test('reports a failed skip write and can persist the choice on retry', async () => {
    const AsyncStorage = require('@react-native-async-storage/async-storage');
    const { contentPackService } = require('../src/services/contentPackService');
    AsyncStorage.setItem.mockRejectedValueOnce(new Error('Storage unavailable'));

    await expect(contentPackService.markSetupSkipped()).rejects.toThrow('Storage unavailable');
    await expect(contentPackService.isSetupSkipped()).resolves.toBe(false);
    await contentPackService.markSetupSkipped();
    await expect(contentPackService.isSetupSkipped()).resolves.toBe(true);
  });

  test('allows a cold first byte and keeps a progressing download alive', async () => {
    jest.useFakeTimers();
    try {
      mockUseModernDownload = true;
      mockProgressDelays = [31_000, 12_000, 12_000, 12_000];
      const { contentPackService } = require('../src/services/contentPackService');
      const download = contentPackService.downloadAndInstallPack(undefined, { retryDelaysMs: [] });
      await jest.advanceTimersByTimeAsync(68_000);
      await expect(download).resolves.toMatchObject({ success: true });
    } finally {
      jest.useRealTimers();
    }
  });

  test('streams unpack with progress and marks pack ready only after full success', async () => {
    const { contentPackService } = require('../src/services/contentPackService');
    const stages: string[] = [];
    const res = await contentPackService.downloadAndInstallPack((p: { stage: string }) => {
      stages.push(p.stage);
    });
    expect(res.success).toBe(true);
    expect(stages).toContain('extracting');
    expect(stages).toContain('done');
    expect(contentPackService.isPackInstalled()).toBe(true);
    expect(mockFiles.has('file:///docs/kidszone_pack_v2/manifest.json')).toBe(true);
  });

  test('failed partial write cleans up incomplete files, does not mark ready, and retry succeeds', async () => {
    const { contentPackService } = require('../src/services/contentPackService');
    failOnFileWrite = 'stories/p1.webp';
    const failRes = await contentPackService.downloadAndInstallPack();
    expect(failRes.success).toBe(false);
    expect(mockFiles.has('file:///docs/kidszone_pack_v2/manifest.json')).toBe(false);

    // Retry succeeds cleanly
    failOnFileWrite = null;
    const okRes = await contentPackService.downloadAndInstallPack();
    expect(okRes.success).toBe(true);
    expect(mockFiles.has('file:///docs/kidszone_pack_v2/stories/p1.webp')).toBe(true);
  });

  test('reports MB from the start through install and does not wait for background catalogs', async () => {
    mockUseModernDownload = true;
    // The legacy transport would fail, so this also verifies the native downloader is used.
    mockDownloadShouldFail = true;
    const { contentPackService, FALLBACK_PACK_BYTES } = require('../src/services/contentPackService');
    const { apiService } = require('../src/services/apiService');
    apiService.fetchCategories.mockImplementationOnce(() => new Promise(() => {}));
    const progress: import('../src/services/contentPackService').DownloadPackProgress[] = [];
    const result = await contentPackService.downloadAndInstallPack(
      (update: import('../src/services/contentPackService').DownloadPackProgress) => progress.push(update),
    );
    expect(result.success).toBe(true);
    expect(progress[0]).toEqual({ percent: 0, stage: 'downloading', bytesWritten: 0, bytesTotal: FALLBACK_PACK_BYTES });
    const bytes = progress.at(-1)?.bytesTotal;
    expect(bytes).toBeGreaterThan(0);
    expect(progress.filter((update) => update.stage !== 'downloading').length).toBeGreaterThan(1);
    for (const update of progress.filter((event) => event.stage !== 'downloading')) {
      expect(update.bytesWritten).toBe(bytes);
      expect(update.bytesTotal).toBe(bytes);
    }
    expect(apiService.fetchCategories).toHaveBeenCalled();
  });

  test('cancellation aborts cleanly and does not mark pack ready', async () => {
    const { contentPackService } = require('../src/services/contentPackService');
    const controller = new AbortController();
    controller.abort();
    const res = await contentPackService.downloadAndInstallPack(undefined, { signal: controller.signal });
    expect(res.success).toBe(false);
    expect(res.cancelled).toBe(true);
    expect(mockFiles.has('file:///docs/kidszone_pack_v2/manifest.json')).toBe(false);
  });
});

