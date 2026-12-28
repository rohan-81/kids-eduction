import { safeGetApiBaseUrl } from './apiConfig';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { getMediaBaseUrl, setLocalPackBaseUri, getLocalPackBaseUri } from '../utils/remoteAssets';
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
let activeInstall: Promise<void> | null = null;
let activeDownloadTask: { pauseAsync?: () => Promise<unknown>; cancelAsync?: () => Promise<unknown> } | null = null;

const UNZIP_CHUNK_BYTES = 65_536; // 64 KB per tick so Hermes/RN UI thread stays responsive
const UNZIP_UI_BUDGET_MS = 10;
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
  /** Automatic transient-retry metadata (e.g. cold-starting Render backend). */
  retryAttempt?: number;
  maxRetries?: number;
  statusHint?: 'waking_server' | 'retrying';
}

const DOWNLOAD_TIMEOUT_MS = 22_000;
const FIRST_BYTE_TIMEOUT_MS = 45_000;
const TRANSIENT_BACKOFF_MS = [1200, 2800] as const;

function isTransientDownloadError(err: unknown): boolean {
  const msg = errorMessage(err, '').toLowerCase();
  if (!msg) return true;
  if (/http\s*404|http\s*401|http\s*403|http\s*400|__cancelled__|corrupt|invalid zip/.test(msg)) {
    return false;
  }
  return /network|timeout|timed out|abort|econn|enotfound|fetch|502|503|504|500|429|socket|reset|offline|status\s*5\d\d/.test(msg) || !/http\s*4\d\d/.test(msg);
}

const sleepWithCancel = (ms: number, isCancelled: () => boolean) =>
  new Promise<void>((resolve, reject) => {
    if (ms <= 0) {
      if (isCancelled()) reject(new Error('__CANCELLED__'));
      else resolve();
      return;
    }
    const timer = setTimeout(() => {
      if (isCancelled()) reject(new Error('__CANCELLED__'));
      else resolve();
    }, ms);
    const pollCancel = setInterval(() => {
      if (isCancelled()) {
        clearTimeout(timer);
        clearInterval(pollCancel);
        reject(new Error('__CANCELLED__'));
      }
    }, 100);
    setTimeout(() => clearInterval(pollCancel), ms + 25);
  });

