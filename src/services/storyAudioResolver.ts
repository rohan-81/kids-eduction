import { AppLanguage } from '../types';
import { safeGetApiBaseUrl, API_BASE_URL } from './apiConfig';
import { loadFileSystemLegacy } from './nativeModules';
import { getMediaBaseUrl, resolvePackFileUri } from '../utils/remoteAssets';

const ExpoFileSystem = loadFileSystemLegacy();

function sanitizeId(storyId: string): string {
  return storyId.replace(/[^a-zA-Z0-9_-]/g, '_');
}

/**
 * Relative media path for a pre-recorded story page audio track.
 * Custom Magic Stories (`magic-...`) have no pre-recorded audio and return null.
 */
export function getStoryAudioRelativePath(
  storyId: string | undefined,
  page: number | undefined,
  lang: AppLanguage
): string | null {
  if (!storyId || !page || page < 1) return null;
  const trimmed = storyId.trim();
  if (!trimmed || trimmed.startsWith('magic-')) return null;
  const safeId = sanitizeId(trimmed);
  const safeLang: AppLanguage = lang === 'hi' ? 'hi' : lang === 'en' ? 'en' : 'gu';
  return `stories/audio/${safeId}/page_${page}_${safeLang}.mp3`;
}

/**
 * Local file cache path on native devices for offline story playback.
 */
export function getStoryAudioCachePath(
  storyId: string | undefined,
  page: number | undefined,
  lang: AppLanguage
): string | null {
  const rel = getStoryAudioRelativePath(storyId, page, lang);
  if (!rel) return null;
  const baseDir = ExpoFileSystem?.documentDirectory || ExpoFileSystem?.cacheDirectory;
  if (!baseDir) return null;
  return `${baseDir}kidszone_audio/v2/${rel}`;
}

/**
 * Resolves an already-downloaded offline pack URI or local cache URI on native devices.
 */
export async function resolveExistingStoryAudioUri(
  storyId: string | undefined,
  page: number | undefined,
  lang: AppLanguage
): Promise<string | null> {
  const rel = getStoryAudioRelativePath(storyId, page, lang);
  if (!rel || typeof ExpoFileSystem?.getInfoAsync !== 'function') return null;

  const packUri = resolvePackFileUri(rel);
  if (packUri) {
    try {
      const pInfo = await ExpoFileSystem.getInfoAsync(packUri);
      if (pInfo?.exists && (pInfo.size ?? 0) > 1000) return packUri;
    } catch {}
  }

  const cachePath = getStoryAudioCachePath(storyId, page, lang);
  if (cachePath) {
    try {
      const cInfo = await ExpoFileSystem.getInfoAsync(cachePath);
      if (cInfo?.exists && (cInfo.size ?? 0) > 1000) return cachePath;
    } catch {}
  }

  return null;
}

/**
 * Builds ordered candidate URLs for a story scene MP3, mirroring RhymeAudioService.
 */
export function getStoryAudioCandidateUrls(
  storyId: string | undefined,
  page: number | undefined,
  lang: AppLanguage,
  customAudioUrl?: string
): string[] {
  const rel = getStoryAudioRelativePath(storyId, page, lang);
  const urls: string[] = [];

  const mediaBase =
    typeof getMediaBaseUrl === 'function'
      ? getMediaBaseUrl()
      : `${API_BASE_URL.replace(/\/api\/?$/, '')}/media`;
  const apiBase = safeGetApiBaseUrl();
  const directOriginMedia = `${apiBase.replace(/\/api\/?$/, '')}/media`;

  if (customAudioUrl) {
    if (customAudioUrl.startsWith('http://') || customAudioUrl.startsWith('https://')) {
      urls.push(customAudioUrl);
    } else if (customAudioUrl.startsWith('/media/')) {
      urls.push(`${mediaBase}${customAudioUrl.replace(/^\/media/, '')}`);
      if (directOriginMedia !== mediaBase) {
        urls.push(`${directOriginMedia}${customAudioUrl.replace(/^\/media/, '')}`);
      }
    } else if (customAudioUrl.startsWith('/')) {
      urls.push(`${apiBase.replace(/\/api\/?$/, '')}${customAudioUrl}`);
    }
  }

  if (rel) {
    const primary = `${mediaBase}/${rel}`;
    if (!urls.includes(primary)) urls.push(primary);

    if (directOriginMedia !== mediaBase) {
      const fallback = `${directOriginMedia}/${rel}`;
      if (!urls.includes(fallback)) urls.push(fallback);
    }
  }

  return urls;
}
