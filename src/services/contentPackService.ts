import { safeGetApiBaseUrl } from './apiConfig';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { getMediaBaseUrl, setLocalPackBaseUri, getLocalPackBaseUri } from '../utils/remoteAssets';
import { apiService } from './apiService';
import { errorMessage } from '../utils/runtime';
import { loadFileSystemLegacy, loadFileSystemNext } from './nativeModules';

/**
 * Bump (with PACK_VERSION in backend/scripts/build_content_pack.py) whenever pack files are
 * replaced under the same names: phones with an older pack then download the new one.
 * v2: redrawn 3D story covers and pages (December 2026).
 */
export const CONTENT_PACK_VERSION = 'v2';
/** Older pack folders removed from the phone once the current pack is installed. */
export const OLD_CONTENT_PACK_VERSIONS = ['v1'] as const;
const PACK_VERSION_KEY = '@kidszone_content_pack_version';
const PACK_DIR_KEY = '@kidszone_content_pack_dir';
const SETUP_SKIPPED_KEY = '@kidszone_setup_skipped';

const FileSystemLegacy = loadFileSystemLegacy();
const fsNext = loadFileSystemNext();
const FileClass = fsNext?.File ?? null;
const DirectoryClass = fsNext?.Directory ?? null;
const PathsObj = fsNext?.Paths ?? null;

const hasPackFile = FileClass ? (uri: string) => new FileClass(uri).exists : undefined;

let initialized = false;
let initPromise: Promise<boolean> | null = null;
let activeInstallToken = 0;
let activeDownloadTask: { pauseAsync?: () => Promise<unknown>; cancelAsync?: () => Promise<unknown> } | null = null;

const UNZIP_CHUNK_BYTES = 262_144; // 256 KB per tick so Hermes/RN UI thread stays responsive
const yieldToUi = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function getPackBaseDirUri(version: string = CONTENT_PACK_VERSION): string | null {
  if (Platform.OS === 'web') return null;
  const docDir: string | null =
    FileSystemLegacy?.documentDirectory ||
    PathsObj?.document?.uri ||
    null;
  if (!docDir) return null;
  const normalized = docDir.endsWith('/') ? docDir : `${docDir}/`;
  return `${normalized}kidszone_pack_${version}/`;
}

/** Frees the space used by older packs (about 30 MB each). Failures are ignored. */
async function removeOldPacks(currentDir: string): Promise<void> {
  for (const version of OLD_CONTENT_PACK_VERSIONS) {
    const dir = getPackBaseDirUri(version);
    if (!dir || dir === currentDir) continue;
    await FileSystemLegacy?.deleteAsync(dir, { idempotent: true }).catch(() => {});
  }
}

export interface DownloadPackProgress {
  percent: number;
  stage: 'downloading' | 'extracting' | 'syncing' | 'done';
  /** Bytes of the pack downloaded so far, so the setup screen can show "12.4 / 29.9 MB". */
  bytesWritten?: number;
  bytesTotal?: number;
}

/** Size of the content pack zip (29.9 MB), used when the server does not send a length. */
export const FALLBACK_PACK_BYTES = 29_930_000;
/** How often the partly downloaded file is measured, in case the download reports no progress. */
const DOWNLOAD_POLL_MS = 1000;

/** Download share of the setup bar: 2% at the start, 70% when the whole pack has arrived. */
export function downloadPercent(bytesWritten: number, bytesTotal: number): number {
  const total = bytesTotal > 0 ? bytesTotal : FALLBACK_PACK_BYTES;
  const ratio = Math.min(1, Math.max(0, bytesWritten / total));
  return Math.min(70, Math.max(2, Math.round(2 + ratio * 68)));
}