/** Size of the compressed content pack zip (~19.65 MB), used when the server does not send a length. */
export const FALLBACK_PACK_BYTES = 19_650_000;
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
    await AsyncStorage.setItem(SETUP_SKIPPED_KEY, '1');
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
    options?: { signal?: AbortSignal; retryDelaysMs?: readonly number[]; requestTimeoutMs?: number }
  ): Promise<{ success: boolean; cancelled?: boolean; error?: string }> {
    if (Platform.OS === 'web') {
      onProgress?.({ percent: 100, stage: 'done' });
      return { success: true };
    }

    const packDir = getPackBaseDirUri();
    if (!packDir || !FileSystemLegacy) {
      return { success: false, error: 'Device storage unavailable.' };
    }

    const previousInstall = activeInstall;
    if (previousInstall) this.cancelInstall();
    const myToken = ++activeInstallToken;
    let finishInstall!: () => void;
    const install = new Promise<void>((resolve) => { finishInstall = resolve; });
    activeInstall = install;
    const isCancelled = () => myToken !== activeInstallToken || Boolean(options?.signal?.aborted);
    const onAbort = () => {
      if (myToken === activeInstallToken) this.cancelInstall();
    };
    options?.signal?.addEventListener?.('abort', onAbort, { once: true });

    const packName = `content_pack_${CONTENT_PACK_VERSION}.zip`;
    const mediaUrl = `${getMediaBaseUrl()}/${packName}`;
    const backendMedia = safeGetApiBaseUrl().replace(/\/+$/, '').replace(/\/api$/, '') + '/media';
    const candidateUrls = [...new Set([mediaUrl, `${backendMedia}/${packName}`])];
    const tempZipUri = `${(FileSystemLegacy.cacheDirectory || packDir)}kidszone_pack_${myToken}_tmp.zip`;
    let archiveSize = FALLBACK_PACK_BYTES;

    let wasAlreadyInstalled = false;
    try {
      if (previousInstall) await previousInstall;
      if (isCancelled()) return { success: false, cancelled: true, error: 'Cancelled' };
      try {
        const [prevVer, prevDir] = await Promise.all([
          AsyncStorage.getItem(PACK_VERSION_KEY),
          AsyncStorage.getItem(PACK_DIR_KEY),
        ]);
        wasAlreadyInstalled = prevVer === CONTENT_PACK_VERSION && prevDir === packDir;
      } catch {}
      if (!wasAlreadyInstalled) {
        // Clean any leftover partial files from a previous failed/cancelled attempt before retrying.
        await FileSystemLegacy.deleteAsync(packDir, { idempotent: true }).catch(() => {});
      }
      await FileSystemLegacy.makeDirectoryAsync(packDir, { intermediates: true }).catch(() => {});

      // 1. Download single ZIP archive with bounded request timeout and backoff retries for transient/cold-start failures
      const retryDelays = options?.retryDelaysMs ?? TRANSIENT_BACKOFF_MS;
      const timeoutMs = options?.requestTimeoutMs ?? DOWNLOAD_TIMEOUT_MS;
      const firstByteTimeoutMs = options?.requestTimeoutMs ?? FIRST_BYTE_TIMEOUT_MS;
      let downloaded = false;
      let lastErr: Error | null = null;
      const maxAttempts = 1 + retryDelays.length;

      for (let attempt = 0; attempt < maxAttempts && !downloaded; attempt++) {
        if (attempt > 0) {
          const delayMs = retryDelays[attempt - 1] ?? 1200;
          onProgress?.({
            percent: 1,
            stage: 'downloading',
            bytesWritten: 0,
            bytesTotal: FALLBACK_PACK_BYTES,
            retryAttempt: attempt,
            maxRetries: retryDelays.length,
            statusHint: attempt === 1 ? 'waking_server' : 'retrying',
          });
          await sleepWithCancel(delayMs, isCancelled);
        }

        let attemptTransient = false;
        for (const zipUrl of candidateUrls) {
          if (isCancelled()) throw new Error('__CANCELLED__');
          onProgress?.({
            percent: attempt > 0 ? 1 : 0,
            stage: 'downloading',
            bytesWritten: 0,
            bytesTotal: FALLBACK_PACK_BYTES,
            retryAttempt: attempt > 0 ? attempt : undefined,
            maxRetries: attempt > 0 ? retryDelays.length : undefined,
          });
          let lastReportedBytes = 0;
          let receivedBytes = 0;
          let knownTotal = 0;
          let acceptsProgress = true;
          const modernDownload = typeof FileClass?.downloadFileAsync === 'function';
          let attemptTimer: ReturnType<typeof setTimeout> | null = null;
          let onTimeout: (() => void) | undefined;
          const armTimeout = (delay: number) => {
            if (attemptTimer) clearTimeout(attemptTimer);
            attemptTimer = setTimeout(() => onTimeout?.(), delay);
          };
          const reportBytes = (written: number, total: number) => {
            if (!acceptsProgress || isCancelled()) return;
            if (written > receivedBytes) {
              receivedBytes = written;
              armTimeout(timeoutMs);
            }
            if (total > 0) knownTotal = total;
            if (written <= lastReportedBytes || (written !== knownTotal && written - lastReportedBytes < 250_000)) return;
            lastReportedBytes = written;
            const bytesTotal = knownTotal > 0 ? knownTotal : FALLBACK_PACK_BYTES;
            onProgress?.({
              percent: downloadPercent(written, bytesTotal),
              stage: 'downloading',
              bytesWritten: Math.min(written, bytesTotal),
              bytesTotal,
            });
          };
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
            let usedModern = false;
            if (modernDownload && FileClass) {
              const controller = new AbortController();
              activeDownloadTask = { cancelAsync: async () => controller.abort() };
              onTimeout = () => controller.abort();
              armTimeout(firstByteTimeoutMs);
              try {
                const file = await FileClass.downloadFileAsync(zipUrl, new FileClass(tempZipUri), {
                  idempotent: true,
                  signal: controller.signal,
                  onProgress: ({ bytesWritten, totalBytes }) => reportBytes(bytesWritten, totalBytes),
                });
                archiveSize = file.size || FALLBACK_PACK_BYTES;
                usedModern = true;
              } catch (modernErr: unknown) {
                if (isCancelled() || typeof FileSystemLegacy.createDownloadResumable !== 'function') {
                  throw modernErr;
                }
                if (attemptTimer) clearTimeout(attemptTimer);
                await FileSystemLegacy.deleteAsync(tempZipUri, { idempotent: true }).catch(() => {});
              }
            }
            if (!usedModern && typeof FileSystemLegacy.createDownloadResumable === 'function') {
              const task = FileSystemLegacy.createDownloadResumable(
                zipUrl,
                tempZipUri,
                {},
                (dp: { totalBytesWritten: number; totalBytesExpectedToWrite: number }) => {
                  reportBytes(dp.totalBytesWritten, dp.totalBytesExpectedToWrite);
                }
              );
              activeDownloadTask = task;
              const result = await Promise.race([
                task.downloadAsync(),
                new Promise<never>((_, reject) => {
                  onTimeout = () => {
                    void task.cancelAsync?.().catch(() => {});
                    reject(new Error('Request timed out while waiting for server'));
                  };
                  armTimeout(receivedBytes > 0 ? timeoutMs : firstByteTimeoutMs);
                }),
              ]);
              if (!result || (result.status && result.status >= 400)) {
                throw new Error(`HTTP ${result?.status || 500}`);
              }
            } else if (!usedModern) {
              const res = await Promise.race([
                FileSystemLegacy.downloadAsync(zipUrl, tempZipUri),
                new Promise<never>((_, reject) => {
                  onTimeout = () => reject(new Error('Request timed out'));
                  armTimeout(receivedBytes > 0 ? timeoutMs : firstByteTimeoutMs);
                }),
              ]);
              if (isCancelled()) throw new Error('__CANCELLED__');
              if (res?.status && res.status >= 400) {
                throw new Error(`HTTP ${res.status}`);
              }
            }
            if (isCancelled()) throw new Error('__CANCELLED__');
            if (!usedModern) {
              const info = await FileSystemLegacy.getInfoAsync(tempZipUri).catch(() => null);
              archiveSize = (info?.exists ? info.size : 0) || knownTotal || FALLBACK_PACK_BYTES;
            }
            downloaded = true;
            break;
          } catch (err: unknown) {
            if (isCancelled()) throw new Error('__CANCELLED__');
            lastErr = err instanceof Error ? err : new Error((err as { message?: string })?.message || 'Download failed');
            if (isTransientDownloadError(lastErr)) {
              attemptTransient = true;
            }
            await FileSystemLegacy.deleteAsync(tempZipUri, { idempotent: true }).catch(() => {});
          } finally {
            acceptsProgress = false;
            if (attemptTimer) clearTimeout(attemptTimer);
            if (poll) clearInterval(poll);
            if (!isCancelled()) activeDownloadTask = null;
          }
        }
        if (downloaded || !attemptTransient) {
          break;
        }
      }
      if (!downloaded) {
        throw lastErr || new Error('Download failed');
      }
      if (isCancelled()) throw new Error('__CANCELLED__');

      // 2. Verify ZIP archive integrity before extracting into app storage.
      const reportInstalledBytes = (percent: number, stage: DownloadPackProgress['stage']) =>
        onProgress?.({ percent, stage, bytesWritten: archiveSize, bytesTotal: archiveSize });
      reportInstalledBytes(71, 'extracting');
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
      if (zipBytes.byteLength < 22 || zipBytes[0] !== 0x50 || zipBytes[1] !== 0x4b) {
        throw new Error('Corrupted download: invalid content pack ZIP archive.');
      }
      archiveSize = zipBytes.byteLength;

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
          // Awaited so a failed write fails the install instead of marking a broken pack as ready.
          await new FileClass(targetUri).write(data);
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
      let manifestValid = false;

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
            const combined = chunks.length === 1 ? chunks[0] : new Uint8Array(totalLen);
            if (chunks.length > 1) {
              let pos = 0;
              for (const chunk of chunks) {
                combined.set(chunk, pos);
                pos += chunk.length;
              }
            }
            if (file.name === 'manifest.json') {
              try {
                const decoded = new TextDecoder().decode(combined);
                const parsed = JSON.parse(decoded);
                if (parsed && typeof parsed === 'object') manifestValid = true;
              } catch {
                streamError ??= new Error('Corrupted content pack manifest.');
                return;
              }
            }
            extractedFileCount += 1;
            pendingWrites.push(writeFileEntry(file.name, combined).catch((err: unknown) => {
              streamError ??= err instanceof Error ? err : new Error(errorMessage(err, 'Could not save pack file'));
            }));
          }
        };
        file.start();
      };

      let lastExtractPct = 71;
      let lastUiYieldAt = Date.now();
      try {
        for (let offset = 0; offset < zipBytes.length; offset += UNZIP_CHUNK_BYTES) {
          if (isCancelled()) throw new Error('__CANCELLED__');
          const end = Math.min(zipBytes.length, offset + UNZIP_CHUNK_BYTES);
          const isLast = end >= zipBytes.length;
          unzipper.push(zipBytes.subarray(offset, end), isLast);

          // Drain queued file writes incrementally so memory stays bounded.
          if (pendingWrites.length >= 8 || isLast) {
            await Promise.all(pendingWrites.splice(0, pendingWrites.length));
            await yieldToUi();
            lastUiYieldAt = Date.now();
          }
          if (streamError) throw streamError;

          const pct = 71 + Math.round((end / Math.max(1, zipBytes.length)) * 21);
          if (pct > lastExtractPct || isLast) {
            lastExtractPct = pct;
            reportInstalledBytes(Math.min(92, pct), 'extracting');
          }
          if (Date.now() - lastUiYieldAt >= UNZIP_UI_BUDGET_MS) {
            await yieldToUi();
            lastUiYieldAt = Date.now();
          }
        }
      } finally {
        // Let writes settle before cleanup so cancelled attempts cannot leave files in a fresh install.
        await Promise.all(pendingWrites);
      }
      if (streamError) throw streamError;
      if (extractedFileCount === 0) {
        throw new Error('Content pack archive contained no files.');
      }
      if (hasManifestEntry && !manifestValid) {
        throw new Error('Content pack manifest validation failed.');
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

      // Bundled catalogs can be used immediately. Refresh server catalogs after setup is ready.
      reportInstalledBytes(93, 'syncing');
      const { apiService } = await import('./apiService');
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
      await Promise.all([
        AsyncStorage.setItem(PACK_VERSION_KEY, CONTENT_PACK_VERSION),
        AsyncStorage.setItem(PACK_DIR_KEY, packDir),
        AsyncStorage.removeItem(SETUP_SKIPPED_KEY),
      ]);
      setLocalPackBaseUri(packDir, hasPackFile);
      initialized = true;
      initPromise = Promise.resolve(true);
      reportInstalledBytes(100, 'done');
      void removeOldPacks(packDir);
      void Promise.allSettled(syncTasks.map(async (fn) => fn()));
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
      if (activeInstall === install) activeInstall = null;
      finishInstall();
    }
  },
};

