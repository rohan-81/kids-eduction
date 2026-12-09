import { Platform } from 'react-native';
import { RhymeItem } from '../data/rhymesData';
import { loadExpoAudio, loadFileSystemLegacy, type AudioPlayer, type AudioStatus, type AudioSubscription } from './nativeModules';
import { playbackFailed, startNativePlayback } from './nativePlayback';
import { safeGetApiBaseUrl, API_BASE_URL } from './apiConfig';
import { getMediaBaseUrl, resolvePackFileUri } from '../utils/remoteAssets';

const ExpoFileSystem = loadFileSystemLegacy();

function getRhymeCachePath(rhymeId: string): string | null {
  const baseDir = ExpoFileSystem?.documentDirectory || ExpoFileSystem?.cacheDirectory;
  if (!baseDir) return null;
  const safeId = rhymeId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${baseDir}kidszone_audio/rhymes/${safeId}.mp3`;
}

async function resolveExistingRhymeLocalUri(rhymeId: string): Promise<string | null> {
  if (typeof ExpoFileSystem?.getInfoAsync !== 'function') return null;
  const safeId = rhymeId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const packUri = resolvePackFileUri(`rhymes/audio/${safeId}.mp3`);
  if (packUri) {
    try {
      const pInfo = await ExpoFileSystem.getInfoAsync(packUri);
      if (pInfo?.exists && (pInfo.size ?? 0) > 1000) return packUri;
    } catch {}
  }
  const cachePath = getRhymeCachePath(rhymeId);
  if (cachePath) {
    try {
      const cInfo = await ExpoFileSystem.getInfoAsync(cachePath);
      if (cInfo?.exists && (cInfo.size ?? 0) > 1000) return cachePath;
    } catch {}
  }
  return null;
}

// Safely obtain native audio player factory if available (Expo SDK 53+ uses expo-audio)
const { createAudioPlayer: createAudioPlayerFn, setAudioModeAsync: setAudioModeAsyncFn } = loadExpoAudio();

export interface RhymePlaybackStatus {
  isPlaying: boolean;
  isLoading: boolean;
  isPaused: boolean;
  currentTime: number;
  duration: number;
  progress: number;
  currentLineIndex: number;
  didJustFinish: boolean;
  rhymeId?: string;
  error?: string;
}

/** Why play() did or did not start audio. See RhymeAudioService.play. */
export type RhymePlayOutcome = 'started' | 'superseded' | 'unavailable' | 'network-error' | 'muted';

export type RhymeStatusListener = (status: RhymePlaybackStatus) => void;

class RhymeAudioService {
  private currentWebAudio: HTMLAudioElement | null = null;
  private currentNativePlayer: AudioPlayer | null = null;
  private currentNativeSubscription: AudioSubscription | null = null;
  private activeRhyme: RhymeItem | null = null;
  private isPlayingState: boolean = false;
  private isPausedState: boolean = false;
  private currentTimeState: number = 0;
  private durationState: number = 0;
  private listeners = new Set<RhymeStatusListener>();
  private pollInterval: ReturnType<typeof setInterval> | null = null;
  private playRequestId: number = 0;
  private soundEnabled = true;
  private pendingStart: AbortController | null = null;
  private stallTimeout: ReturnType<typeof setTimeout> | null = null;
  private webResumeAttempt = 0;

  public setSoundEnabled(enabled: boolean): void {
    this.soundEnabled = enabled;
    if (!enabled) this.stop();
  }

  private reportPlaybackError(): void {
    this.stop(false);
    this.emitStatus({ error: 'playback-error' });
  }

  private watchBuffering(isBuffering: boolean): void {
    if (!isBuffering || !this.isPlayingState) {
      if (this.stallTimeout) clearTimeout(this.stallTimeout);
      this.stallTimeout = null;
      return;
    }
    if (!this.stallTimeout) {
      this.stallTimeout = setTimeout(() => this.reportPlaybackError(), 10000);
    }
  }

  public addListener(fn: RhymeStatusListener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emitStatus(override?: Partial<RhymePlaybackStatus>): void {
    const dur = this.durationState || 1;
    const progress = Math.min(1, Math.max(0, this.currentTimeState / dur));
    const lineCount = this.activeRhyme?.lines?.length || 1;

    let lineIdx = 0;
    if (this.activeRhyme?.cueTimestamps && this.activeRhyme.cueTimestamps.length > 0) {
      const cues = this.activeRhyme.cueTimestamps;
      for (let i = 0; i < cues.length; i++) {
        if (this.currentTimeState >= cues[i]) {
          lineIdx = i;
        } else {
          break;
        }
      }
      lineIdx = Math.min(lineCount - 1, lineIdx);
    } else {
      lineIdx = Math.min(lineCount - 1, Math.floor(progress * lineCount));
    }

    const status: RhymePlaybackStatus = {
      isPlaying: this.isPlayingState,
      isLoading: this.pendingStart !== null && !this.isPlayingState,
      isPaused: this.isPausedState,
      currentTime: this.currentTimeState,
      duration: this.durationState,
      progress,
      currentLineIndex: lineIdx,
      didJustFinish: false,
      rhymeId: this.activeRhyme?.id,
      ...override,
    };

    this.listeners.forEach((fn) => {
      try {
        fn(status);
      } catch {}
    });
  }

  /**
   * Resolves an ordered list of candidate audio URLs for a rhyme:
   * 1. Rhyme's custom audioUrl (mapped to media base if relative /media/)
   * 2. Configured media base URL (${getMediaBaseUrl()}/rhymes/audio/<id>.mp3)
   *    (Points directly to CloudFront/S3 CDN when EXPO_PUBLIC_MEDIA_URL is set)
   * 3. Direct Django API origin fallback if media base points to an external CDN
   */
  public getCandidateUrls(rhyme: RhymeItem): string[] {
    const urls: string[] = [];
    const mediaBase = typeof getMediaBaseUrl === 'function' ? getMediaBaseUrl() : `${API_BASE_URL.replace(/\/api\/?$/, '')}/media`;
    const apiBase = safeGetApiBaseUrl();
    const directOriginMedia = `${apiBase.replace(/\/api\/?$/, '')}/media`;

    if (rhyme.audioUrl) {
      if (rhyme.audioUrl.startsWith('http://') || rhyme.audioUrl.startsWith('https://')) {
        urls.push(rhyme.audioUrl);
      } else if (rhyme.audioUrl.startsWith('/media/')) {
        urls.push(`${mediaBase}${rhyme.audioUrl.replace(/^\/media/, '')}`);
        if (directOriginMedia !== mediaBase) {
          urls.push(`${directOriginMedia}${rhyme.audioUrl.replace(/^\/media/, '')}`);
        }
      } else if (rhyme.audioUrl.startsWith('/')) {
        urls.push(`${apiBase.replace(/\/api\/?$/, '')}${rhyme.audioUrl}`);
      }
    }

    // 1. Primary route via configured media base (CDN or backend)
    const primaryAudio = `${mediaBase}/rhymes/audio/${rhyme.id}.mp3`;
    if (!urls.includes(primaryAudio)) {
      urls.push(primaryAudio);
    }

    // 2. Direct backend media origin fallback if mediaBase was overridden to a CDN
    if (directOriginMedia !== mediaBase) {
      const fallbackBackend = `${directOriginMedia}/rhymes/audio/${rhyme.id}.mp3`;
      if (!urls.includes(fallbackBackend)) {
        urls.push(fallbackBackend);
      }
    }

    return urls;
  }

  /**
   * Plays the audio track for a nursery rhyme. Resolves true once audio has started.
   * Prefer play() when the caller needs to know *why* playback did not start.
   */
  public async playRhyme(rhyme: RhymeItem): Promise<boolean> {
    return (await this.play(rhyme)) === 'started';
  }

  /**
   * Plays a rhyme and reports the outcome:
   * - 'started'       audio is playing
   * - 'superseded'    a newer play/stop request replaced this one (not an error; show nothing)
   * - 'unavailable'   the server answered but has no track (404/403/410): genuinely not available
   * - 'network-error' offline, timed out, server error, or the player failed to load the stream
   */
  public async play(rhyme: RhymeItem): Promise<RhymePlayOutcome> {
    if (!this.soundEnabled) return 'muted';
    this.stop(false);
    const requestId = ++this.playRequestId;
    this.activeRhyme = rhyme;
    const start = new AbortController();
    this.pendingStart = start;
    this.emitStatus();
    try {
      return await this.startRhyme(rhyme, requestId, start);
    } finally {
      if (this.pendingStart === start) {
        this.pendingStart = null;
        this.emitStatus();
      }
    }
  }

  private async startRhyme(rhyme: RhymeItem, requestId: number, start: AbortController): Promise<RhymePlayOutcome> {
    const candidateUrls = this.getCandidateUrls(rhyme);
    if (candidateUrls.length === 0) {
      return 'unavailable';
    }
    // Any transport-level failure means "try again later", not "this song doesn't exist".
    let sawNetworkError = false;

    // Ensure native audio mode supports playback in silent/vibrate mode
    if (setAudioModeAsyncFn && Platform.OS !== 'web') {
      try {
        await setAudioModeAsyncFn({
          playsInSilentMode: true,
          allowsRecording: false,
        });
      } catch {}
    }

    if (this.playRequestId !== requestId) return 'superseded';

    // 1. Web Playback via HTMLAudioElement
    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.Audio !== 'undefined') {
      for (const url of candidateUrls) {
        if (this.playRequestId !== requestId) return 'superseded';
        let unsupportedMedia = false;
        try {
          const audio = new window.Audio(url);
          this.currentWebAudio = audio;
          audio.volume = 1.0;
          audio.onwaiting = () => {
            if (this.currentWebAudio === audio) this.watchBuffering(true);
          };
          audio.onplaying = () => {
            if (this.currentWebAudio === audio) this.watchBuffering(false);
          };

          audio.onloadedmetadata = () => {
            if (this.currentWebAudio === audio) {
              this.durationState = audio.duration || 0;
              this.emitStatus();
            }
          };

          audio.ontimeupdate = () => {
            if (this.currentWebAudio === audio) {
              this.currentTimeState = audio.currentTime || 0;
              if (audio.duration && !this.durationState) {
                this.durationState = audio.duration;
              }
              this.emitStatus();
            }
          };

          audio.onended = () => {
            if (this.currentWebAudio === audio) {
              this.isPlayingState = false;
              this.isPausedState = false;
              this.emitStatus({ didJustFinish: true, isPlaying: false });
              this.stop(false);
            }
          };

          audio.onerror = () => {
            if (this.currentWebAudio !== audio || this.playRequestId !== requestId) return;
            if (this.isPlayingState || this.isPausedState) {
              this.reportPlaybackError();
              return;
            }
            const code = audio.error?.code;
            // MEDIA_ERR_DECODE (3) or MEDIA_ERR_SRC_NOT_SUPPORTED (4) indicates unsupported/missing media, not network failure.
            if (code === 3 || code === 4) {
              unsupportedMedia = true;
            }
          };

          await new Promise<void>((resolve, reject) => {
            const finish = (error?: unknown) => {
              clearTimeout(timer);
              start.signal.removeEventListener('abort', cancel);
              if (error !== undefined) reject(error);
              else resolve();
            };
            const cancel = () => finish(new Error('Rhyme playback cancelled'));
            const timer = setTimeout(() => finish(new Error('Rhyme playback timed out')), 8000);
            start.signal.addEventListener('abort', cancel, { once: true });
            try { void Promise.resolve(audio.play()).then(() => finish(), (error) => finish(error ?? new Error('Rhyme playback failed'))); }
            catch (error) { finish(error); }
          });
          if (this.playRequestId !== requestId) {
            try { audio.pause(); } catch {}
            return 'superseded';
          }
          this.isPlayingState = true;
          this.isPausedState = false;
          this.emitStatus();
          return 'started';
        } catch {
          if (this.playRequestId !== requestId) return 'superseded';
          if (!unsupportedMedia) {
            sawNetworkError = true;
          }
          if (this.currentWebAudio) {
            try {
              this.currentWebAudio.pause();
              this.currentWebAudio.src = '';
            } catch {}
            this.currentWebAudio = null;
          }
          continue;
        }
      }
      return sawNetworkError ? 'network-error' : 'unavailable';
    }

    // 2. Native Playback via expo-audio
    if (createAudioPlayerFn) {
      // Check permanently unpacked pack or local cache first for instant offline playback
      const cachePath = getRhymeCachePath(rhyme.id);
      const localRhymeUri = await resolveExistingRhymeLocalUri(rhyme.id);
      if (this.playRequestId !== requestId) return 'superseded';
      if (localRhymeUri) {
        let cachedPlayer: AudioPlayer | null = null;
        try {
          cachedPlayer = createAudioPlayerFn({ uri: localRhymeUri });
          if (cachedPlayer) {
            this.currentNativePlayer = cachedPlayer;
            try { cachedPlayer.volume = 1.0; } catch {}
            if (typeof cachedPlayer.addListener === 'function') {
              this.currentNativeSubscription = cachedPlayer.addListener('playbackStatusUpdate', (status: AudioStatus) => {
                if (this.currentNativePlayer !== cachedPlayer || this.playRequestId !== requestId) return;
                if (playbackFailed(status)) {
                  if (this.isPlayingState || this.isPausedState) this.reportPlaybackError();
                  return;
                }
                this.watchBuffering(status.isBuffering);
                if (status?.duration) this.durationState = status.duration;
                if (status?.currentTime !== undefined) this.currentTimeState = status.currentTime;
                if (status?.didJustFinish) {
                  this.isPlayingState = false;
                  this.isPausedState = false;
                  this.emitStatus({ didJustFinish: true, isPlaying: false });
                  this.stop(false);
                  return;
                }
                this.emitStatus();
              });
            }
            if (!await startNativePlayback(cachedPlayer, start.signal)) {
              if (this.playRequestId !== requestId) return 'superseded';
              throw new Error('Cached rhyme did not start');
            }
            if (this.playRequestId !== requestId) return 'superseded';
            this.isPlayingState = true;
            this.isPausedState = false;
            this.emitStatus();
            return 'started';
          }
        } catch {
          if (this.playRequestId !== requestId) return 'superseded';
          try { this.currentNativeSubscription?.remove(); } catch {}
          this.currentNativeSubscription = null;
          if (cachedPlayer) {
            try { cachedPlayer.pause(); } catch {}
            try { cachedPlayer.remove(); } catch {}
            if (this.currentNativePlayer === cachedPlayer) this.currentNativePlayer = null;
          }
        }
      }

      for (const url of candidateUrls) {
        if (this.playRequestId !== requestId) return 'superseded';

        // Remote URL availability pre-check (detect 404/offline fast before loading on native)
        if (url.startsWith('http://') || url.startsWith('https://')) {
          const controller = new AbortController();
          const cancelProbe = () => controller.abort();
          start.signal.addEventListener('abort', cancelProbe, { once: true });
          const timeoutId = setTimeout(() => controller.abort(), 4000);
          try {
            const probe = await fetch(url, { method: 'HEAD', signal: controller.signal });
            if (!probe.ok && probe.status !== 405) {
              // 404 (missing) or 5xx (backend trouble): skip to next candidate URL (e.g. CDN fallback)
              if (probe.status >= 500) sawNetworkError = true;
              continue;
            }
          } catch {
            // Network failure or timeout: try next candidate URL
            sawNetworkError = true;
            continue;
          } finally {
            clearTimeout(timeoutId);
            start.signal.removeEventListener('abort', cancelProbe);
          }
        }

        if (this.playRequestId !== requestId) return 'superseded';

        let player: AudioPlayer | null = null;
        try {
          player = createAudioPlayerFn({ uri: url });
          if (!player) {
            sawNetworkError = true;
            continue;
          }

          this.currentNativePlayer = player;
          try { player.volume = 1.0; } catch {}

          if (typeof player.addListener === 'function') {
            this.currentNativeSubscription = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
              if (this.currentNativePlayer !== player || this.playRequestId !== requestId) return;
              if (playbackFailed(status)) {
                if (this.isPlayingState || this.isPausedState) this.reportPlaybackError();
                return;
              }
              this.watchBuffering(status.isBuffering);
              if (status?.duration) {
                // expo-audio reports duration in seconds
                this.durationState = status.duration;
              }
              if (status?.currentTime !== undefined) {
                // expo-audio reports currentTime in seconds
                this.currentTimeState = status.currentTime;
              }
              if (status?.didJustFinish) {
                this.isPlayingState = false;
                this.isPausedState = false;
                this.emitStatus({ didJustFinish: true, isPlaying: false });
                this.stop(false);
                return;
              }
              this.emitStatus();
            });
          }

          if (!await startNativePlayback(player, start.signal)) {
            if (this.playRequestId !== requestId) return 'superseded';
            throw new Error('Rhyme did not start');
          }
          if (this.playRequestId !== requestId) return 'superseded';
          this.isPlayingState = true;
          this.isPausedState = false;
          this.emitStatus();
          // Cache track locally in background so future plays are instant & offline
          if (cachePath && typeof ExpoFileSystem?.downloadAsync === 'function' && (url.startsWith('http://') || url.startsWith('https://'))) {
            const dir = cachePath.slice(0, cachePath.lastIndexOf('/') + 1);
            ExpoFileSystem.makeDirectoryAsync(dir, { intermediates: true })
              .catch(() => {})
              .then(() => ExpoFileSystem.downloadAsync(url, cachePath))
              .catch(() => {});
          }
          return 'started';
        } catch {
          if (this.playRequestId !== requestId) return 'superseded';
          try { this.currentNativeSubscription?.remove(); } catch {}
          this.currentNativeSubscription = null;
          if (player) {
            try { player.pause(); } catch {}
            try { player.remove(); } catch {}
          }
          if (this.currentNativePlayer === player) this.currentNativePlayer = null;
          sawNetworkError = true;
          continue;
        }
      }
    }

    return sawNetworkError ? 'network-error' : 'unavailable';
  }

  public pause(): void {
    this.webResumeAttempt++;
    if (!this.isPlayingState) {
      this.stop();
      return;
    }
    this.watchBuffering(false);
    if (this.currentWebAudio) {
      try {
        this.currentWebAudio.pause();
      } catch {}
    }
    if (this.currentNativePlayer) {
      try {
        this.currentNativePlayer.pause();
      } catch {}
    }
    this.isPlayingState = false;
    this.isPausedState = true;
    this.emitStatus();
  }

  public resume(): void {
    if (!this.soundEnabled || !this.isPausedState) return;
    if (this.currentWebAudio) {
      try {
        const audio = this.currentWebAudio;
        const attempt = ++this.webResumeAttempt;
        this.isPlayingState = true;
        this.isPausedState = false;
        this.emitStatus();
        // Report a rejected resume so the screen can offer a fresh retry.
        audio.play().catch(() => {
          if (this.currentWebAudio !== audio || this.webResumeAttempt !== attempt) return;
          this.reportPlaybackError();
        });
        return;
      } catch {}
    }
    if (this.currentNativePlayer) {
      try {
        this.currentNativePlayer.play();
        this.isPlayingState = true;
        this.isPausedState = false;
        this.emitStatus();
        return;
      } catch {}
    }
    if (this.activeRhyme) {
      this.playRhyme(this.activeRhyme);
    }
  }

  public seek(seconds: number): void {
    const target = Math.max(0, seconds);
    this.currentTimeState = target;

    if (this.currentWebAudio) {
      try {
        this.currentWebAudio.currentTime = target;
      } catch {}
    }

    if (this.currentNativePlayer) {
      try {
        if (typeof this.currentNativePlayer.seekTo === 'function') {
          // expo-audio seekTo takes seconds
          Promise.resolve(this.currentNativePlayer.seekTo(target)).catch(() => {});
        }
      } catch {}
    }

    this.emitStatus();
  }

  public seekToLine(index: number): void {
    if (!this.activeRhyme || (!this.isPlayingState && !this.isPausedState)) return;
    const seconds = this.activeRhyme.cueTimestamps?.[index]
      ?? this.durationState * index / Math.max(1, this.activeRhyme.lines.length);
    this.seek(seconds);
  }

  public stop(emitResetStatus: boolean = true): void {
    this.playRequestId++;
    this.webResumeAttempt++;
    this.watchBuffering(false);
    this.pendingStart?.abort();
    this.pendingStart = null;
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }

    if (this.currentWebAudio) {
      try {
        this.currentWebAudio.pause();
        this.currentWebAudio.currentTime = 0;
        this.currentWebAudio.src = '';
      } catch {}
      this.currentWebAudio = null;
    }

    if (this.currentNativeSubscription) {
      try {
        if (typeof this.currentNativeSubscription.remove === 'function') {
          this.currentNativeSubscription.remove();
        }
      } catch {}
      this.currentNativeSubscription = null;
    }

    if (this.currentNativePlayer) {
      try {
        if (typeof this.currentNativePlayer.pause === 'function') {
          this.currentNativePlayer.pause();
        }
        if (typeof this.currentNativePlayer.remove === 'function') {
          this.currentNativePlayer.remove();
        }
      } catch {}
      this.currentNativePlayer = null;
    }

    this.isPlayingState = false;
    this.isPausedState = false;
    this.currentTimeState = 0;
    this.durationState = 0;
    if (emitResetStatus) {
      this.emitStatus();
    }
  }

  public isPlaying(): boolean {
    return this.isPlayingState;
  }

  public isPaused(): boolean {
    return this.isPausedState;
  }

  public getActiveRhyme(): RhymeItem | null {
    return this.activeRhyme;
  }
}

export const rhymeAudioService = new RhymeAudioService();