export const contentPackService = {
  async init(): Promise<boolean> {
    if (initialized) return getLocalPackBaseUri() !== null;
    if (initPromise) return initPromise;
    initPromise = (async () => {
      if (Platform.OS === 'web') {
        initialized = true;
        return true;
      }
      try {
        const [ver, savedDir] = await Promise.all([
          AsyncStorage.getItem(PACK_VERSION_KEY),
          AsyncStorage.getItem(PACK_DIR_KEY),
        ]);
        const expectedDir = savedDir || getPackBaseDirUri();
        if (ver === CONTENT_PACK_VERSION && expectedDir) {
          if (typeof FileSystemLegacy?.getInfoAsync === 'function') {
            const manifestInfo = await FileSystemLegacy.getInfoAsync(`${expectedDir}manifest.json`);
            if (manifestInfo?.exists) {
              setLocalPackBaseUri(expectedDir, hasPackFile);
              initialized = true;
              return true;
            }
          } else {
            setLocalPackBaseUri(expectedDir, hasPackFile);
            initialized = true;
            return true;
          }
        }
      } catch {}
      initialized = true;
      return false;
    })();
    return initPromise;
  },

  isPackInstalled(): boolean {
    if (Platform.OS === 'web') return true;
    return getLocalPackBaseUri() !== null;
  },

  getActivePackBaseUri(): string | null {
    return getLocalPackBaseUri();
  },

  async isSetupSkipped(): Promise<boolean> {
    if (Platform.OS === 'web') return true;
    try {
      const skipped = await AsyncStorage.getItem(SETUP_SKIPPED_KEY);
      return skipped === '1';
    } catch {
      return false;
    }
  },

  async markSetupSkipped(): Promise<void> {
    try {
      await AsyncStorage.setItem(SETUP_SKIPPED_KEY, '1');
    } catch {}
  },

  async clearSetupSkipped(): Promise<void> {
    try {
      await AsyncStorage.removeItem(SETUP_SKIPPED_KEY);
    } catch {}
  },

  cancelInstall(): void {
    activeInstallToken += 1;
    const task = activeDownloadTask;
    activeDownloadTask = null;
    if (task) {
      if (typeof task.cancelAsync === 'function') {
        void task.cancelAsync().catch(() => {});
      } else if (typeof task.pauseAsync === 'function') {
        void task.pauseAsync().catch(() => {});
      }
    }
  },

  /**
   * Downloads `content_pack_<version>.zip` (about 30 MB, 649 files) from the backend, extracts it into
   * permanent app document storage, and caches core JSON endpoints for 100% offline usage.
   */
  async downloadAndInstallPack(
    onProgress?: (p: DownloadPackProgress) => void,
    options?: { signal?: AbortSignal }
  ): Promise<{ success: boolean; cancelled?: boolean; error?: string }> {
    if (Platform.OS === 'web') {
      onProgress?.({ percent: 100, stage: 'done' });
      return { success: true };
    }

    const packDir = getPackBaseDirUri();
    if (!packDir || !FileSystemLegacy) {
      return { success: false, error: 'Device storage unavailable.' };
    }

    const myToken = ++activeInstallToken;
    const isCancelled = () => myToken !== activeInstallToken || Boolean(options?.signal?.aborted);
    const onAbort = () => {
      this.cancelInstall();
    };
    options?.signal?.addEventListener?.('abort', onAbort, { once: true });

    const packName = `content_pack_${CONTENT_PACK_VERSION}.zip`;
    const mediaUrl = `${getMediaBaseUrl()}/${packName}`;
    const backendMedia = safeGetApiBaseUrl().replace(/\/+$/, '').replace(/\/api$/, '') + '/media';
    const candidateUrls = [...new Set([mediaUrl, `${backendMedia}/${packName}`])];
    const tempZipUri = `${(FileSystemLegacy.cacheDirectory || packDir)}kidszone_pack_tmp.zip`;

    let wasAlreadyInstalled = false;
    try {
      const [prevVer, prevDir] = await Promise.all([
        AsyncStorage.getItem(PACK_VERSION_KEY),
        AsyncStorage.getItem(PACK_DIR_KEY),
      ]);
      wasAlreadyInstalled = prevVer === CONTENT_PACK_VERSION && prevDir === packDir;
    } catch {}

    try {
      if (isCancelled()) return { success: false, cancelled: true, error: 'Cancelled' };
      onProgress?.({ percent: 2, stage: 'downloading' });
      if (!wasAlreadyInstalled) {
        // Clean any leftover partial files from a previous failed/cancelled attempt before retrying.
        await FileSystemLegacy.deleteAsync(packDir, { idempotent: true }).catch(() => {});
      }
      await FileSystemLegacy.makeDirectoryAsync(packDir, { intermediates: true }).catch(() => {});

      // 1. Download single ZIP archive at full CDN speed (with backend mirror fallback)
      let downloaded = false;
      let lastErr: Error | null = null;
      for (const zipUrl of candidateUrls) {
        if (isCancelled()) throw new Error('__CANCELLED__');
        let lastReportedBytes = 0;
        let knownTotal = 0;
        const reportBytes = (written: number, total: number) => {
          if (isCancelled()) return;
          if (total > 0) knownTotal = total;
          // Report every ~0.25 MB so the screen keeps moving on slow networks.
          if (written <= 0 || written - lastReportedBytes < 250_000) return;
          lastReportedBytes = written;
          const bytesTotal = knownTotal > 0 ? knownTotal : FALLBACK_PACK_BYTES;
          onProgress?.({
            percent: downloadPercent(written, bytesTotal),
            stage: 'downloading',
            bytesWritten: Math.min(written, bytesTotal),
            bytesTotal,
          });
        };
        // Some Android builds send no progress events; measuring the file keeps the bar honest.
        const poll = typeof FileSystemLegacy.getInfoAsync === 'function'
          ? setInterval(() => {
              if (isCancelled()) return;
              FileSystemLegacy.getInfoAsync(tempZipUri)
                .then((info: { exists?: boolean; size?: number }) => {
                  if (info?.exists && typeof info.size === 'number') reportBytes(info.size, 0);
                })
                .catch(() => {});
            }, DOWNLOAD_POLL_MS)
          : null;
        try {
          if (typeof FileSystemLegacy.createDownloadResumable === 'function') {
            const task = FileSystemLegacy.createDownloadResumable(
              zipUrl,
              tempZipUri,
              {},
              (dp: { totalBytesWritten: number; totalBytesExpectedToWrite: number }) => {
                reportBytes(dp.totalBytesWritten, dp.totalBytesExpectedToWrite);
              }
            );
            activeDownloadTask = task;
            const result = await task.downloadAsync();
            activeDownloadTask = null;
            if (isCancelled()) throw new Error('__CANCELLED__');
            if (!result || (result.status && result.status >= 400)) {
              throw new Error(`HTTP ${result?.status || 500}`);
            }
          } else {
            const res = await FileSystemLegacy.downloadAsync(zipUrl, tempZipUri);
            if (isCancelled()) throw new Error('__CANCELLED__');
            if (res?.status && res.status >= 400) {
              throw new Error(`HTTP ${res.status}`);
            }
          }
          downloaded = true;
          break;
        } catch (err: unknown) {
          activeDownloadTask = null;
          if (isCancelled()) throw new Error('__CANCELLED__');
          lastErr = err instanceof Error ? err : new Error((err as { message?: string })?.message || 'Download failed');
        } finally {
          if (poll) clearInterval(poll);
        }
      }
      if (!downloaded) {
        throw lastErr || new Error('Download failed');
      }
      if (isCancelled()) throw new Error('__CANCELLED__');

      // 2. Stream-unpack ZIP in 256 KB chunks so the JS/UI thread never freezes on startup.
      onProgress?.({ percent: 71, stage: 'extracting' });
      await yieldToUi();
      let zipBytes: Uint8Array;
      if (FileClass) {
        zipBytes = await new FileClass(tempZipUri).bytes();
      } else {
        const b64: string = await FileSystemLegacy.readAsStringAsync(tempZipUri, {
          encoding: FileSystemLegacy.EncodingType?.Base64 || 'base64',
        });
        const binStr = atob(b64);
        zipBytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) zipBytes[i] = binStr.charCodeAt(i);
      }
      if (isCancelled()) throw new Error('__CANCELLED__');

      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { Unzip, UnzipInflate } = require('fflate/browser');
      const createdDirs = new Set<string>();
      const writeFileEntry = async (relPath: string, data: Uint8Array) => {
        if (isCancelled()) throw new Error('__CANCELLED__');
        if (!relPath || relPath.endsWith('/') || relPath.includes('..')) return;
        const targetUri = `${packDir}${relPath}`;
        const parentDir = targetUri.slice(0, targetUri.lastIndexOf('/') + 1);

        if (!createdDirs.has(parentDir)) {
          if (DirectoryClass) {
            try { new DirectoryClass(parentDir).create({ intermediates: true, idempotent: true }); } catch {}
          } else {
            await FileSystemLegacy.makeDirectoryAsync(parentDir, { intermediates: true }).catch(() => {});
          }
          createdDirs.add(parentDir);
        }

        if (FileClass) {
          const outFile = new FileClass(targetUri);
          outFile.create({ intermediates: true, overwrite: true });
          // Awaited so a failed write fails the install instead of marking a broken pack as ready.
          await outFile.write(data);
        } else {
          let binary = '';
          const chunk = 0x8000;
          for (let j = 0; j < data.length; j += chunk) {
            binary += String.fromCharCode(...data.subarray(j, j + chunk));
          }
          await FileSystemLegacy.writeAsStringAsync(targetUri, btoa(binary), {
            encoding: FileSystemLegacy.EncodingType?.Base64 || 'base64',
          });
        }
      };

      const pendingWrites: Promise<void>[] = [];
      let streamError: Error | null = null;
      let extractedFileCount = 0;
      let hasManifestEntry = false;

      const unzipper = new Unzip();
      unzipper.register(UnzipInflate);
      unzipper.onfile = (file: {
        name: string;
        start: () => void;
        ondata: (err: Error | null, data: Uint8Array, final: boolean) => void;
      }) => {
        if (file.name.endsWith('/')) return;
        if (file.name === 'manifest.json') hasManifestEntry = true;
        const chunks: Uint8Array[] = [];
        let totalLen = 0;
        file.ondata = (err: Error | null, data: Uint8Array, final: boolean) => {
          if (err) {
            streamError = err;
            return;
          }
          if (data && data.length > 0) {
            chunks.push(data);
            totalLen += data.length;
          }
          if (final) {
            const combined = new Uint8Array(totalLen);
            let pos = 0;
            for (const c of chunks) {
              combined.set(c, pos);
              pos += c.length;
            }
            extractedFileCount += 1;
            pendingWrites.push(writeFileEntry(file.name, combined));
          }
        };
        file.start();
      };

      let lastExtractPct = 71;
      for (let offset = 0; offset < zipBytes.length; offset += UNZIP_CHUNK_BYTES) {
        if (isCancelled()) throw new Error('__CANCELLED__');
        const end = Math.min(zipBytes.length, offset + UNZIP_CHUNK_BYTES);
        const isLast = end >= zipBytes.length;
        unzipper.push(zipBytes.subarray(offset, end), isLast);
        if (streamError) throw streamError;

        // Drain queued file writes incrementally so memory stays bounded.
        if (pendingWrites.length >= 16 || isLast) {
          const batch = pendingWrites.splice(0, pendingWrites.length);
          await Promise.all(batch);
        }

        const pct = 71 + Math.round((end / Math.max(1, zipBytes.length)) * 21);
        if (pct > lastExtractPct || isLast) {
          lastExtractPct = pct;
          onProgress?.({ percent: Math.min(92, pct), stage: 'extracting' });
        }
        await yieldToUi();
      }
      if (pendingWrites.length > 0) {
        await Promise.all(pendingWrites.splice(0, pendingWrites.length));
      }
      if (extractedFileCount === 0) {
        throw new Error('Content pack archive contained no files.');
      }
      if (hasManifestEntry && typeof FileSystemLegacy.getInfoAsync === 'function') {
        const manifestCheck = await FileSystemLegacy.getInfoAsync(`${packDir}manifest.json`);
        if (!manifestCheck?.exists) {
          throw new Error('Content pack manifest missing after extraction.');
        }
      }

      // Remove temporary ZIP archive
      await FileSystemLegacy.deleteAsync(tempZipUri, { idempotent: true }).catch(() => {});
      if (isCancelled()) throw new Error('__CANCELLED__');

      // 3. Sync API JSON catalogs into AsyncStorage so lessons, stories, rhymes, badges work offline
      onProgress?.({ percent: 93, stage: 'syncing' });
      const syncTasks = [
        () => apiService.fetchCategories(),
        () => apiService.fetchLessons(),
        () => apiService.fetchStories(),
        () => apiService.fetchBadges(),
        () => apiService.fetchRhymes(),
        () => apiService.fetchStickers(),
        () => apiService.fetchAdventureLevels(),
        () => apiService.fetchColoringTemplates(),
      ];
      let doneSync = 0;
      let finishedInstall = false;
      // Bundled catalogs are already inside the app; cap setup wait at 2.2s so 94% never stalls
      await Promise.race([
        Promise.allSettled(
          syncTasks.map((fn) =>
            fn().finally(() => {
              if (finishedInstall || isCancelled()) return;
              doneSync += 1;
              const syncPct = 93 + Math.round((doneSync / syncTasks.length) * 6);
              onProgress?.({ percent: Math.min(99, syncPct), stage: 'syncing' });
            })
          )
        ),
        new Promise<void>((resolve) => setTimeout(resolve, 2200)),
      ]);
      finishedInstall = true;
      if (isCancelled()) throw new Error('__CANCELLED__');

      setLocalPackBaseUri(packDir, hasPackFile);
      initialized = true;
      initPromise = Promise.resolve(true);
      await Promise.all([
        AsyncStorage.setItem(PACK_VERSION_KEY, CONTENT_PACK_VERSION),
        AsyncStorage.setItem(PACK_DIR_KEY, packDir),
        AsyncStorage.removeItem(SETUP_SKIPPED_KEY),
      ]);
      await removeOldPacks(packDir);

      onProgress?.({ percent: 100, stage: 'done' });
      return { success: true };
    } catch (err: unknown) {
      await FileSystemLegacy.deleteAsync(tempZipUri, { idempotent: true }).catch(() => {});
      if (!wasAlreadyInstalled) {
        await FileSystemLegacy.deleteAsync(packDir, { idempotent: true }).catch(() => {});
      }
      if (isCancelled() || (err instanceof Error && err.message === '__CANCELLED__')) {
        return { success: false, cancelled: true, error: 'Cancelled' };
      }
      return { success: false, error: errorMessage(err, 'Download failed') };
    } finally {
      options?.signal?.removeEventListener?.('abort', onAbort);
    }
  },
};

