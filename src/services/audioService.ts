import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppLanguage } from '../types';
import { safeGetApiBaseUrl } from './apiConfig';
import { loadExpoAudio, loadFileSystemLegacy, type AudioPlayer, type AudioSource, type AudioStatus } from './nativeModules';
import { PROMPT_AUDIO_MAP, WEB_PROMPT_AUDIO_MAP } from './promptAudioMap';
import { synthesizeLocalWebSpeech } from './localWebSpeech';
import {
  getStoryAudioCandidateUrls,
  getStoryAudioCachePath,
  resolveExistingStoryAudioUri,
  StoryAudioTrack,
} from './storyAudioResolver';
import { GUJARATI_NUMBERS, HINDI_NUMBERS } from '../utils/languageData';
import { formatChildName } from '../utils/nameTransliterator';
import { unrefTimer } from '../utils/runtime';

export type VoiceGender = 'male' | 'female' | 'child';

export const celebrationPhrases: Record<AppLanguage, string[]> = {
  gu: ['શાબાશ! ખૂબ સરસ!', 'અરે વાહ! તમે કરી બતાવ્યું!', 'અદ્ભુત! તમે સુપર સ્ટાર છો!'],
  hi: ['शाबाश! बहुत बढ़िया!', 'अरे वाह! कमाल कर दिया!', 'अद्भुत! आप सुपर स्टार हैं!'],
  en: ['Awesome! Great job!', 'Hooray! You did it!', 'Super star! Fantastic work!'],
};

const VOICE_GENDER_KEY = '@kidszone_voice_gender';
const VOICE_RATE_KEY = '@kidszone_voice_rate';
const VOICE_PITCH_KEY = '@kidszone_voice_pitch';
let currentVoiceGender: VoiceGender = 'female';
let currentVoiceRate: number = 1.0; // Balanced, clear default speed for young children (Settings allows 0.8x-1.18x)
let currentVoicePitch: number = 1.20; // Default to lively, elevated cheerful pitch

// Pre-initialize voice gender, rate, and pitch from storage (default female)
AsyncStorage.getItem(VOICE_GENDER_KEY)
  .then((val) => {
    if (val === 'male' || val === 'female' || val === 'child') {
      currentVoiceGender = val;
    }
  })
  .catch(() => {});

AsyncStorage.getItem(VOICE_RATE_KEY)
  .then((val) => {
    if (val) {
      const parsed = parseFloat(val);
      if (!isNaN(parsed) && parsed >= 0.8 && parsed <= 1.5) {
        currentVoiceRate = parsed;
      }
    }
  })
  .catch(() => {});

AsyncStorage.getItem(VOICE_PITCH_KEY)
  .then((val) => {
    if (val) {
      const parsed = parseFloat(val);
      if (!isNaN(parsed) && parsed >= 0.8 && parsed <= 1.6) {
        currentVoicePitch = parsed;
      }
    }
  })
  .catch(() => {});

let activeUtterance: SpeechSynthesisUtterance | null = null;
let activeWebAudio: HTMLAudioElement | null = null;
let activeLocalSpeech: { paused: boolean; controller: AbortController; url?: string; play?: () => void } | null = null;
let activeWebAudioList: HTMLAudioElement[] = [];
let activeSentenceTimeout: ReturnType<typeof setTimeout> | null = null;
let activeNarrationPauseHandler: (() => void) | null = null;
let activeNarrationResumeHandler: (() => void) | null = null;
let globalSoundEnabled: boolean = true;
/** Temporary slow-down for one screen (e.g. slow shlok listening). Never saved; the parent's voice speed stays as set. */
let speechRateScale = 1;

// ---------------------------------------------------------------------------------------------
// The server's Google Cloud TTS endpoint (audio.mp3) answers 503 while it is switched off on the server
// (GOOGLE_CLOUD_TTS_ENABLED). The web player only sees a generic media error, so the first
// failure is checked once with fetch; after a 503 the browser voice is used straight away
// instead of waiting for another error on every sentence. A reload checks the server again.
// ---------------------------------------------------------------------------------------------
/**
 * Clevo Kids uses device voices, bundled recordings, and local web synthesis.
 * No lesson or story text is sent to a remote speech service.
 */
export const SERVER_VOICE_ENABLED = false;

let cloudTtsOff = false;
let cloudTtsProbe: Promise<void> | null = null;

function isCloudTtsOff(): boolean {
  return !SERVER_VOICE_ENABLED || cloudTtsOff;
}

export function noteCloudTtsFailure(url: string): void {
  if (cloudTtsOff || cloudTtsProbe || typeof fetch !== 'function') return;
  cloudTtsProbe = fetch(url)
    .then((res) => {
      if (res.status === 503) cloudTtsOff = true;
    })
    .catch(() => {})
    .finally(() => {
      cloudTtsProbe = null;
    });
}

/** Test hook: waits for a running 503 check and optionally resets the state. */
export async function __cloudTtsStateForTests(reset = false): Promise<boolean> {
  if (cloudTtsProbe) await cloudTtsProbe;
  const off = cloudTtsOff;
  if (reset) cloudTtsOff = false;
  return off;
}

// ---------------------------------------------------------------------------------------------
// Child-name privacy for remote TTS (audit P1-6, COPPA / GDPR-K).
// Text sent to the backend TTS proxy must never contain the child's
// (or parent's) name. Names are registered by AppContext; every remote URL builder passes its
// text through maskPrivateNames(). On-device speech and bundled audio are unaffected.
// ---------------------------------------------------------------------------------------------
const NAME_PLACEHOLDER: Record<AppLanguage, string> = {
  en: 'little friend',
  gu: 'નાના દોસ્ત',
  hi: 'छोटे दोस्त',
};
let privateNameVariants: string[] = [];

const escapeRegExp = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Registers names that must be masked before any text leaves the device for remote TTS. */
export function setPrivateNames(names: Array<string | null | undefined>): void {
  const variants = new Set<string>();
  for (const raw of names) {
    const base = String(raw || '').trim();
    if (base.length < 2) continue;
    const forms = [base, ...(['en', 'gu', 'hi'] as AppLanguage[]).map((l) => formatChildName(base, l))];
    for (const form of forms) {
      const f = String(form || '').trim();
      if (f.length < 2) continue;
      variants.add(f);
      f.split(/\s+/).filter((w) => w.length >= 2).forEach((w) => variants.add(w));
    }
  }
  // Longest first so "Aarav Patel" is replaced before "Aarav".
  privateNameVariants = Array.from(variants).sort((a, b) => b.length - a.length);
}

/** Replaces registered names with a neutral, language-appropriate placeholder. */
export function maskPrivateNames(text: string, lang: AppLanguage = 'en'): string {
  if (!text || privateNameVariants.length === 0) return text;
  let out = text;
  const placeholder = NAME_PLACEHOLDER[lang] || NAME_PLACEHOLDER.en;
  for (const name of privateNameVariants) {
    const isLatin = /^[\x00-\x7F]+$/.test(name);
    const pattern = isLatin
      ? new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(name)}(?![A-Za-z0-9])`, 'gi')
      : new RegExp(escapeRegExp(name), 'g');
    out = out.replace(pattern, placeholder);
  }
  return out;
}

function buildTtsUrl(text: string, lang: AppLanguage): string {
  const voice = currentVoiceGender === 'male' ? 'male' : 'female';
  return `${safeGetApiBaseUrl()}/tts/audio.mp3?lang=${lang}&voice=${voice}&text=${encodeURIComponent(maskPrivateNames(text, lang))}`;
}

/** Hot-path diagnostics are dev-only; `__DEV__` is undefined under Jest/Node, hence the guard. */
const IS_DEV = typeof __DEV__ !== 'undefined' && !!__DEV__;

let activeNativeAudio: AudioPlayer | null = null;
let activeNativePaused = false;
/**
 * Completion callback of the playback that owns activeNativeAudio. Interrupting or stopping
 * that playback must still run it, otherwise callers awaiting `onDone` hang forever (P2-5).
 */
let activeNativeFinish: (() => void) | null = null;

/** Stops and releases the current native player, then completes its pending request. */
function releaseActiveNativeAudio(): void {
  const finish = activeNativeFinish;
  activeNativeFinish = null;
  activeNativePaused = false;
  if (activeNativeAudio) {
    try {
      if (typeof activeNativeAudio.pause === 'function') activeNativeAudio.pause();
      if (typeof activeNativeAudio.remove === 'function') activeNativeAudio.remove();
    } catch {}
    activeNativeAudio = null;
  }
  if (finish) {
    try {
      finish();
    } catch {}
  }
}
let cachedWebVoices: SpeechSynthesisVoice[] = [];
const voiceCache = new Map<string, SpeechSynthesisVoice>();
const isPreferredIndicWebVoice = (voice: SpeechSynthesisVoice, lang: 'gu' | 'hi') =>
  voice.lang.toLowerCase().split(/[-_]/)[0] === lang &&
  !/desktop|kalpana|espeak|compact/i.test(voice.name);
let cachedNativeVoices: Speech.Voice[] = [];
let isNativeVoicesLoaded = false;
let nativeVoicesInFlightPromise: Promise<Speech.Voice[]> | null = null;
let currentSpeechRequestId = 0;

export interface WordBoundaryEvent {
  charIndex: number;
  charLength?: number;
  word?: string;
  wordIndex?: number;
  progress?: number;
  sessionId?: number;
}

export type WordBoundaryListener = (data: WordBoundaryEvent) => void;
export type SpeechEndListener = () => void;
export type SpeechStartListener = () => void;
export type SpeechLoadingListener = (loading: boolean) => void;
export type SpeechFailure = 'missing-device-voice' | 'local-voice-error';

const wordBoundaryListeners = new Set<WordBoundaryListener>();
const speechEndListeners = new Set<SpeechEndListener>();
const speechStartListeners = new Set<SpeechStartListener>();
const speechLoadingListeners = new Set<SpeechLoadingListener>();
const speechFailureListeners = new Set<(failure: SpeechFailure) => void>();

function emitSpeechFailure(failure: SpeechFailure): void {
  speechFailureListeners.forEach((listener) => {
    try { listener(failure); } catch {}
  });
}

export function emitSpeechLoading(loading: boolean): void {
  speechLoadingListeners.forEach((fn) => {
    try {
      fn(loading);
    } catch {}
  });
}

let activeSpeechHighlightStarted = false;
let activeSpeechHighlightSessionId: number | null = null;
let lastActiveWordBoundary: WordBoundaryEvent | null = null;

export function emitWordBoundary(data: WordBoundaryEvent): void {
  lastActiveWordBoundary = data;
  wordBoundaryListeners.forEach((fn) => {
    try {
      fn(data);
    } catch {}
  });
}

export function emitSpeechEnd(): void {
  activeSpeechHighlightStarted = false;
  activeSpeechHighlightSessionId = null;
  lastActiveWordBoundary = null;
  emitSpeechLoading(false);
  speechEndListeners.forEach((fn) => {
    try {
      fn();
    } catch {}
  });
}

export function emitSpeechStart(): void {
  activeSpeechHighlightStarted = true;
  activeSpeechHighlightSessionId = currentSpeechRequestId;
  lastActiveWordBoundary = null;
  emitSpeechLoading(false);
  speechStartListeners.forEach((fn) => {
    try {
      fn();
    } catch {}
  });
}

export function splitIntoSpeechChunks(text: string, maxLen = 85): string[] {
  if (!text || text.length <= maxLen) return text ? [text] : [];
  const sentenceRegex = /[^.!?\n।]+[.!?\n।]*["”’')\]]*/g;
  const sentences = text.match(sentenceRegex) || [text];
  const chunks: string[] = [];
  let current = '';

  for (const s of sentences) {
    const trimmed = s.trim();
    if (!trimmed) continue;
    if ((current + ' ' + trimmed).trim().length <= maxLen) {
      current = (current + ' ' + trimmed).trim();
    } else {
      if (current) chunks.push(current);
      if (trimmed.length <= maxLen) {
        current = trimmed;
      } else {
        const parts = trimmed.split(/,\s*/);
        for (const p of parts) {
          if ((current + ' ' + p).trim().length <= maxLen) {
            current = (current + ' ' + p).trim();
          } else {
            if (current) chunks.push(current);
            current = p;
          }
        }
      }
    }
  }
  if (current) chunks.push(current);
  return chunks.length > 0 ? chunks : [text];
}

const { createAudioPlayer: createAudioPlayerFn, setAudioModeAsync: setAudioModeAsyncFn } = loadExpoAudio();

const fileSystem = loadFileSystemLegacy();
const fileSystemDownloadAsync = fileSystem?.downloadAsync ?? null;

/** Word-boundary payload from expo-speech (native) — both fields may be missing on some engines. */
interface SpeechBoundaryEvent {
  charIndex?: number;
  charLength?: number;
}

let isAudioModeConfigured = false;
export async function ensureNativeAudioMode(refresh = false): Promise<void> {
  if (refresh) isAudioModeConfigured = false;
  if (isAudioModeConfigured) return;
  if (setAudioModeAsyncFn) {
    try {
      await setAudioModeAsyncFn({
        playsInSilentMode: true,
        interruptionMode: 'duckOthers',
      });
      isAudioModeConfigured = true;
    } catch {}
  }
}

let cancelAndroidSpeechWatchdog: (() => void) | null = null;

type DeviceSpeechOptions = Omit<Speech.SpeechOptions, 'onBoundary'> & {
  onBoundary?: (event: SpeechBoundaryEvent) => void;
};

function speakDeviceText(text: string, options: DeviceSpeechOptions): void {
  if (Platform.OS !== 'android') {
    Speech.speak(text, options);
    return;
  }

  cancelAndroidSpeechWatchdog?.();
  let timer: ReturnType<typeof setTimeout>;
  let settled = false;
  let started = false;

  const finish = () => {
    if (settled) return false;
    settled = true;
    clearTimeout(timer);
    if (cancelAndroidSpeechWatchdog === finish) cancelAndroidSpeechWatchdog = null;
    return true;
  };

  // Some Android engines silently drop an utterance or omit its completion callback.
  const armTimeout = (delay: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!finish()) return;
      try {
        void Speech.stop()?.catch(() => {});
      } catch {}
      options.onError?.(new Error('Android text-to-speech timed out'));
    }, delay);
    unrefTimer(timer);
  };

  const markStarted = () => {
    if (started) return;
    started = true;
    const words = text.trim().split(/\s+/).length;
    armTimeout(8000 + (words * 1500) / Math.max(0.5, options.rate ?? 1));
  };

  cancelAndroidSpeechWatchdog = finish;
  armTimeout(5000);
  const start = () => {
    if (settled) return;
    Speech.speak(text, {
      ...options,
      onStart: () => {
        if (settled) return;
        markStarted();
        options.onStart?.();
      },
      onBoundary: (event: SpeechBoundaryEvent) => {
        if (settled) return;
        markStarted();
        options.onBoundary?.(event);
      },
      onDone: () => { if (finish()) options.onDone?.(); },
      onStopped: () => { if (finish()) options.onStopped?.(); },
      onError: (error) => { if (finish()) options.onError?.(error); },
    });
  };
  if (!options.voice) {
    try {
      start();
    } catch (error) {
      finish();
      throw error;
    }
    return;
  }

  // Android may restart its speech engine between utterances. Expo Speech
  // dereferences the engine's voice list when an explicit voice is passed.
  void Speech.getAvailableVoicesAsync().then(voices => {
    if (settled) return;
    if (!voices?.some(voice => voice.identifier === options.voice)) {
      throw new Error('The selected Android text-to-speech voice is unavailable');
    }
    start();
  }).catch(error => {
    if (finish()) options.onError?.(error instanceof Error ? error : new Error(String(error)));
  });
}

const MAX_PRELOADED_AUDIO_BLOBS = 80;
const preloadedWebAudioBlobs = new Map<string, string>();
const preloadedWebAudioInFlight = new Set<string>();
const webPreloadQueue: string[] = [];
let activeWebPreloads = 0;

function isIndianEnglishWebVoice(voice: SpeechSynthesisVoice | null): boolean {
  if (!voice) return false;
  const vName = (voice.name || '').toLowerCase();
  const vLang = (voice.lang || '').toLowerCase();
  return (
    vLang.startsWith('en-in') ||
    vName.includes('india') ||
    vName.includes('neerja') ||
    vName.includes('heera') ||
    vName.includes('prabhat') ||
    vName.includes('ravi') ||
    vName.includes('-ena') ||
    vName.includes('-ene')
  );
}

function pumpWebAudioPreloadQueue(): void {
  if (
    Platform.OS !== 'web' ||
    typeof fetch !== 'function' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return;
  }
  while (activeWebPreloads < 2 && webPreloadQueue.length > 0) {
    const url = webPreloadQueue.shift();
    if (!url || preloadedWebAudioBlobs.has(url) || preloadedWebAudioInFlight.has(url)) {
      continue;
    }
    preloadedWebAudioInFlight.add(url);
    activeWebPreloads++;
    fetch(url)
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!blob || blob.size <= 200) return;
        const blobUrl = URL.createObjectURL(blob);
        if (preloadedWebAudioBlobs.size >= MAX_PRELOADED_AUDIO_BLOBS) {
          const oldestKey = preloadedWebAudioBlobs.keys().next().value;
          if (oldestKey) {
            const oldBlob = preloadedWebAudioBlobs.get(oldestKey);
            preloadedWebAudioBlobs.delete(oldestKey);
            if (oldBlob) {
              try { URL.revokeObjectURL(oldBlob); } catch {}
            }
          }
        }
        preloadedWebAudioBlobs.set(url, blobUrl);
      })
      .catch(() => {})
      .finally(() => {
        preloadedWebAudioInFlight.delete(url);
        activeWebPreloads = Math.max(0, activeWebPreloads - 1);
        pumpWebAudioPreloadQueue();
      });
  }
}

function enqueueWebAudioPreload(url: string): void {
  if (!url || preloadedWebAudioBlobs.has(url) || preloadedWebAudioInFlight.has(url)) return;
  if (!webPreloadQueue.includes(url)) {
    webPreloadQueue.push(url);
  }
  pumpWebAudioPreloadQueue();
}

const MAX_PRELOADED_NATIVE_TTS = 60;
const preloadedNativeTtsFiles = new Map<string, string>();
const preloadedNativeTtsInFlight = new Set<string>();
const nativeTtsPreloadQueue: string[] = [];
let activeNativeTtsPreloads = 0;
let nativeTtsCacheDirPromise: Promise<string | null> | null = null;

function hashTtsUrl(url: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < url.length; i++) {
    const ch = url.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ ch, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16)}${h2.toString(16)}`;
}

function getNativeTtsCacheDir(): Promise<string | null> {
  if (nativeTtsCacheDirPromise) return nativeTtsCacheDirPromise;
  const cacheBase = fileSystem?.cacheDirectory;
  if (!cacheBase) {
    nativeTtsCacheDirPromise = Promise.resolve(null);
    return nativeTtsCacheDirPromise;
  }
  const dir = `${cacheBase}tts-cache/`;
  nativeTtsCacheDirPromise = (fileSystem?.makeDirectoryAsync
    ? fileSystem.makeDirectoryAsync(dir, { intermediates: true }).then(() => dir)
    : Promise.resolve(dir)
  ).catch(() => null);
  return nativeTtsCacheDirPromise;
}

function rememberPreloadedNativeTts(url: string, localUri: string): void {
  if (preloadedNativeTtsFiles.size >= MAX_PRELOADED_NATIVE_TTS) {
    const oldestKey = preloadedNativeTtsFiles.keys().next().value;
    if (oldestKey) {
      preloadedNativeTtsFiles.delete(oldestKey);
    }
  }
  preloadedNativeTtsFiles.set(url, localUri);
}

function pumpNativeTtsPreloadQueue(): void {
  if (
    Platform.OS === 'web' ||
    isCloudTtsOff() ||
    !fileSystemDownloadAsync ||
    !fileSystem?.cacheDirectory
  ) {
    return;
  }
  while (activeNativeTtsPreloads < 2 && nativeTtsPreloadQueue.length > 0) {
    const url = nativeTtsPreloadQueue.shift();
    if (!url || preloadedNativeTtsFiles.has(url) || preloadedNativeTtsInFlight.has(url)) {
      continue;
    }
    preloadedNativeTtsInFlight.add(url);
    activeNativeTtsPreloads++;
    getNativeTtsCacheDir()
      .then(async (dir) => {
        if (!dir || !fileSystemDownloadAsync) return;
        const destUri = `${dir}tts_${hashTtsUrl(url)}.mp3`;
        if (fileSystem?.getInfoAsync) {
          try {
            const info = await fileSystem.getInfoAsync(destUri);
            if (info?.exists && typeof info.size === 'number' && info.size > 200) {
              rememberPreloadedNativeTts(url, destUri);
              return;
            }
          } catch {}
        }
        const res = await fileSystemDownloadAsync(url, destUri);
        if (res?.status === 503) {
          cloudTtsOff = true;
          return;
        }
        if (res?.status === 200) {
          if (fileSystem?.getInfoAsync) {
            try {
              const info = await fileSystem.getInfoAsync(destUri);
              if (info?.exists && typeof info.size === 'number' && info.size > 200) {
                rememberPreloadedNativeTts(url, res.uri || destUri);
              }
              return;
            } catch {}
          }
          rememberPreloadedNativeTts(url, res.uri || destUri);
        }
      })
      .catch(() => {})
      .finally(() => {
        preloadedNativeTtsInFlight.delete(url);
        activeNativeTtsPreloads = Math.max(0, activeNativeTtsPreloads - 1);
        pumpNativeTtsPreloadQueue();
      });
  }
}

function enqueueNativeTtsPreload(url: string): void {
  if (
    Platform.OS === 'web' ||
    isCloudTtsOff() ||
    !url ||
    preloadedNativeTtsFiles.has(url) ||
    preloadedNativeTtsInFlight.has(url)
  ) {
    return;
  }
  if (!nativeTtsPreloadQueue.includes(url)) {
    nativeTtsPreloadQueue.push(url);
  }
  pumpNativeTtsPreloadQueue();
}

if (Platform.OS !== 'web') {
  ensureNativeAudioMode().catch(() => {});
}

// Initialize Web Speech Voices listener with active polling for reliable population
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  const loadWebVoices = () => {
    try {
      const v = window.speechSynthesis.getVoices();
      if (v && v.length > 0) {
        cachedWebVoices = v;
        voiceCache.clear();
      }
    } catch {}
  };
  loadWebVoices();
  window.speechSynthesis.onvoiceschanged = loadWebVoices;
  // Multiple timeouts to catch asynchronous voice loading across different Chromium and WebKit versions
  setTimeout(loadWebVoices, 100);
  setTimeout(loadWebVoices, 400);
  setTimeout(loadWebVoices, 1200);

  // Eager pre-warm on first user interaction anywhere in the document to eliminate speech delays
  if (typeof document !== 'undefined') {
    const eagerUnlock = () => {
      try {
        if (cachedWebVoices.length === 0) {
          cachedWebVoices = window.speechSynthesis.getVoices();
        }
        const silentUtterance = new SpeechSynthesisUtterance(' ');
        silentUtterance.volume = 0;
        window.speechSynthesis.speak(silentUtterance);
      } catch {}
      document.removeEventListener('pointerdown', eagerUnlock, true);
      document.removeEventListener('touchstart', eagerUnlock, true);
      document.removeEventListener('click', eagerUnlock, true);
    };
    document.addEventListener('pointerdown', eagerUnlock, { capture: true, once: true, passive: true });
    document.addEventListener('touchstart', eagerUnlock, { capture: true, once: true, passive: true });
    document.addEventListener('click', eagerUnlock, { capture: true, once: true, passive: true });
  }
}

// Gujarati digit words for authentic pronunciation instead of reading digits in English
export const GUJARATI_DIGIT_WORDS: Record<string, string> = {
  '૦': 'શૂન્ય',
  '૧': 'એક',
  '૨': 'બે',
  '૩': 'ત્રણ',
  '૪': 'ચાર',
  '૫': 'પાંચ',
  '૬': 'છ',
  '૭': 'સાત',
  '૮': 'આઠ',
  '૯': 'નવ',
  '૧૦': 'દસ',
  '0': 'શૂન્ય',
  '1': 'એક',
  '2': 'બે',
  '3': 'ત્રણ',
  '4': 'ચાર',
  '5': 'પાંચ',
  '6': 'છ',
  '7': 'સાત',
  '8': 'આઠ',
  '9': 'નવ',
  '10': 'દસ',
};

// Hindi digit words for authentic pronunciation instead of reading digits in English
export const HINDI_DIGIT_WORDS: Record<string, string> = {
  '०': 'शून्य',
  '१': 'एक',
  '२': 'दो',
  '३': 'तीन',
  '४': 'चार',
  '५': 'पाँच',
  '६': 'छह',
  '७': 'सात',
  '८': 'आठ',
  '९': 'नौ',
  '१०': 'दस',
  '0': 'शून्य',
  '1': 'एक',
  '2': 'दो',
  '3': 'तीन',
  '4': 'चार',
  '5': 'पाँच',
  '6': 'छह',
  '7': 'सात',
  '8': 'आठ',
  '9': 'नौ',
  '10': 'दस',
};

/**
 * Automatically detects whether text contains Gujarati or Devanagari script.
 * Prevents callers from sending Gujarati text to an English or Hindi TTS engine,
 * or sending Hindi text to an English engine.
 */
export function detectContentLanguage(text: string, preferredLang: AppLanguage = 'en'): AppLanguage {
  if (!text) return preferredLang;
  if (preferredLang !== 'en' && /\d/.test(text) && /^[\d\s.,!?+xX×\-−–*/÷=<>%()]+$/.test(text)) {
    return preferredLang;
  }

  // 1. If text contains the script of the user's preferred language, strictly honor user preference
  // (Prevents compound titles like "Apple • સફરજન • सेब" from incorrectly forcing 'gu' in Hindi/English mode)
  if (preferredLang === 'gu' && /[\u0A80-\u0AFF]/.test(text)) {
    return 'gu';
  }
  if (preferredLang === 'hi' && /[\u0900-\u097F]/.test(text)) {
    return 'hi';
  }
  if (preferredLang === 'en' && /^[^A-Za-z\u0900-\u097F\u0A80-\u0AFF]*[A-Za-z]/.test(text)) {
    return 'en';
  }

  // 2. Otherwise auto-detect the content script
  // Gujarati Unicode block: 0x0A80 to 0x0AFF
  if (/[\u0A80-\u0AFF]/.test(text)) {
    return 'gu';
  }
  // Devanagari Unicode block: 0x0900 to 0x097F
  if (/[\u0900-\u097F]/.test(text)) {
    return 'hi';
  }
  // Latin / English characters
  if (/[A-Za-z]/.test(text)) {
    return 'en';
  }
  return preferredLang;
}

/**
 * Normalizes speech text for kid-friendly pronunciation:
 * - Replaces multi-dot pauses ("...") with commas (", ") so TTS pauses naturally without clicks or saying "dot dot dot"
 * - Converts standalone digits to authentic language number words
 * - Strips phonetic slashes ("/t/" -> "t")
 * - Strips parenthetical English translations in Indian language texts (e.g. "(Tiger)" or "(Apple)")
 */
/**
 * Speaks numbers using the Indian place-value system.
 */
function integerToWords(n: number, lang: 'gu' | 'hi'): string | null {
  if (!Number.isInteger(n) || n < 0 || n >= 1_000_000_000) return null;
  const table = lang === 'gu' ? GUJARATI_NUMBERS : HINDI_NUMBERS;
  if (n <= 100) return table[n] ?? null;

  const units: [number, string][] = lang === 'gu'
    ? [[10_000_000, 'કરોડ'], [100_000, 'લાખ'], [1000, 'હજાર'], [100, 'સો']]
    : [[10_000_000, 'करोड़'], [100_000, 'लाख'], [1000, 'हज़ार'], [100, 'सौ']];
  const parts: string[] = [];
  for (const [value, word] of units) {
    const count = Math.floor(n / value);
    if (count) parts.push(`${table[count]} ${word}`);
    n %= value;
  }
  if (n > 0) parts.push(table[n]);

  return parts.join(' ');
}

function numberTokenToWord(token: string, lang: 'gu' | 'hi'): string | null {
  const ascii = token
    .replace(/[૦-૯]/g, (d) => String(d.charCodeAt(0) - 0x0ae6))
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));
  const [integer, fraction] = ascii.split('.');
  const digits = integer.replace(/,/g, '');
  const table = lang === 'gu' ? GUJARATI_NUMBERS : HINDI_NUMBERS;
  if (!/^\d+$/.test(digits)) return null;
  const spellDigits = (value: string) => Array.from(value, digit => table[Number(digit)]).join(' ');
  const whole = digits.length > 1 && digits.startsWith('0')
    ? spellDigits(digits)
    : integerToWords(Number(digits), lang) ?? spellDigits(digits);
  if (!fraction) return whole;
  const point = lang === 'gu' ? 'દશાંશ' : 'दशमलव';
  return `${whole} ${point} ${spellDigits(fraction)}`;
}

/**
 * Converts spaced math operators between numbers (+, -, ×, ÷, =) and 0-100 numbers
 * into natural spoken words while leaving hyphenated ranges (e.g. "૧-૨", "A-Z") intact.
 */
function normalizeMathAndNumbers(text: string, lang: AppLanguage): string {
  let out = text;
  const digit = '[0-9૦-૯०-९]';
  const numPat = `(?:${digit}{1,3}(?:,${digit}{3})+|${digit}{1,2}(?:,${digit}{2})*,${digit}{3}|${digit}+)(?:\\.${digit}+)?`;

  const ops =
    lang === 'gu'
      ? { plus: ' વત્તા ', minus: ' ઓછા ', times: ' ગુણ્યા ', div: ' ભાગ્યા ', eqWhat: ' બરાબર કેટલા', eq: ' બરાબર ' }
      : lang === 'hi'
      ? { plus: ' जमा ', minus: ' घटा ', times: ' गुणा ', div: ' भाग ', eqWhat: ' बराबर कितना', eq: ' बराबर ' }
      : { plus: ' plus ', minus: ' minus ', times: ' times ', div: ' divided by ', eqWhat: ' equals what', eq: ' equals ' };

  out = out.replace(new RegExp(`(${numPat})\\s*([<>])\\s*(${numPat})`, 'g'),
    (expression, left: string, op: string, right: string) => {
      const greater = op === '>';
      if (lang === 'gu') return `${left} એ ${right} કરતાં ${greater ? 'મોટું' : 'નાનું'} છે`;
      if (lang === 'hi') return `${left}, ${right} से ${greater ? 'बड़ा' : 'छोटा'} है`;
      return expression;
    });
  const operators: Record<string, string> = {
    '+': ops.plus, '-': ops.minus, '–': ops.minus, '−': ops.minus,
    '×': ops.times, '✕': ops.times, '✖': ops.times, 'x': ops.times, 'X': ops.times, '*': ops.times, '÷': ops.div, '/': ops.div,
    '=': ops.eq,
  };
  // Keep compact hyphens for ranges and compact slashes for dates and fractions.
  out = out.replace(
    new RegExp(`(${numPat})(\\s+[–/-]\\s+|\\s*[+−×✕✖xX*÷=]\\s*)(?=${numPat})`, 'g'),
    (_full, left: string, operator: string) => left + operators[operator.trim()],
  );
  out = out.replace(/=\s*\?/g, ops.eqWhat);
  const percent = lang === 'gu' ? ' ટકા' : lang === 'hi' ? ' प्रतिशत' : ' percent';
  out = out.replace(new RegExp(`(${numPat})\\s*%`, 'g'), `$1${percent}`);

  if (lang === 'gu' || lang === 'hi') {
    const suffixPat = 'મી|મો|મું|માં|નો|ની|નું|ના|થી|वाँ|वीं|में|का|की|के|को|से';
    out = out.replace(
      new RegExp(`(^|[\\s,.:;!?।॥("'“”‘’–—\\[\\-])(${numPat})(${suffixPat})?(?=$|[\\s,.:;!?।॥)("'“”‘’–—\\]\\-])`, 'g'),
      (full, prefix: string, numToken: string, suffix?: string) => {
        const word = numberTokenToWord(numToken, lang);
        return word ? `${prefix}${word}${suffix || ''}` : full;
      }
    );
  }

  return out;
}

export function normalizeSpeechText(text: string, lang: AppLanguage): string {
  if (!text) return '';

  let clean = text.trim().normalize('NFC');

  // Strip all Unicode emojis and pictographs so TTS never reads out redundant emoji descriptions (without stripping digits)
  clean = clean.replace(/\p{Extended_Pictographic}[\uFE0E\uFE0F]?\p{Emoji_Modifier}?(?:\u200D\p{Extended_Pictographic}[\uFE0E\uFE0F]?\p{Emoji_Modifier}?)*/gu, '');

  // 1. Replace multi-dot pauses with clean natural commas for natural breath pauses
  clean = clean.replace(/(?:\.{2,}|…+)/g, ', ');

  // 2. Strip phonetic slashes: "/t/" -> "t" (whole string, or a sound inside a sentence)
  clean = clean.replace(/^\/([^/]+)\/$/, '$1');
  clean = clean.replace(/(^|\s)\/([^/\s]{1,4})\/(?=\s|$|[.,!?])/g, '$1$2');

  // 2b. Strip list/markup symbols TTS engines would read aloud ("bullet", "asterisk", "hash"...).
  // Bullets and arrows become a short comma pause so list items stay separated.
  clean = clean.replace(/<\/?[a-z][^<>]*>/gi, ' '); // stray HTML tags such as <b>...</b>
  clean = clean.replace(/\s*[•·▪►▶→←⇒]\s*/g, ', ');
  clean = clean.replace(/[#~|{}[\]✓✔✗✘_]/g, ' ');
  // Keep < and > only for numeric comparisons such as "5 > 3"; strip them everywhere else.
  clean = clean.replace(/[<>]/g, (m, offset: number, str: string) => {
    const before = str.slice(0, offset).trimEnd();
    const after = str.slice(offset + 1).trimStart();
    return /[0-9૦-૯०-९]$/.test(before) && /^[0-9૦-૯०-९]/.test(after) ? m : ' ';
  });

  // 3. Language-specific normalization
  if (lang !== 'en') {
    // Give lesson headings and dialogue a short pause without changing math minus signs.
    clean = clean.replace(/\s*[;—]\s*|\s+–\s+/g, ', ');
  }
  if (lang === 'gu') {
    // Strip Latin/English parenthetical annotations e.g. "સિંહ (Lion)" -> "સિંહ"
    clean = clean.replace(/\s*\([A-Za-z\s-]+\)/g, '');

    // Convert English loanword "પેટર્ન" to phonetic open-vowel "પૅટર્ન" for natural native Gujarati TTS
    clean = clean.replace(/પેટર્ન/g, 'પૅટર્ન');

    // Convert math expressions (+, -, ×, ÷, =) and 0-100 numbers to authentic Gujarati words
    clean = normalizeMathAndNumbers(clean, 'gu');
  } else if (lang === 'hi') {
    // Strip Latin/English parenthetical annotations e.g. "शेर (Lion)" -> "शेर"
    clean = clean.replace(/\s*\([A-Za-z\s-]+\)/g, '');

    // Convert math expressions (+, -, ×, ÷, =) and 0-100 numbers to authentic Hindi words
    clean = normalizeMathAndNumbers(clean, 'hi');
  } else if (lang === 'en') {
    // Strip parenthetical non-English annotations e.g. "Lion (સિંહ)" -> "Lion"
    clean = clean.replace(/\s*\([^\w\s.,'-]+\)/g, '');

    // Convert math expressions (+, -, ×, ÷, =) into clear English math words
    clean = normalizeMathAndNumbers(clean, 'en');
  }

  // Clean double spaces, stray spaces before punctuation, and stray commas
  clean = clean
    .replace(/\s+([!?,.:;])/g, '$1')
    .replace(/\*/g, ' ')
    .replace(/\s*,\s*/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .replace(/(,\s*){2,}/g, ', ')
    .replace(/^[,\s]+|[,\s]+$/g, '')
    .trim();

  return clean;
}

/**
 * Convert corresponding Gujarati characters to Devanagari for pronunciation analysis.
 * Speech playback always sends the original script to a voice for that language.
 */
export function gujaratiToDevanagari(text: string): string {
  if (!text) return '';

  return normalizeSpeechText(text, 'gu').replace(/[\u0A81-\u0AF0]/g, (character) =>
    String.fromCharCode(character.charCodeAt(0) - 0x0180)
  );
}

const INDIC_CONSONANT_ROMAN: Record<string, string> = {
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'ng',
  च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'ny',
  ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n',
  त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n',
  प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm',
  य: 'y', र: 'r', ल: 'l', व: 'v', श: 'sh',
  ष: 'sh', स: 's', ह: 'h', ळ: 'l',
};

const INDIC_INDEP_VOWEL_ROMAN: Record<string, string> = {
  अ: 'a', आ: 'aa', इ: 'i', ई: 'ee', उ: 'u', ऊ: 'oo',
  ऋ: 'ri', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au',
};

const INDIC_MATRA_ROMAN: Record<string, string> = {
  'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo',
  'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ं': 'n', 'ः': 'ah',
};

const DEVANAGARI_DIGITS_ROMAN: Record<string, string> = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

/**
 * Phonetic Romanization for pronunciation analysis and display.
 */
export function indicToPhoneticRoman(text: string): string {
  const dev = gujaratiToDevanagari(text || '');
  let out = '';
  const chars = Array.from(dev);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (DEVANAGARI_DIGITS_ROMAN[ch]) {
      out += DEVANAGARI_DIGITS_ROMAN[ch];
      continue;
    }
    if (INDIC_INDEP_VOWEL_ROMAN[ch]) {
      out += INDIC_INDEP_VOWEL_ROMAN[ch];
      continue;
    }
    if (INDIC_CONSONANT_ROMAN[ch]) {
      const next = chars[i + 1];
      out += INDIC_CONSONANT_ROMAN[ch];
      if (next === '्') {
        i += 1;
      } else if (next && INDIC_MATRA_ROMAN[next]) {
        out += INDIC_MATRA_ROMAN[next];
        i += 1;
      } else {
        out += 'a';
      }
      continue;
    }
    if (INDIC_MATRA_ROMAN[ch]) {
      out += INDIC_MATRA_ROMAN[ch];
      continue;
    }
    out += ch;
  }
  return out.replace(/\s+/g, ' ').trim();
}

/**
 * Checks whether a given voice name or identifier belongs to an authentic male speaker.
 */
export function isMaleVoiceName(name: string): boolean {
  const n = (name || '').toLowerCase();
  return (
    n.includes('niranjan') ||
    n.includes('madhur') ||
    n.includes('hemant') ||
    n.includes('david') ||
    n.includes('ravi') ||
    n.includes('guy') ||
    n.includes('george') ||
    n.includes('mark') ||
    n.includes('stefan') ||
    n.includes('daniel') ||
    n.includes('alok') ||
    n.includes('ajay') ||
    n.includes('tarun') ||
    n.includes('vijay') ||
    n.includes('-gud') ||
    n.includes('-gub') ||
    n.includes('-hic') ||
    n.includes('-hid') ||
    n.includes('-hib') ||
    n.includes('-cfl') ||
    n.includes('-enc') ||
    n.includes('-enb') ||
    n.includes('-end') ||
    n.includes('-iom') ||
    n.includes('-iob') ||
    n.includes('-tpd') ||
    (n.includes('male') && !n.includes('female')) ||
    n.includes('पुरुष')
  );
}

/**
 * Calculates a safe, studio-grade speech pitch that guarantees a clear, authentic persona:
 * - Sir (Male): 0.95 if authentic male voice installed, or 0.74 pitch transposition if base voice is female.
 * - Madam (Female): 1.00 (pure natural clarity).
 * - Child: 1.05 (lively, cheerful kid).
 */
export function getCalibratedPitch(
  gender: VoiceGender = 'female',
  userPitch: number = 1.0,
  voiceIsActuallyMale: boolean = false
): number {
  if (gender === 'male') {
    if (voiceIsActuallyMale) {
      return 0.95;
    }
    // Deepen female base voice (e.g. Google हिन्दी) so it resonates distinctly as an adult male teacher
    return 0.74;
  }

  if (gender === 'child') {
    return 1.05;
  }

  return 1.00;
}

// Indic voices carry their own accent and intonation. Preserve the voice's native pitch.
function getIndicSpeechPitch(): number {
  return Math.max(0.92, Math.min(1.08, currentVoicePitch / 1.2));
}

/**
 * Intelligently scores and selects the most natural, sweetest, high-fidelity voice
 * for children's learning according to language and selected voice type ('male' | 'female' | 'child').
 * Prioritizes natural neural voices (e.g. Microsoft Niranjan/Dhwani for Gujarati,
 * Microsoft Madhur/Swara for Hindi, Google हिन्दी, Google US English).
 * Strictly avoids harsh robotic legacy SAPI voices (Kalpana).
 */
export function selectBestVoice<T extends { name?: string; lang?: string; language?: string }>(
  voices: T[],
  lang: AppLanguage,
  gender: VoiceGender = 'female'
): T | null {
  if (!voices || voices.length === 0) return null;

  const scoreVoice = (v: T): number => {
    const name = (v.name || '').toLowerCase();
    const vLang = (v.lang || v.language || '').toLowerCase().replace(/_/g, '-');
    if (vLang.split('-')[0] !== lang) return -50000;
    let score = vLang === `${lang}-in` ? 6300 : 6000;
    if (lang !== 'en') {
      const quality = 'quality' in v ? v.quality : undefined;
      if (quality === 'Enhanced' || /enhanced|premium|natural|neural/.test(name)) {
        score += 1800;
      } else if (/compact|espeak/.test(name)) {
        score -= 3000;
      }
    }
    if (lang === 'en') {
      if (
        vLang.startsWith('en-in') ||
        name.includes('india') ||
        name.includes('neerja') ||
        name.includes('heera') ||
        name.includes('prabhat') ||
        name.includes('ravi') ||
        name.includes('-ena') ||
        name.includes('-ene')
      ) {
        score += 2500;
      } else if (vLang.startsWith('en-gb') || name.includes('uk english') || name.includes('british')) {
        score -= 150;
      }
    }

    // 2. High-Quality Neural / Natural / Online voices (Edge, Chrome, Windows, Android)
    if (name.includes('natural') || name.includes('neural') || name.includes('online')) {
      score += 800;
    }
    if (name.includes('google')) {
      score += 600;
    }

    // 3. Gender classification
    const isMale =
      name.includes('niranjan') || // Microsoft Niranjan (Natural Gujarati Male)
      name.includes('madhur') ||   // Microsoft Madhur (Natural Hindi Male)
      name.includes('hemant') ||   // Microsoft Hemant (Hindi Male)
      name.includes('david') ||    // Microsoft David (US Male)
      name.includes('ravi') ||     // Indian Male
      name.includes('guy') ||      // Microsoft Guy
      name.includes('george') ||
      name.includes('mark') ||
      name.includes('stefan') ||
      name.includes('daniel') ||
      name.includes('alok') ||
      name.includes('-gud') ||     // Google Gujarati Male (Android Voice D)
      name.includes('-gub') ||     // Google Gujarati Male (Android Voice B)
      name.includes('-hic') ||     // Google Hindi Male (Android Voice C)
      name.includes('-hid') ||     // Google Hindi Male (Android Voice D)
      name.includes('-hib') ||     // Google Hindi Male (Android Voice B)
      name.includes('-cfl') ||     // Android Hindi Male
      name.includes('-enc') ||     // Google English Male
      name.includes('-enb') ||     // Google English Male
      name.includes('-end') ||     // Google English Male
      name.includes('-iom') ||     // Google US Male
      name.includes('-iob') ||     // Google US Male
      name.includes('-tpd') ||     // Google US Male
      (name.includes('male') && !name.includes('female'));

    const isFemale =
      name.includes('dhwani') ||   // Microsoft Dhwani (Natural Gujarati Female)
      name.includes('swara') ||    // Microsoft Swara (Natural Hindi Female)
      name.includes('neerja') ||   // Microsoft Neerja (Natural Indian English Female)
      name.includes('jenny') ||    // Microsoft Jenny (Natural US Female)
      name.includes('aria') ||     // Microsoft Aria (Natural US Female)
      name.includes('samantha') || // Apple Samantha
      name.includes('victoria') || // Apple Victoria
      name.includes('karen') ||
      name.includes('zira') ||
      name.includes('heera') ||
      name.includes('kalpana') ||
      name.includes('-gua') ||     // Google Gujarati Female (Android Voice A)
      name.includes('-guc') ||     // Google Gujarati Female (Android Voice C)
      name.includes('-hia') ||     // Google Hindi Female (Android Voice A)
      name.includes('-hie') ||     // Google Hindi Female (Android Voice E)
      name.includes('-hif') ||     // Google Hindi Female (Android Voice F)
      name.includes('-cfh') ||     // Android Hindi Female
      name.includes('-ena') ||     // Google Indian English Female (Android Voice A)
      name.includes('-ene') ||     // Google Indian English Female (Android Voice E)
      name.includes('-sfg') ||     // Google US Female (Android)
      name.includes('-iog') ||     // Google US Female (Android)
      name.includes('female') ||
      name.includes('woman') ||
      name.includes('girl') ||
      (name.includes('google') && !isMale);

    if (gender === 'female') {
      if (isFemale) {
        score += 2500;
      }
      if (isMale) {
        score -= 3000;
      }
    } else if (gender === 'child') {
      if (isFemale) {
        score += 1500;
      }
      if (isMale) {
        score -= 2500;
      }
    } else {
      if (isMale) {
        score += 2500;
      }
      if (isFemale) {
        score -= 1500;
      }
    }

    // 4. Heavily penalize legacy robotic desktop SAPI voices (Kalpana, Desktop)
    if (name.includes('desktop') || name.includes('kalpana')) {
      score -= 4500;
    }

    return score;
  };

  const ranked = voices
    .map((v) => ({ voice: v, score: scoreVoice(v) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  return ranked.length > 0 ? ranked[0].voice : null;
}

/**
 * Backward compatibility wrapper for selectBestFemaleVoice
 */
export function selectBestFemaleVoice<T extends { name?: string; lang?: string; language?: string }>(
  voices: T[],
  lang: AppLanguage
): T | null {
  return selectBestVoice(voices, lang, 'female');
}

export interface WordTiming {
  wordIndex: number;
  word: string;
  cleanWord: string;
  startChar: number;
  endChar: number;
  startTime: number;
  endTime: number;
  pauseAfter: number;
}

export function buildWordTimings(
  text: string,
  totalDuration: number,
  language: AppLanguage = 'hi',
  secondsPerUnitOverride?: number
): WordTiming[] {
  if (!text) return [];
  if (totalDuration <= 0 && (!secondsPerUnitOverride || secondsPerUnitOverride <= 0)) return [];

  const regex = /\S+/g;
  let match: RegExpExecArray | null;
  const rawWords: { word: string; start: number; end: number }[] = [];

  while ((match = regex.exec(text)) !== null) {
    rawWords.push({
      word: match[0],
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  if (rawWords.length === 0) return [];

  const SHORT_WORDS = new Set([
    'में', 'पर', 'ने', 'को', 'का', 'की', 'के', 'से', 'था', 'थी', 'थे', 'है', 'हैं', 'हो',
    'रहा', 'रहे', 'रही',
    'તે', 'ને', 'માં', 'થી', 'છે', 'હતો', 'હતી', 'હતા', 'એ', 'તો', 'પણ', 'કે',
    'in', 'on', 'at', 'to', 'for', 'of', 'and', 'the', 'a', 'an', 'is', 'was', 'he', 'it'
  ]);

  const weights: number[] = [];
  const pauses: number[] = [];

  for (let i = 0; i < rawWords.length; i++) {
    const w = rawWords[i].word;
    const clean = w.replace(/[.,/#!$%^&*;:{}=\-_`~()?"'–—।|“’”«»]/g, '').trim();

    // Syllables / aksharas count
    const baseChars = clean.replace(
      /[\u0900-\u0903\u093A-\u094F\u0951-\u0957\u0962-\u0963\u0A81-\u0A83\u0ABE-\u0ACD\u0AE2-\u0AE3]/g,
      ''
    );
    const syllables = Math.max(1, baseChars.length);

    let weight = 1.0;
    if (syllables === 1) weight = 0.85;
    else if (syllables === 2) weight = 1.15;
    else if (syllables === 3) weight = 1.5;
    else if (syllables === 4) weight = 1.85;
    else weight = 2.1 + (syllables - 4) * 0.3;

    // Matra count (long vowel marks)
    const longVowels = (clean.match(/[\u093E\u0940\u0942\u0947\u0948\u094B\u094C\u0ABE\u0AC0\u0AC2\u0AC7\u0AC8\u0ACB\u0ACC]/g) || []).length;
    weight += longVowels * 0.15;

    if (SHORT_WORDS.has(clean)) {
      weight *= 0.75;
    }

    let pause = 0;
    if (w.includes('।') || w.includes('.') || w.includes('!') || w.includes('?')) {
      pause = 1.1; // ~320ms equivalent pause
    } else if (w.includes(',') || w.includes(';') || w.includes('،')) {
      pause = 0.55; // ~160ms equivalent pause
    }

    weights.push(weight);
    pauses.push(pause);
  }

  const totalWeight = weights.reduce((a, b) => a + b, 0) + pauses.reduce((a, b) => a + b, 0);
  const timePerUnit = (typeof secondsPerUnitOverride === 'number' && secondsPerUnitOverride > 0)
    ? secondsPerUnitOverride
    : (totalDuration / Math.max(0.001, totalWeight));

  const timings: WordTiming[] = [];
  let currentTime = 0;

  for (let i = 0; i < rawWords.length; i++) {
    const w = rawWords[i];
    const clean = w.word.replace(/[.,/#!$%^&*;:{}=\-_`~()?"'–—।|“’”«»]/g, '').trim();
    const wordDuration = weights[i] * timePerUnit;
    const pauseDuration = pauses[i] * timePerUnit;

    const startTime = currentTime;
    const endTime = startTime + wordDuration;

    timings.push({
      wordIndex: i,
      word: w.word,
      cleanWord: clean,
      startChar: w.start,
      endChar: w.end,
      startTime: Math.round(startTime * 1000) / 1000,
      endTime: Math.round(endTime * 1000) / 1000,
      pauseAfter: Math.round(pauseDuration * 1000) / 1000,
    });

    currentTime = endTime + pauseDuration;
  }

  return timings;
}

/** Resolves a matching on-device voice while preserving the original script. */
function resolveNativeVoiceTarget(
  voices: Speech.Voice[],
  text: string,
  effectiveLang: AppLanguage,
  defaultLocale: string,
  gender: VoiceGender
): {
  targetLocale: string;
  targetText: string;
  selectedVoiceIdentifier: string | undefined;
  voiceIsActuallyMale: boolean;
} {
  const voice = selectBestVoice(voices, effectiveLang, gender);
  return {
    targetLocale: voice?.language?.replace(/_/g, '-') || defaultLocale,
    targetText: text,
    selectedVoiceIdentifier: voice?.identifier,
    voiceIsActuallyMale: isMaleVoiceName(voice?.name || voice?.identifier || ''),
  };
}

export interface StoryNarrationOptions {
  storyId?: string;
  page?: StoryAudioTrack;
  audioUrl?: string;
}

/** Languages whose story choice feedback / finish lines are recorded in the story narrator's voice. */
export const RECORDED_STORY_CLIP_LANGS: readonly AppLanguage[] = ['gu'];

/**
 * Plays a pre-recorded story scene MP3 (matching the Rhymes direct-audio approach) with
 * real-time word-glow tracking. Returns true once recorded audio takes over (or if stopped),
 * or false if no recorded file is available so the caller can fall back to TTS.
 */
async function playRecordedStoryScene(
  text: string,
  effectiveLang: AppLanguage,
  globalWordSpans: { word: string; start: number; end: number }[],
  requestId: number,
  options: StoryNarrationOptions,
  onDone?: () => void
): Promise<boolean> {
  const candidates = getStoryAudioCandidateUrls(options.storyId, options.page, effectiveLang, options.audioUrl);
  if (candidates.length === 0) return false;

  const recordedRate = effectiveLang === 'en'
    ? Math.max(0.75, Math.min(1.4, currentVoiceRate || 1.0))
    : audioService.getEffectiveSpeechRate(effectiveLang);

  // --- Web Playback ---
  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.Audio !== 'undefined') {
    for (const url of candidates) {
      if (requestId !== currentSpeechRequestId || !globalSoundEnabled) return true;

      const webUrl =
        (url.startsWith('http://') || url.startsWith('https://')) && !url.includes('?')
          ? `${url}?v=8`
          : url;

      let audio: HTMLAudioElement | null = null;
      try {
        audio = new Audio(webUrl);
      } catch {
        continue;
      }

      activeWebAudio = audio;
      audio.defaultPlaybackRate = recordedRate;
      audio.playbackRate = recordedRate;
      try {
        audio.preservesPitch = true;
      } catch {}

      let timings: WordTiming[] = [];
      let lastReportedIdx = -1;
      let trackInterval: ReturnType<typeof setInterval> | null = null;
      let started = false;
      let finished = false;

      const ensureTimings = () => {
        if (audio && audio.duration && audio.duration > 0 && !isNaN(audio.duration) && isFinite(audio.duration)) {
          timings = buildWordTimings(text, audio.duration, effectiveLang);
        } else if (timings.length === 0) {
          const secondsPerUnit = 0.36 / Math.max(0.75, recordedRate);
          timings = buildWordTimings(text, 0, effectiveLang, secondsPerUnit);
        }
      };

      const updatePosition = () => {
        if (finished || requestId !== currentSpeechRequestId || !activeWebAudio || activeWebAudio !== audio) {
          if (trackInterval) clearInterval(trackInterval);
          return;
        }
        ensureTimings();
        if (timings.length === 0) return;

        const t = audio.currentTime;
        for (let i = 0; i < timings.length; i++) {
          const item = timings[i];
          const isLast = i === timings.length - 1;
          if (t >= item.startTime && (isLast || t < item.endTime + item.pauseAfter)) {
            if (i > lastReportedIdx && i < globalWordSpans.length) {
              lastReportedIdx = i;
              emitWordBoundary({
                wordIndex: i,
                charIndex: globalWordSpans[i].start,
                charLength: globalWordSpans[i].end - globalWordSpans[i].start,
                progress: i / globalWordSpans.length,
                sessionId: requestId,
              });
            }
            break;
          }
        }
      };

      const startedOk = await new Promise<boolean>((resolve) => {
        let settled = false;
        const settle = (ok: boolean) => {
          if (settled) return;
          settled = true;
          clearTimeout(loadTimer);
          resolve(ok);
        };

        const loadTimer = setTimeout(() => settle(false), 3500);

        if (!audio) {
          settle(false);
          return;
        }

        audio.onloadedmetadata = () => {
          if (audio) {
            try { audio.playbackRate = recordedRate; } catch {}
          }
          ensureTimings();
        };
        audio.ondurationchange = ensureTimings;
        audio.ontimeupdate = updatePosition;

        audio.onplay = () => {
          if (finished || requestId !== currentSpeechRequestId || activeWebAudio !== audio) {
            settle(false);
            return;
          }
          try {
            audio.playbackRate = recordedRate;
          } catch {}
          if (!started) {
            started = true;
            emitSpeechStart();
            settle(true);
          }
          ensureTimings();
          updatePosition();
          if (trackInterval) clearInterval(trackInterval);
          trackInterval = setInterval(updatePosition, 25);
        };

        audio.onpause = () => {
          if (trackInterval) {
            clearInterval(trackInterval);
            trackInterval = null;
          }
        };

        audio.onended = () => {
          if (finished) return;
          finished = true;
          if (trackInterval) {
            clearInterval(trackInterval);
            trackInterval = null;
          }
          if (activeWebAudio === audio) activeWebAudio = null;
          if (requestId === currentSpeechRequestId) {
            const lastIdx = globalWordSpans.length - 1;
            if (lastIdx >= 0) {
              emitWordBoundary({
                wordIndex: lastIdx,
                charIndex: globalWordSpans[lastIdx].start,
                charLength: globalWordSpans[lastIdx].end - globalWordSpans[lastIdx].start,
                progress: 1,
                sessionId: requestId,
              });
            }
            emitSpeechEnd();
          }
          if (onDone) {
            try {
              onDone();
            } catch {}
          }
        };

        audio.onerror = () => {
          if (trackInterval) {
            clearInterval(trackInterval);
            trackInterval = null;
          }
          if (activeWebAudio === audio) activeWebAudio = null;
          if (!started) {
            settle(false);
            return;
          }
          if (!finished) {
            finished = true;
            if (requestId === currentSpeechRequestId) {
              emitSpeechEnd();
              if (onDone) {
                try {
                  onDone();
                } catch {}
              }
            }
          }
        };

        audio.play().catch(() => {
          if (activeWebAudio === audio) activeWebAudio = null;
          settle(false);
        });
      });

      if (requestId !== currentSpeechRequestId || !globalSoundEnabled) {
        if (trackInterval) clearInterval(trackInterval);
        try {
          audio.pause();
          audio.src = '';
        } catch {}
        if (activeWebAudio === audio) activeWebAudio = null;
        return true;
      }

      if (startedOk) {
        return true;
      }

      try {
        audio.pause();
        audio.src = '';
      } catch {}
      if (activeWebAudio === audio) activeWebAudio = null;
    }
    return false;
  }

  // --- Native Playback (expo-audio) ---
  if (createAudioPlayerFn) {
    let targetUri = await resolveExistingStoryAudioUri(options.storyId, options.page, effectiveLang);
    let remoteToCache: string | null = null;
    if (requestId !== currentSpeechRequestId || !globalSoundEnabled) return true;

    if (!targetUri) {
      for (const url of candidates) {
        if (requestId !== currentSpeechRequestId || !globalSoundEnabled) return true;
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
          targetUri = url;
          break;
        }
        const controller = new AbortController();
        const tid = setTimeout(() => controller.abort(), 2500);
        try {
          const probe = await fetch(url, { method: 'HEAD', signal: controller.signal });
          if (probe.ok || probe.status === 405) {
            targetUri = url;
            remoteToCache = url;
            break;
          }
        } catch {
          // Try next URL
        } finally {
          clearTimeout(tid);
        }
      }
    }

    if (!targetUri) return false;
    if (requestId !== currentSpeechRequestId || !globalSoundEnabled) return true;

    await ensureNativeAudioMode();
    if (requestId !== currentSpeechRequestId || !globalSoundEnabled) return true;

    let player: AudioPlayer | null = null;
    try {
      player = createAudioPlayerFn({ uri: targetUri });
    } catch {
      player = null;
    }
    if (!player) return false;

    let started = false;
    let finished = false;
    let lastReportedIdx = -1;
    let timings: WordTiming[] = [];

    const finishOnce = () => {
      if (finished) return;
      finished = true;
      if (activeNativeFinish === finishOnce) activeNativeFinish = null;
      if (activeNativeAudio === player) activeNativeAudio = null;
      try {
        player?.remove?.();
      } catch {}
      if (requestId === currentSpeechRequestId) {
        emitSpeechEnd();
      }
      if (onDone) {
        try {
          onDone();
        } catch {}
      }
    };

    const startedOk = await new Promise<boolean>((resolve) => {
      let settled = false;
      const settle = (ok: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(loadTimer);
        resolve(ok);
      };
      const loadTimer = setTimeout(() => settle(false), 3500);

      if (!player) {
        settle(false);
        return;
      }

      activeNativeAudio = player;
      activeNativePaused = false;
      activeNativeFinish = finishOnce;
      try {
        if (effectiveLang !== 'en') player.shouldCorrectPitch = true;
        if (typeof player.setPlaybackRate === 'function') player.setPlaybackRate(recordedRate);
        else player.playbackRate = recordedRate;
      } catch {}

      if (typeof player.addListener === 'function') {
        player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
          if (finished || activeNativeAudio !== player) return;
          if (status?.playing && !started) {
            started = true;
            try {
              if (typeof player.setPlaybackRate === 'function') player.setPlaybackRate(recordedRate);
              else player.playbackRate = recordedRate;
            } catch {}
            emitSpeechStart();
            settle(true);
          }
          if (status?.duration && status.duration > 0 && typeof status.currentTime === 'number') {
            if (timings.length === 0) {
              timings = buildWordTimings(text, status.duration, effectiveLang);
            }
            const t = status.currentTime;
            for (let i = 0; i < timings.length; i++) {
              const item = timings[i];
              const isLast = i === timings.length - 1;
              if (t >= item.startTime && (isLast || t < item.endTime + item.pauseAfter)) {
                if (i > lastReportedIdx && i < globalWordSpans.length) {
                  lastReportedIdx = i;
                  emitWordBoundary({
                    wordIndex: i,
                    charIndex: globalWordSpans[i].start,
                    charLength: globalWordSpans[i].end - globalWordSpans[i].start,
                    progress: i / globalWordSpans.length,
                    sessionId: requestId,
                  });
                }
                break;
              }
            }
          }
          if (status?.didJustFinish) {
            if (!started) settle(true);
            if (requestId === currentSpeechRequestId) {
              const lastIdx = globalWordSpans.length - 1;
              if (lastIdx >= 0) {
                emitWordBoundary({
                  wordIndex: lastIdx,
                  charIndex: globalWordSpans[lastIdx].start,
                  charLength: globalWordSpans[lastIdx].end - globalWordSpans[lastIdx].start,
                  progress: 1,
                  sessionId: requestId,
                });
              }
            }
            finishOnce();
          }
          if (status?.error || status?.playbackState === 'error') {
            if (!started) {
              settle(false);
            } else {
              finishOnce();
            }
          }
        });
      }

      try {
        player.play();
      } catch {
        settle(false);
      }
    });

    if (requestId !== currentSpeechRequestId || !globalSoundEnabled) {
      finishOnce();
      return true;
    }

    if (startedOk) {
      const cachePath = getStoryAudioCachePath(options.storyId, options.page, effectiveLang);
      if (remoteToCache && cachePath && fileSystem?.makeDirectoryAsync && fileSystemDownloadAsync) {
        const dir = cachePath.slice(0, cachePath.lastIndexOf('/') + 1);
        fileSystem
          .makeDirectoryAsync(dir, { intermediates: true })
          .catch(() => {})
          .then(() => fileSystemDownloadAsync(remoteToCache!, cachePath))
          .catch(() => {});
      }
      return true;
    }

    if (activeNativeFinish === finishOnce) activeNativeFinish = null;
    if (activeNativeAudio === player) activeNativeAudio = null;
    try {
      player.pause();
      player.remove();
    } catch {}
    return false;
  }

  return false;
}

export const audioService = {
  /** See setPrivateNames: names masked from remote TTS requests. */
  setPrivateNames,
  addWordBoundaryListener(listener: WordBoundaryListener): () => void {
    wordBoundaryListeners.add(listener);
    return () => {
      wordBoundaryListeners.delete(listener);
    };
  },

  addSpeechEndListener(listener: SpeechEndListener): () => void {
    speechEndListeners.add(listener);
    return () => {
      speechEndListeners.delete(listener);
    };
  },

  addSpeechStartListener(listener: SpeechStartListener): () => void {
    speechStartListeners.add(listener);
    return () => {
      speechStartListeners.delete(listener);
    };
  },

  addSpeechLoadingListener(listener: SpeechLoadingListener): () => void {
    speechLoadingListeners.add(listener);
    return () => {
      speechLoadingListeners.delete(listener);
    };
  },

  addSpeechFailureListener(listener: (failure: SpeechFailure) => void): () => void {
    speechFailureListeners.add(listener);
    return () => { speechFailureListeners.delete(listener); };
  },

  getActiveSpeechHighlightState(): {
    started: boolean;
    sessionId: number | null;
    lastBoundary: WordBoundaryEvent | null;
  } {
    return {
      started: activeSpeechHighlightStarted,
      sessionId: activeSpeechHighlightSessionId,
      lastBoundary: lastActiveWordBoundary,
    };
  },

  getEffectiveSpeechRate(lang: AppLanguage = 'en', baseRate?: number): number {
    const rateToUse = typeof baseRate === 'number' && !isNaN(baseRate) ? baseRate : currentVoiceRate;
    // Normal default speed is 1.00x; Settings slider adjusts cleanly between 0.80x and 1.50x.
    const rate = Math.min(1.5, Math.max(0.8, Math.round(rateToUse * 100) / 100));
    return speechRateScale === 1 ? rate : Math.max(0.5, Math.round(rate * speechRateScale * 100) / 100);
  },

  /** Slows speech (0.5-1) until set back to 1. In memory only. */
  setSpeechRateScale(scale: number): void {
    speechRateScale = Math.min(1, Math.max(0.5, scale));
  },

  getVoiceGender(): VoiceGender {
    return currentVoiceGender;
  },

  async setVoiceGender(gender: VoiceGender): Promise<void> {
    currentVoiceGender = gender;
    voiceCache.clear();
    try {
      await AsyncStorage.setItem(VOICE_GENDER_KEY, gender);
    } catch {}
  },

  async initVoiceGender(): Promise<VoiceGender> {
    try {
      const stored = await AsyncStorage.getItem(VOICE_GENDER_KEY);
      if (stored === 'male' || stored === 'female' || stored === 'child') {
        currentVoiceGender = stored;
      }
    } catch {}
    return currentVoiceGender;
  },

  getVoiceRate(): number {
    return currentVoiceRate;
  },

  async setVoiceRate(rate: number): Promise<void> {
    currentVoiceRate = Math.min(1.5, Math.max(0.8, rate));
    // Apply immediately to any currently playing audio element/player so speed changes feel instant.
    try {
      if (activeWebAudio) {
        activeWebAudio.defaultPlaybackRate = currentVoiceRate;
        activeWebAudio.playbackRate = currentVoiceRate;
        activeWebAudio.preservesPitch = true;
      }
    } catch {}
    try {
      if (activeNativeAudio) {
        activeNativeAudio.shouldCorrectPitch = true;
        if (typeof activeNativeAudio.setPlaybackRate === 'function') {
          activeNativeAudio.setPlaybackRate(currentVoiceRate);
        } else {
          activeNativeAudio.playbackRate = currentVoiceRate;
        }
      }
    } catch {}
    try {
      await AsyncStorage.setItem(VOICE_RATE_KEY, String(currentVoiceRate));
    } catch {}
  },

  async initVoiceRate(): Promise<number> {
    try {
      const stored = await AsyncStorage.getItem(VOICE_RATE_KEY);
      if (stored) {
        const parsed = parseFloat(stored);
        if (!isNaN(parsed) && parsed >= 0.8 && parsed <= 1.5) {
          currentVoiceRate = parsed;
        }
      }
    } catch {}
    return currentVoiceRate;
  },

  getVoicePitch(): number {
    return currentVoicePitch;
  },

  async setVoicePitch(pitch: number): Promise<void> {
    currentVoicePitch = Math.min(1.6, Math.max(0.8, pitch));
    try {
      await AsyncStorage.setItem(VOICE_PITCH_KEY, String(currentVoicePitch));
    } catch {}
  },

  async initVoicePitch(): Promise<number> {
    try {
      const stored = await AsyncStorage.getItem(VOICE_PITCH_KEY);
      if (stored) {
        const parsed = parseFloat(stored);
        if (!isNaN(parsed) && parsed >= 0.8 && parsed <= 1.6) {
          currentVoicePitch = parsed;
        }
      }
    } catch {}
    return currentVoicePitch;
  },

  setSoundEnabled(enabled: boolean): void {
    globalSoundEnabled = enabled;
    if (!enabled) {
      this.stop();
    }
  },

  isSoundEnabled(): boolean {
    return globalSoundEnabled;
  },

  getLanguageLocale(lang: AppLanguage): string {
    switch (lang) {
      case 'gu':
        return 'gu-IN';
      case 'hi':
        return 'hi-IN';
      case 'en':
      default:
        return 'en-US';
    }
  },

  async loadNativeVoices(): Promise<Speech.Voice[]> {
    if (isNativeVoicesLoaded && cachedNativeVoices.length > 0) {
      return cachedNativeVoices;
    }
    try {
      if (Platform.OS !== 'web') {
        if (!nativeVoicesInFlightPromise) {
          nativeVoicesInFlightPromise = Speech.getAvailableVoicesAsync()
            .then((voices) => {
              if (voices && voices.length > 0) {
                cachedNativeVoices = voices;
                isNativeVoicesLoaded = true;
              }
              return cachedNativeVoices;
            })
            .catch(() => cachedNativeVoices)
            .finally(() => {
              nativeVoicesInFlightPromise = null;
            });
        }
        const timeoutPromise = new Promise<Speech.Voice[]>((resolve) =>
          setTimeout(() => resolve(cachedNativeVoices), 1500)
        );
        await Promise.race([nativeVoicesInFlightPromise, timeoutPromise]);
      }
    } catch {
      // Native voices unavailable or mocked in testing environment
    }
    return cachedNativeVoices;
  },

  async speak(
    text: string,
    lang: AppLanguage = 'en',
    enabledOrOnDone?: boolean | (() => void),
    onDone?: () => void
  ): Promise<void> {
    let enabled: boolean | undefined = undefined;
    let doneCb: (() => void) | undefined = onDone;
    if (typeof enabledOrOnDone === 'function') {
      doneCb = enabledOrOnDone;
    } else if (typeof enabledOrOnDone === 'boolean') {
      enabled = enabledOrOnDone;
    }

    const isAllowed = enabled !== undefined ? enabled : globalSoundEnabled;
    if (!isAllowed || !globalSoundEnabled || !text) {
      if (doneCb) {
        try {
          doneCb();
        } catch {}
      }
      return;
    }

    try {
      // Invalidate queued chunks before stopping the player that owns them.
      const requestId = ++currentSpeechRequestId;
      this.stopInternal(false);

      // Ensure content script matches intended voice language
      const effectiveLang = detectContentLanguage(text, lang);
      const normalizedText = normalizeSpeechText(text, effectiveLang);
      if (!normalizedText) {
        if (doneCb) {
          try {
            doneCb();
          } catch {}
        }
        return;
      }

      // Browser: prefer bundled recordings and matching browser voices.
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        if (!globalSoundEnabled || requestId !== currentSpeechRequestId) {
          if (doneCb) {
            try {
              doneCb();
            } catch {}
          }
          return;
        }

        // Priority 0: Check offline local bundled asset first
        const offlineKey = `${effectiveLang}:${normalizedText}`;
        const localAudioUrl = WEB_PROMPT_AUDIO_MAP[offlineKey] || WEB_PROMPT_AUDIO_MAP[normalizedText];

        if (localAudioUrl && currentVoiceGender === 'female') {
          this.speakWebNativeAudio(normalizedText, effectiveLang, requestId, doneCb);
          return;
        }

        // Check if Web Speech Synthesis actually has a compatible high-quality voice for this language
        const voices = this.getAvailableWebVoices();
        if (effectiveLang === 'en') {
          const bestWebVoice = selectBestVoice(voices, effectiveLang, currentVoiceGender);
          const bestName = (bestWebVoice?.name || '').toLowerCase();
          const bestLang = (bestWebVoice?.lang || '').toLowerCase();
          const isWebIndianEnglish = isIndianEnglishWebVoice(bestWebVoice);
          const isLegacyDesktopOnly =
            bestName.includes('desktop') &&
            !bestName.includes('natural') &&
            !bestName.includes('neural') &&
            !bestName.includes('online') &&
            !bestName.includes('google') &&
            !bestLang.startsWith('en-in');
          if (bestWebVoice && !isLegacyDesktopOnly && isWebIndianEnglish) {
            this.speakWebSynthesis(normalizedText, effectiveLang, requestId, doneCb, undefined, true, true, bestWebVoice);
          } else {
            this.speakWebNativeAudio(normalizedText, effectiveLang, requestId, doneCb);
          }
          return;
        }
        const preferredVoices = voices.filter((voice) =>
          isPreferredIndicWebVoice(voice, effectiveLang) &&
          (currentVoiceGender !== 'male' || isMaleVoiceName(voice.name))
        );
        const voice = selectBestVoice(preferredVoices, effectiveLang, currentVoiceGender);
        if (voice) {
          this.speakWebSynthesis(normalizedText, effectiveLang, requestId, doneCb, undefined, true, true, voice);
        } else {
          this.speakWebNativeAudio(normalizedText, effectiveLang, requestId, doneCb);
        }
        return;
      }

      // Android and iOS: bundled or backend audio, then a matching device voice.
      if (effectiveLang === 'en' && currentVoiceGender !== 'female') {
        this.speakNativeSpeech(normalizedText, effectiveLang, requestId, doneCb);
        return;
      }
      this.speakNativeAudio(normalizedText, effectiveLang, requestId, doneCb).catch(() =>
        this.speakNativeSpeech(normalizedText, effectiveLang, requestId, doneCb)
      );
    } catch (e) {
      if (IS_DEV) console.log('Audio speak error:', e);
      if (doneCb) {
        try {
          doneCb();
        } catch {}
      }
    }
  },

  async speakNativeAudio(
    text: string,
    lang: AppLanguage,
    requestId: number,
    onDone?: () => void,
    narration?: { onProgress: (progress: number) => void; onUnavailable: () => void }
  ): Promise<void> {
    const fallBack = narration?.onUnavailable ?? (() => {
      void this.speakNativeSpeech(text, lang, requestId, onDone);
    });
    if (!createAudioPlayerFn || !globalSoundEnabled) {
      fallBack();
      return;
    }

    ensureNativeAudioMode().catch(() => {});

    // Priority 0: Check offline pre-bundled asset first for 100% offline, zero-latency, identical playback
    const offlineKey = `${lang}:${text}`;
    const bundledSource = currentVoiceGender === 'female'
      ? PROMPT_AUDIO_MAP[offlineKey] ?? PROMPT_AUDIO_MAP[text]
      : undefined;
    const localSource = !narration ? bundledSource : undefined;
    if (!localSource && lang !== 'en' && !narration && SERVER_VOICE_ENABLED) {
      const chunks = this.splitIntoSpeechChunks(text, 180, (chunk) => maskPrivateNames(chunk, lang).length);
      if (chunks.length > 1) {
        let index = 0;
        const next = () => {
          if (index === chunks.length || requestId !== currentSpeechRequestId || !globalSoundEnabled) {
            onDone?.();
            return;
          }
          void this.speakNativeAudio(chunks[index++], lang, requestId, next);
        };
        next();
        return;
      }
    }
    const remoteUrl = isCloudTtsOff()
      ? null
      : (lang === 'en' || !SERVER_VOICE_ENABLED ? null : buildTtsUrl(text, lang));
    const cachedNativeUri = !localSource && remoteUrl ? preloadedNativeTtsFiles.get(remoteUrl) : undefined;
    const targetSource = localSource ||
      (cachedNativeUri ? { uri: cachedNativeUri } : remoteUrl);
    if (!targetSource) {
      fallBack();
      return;
    }

    if (requestId !== currentSpeechRequestId || !globalSoundEnabled) {
      emitSpeechLoading(false);
      if (onDone) try { onDone(); } catch {}
      return;
    }

    const rate = this.getEffectiveSpeechRate(lang);

    try {
      // Interrupt the previous phrase; its onDone still fires so its caller does not hang.
      releaseActiveNativeAudio();

      let started = false;
      let finished = false;
      let player: AudioPlayer | null = null;

      const finishOnce = () => {
        if (finished) return;
        finished = true;
        clearTimeout(fallbackTimer);
        emitSpeechLoading(false);
        if (activeNativeFinish === finishOnce) activeNativeFinish = null;
        if (!narration) emitSpeechEnd();
        if (activeNativeAudio === player) {
          activeNativeAudio = null;
        }
        try {
          if (player && typeof player.remove === 'function') player.remove();
        } catch {}
        if (onDone) {
          try {
            onDone();
          } catch {}
        }
      };

      const handleUnavailable = () => {
        if (finished || requestId !== currentSpeechRequestId || !globalSoundEnabled) return;
        finished = true;
        clearTimeout(fallbackTimer);
        emitSpeechLoading(false);
        if (cachedNativeUri && remoteUrl) {
          preloadedNativeTtsFiles.delete(remoteUrl);
        }
        if (activeNativeAudio === player) activeNativeAudio = null;
        if (activeNativeFinish === finishOnce) activeNativeFinish = null;
        try {
          player?.pause();
          player?.remove();
        } catch {}
        fallBack();
      };
      const fallbackTimer = setTimeout(handleUnavailable, localSource || cachedNativeUri ? 2000 : 12000);
      if (!localSource && !cachedNativeUri) emitSpeechLoading(true);

      // Attempt 1: expo-audio player
      if (createAudioPlayerFn) {
        try {
          player = createAudioPlayerFn(targetSource);
          if (player) {
            activeNativeAudio = player;
            activeNativePaused = false;
            activeNativeFinish = finishOnce;
            try {
              player.shouldCorrectPitch = true;
              player.setPlaybackRate(rate);
            } catch {}

            if (typeof player.addListener === 'function') {
              player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
                if (finished || requestId !== currentSpeechRequestId) return;
                if (status?.playing && !started) {
                  started = true;
                  try {
                    player!.shouldCorrectPitch = true;
                    player!.setPlaybackRate(rate);
                  } catch {}
                  emitSpeechLoading(false);
                  clearTimeout(fallbackTimer);
                  emitSpeechStart();
                }
                if (status?.duration && status.duration > 0 && typeof status.currentTime === 'number') {
                  const prog = Math.min(1, Math.max(0, status.currentTime / status.duration));
                  if (narration) narration.onProgress(prog);
                  else emitWordBoundary({
                    progress: prog,
                    charIndex: Math.floor(prog * text.length),
                    sessionId: requestId,
                  });
                }
                if (status?.didJustFinish) {
                  finishOnce();
                }
                if (status?.error || status?.playbackState === 'error') {
                  if (!started) handleUnavailable();
                  else finishOnce();
                }
              });
            }

            player.play();
            return;
          }
        } catch (playerErr) {
          if (IS_DEV) console.log('[AudioService] createAudioPlayerFn threw, using on-device speech:', playerErr);
          handleUnavailable();
          return;
        }
      }

      handleUnavailable();
    } catch (e) {
      if (IS_DEV) console.log('Native TTS audio playback failed:', e);
      fallBack();
    }
  },

  async speakNativeSpeech(
    normalizedText: string,
    effectiveLang: AppLanguage,
    requestId: number,
    doneCb?: () => void
  ): Promise<void> {
    try {
      const voices =
        isNativeVoicesLoaded && cachedNativeVoices.length > 0
          ? cachedNativeVoices
          : await this.loadNativeVoices();
      if (requestId !== currentSpeechRequestId) {
        if (doneCb) {
          try {
            doneCb();
          } catch {}
        }
        return;
      }

      const {
        targetLocale,
        targetText,
        selectedVoiceIdentifier,
        voiceIsActuallyMale,
      } = resolveNativeVoiceTarget(
        voices,
        normalizedText,
        effectiveLang,
        this.getLanguageLocale(effectiveLang),
        currentVoiceGender
      );
      if (effectiveLang !== 'en' && !selectedVoiceIdentifier) {
        isNativeVoicesLoaded = false;
        emitSpeechEnd();
        emitSpeechFailure('missing-device-voice');
        doneCb?.();
        return;
      }
      const isIndianNativeEnglish = targetLocale.toLowerCase().startsWith('en-in');
      const speechPitch = effectiveLang !== 'en' ? getIndicSpeechPitch()
        : !isIndianNativeEnglish && currentVoiceGender === 'female'
          ? 0.94
          : getCalibratedPitch(currentVoiceGender, currentVoicePitch, voiceIsActuallyMale);
      const baseEffectiveRate = this.getEffectiveSpeechRate(effectiveLang);
      let speechRate = baseEffectiveRate;
      if (effectiveLang === 'en') {
        speechRate = isIndianNativeEnglish
          ? Math.max(0.70, Math.round(baseEffectiveRate * 0.92 * 100) / 100)
          : Math.max(0.68, Math.round(baseEffectiveRate * 0.85 * 100) / 100);
      }

      let hasReceivedNativeBoundary = false;
      let nativeBoundaryFallbackInterval: ReturnType<typeof setInterval> | null = null;
      let initialLatencyTimer: ReturnType<typeof setTimeout> | null = null;

      const clearFallback = () => {
        if (initialLatencyTimer) {
          clearTimeout(initialLatencyTimer);
          initialLatencyTimer = null;
        }
        if (nativeBoundaryFallbackInterval) {
          clearInterval(nativeBoundaryFallbackInterval);
          nativeBoundaryFallbackInterval = null;
        }
      };

      // Android SpeechModule.kt passes options.language to Locale.Builder().setLanguage(it),
      // which throws IllformedLocaleException for hyphenated tags like "hi-IN" / "gu-IN".
      const nativeLocale = Platform.OS === 'android' ? targetLocale.split('-')[0] : targetLocale;

      const speechOptions: DeviceSpeechOptions = {
        language: nativeLocale,
        pitch: speechPitch,
        rate: speechRate,
        onStart: () => {
          if (requestId === currentSpeechRequestId) {
            // Android native AudioTrack buffer latency:
            // TextToSpeech.speak() on Android fires onStart when synthesis begins in the service,
            // but the first sound does not exit the mobile speaker until ~340ms later.
            const initialLatencyMs = Platform.OS === 'android' ? 340 : 0;

            const startTracking = () => {
              if (requestId !== currentSpeechRequestId) return;
              emitSpeechStart();

              const wordsList = targetText.match(/\S+/g) || [];
              if (wordsList.length > 0) {
                // Real Google TTS speech cadence for Indic storytelling:
                // Google TTS speaks Hindi/Gujarati at ~155-165 WPM.
                // Each weight unit is ~0.40 seconds scaled by speechRate.
                const secondsPerUnit = 0.40 / Math.max(0.75, speechRate);
                const timings = buildWordTimings(targetText, 0, effectiveLang, secondsPerUnit);
                const startTimestamp = Date.now();
                let lastReportedIdx = -1;

                nativeBoundaryFallbackInterval = setInterval(() => {
                  if (requestId !== currentSpeechRequestId || hasReceivedNativeBoundary) {
                    clearFallback();
                    return;
                  }
                  const elapsedSeconds = (Date.now() - startTimestamp) / 1000;
                  for (let i = 0; i < timings.length; i++) {
                    const item = timings[i];
                    if (elapsedSeconds >= item.startTime && elapsedSeconds < item.endTime + item.pauseAfter) {
                      if (i !== lastReportedIdx) {
                        lastReportedIdx = i;
                        emitWordBoundary({
                          wordIndex: i,
                          charIndex: item.startChar,
                          charLength: item.endChar - item.startChar,
                          progress: targetText.length > 0 ? item.startChar / targetText.length : 0,
                          sessionId: requestId,
                        });
                      }
                      break;
                    }
                  }
                }, 25);
              }
            };

            if (initialLatencyMs > 0) {
              initialLatencyTimer = setTimeout(startTracking, initialLatencyMs);
            } else {
              startTracking();
            }
          }
        },
        onBoundary: (event: SpeechBoundaryEvent) => {
          if (requestId === currentSpeechRequestId) {
            hasReceivedNativeBoundary = true;
            clearFallback();
            const charIndex = typeof event?.charIndex === 'number' ? event.charIndex : 0;
            const charLength = typeof event?.charLength === 'number' ? event.charLength : undefined;
            emitWordBoundary({
              charIndex,
              charLength,
              progress: targetText.length > 0 ? charIndex / targetText.length : 0,
              sessionId: requestId,
            });
          }
        },
        onStopped: () => {
          clearFallback();
          if (requestId === currentSpeechRequestId) {
            emitSpeechEnd();
          }
        },
        onError: (err) => {
          clearFallback();
          if (IS_DEV) console.log('Native speech error:', err);
          if (requestId === currentSpeechRequestId) {
            if (effectiveLang === 'en' && selectedVoiceIdentifier) {
              try {
                speakDeviceText(targetText, {
                  language: nativeLocale,
                  pitch: speechPitch,
                  rate: speechRate,
                  onBoundary: (event: SpeechBoundaryEvent) => {
                    if (requestId === currentSpeechRequestId) {
                      const charIndex = typeof event?.charIndex === 'number' ? event.charIndex : 0;
                      const charLength = typeof event?.charLength === 'number' ? event.charLength : undefined;
                      emitWordBoundary({
                        charIndex,
                        charLength,
                        progress: targetText.length > 0 ? charIndex / targetText.length : 0,
                      });
                    }
                  },
                  onStopped: () => {
                    if (requestId === currentSpeechRequestId) {
                      emitSpeechEnd();
                    }
                  },
                  onError: () => {
                    if (requestId === currentSpeechRequestId) {
                      emitSpeechEnd();
                      if (doneCb) try { doneCb(); } catch {}
                    }
                  },
                  onDone: () => {
                    if (requestId === currentSpeechRequestId) {
                      emitSpeechEnd();
                      if (doneCb) try { doneCb(); } catch {}
                    }
                  },
                });
                return;
              } catch {}
            }
            emitSpeechEnd();
            if (doneCb) {
              try {
                doneCb();
              } catch {}
            }
          }
        },
        onDone: () => {
          clearFallback();
          if (requestId === currentSpeechRequestId) {
            emitSpeechEnd();
            if (doneCb) {
              try {
                doneCb();
              } catch {}
            }
          }
        },
      };
      if (selectedVoiceIdentifier) {
        speechOptions.voice = selectedVoiceIdentifier;
      }
      speakDeviceText(targetText, speechOptions);
    } catch (e) {
      if (IS_DEV) console.log('Native speech error:', e);
      if (doneCb) {
        try {
          doneCb();
        } catch {}
      }
    }
  },

  getAvailableWebVoices(): SpeechSynthesisVoice[] {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      if (cachedWebVoices && cachedWebVoices.length > 0) return cachedWebVoices;
      try {
        const v = window.speechSynthesis.getVoices();
        if (v && v.length > 0) {
          cachedWebVoices = v;
          return v;
        }
      } catch {}
    }
    return cachedWebVoices || [];
  },

  splitIntoSpeechChunks(
    text: string,
    maxLen: number = 180,
    measure: (chunk: string) => number = (chunk) => chunk.length
  ): string[] {
    if (!text || measure(text) <= maxLen) return text ? [text] : [];
    const sentences = text.match(/[^।!?.।\n]+[।!?.।\n]*/g) || [text];
    const chunks: string[] = [];
    let cur = '';

    const pushChunk = (str: string) => {
      let current = '';
      for (const word of str.match(/\S+/g) || []) {
        const next = current ? current + ' ' + word : word;
        if (current && measure(next) > maxLen) {
          chunks.push(current);
          current = word;
        } else {
          current = next;
        }
      }
      if (current) chunks.push(current);
    };

    for (const rawS of sentences) {
      const s = rawS.trim();
      if (!s) continue;

      // If a single sentence exceeds maxLen, break it safely at clause / comma boundaries
      const subSentences: string[] = measure(s) > maxLen ? s.split(/([,،;:]\s*)/).filter(Boolean) : [s];
      const atomicParts: string[] = [];
      for (let i = 0; i < subSentences.length; i++) {
        if (/^[,،;:]\s*$/.test(subSentences[i]) && atomicParts.length > 0) {
          atomicParts[atomicParts.length - 1] += subSentences[i];
        } else {
          atomicParts.push(subSentences[i]);
        }
      }

      for (const part of atomicParts) {
        if (!cur) {
          cur = part;
        } else if (measure(cur + ' ' + part) <= maxLen) {
          cur = cur + ' ' + part;
        } else {
          pushChunk(cur);
          cur = part;
        }
      }
    }
    if (cur.trim()) {
      pushChunk(cur);
    }
    return chunks.length > 0 ? chunks : [text];
  },

  speakWebNativeAudio(
    text: string,
    lang: AppLanguage,
    requestId: number,
    onDone?: () => void,
    allowFallback: boolean = true,
    skipBundled: boolean = false
  ): void {
    if (typeof window === 'undefined') {
      if (onDone) {
        try { onDone(); } catch {}
      }
      return;
    }
    if (requestId !== currentSpeechRequestId || !globalSoundEnabled) {
      if (onDone) {
        try { onDone(); } catch {}
      }
      return;
    }

    if (typeof Audio === 'undefined') {
      if (allowFallback) {
        this.speakWebSynthesis(text, lang, requestId, onDone, undefined, false);
      } else {
        onDone?.();
      }
      return;
    }

    let hasEnded = false;
    const finishOnce = () => {
      if (hasEnded) return;
      hasEnded = true;
      emitSpeechEnd();
      if (onDone) {
        try {
          onDone();
        } catch {}
      }
    };

    try {
      if (activeWebAudio) {
        try {
          activeWebAudio.pause();
          activeWebAudio.src = '';
          activeWebAudio.currentTime = 0;
        } catch {}
        activeWebAudio = null;
      }

      // Priority 0: Check offline local bundled asset first
      const offlineKey = `${lang}:${text}`;
      const localAudioUrl = currentVoiceGender === 'female' && !skipBundled
        ? WEB_PROMPT_AUDIO_MAP[offlineKey] ?? WEB_PROMPT_AUDIO_MAP[text]
        : undefined;

      const effectiveRate = this.getEffectiveSpeechRate(lang);

      if (localAudioUrl) {
        const audio = new Audio(localAudioUrl);
        activeWebAudio = audio;
        audio.defaultPlaybackRate = effectiveRate;
        audio.playbackRate = effectiveRate;
        try {
          audio.preservesPitch = true;
        } catch {}

        audio.onloadedmetadata = () => {
          try { audio.playbackRate = effectiveRate; } catch {}
        };
        audio.onplay = () => {
          try { audio.playbackRate = effectiveRate; } catch {}
          emitSpeechStart();
        };

        audio.ontimeupdate = () => {
          if (audio.duration && audio.duration > 0 && !isNaN(audio.duration)) {
            const progress = Math.min(1, Math.max(0, audio.currentTime / audio.duration));
            emitWordBoundary({
              charIndex: Math.floor(progress * text.length),
              progress,
            });
          }
        };

        audio.onended = () => {
          if (activeWebAudio === audio) activeWebAudio = null;
          finishOnce();
        };

        audio.onerror = () => {
          if (requestId !== currentSpeechRequestId || activeWebAudio !== audio) return;
          if (activeWebAudio === audio) activeWebAudio = null;
          this.speakWebNativeAudio(text, lang, requestId, onDone, allowFallback, true);
        };

        audio.play().catch((err) => {
          const errName = (err as { name?: string } | null)?.name;
          if (errName === 'AbortError' || requestId !== currentSpeechRequestId || activeWebAudio !== audio) {
            return;
          }
          if (activeWebAudio === audio) activeWebAudio = null;
          this.speakWebNativeAudio(text, lang, requestId, onDone, allowFallback, true);
        });
        return;
      }

      // Request bounded chunks from the backend for longer prompts.
      const chunks = this.splitIntoSpeechChunks(text, lang === 'en' ? 240 : 180, (chunk) => maskPrivateNames(chunk, lang).length);
      if (chunks.length === 0) {
        finishOnce();
        return;
      }

      if (!SERVER_VOICE_ENABLED || (lang !== 'en' && isCloudTtsOff())) {
        if (allowFallback && (lang !== 'en' || 'speechSynthesis' in window)) {
          this.speakWebSynthesis(text, lang, requestId, onDone, undefined, false);
        } else {
          finishOnce();
        }
        return;
      }

      const apiBase = safeGetApiBaseUrl();
      const chunkRate =
        lang === 'en'
          ? Math.max(0.72, Math.min(1.15, Math.round((currentVoiceRate || 1.0) * 0.90 * 100) / 100))
          : effectiveRate;
      const totalGlobalWords = Math.max(1, (text.match(/\S+/g) || []).length);
      let currentChunkIdx = 0;
      let cumulativeChars = 0;
      let cumulativeWords = 0;

      const playNextChunk = () => {
        if (currentChunkIdx >= chunks.length || requestId !== currentSpeechRequestId) {
          finishOnce();
          return;
        }

        const chunkText = chunks[currentChunkIdx];
        const foundOffset = text.indexOf(chunkText, cumulativeChars);
        const chunkStartOffset = foundOffset >= 0 ? foundOffset : cumulativeChars;
        const chunkChars = chunkText.length;
        const chunkWordOffset = cumulativeWords;

        const wordsMatch = chunkText.match(/\S+/g);
        const chunkWordCount = wordsMatch ? wordsMatch.length : 0;

        const proxyUrl =
          lang === 'en'
            ? `${apiBase}/tts/indian.mp3?v=2&lang=en&text=${encodeURIComponent(maskPrivateNames(chunkText, lang))}`
            : buildTtsUrl(chunkText, lang);
        const cachedBlobUrl = preloadedWebAudioBlobs.get(proxyUrl);
        const audio = new Audio(cachedBlobUrl || proxyUrl);
        activeWebAudio = audio;
        audio.defaultPlaybackRate = chunkRate;
        audio.playbackRate = chunkRate;
        try {
          audio.preservesPitch = true;
        } catch {}

        let chunkTimings: WordTiming[] = [];
        let lastReportedTimingIdx = -1;
        let trackInterval: ReturnType<typeof setInterval> | null = null;

        const ensureTimings = () => {
          if (chunkTimings.length === 0 && audio.duration && audio.duration > 0 && !isNaN(audio.duration)) {
            chunkTimings = buildWordTimings(chunkText, audio.duration, lang);
          }
        };

        const updateWordPosition = () => {
          if (requestId !== currentSpeechRequestId || !activeWebAudio || activeWebAudio !== audio) {
            if (trackInterval) clearInterval(trackInterval);
            return;
          }
          ensureTimings();
          if (chunkTimings.length === 0) return;

          const t = audio.currentTime;
          for (let i = 0; i < chunkTimings.length; i++) {
            const item = chunkTimings[i];
            if (t >= item.startTime && t < item.endTime + item.pauseAfter) {
              if (i !== lastReportedTimingIdx) {
                lastReportedTimingIdx = i;
                emitWordBoundary({
                  wordIndex: chunkWordOffset + i,
                  charIndex: chunkStartOffset + item.startChar,
                  charLength: item.endChar - item.startChar,
                  progress: text.length > 0 ? (chunkStartOffset + item.startChar) / text.length : 0,
                  sessionId: requestId,
                });
              }
              break;
            }
          }
        };

        audio.onloadedmetadata = () => {
          try { audio.playbackRate = chunkRate; } catch {}
          ensureTimings();
        };
        audio.ondurationchange = ensureTimings;

        audio.onplay = () => {
          try { audio.playbackRate = chunkRate; } catch {}
          if (currentChunkIdx === 0) {
            emitSpeechStart();
          }
          ensureTimings();
          updateWordPosition();
          if (trackInterval) clearInterval(trackInterval);
          trackInterval = setInterval(updateWordPosition, 25);
        };

        audio.ontimeupdate = updateWordPosition;

        audio.onpause = () => {
          if (trackInterval) clearInterval(trackInterval);
        };

        audio.onended = () => {
          if (trackInterval) clearInterval(trackInterval);
          cumulativeWords += chunkWordCount;
          cumulativeChars = chunkStartOffset + chunkChars;
          currentChunkIdx++;
          if (currentChunkIdx < chunks.length) {
            playNextChunk();
          } else {
            if (activeWebAudio === audio) activeWebAudio = null;
            finishOnce();
          }
        };

        let chunkErrored = false;

        const advanceChunk = () => {
          if (requestId !== currentSpeechRequestId) return;
          cumulativeWords += chunkWordCount;
          cumulativeChars = chunkStartOffset + chunkChars;
          currentChunkIdx++;
          playNextChunk();
        };
        const fallbackChunkOrAdvance = () => {
          if (activeWebAudio === audio) activeWebAudio = null;
          if (allowFallback && typeof window !== 'undefined' && 'speechSynthesis' in window) {
            this.speakWebSynthesis(
              chunkText,
              lang,
              requestId,
              advanceChunk,
              {
                startWordIndex: chunkWordOffset,
                totalGlobalWords,
                startChar: chunkStartOffset,
              },
              false,
              false
            );
            return;
          }
          advanceChunk();
        };
        const handleChunkFallbackOrAdvance = () => {
          if (chunkErrored || requestId !== currentSpeechRequestId || activeWebAudio !== audio) return;
          chunkErrored = true;
          if (trackInterval) clearInterval(trackInterval);
          if (lang !== 'en') noteCloudTtsFailure(proxyUrl);
          fallbackChunkOrAdvance();
        };

        audio.onerror = handleChunkFallbackOrAdvance;

        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch((err) => {
            const errName = (err as { name?: string } | null)?.name;
            // Intentional stop/pause during rapid navigation rejects play() with AbortError; ignore cleanly.
            if (errName === 'AbortError' || requestId !== currentSpeechRequestId || activeWebAudio !== audio) {
              return;
            }
            if (IS_DEV) console.log('Web proxy audio failed:', errName);
            handleChunkFallbackOrAdvance();
          });
        }
      };

      playNextChunk();
    } catch {
      finishOnce();
    }
  },

  speakWebSynthesis(
    text: string,
    lang: AppLanguage,
    requestId?: number,
    onDone?: () => void,
    sentenceContext?: { startWordIndex: number; totalGlobalWords: number; startChar?: number },
    allowFallback: boolean = true,
    emitEndOnFinish: boolean = true,
    preferredVoice?: SpeechSynthesisVoice,
    onUnavailable?: () => void,
  ): void {
    const effectiveRequestId = requestId ?? currentSpeechRequestId;
    const playLocalSpeech = async (localLang: 'hi' | 'gu') => {
      if (effectiveRequestId !== currentSpeechRequestId || !globalSoundEnabled) return;
      const playback: NonNullable<typeof activeLocalSpeech> = { paused: false, controller: new AbortController() };
      activeLocalSpeech = playback;
      emitSpeechLoading(true);
      const isCurrent = () => activeLocalSpeech === playback && effectiveRequestId === currentSpeechRequestId;
      const finish = (completion = onDone) => {
        if (!isCurrent()) return;
        if (playback.url) URL.revokeObjectURL(playback.url);
        activeLocalSpeech = null;
        activeWebAudio = null;
        if (emitEndOnFinish) emitSpeechEnd();
        completion?.();
      };
      const fail = () => {
        if (!isCurrent()) return;
        emitSpeechFailure('local-voice-error');
        finish(onUnavailable ?? onDone);
      };

      try {
        const audioData = await synthesizeLocalWebSpeech(text, localLang, currentVoiceGender, getIndicSpeechPitch(), playback.controller.signal);
        if (!isCurrent() || !globalSoundEnabled) return;
        playback.url = URL.createObjectURL(audioData);
        const audio = new Audio(playback.url);
        activeWebAudio = audio;
        const localRate = this.getEffectiveSpeechRate(localLang);
        audio.defaultPlaybackRate = localRate;
        audio.playbackRate = localRate;
        try {
          audio.preservesPitch = true;
        } catch {}
        let started = false;
        let timings: WordTiming[] = [];
        let lastWord = -1;
        audio.onloadedmetadata = () => {
          try { audio.playbackRate = localRate; } catch {}
        };
        audio.onplay = () => {
          if (!isCurrent() || started) return;
          started = true;
          try { audio.playbackRate = localRate; } catch {}
          emitSpeechStart();
        };
        audio.ontimeupdate = () => {
          if (!isCurrent() || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
          if (!timings.length) timings = buildWordTimings(text, audio.duration, localLang);
          const index = timings.findIndex(word => audio.currentTime < word.endTime + word.pauseAfter);
          if (index < 0 || index === lastWord) return;
          lastWord = index;
          const word = timings[index];
          emitWordBoundary({
            wordIndex: (sentenceContext?.startWordIndex ?? 0) + index,
            charIndex: (sentenceContext?.startChar ?? 0) + word.startChar,
            charLength: word.endChar - word.startChar,
            progress: sentenceContext
              ? (sentenceContext.startWordIndex + index) / sentenceContext.totalGlobalWords
              : audio.currentTime / audio.duration,
            sessionId: effectiveRequestId,
          });
        };
        audio.onended = () => finish();
        audio.onerror = fail;
        playback.play = () => {
          void audio.play().catch(error => {
            if (playback.paused && error?.name === 'AbortError') return;
            fail();
          });
        };
        if (!playback.paused) playback.play();
      } catch (error) {
        if (!/cancel/i.test(String(error))) {
          if (IS_DEV) console.log('Local web speech error:', error);
        }
        fail();
      }
    };

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (typeof window !== 'undefined' && lang !== 'en') {
        void playLocalSpeech(lang);
        return;
      }
      if (onDone) {
        try { onDone(); } catch {}
      }
      return;
    }
    if (effectiveRequestId !== currentSpeechRequestId) {
      if (onDone) {
        try { onDone(); } catch {}
      }
      return;
    }

    try {
      const isSpeakingOrPending = window.speechSynthesis.speaking || window.speechSynthesis.pending;
      if (isSpeakingOrPending) {
        window.speechSynthesis.cancel();
      }
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      const executeSpeak = () => {
        if (effectiveRequestId !== currentSpeechRequestId) {
          if (onDone) {
            try { onDone(); } catch {}
          }
          return;
        }
        if (!globalSoundEnabled) {
          if (onDone) {
            try { onDone(); } catch {}
          }
          return;
        }

        let voices = cachedWebVoices;
        if (!voices || voices.length === 0) {
          voices = window.speechSynthesis.getVoices();
          if (voices && voices.length > 0) cachedWebVoices = voices;
        }

        const cacheKey = `${lang}:${currentVoiceGender}`;
        let selectedVoice = voiceCache.get(cacheKey) || null;
        if (!selectedVoice && voices && voices.length > 0) {
          selectedVoice = selectBestVoice(voices, lang, currentVoiceGender);
          if (selectedVoice) {
            voiceCache.set(cacheKey, selectedVoice);
          }
        }

        const effectiveVoice = preferredVoice ?? selectedVoice;
        if (lang !== 'en' && (!effectiveVoice || !isPreferredIndicWebVoice(effectiveVoice, lang))) {
          if (allowFallback && SERVER_VOICE_ENABLED && !isCloudTtsOff()) {
            this.speakWebNativeAudio(text, lang, effectiveRequestId, onDone, false);
            return;
          }
          void playLocalSpeech(lang);
          return;
        }
        selectedVoice = effectiveVoice;

        const finalText = text;
        const spokenText =
          lang === 'en'
            ? finalText.replace(/\s*[;—–]\s*/g, ', ').replace(/\.\s+/g, ', ')
            : finalText;
        const utterance = new SpeechSynthesisUtterance(spokenText);
        activeUtterance = utterance;
        window.__activeUtterance = utterance;
        window.__kidsUtterance = utterance;
        if (selectedVoice) utterance.voice = selectedVoice;
        utterance.lang = selectedVoice?.lang || this.getLanguageLocale(lang);

        // Language-calibrated natural pitch and storytelling pace for kids
        const voiceIsActuallyMale = selectedVoice ? isMaleVoiceName(selectedVoice.name || '') : false;
        const basePitch = getCalibratedPitch(currentVoiceGender, currentVoicePitch, voiceIsActuallyMale);
        const baseEffectiveRate = this.getEffectiveSpeechRate(lang);
        const selectedName = (selectedVoice?.name || '').toLowerCase();
        const selectedLang = (selectedVoice?.lang || '').toLowerCase();
        const isIndianEnglishVoice =
          selectedLang.startsWith('en-in') ||
          selectedName.includes('india') ||
          selectedName.includes('neerja') ||
          selectedName.includes('heera') ||
          selectedName.includes('prabhat');
        // Foreign browser voices (US/UK) speak noticeably faster & higher-pitched than Indian teachers
        const speechRate =
          lang === 'en'
            ? isIndianEnglishVoice
              ? Math.max(0.70, Math.round(baseEffectiveRate * 0.90 * 100) / 100)
              : Math.max(0.66, Math.round(baseEffectiveRate * 0.80 * 100) / 100)
            : baseEffectiveRate;
        const speechPitch = lang !== 'en' ? getIndicSpeechPitch()
          : !isIndianEnglishVoice && currentVoiceGender === 'female'
            ? 0.94
            : basePitch;

        utterance.pitch = speechPitch;
        utterance.rate = speechRate;
        utterance.volume = 1.0;

        let hasUtteranceEnded = false;
        let hasReceivedWebBoundary = false;
        let webBoundaryFallbackInterval: ReturnType<typeof setInterval> | null = null;
        const clearWebFallback = () => {
          if (webBoundaryFallbackInterval) {
            clearInterval(webBoundaryFallbackInterval);
            webBoundaryFallbackInterval = null;
          }
        };

        utterance.onstart = () => {
          emitSpeechStart();
          if (effectiveRequestId !== currentSpeechRequestId) return;

          const startWordIdx = sentenceContext?.startWordIndex ?? 0;
          const startCharOffset = sentenceContext?.startChar ?? 0;
          const totalWords = sentenceContext?.totalGlobalWords;
          const baseWords = text.match(/\S+/g) || [];
          const firstWord = baseWords[0];
          if (firstWord) {
            const firstLen = firstWord.length;
            emitWordBoundary({
              wordIndex: startWordIdx,
              charIndex: startCharOffset,
              charLength: firstLen,
              progress: 0,
              sessionId: effectiveRequestId,
            });

            // Browser voices on PC (especially Indic and Online/Natural voices) rarely emit onboundary;
            // drive synchronized word highlights from estimated cadence until native onboundary arrives.
            const secondsPerUnit = 0.38 / Math.max(0.70, speechRate);
            const timings = buildWordTimings(text, 0, lang, secondsPerUnit);
            let startTimestamp = Date.now();
            let pausedAtMs: number | null = null;
            let lastFallbackIdx = 0;

            clearWebFallback();
            webBoundaryFallbackInterval = setInterval(() => {
              if (
                hasUtteranceEnded ||
                hasReceivedWebBoundary ||
                effectiveRequestId !== currentSpeechRequestId ||
                activeUtterance !== utterance
              ) {
                clearWebFallback();
                return;
              }
              const isPausedNow = typeof window !== 'undefined' && window.speechSynthesis?.paused;
              if (isPausedNow) {
                if (pausedAtMs === null) pausedAtMs = Date.now();
                return;
              }
              if (pausedAtMs !== null) {
                startTimestamp += Math.max(0, Date.now() - pausedAtMs);
                pausedAtMs = null;
              }
              const elapsedSeconds = (Date.now() - startTimestamp) / 1000;
              for (let i = 0; i < timings.length; i++) {
                const item = timings[i];
                const isLast = i === timings.length - 1;
                if (elapsedSeconds >= item.startTime && (isLast || elapsedSeconds < item.endTime + item.pauseAfter)) {
                  if (i > lastFallbackIdx) {
                    lastFallbackIdx = i;
                    const globalIdx = startWordIdx + i;
                    emitWordBoundary({
                      wordIndex: globalIdx,
                      charIndex: startCharOffset + item.startChar,
                      charLength: item.endChar - item.startChar,
                      progress:
                        totalWords && totalWords > 0
                          ? globalIdx / totalWords
                          : text.length > 0
                            ? item.startChar / text.length
                            : 0,
                      sessionId: effectiveRequestId,
                    });
                  }
                  break;
                }
              }
            }, 25);
          }
        };

        utterance.onboundary = (event: SpeechSynthesisEvent) => {
          if (event?.name && event.name !== 'word') {
            return;
          }
          hasReceivedWebBoundary = true;
          clearWebFallback();
          const charIndex = typeof event?.charIndex === 'number' ? event.charIndex : 0;
          const charLength = typeof event?.charLength === 'number' ? event.charLength : undefined;

          let targetWordIndex: number | undefined;
          if (sentenceContext) {
            let localIdx = 0;
            let runningChar = 0;
            const words = text.match(/\S+/g) || [];
            for (let i = 0; i < words.length; i++) {
              const wStart = text.indexOf(words[i], runningChar);
              const wEnd = wStart >= 0 ? wStart + words[i].length : runningChar + words[i].length;
              runningChar = wEnd;
              if (charIndex >= wStart && charIndex <= wEnd) {
                localIdx = i;
                break;
              }
            }
            targetWordIndex = sentenceContext.startWordIndex + localIdx;
          }

          emitWordBoundary({
            wordIndex: targetWordIndex,
            charIndex: sentenceContext?.startChar !== undefined ? sentenceContext.startChar + charIndex : charIndex,
            charLength,
            progress: finalText.length > 0 ? charIndex / finalText.length : 0,
            sessionId: effectiveRequestId,
          });
        };

        const finishUtteranceOnce = () => {
          clearWebFallback();
          if (hasUtteranceEnded) return;
          hasUtteranceEnded = true;
          if (effectiveRequestId === currentSpeechRequestId) {
            if (emitEndOnFinish) emitSpeechEnd();
            if (onDone) {
              try {
                onDone();
              } catch {}
            }
          }
        };

        utterance.onend = () => {
          if (activeUtterance === utterance) {
            activeUtterance = null;
            if (typeof window !== 'undefined') {
              window.__activeUtterance = null;
            }
          }
          finishUtteranceOnce();
        };

        utterance.onerror = (e) => {
          // 'interrupted' / 'canceled' are expected whenever speech is stopped on purpose
          // (navigation, a new line replacing the old one); only log real failures.
          const code = (e as SpeechSynthesisErrorEvent)?.error;
          if (code !== 'interrupted' && code !== 'canceled') {
            if (IS_DEV) console.log('Web speech error:', e);
            if (lang !== 'en' && effectiveRequestId === currentSpeechRequestId && activeUtterance === utterance) {
              clearWebFallback();
              hasUtteranceEnded = true;
              activeUtterance = null;
              window.__activeUtterance = null;
              window.__kidsUtterance = null;
              void playLocalSpeech(lang);
              return;
            }
            if (allowFallback) {
              if (activeUtterance === utterance) {
                activeUtterance = null;
                if (typeof window !== 'undefined') {
                  window.__activeUtterance = null;
                }
              }
              this.speakWebNativeAudio(text, lang, requestId || currentSpeechRequestId, onDone, false);
              return;
            }
          }
          if (activeUtterance === utterance) {
            activeUtterance = null;
            if (typeof window !== 'undefined') {
              window.__activeUtterance = null;
            }
          }
          finishUtteranceOnce();
        };

        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        window.speechSynthesis.speak(utterance);
      };

      // Zero-latency path: If no audio is currently speaking, execute immediately in current user gesture tick
      if (!isSpeakingOrPending) {
        executeSpeak();
      } else {
        // Cancel flush via microtask rather than 15ms macrotask to preserve click activation
        Promise.resolve().then(executeSpeak).catch(() => onDone?.());
      }
    } catch (err) {
      if (IS_DEV) console.log('Web speech synthesis error:', err);
      if (lang !== 'en') {
        void playLocalSpeech(lang);
        return;
      }
      if (onDone) {
        try {
          onDone();
        } catch {}
      }
    }
  },

  stopInternal(emitEnd: boolean = true): void {
    cancelAndroidSpeechWatchdog?.();
    activeLocalSpeech?.controller.abort();
    if (activeLocalSpeech?.url) URL.revokeObjectURL(activeLocalSpeech.url);
    activeLocalSpeech = null;
    try {
      activeSpeechHighlightStarted = false;
      activeSpeechHighlightSessionId = null;
      lastActiveWordBoundary = null;
      if (activeSentenceTimeout) {
        clearTimeout(activeSentenceTimeout);
        activeSentenceTimeout = null;
      }
      activeNarrationPauseHandler = null;
      activeNarrationResumeHandler = null;
      if (activeWebAudioList && activeWebAudioList.length > 0) {
        activeWebAudioList.forEach((audioItem) => {
          try {
            audioItem.onplay = null;
            audioItem.onpause = null;
            audioItem.onended = null;
            audioItem.onerror = null;
            audioItem.ontimeupdate = null;
            audioItem.onloadedmetadata = null;
            audioItem.ondurationchange = null;
            audioItem.pause();
            audioItem.currentTime = 0;
            audioItem.src = '';
            if (typeof audioItem.load === 'function') audioItem.load();
          } catch {}
        });
        activeWebAudioList = [];
      }
      if (activeWebAudio) {
        try {
          activeWebAudio.onplay = null;
          activeWebAudio.onpause = null;
          activeWebAudio.onended = null;
          activeWebAudio.onerror = null;
          activeWebAudio.ontimeupdate = null;
          activeWebAudio.onloadedmetadata = null;
          activeWebAudio.ondurationchange = null;
          activeWebAudio.pause();
          activeWebAudio.currentTime = 0;
          activeWebAudio.src = '';
          if (typeof activeWebAudio.load === 'function') activeWebAudio.load();
        } catch {}
        activeWebAudio = null;
      }
      releaseActiveNativeAudio();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        activeUtterance = null;
      }
      try {
        const stopRes = Speech.stop();
        if (stopRes && typeof stopRes.catch === 'function') {
          stopRes.catch(() => {});
        }
      } catch {}
      if (emitEnd) {
        emitSpeechEnd();
      }
    } catch {}
  },

  /** Never rejects: it is called fire-and-forget from ~60 places (navigation, taps, unmount). */
  async stop(): Promise<void> {
    currentSpeechRequestId++;
    emitSpeechLoading(false);
    try {
      this.stopInternal(true);
    } catch (e) {
      if (IS_DEV) console.log('Audio stop error:', e);
    }
  },

  /**
   * Pauses active narration and freezes the current highlighted word in place.
   */
  pause(): void {
    if (activeLocalSpeech) activeLocalSpeech.paused = true;
    try {
      activeNarrationPauseHandler?.();
    } catch {}
    if (activeNativeAudio && !activeNativePaused) {
      try {
        if (typeof activeNativeAudio.pause === 'function') activeNativeAudio.pause();
        activeNativePaused = true;
      } catch {}
    }
    if (activeWebAudio && !activeWebAudio.paused) {
      try {
        activeWebAudio.pause();
      } catch {}
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
          window.speechSynthesis.pause();
        }
      } catch {}
    }
    try {
      // iOS only; rejects on platforms without pause support.
      Speech.pause().catch(() => {});
    } catch {}
  },

  /**
   * Resumes active narration from the exact current audio position.
   */
  resume(): void {
    if (activeLocalSpeech) activeLocalSpeech.paused = false;
    try {
      activeNarrationResumeHandler?.();
    } catch {}
    if (activeNativeAudio && activeNativePaused) {
      try {
        if (typeof activeNativeAudio.play === 'function') activeNativeAudio.play();
        activeNativePaused = false;
      } catch {}
    }
    if (activeWebAudio && activeWebAudio.paused) {
      try {
        if (activeLocalSpeech?.play) activeLocalSpeech.play();
        else activeWebAudio.play().catch(() => {});
      } catch {}
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
      } catch {}
    }
    try {
      Speech.resume().catch(() => {});
    } catch {}
  },

  /**
   * Returns true if narration is currently paused.
   */
  isPaused(): boolean {
    if (activeLocalSpeech) return activeLocalSpeech.paused;
    if (activeNativeAudio) return activeNativePaused;
    if (activeWebAudio) return activeWebAudio.paused;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) return window.speechSynthesis.paused;
    return false;
  },

  /**
   * Pre-warms the SpeechSynthesis / audio subsystem for zero initial latency.
   */
  prewarmEngine(): void {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        if (cachedWebVoices.length === 0) {
          try {
            cachedWebVoices = window.speechSynthesis.getVoices();
          } catch {}
        }
        // Silent instant utterance to awaken browser audio subsystem
        const silentUtterance = new SpeechSynthesisUtterance(' ');
        silentUtterance.volume = 0;
        window.speechSynthesis.speak(silentUtterance);
      }
    } catch {}
  },

  /**
   * Speaks a short story line (choice feedback, finish message) from its recorded clip, in the
   * same voice and at the same speed as the story pages. When the language has no recorded clips,
   * or the clip cannot be played, `fallback` speaks it with the normal voice instead.
   */
  async playStoryClip(
    text: string,
    lang: AppLanguage,
    storyId: string | undefined,
    clip: string,
    fallback: () => void
  ): Promise<void> {
    if (!text) return;
    if (!globalSoundEnabled || !storyId || !RECORDED_STORY_CLIP_LANGS.includes(lang)) {
      fallback();
      return;
    }
    const requestId = ++currentSpeechRequestId;
    this.stopInternal(false);
    const spans = Array.from(text.matchAll(/\S+/g), (m) => ({
      word: m[0],
      start: m.index ?? 0,
      end: (m.index ?? 0) + m[0].length,
    }));
    const handled = await playRecordedStoryScene(text, lang, spans, requestId, { storyId, page: clip });
    if (!handled && requestId === currentSpeechRequestId && globalSoundEnabled) fallback();
  },

  /**
   * 100% Audio-Driven Story Narration Engine.
   * Uses pre-recorded neural MP3 narration when available (matching Rhymes direct audio),
   * and falls back automatically to sentence-by-sentence TTS for offline/custom stories.
   */
  async narrateStory(
    text: string,
    lang: AppLanguage = 'gu',
    onDone?: (failed?: boolean) => void,
    options?: StoryNarrationOptions
  ): Promise<void> {
    if (!globalSoundEnabled || !text) {
      if (onDone) try { onDone(); } catch {}
      return;
    }

    const requestId = ++currentSpeechRequestId;
    this.stopInternal(false);

    const effectiveLang = detectContentLanguage(text, lang);

    // 1. Compute exact global word spans
    const wordRegex = /\S+/g;
    let match: RegExpExecArray | null;
    const globalWordSpans: { word: string; start: number; end: number }[] = [];
    while ((match = wordRegex.exec(text)) !== null) {
      globalWordSpans.push({
        word: match[0],
        start: match.index,
        end: match.index + match[0].length,
      });
    }

    if (globalWordSpans.length === 0) {
      if (onDone) try { onDone(); } catch {}
      return;
    }

    // Prefer pre-recorded story scene MP3 audio (matching Rhymes direct audio) with automatic TTS fallback.
    if (options?.storyId && options?.page) {
      const handledByRecorded = await playRecordedStoryScene(
        text,
        effectiveLang,
        globalWordSpans,
        requestId,
        options,
        onDone
      );
      if (handledByRecorded || requestId !== currentSpeechRequestId || !globalSoundEnabled) {
        return;
      }
    }

    // 2. Split into sentences preserving word boundaries and keeping closing quotes attached
    const sentenceRegex = /[^।!?.\n]+[।!?.\n]*["”’')\]]*/g;
    const rawSentences = (text.match(sentenceRegex) || [text])
      .filter((chunk) => /[A-Za-z0-9\u0900-\u097F\u0A80-\u0AFF]/.test(chunk))
      .flatMap((chunk) => this.splitIntoSpeechChunks(
        chunk,
        180,
        (part) => maskPrivateNames(normalizeSpeechText(part, effectiveLang), effectiveLang).length
      ));
    interface StorySentence {
      text: string;
      cleanText: string;
      words: string[];
      startWordIndex: number;
      endWordIndex: number;
      startChar: number;
      endChar: number;
    }

    const sentences: StorySentence[] = [];
    let wordPointer = 0;
    for (const rawS of rawSentences) {
      const sWords = rawS.match(/\S+/g) || [];
      if (sWords.length === 0) continue;
      const sStartChar = globalWordSpans[wordPointer]?.start ?? 0;
      const sEndChar = globalWordSpans[wordPointer + sWords.length - 1]?.end ?? (sStartChar + rawS.length);
      sentences.push({
        text: rawS.trim(),
        cleanText: normalizeSpeechText(rawS.trim(), effectiveLang),
        words: sWords,
        startWordIndex: wordPointer,
        endWordIndex: wordPointer + sWords.length,
        startChar: sStartChar,
        endChar: sEndChar,
      });
      wordPointer += sWords.length;
    }

    if (sentences.length === 0) {
      if (onDone) try { onDone(); } catch {}
      return;
    }

    let sentenceIdx = 0;
    let isTerminated = false;
    let isNarrationPaused = false;
    let pendingSentenceAfterPause = false;

    const scheduleNextSentence = (delayMs: number) => {
      if (isTerminated || requestId !== currentSpeechRequestId) return;
      if (isNarrationPaused) {
        pendingSentenceAfterPause = true;
        return;
      }
      if (activeSentenceTimeout) clearTimeout(activeSentenceTimeout);
      activeSentenceTimeout = setTimeout(() => {
        activeSentenceTimeout = null;
        if (!isNarrationPaused) {
          void playSentence();
        } else {
          pendingSentenceAfterPause = true;
        }
      }, delayMs);
    };

    const finishNarration = (failed = false) => {
      if (isTerminated) return;
      isTerminated = true;
      isNarrationPaused = false;
      pendingSentenceAfterPause = false;
      if (activeSentenceTimeout) {
        clearTimeout(activeSentenceTimeout);
        activeSentenceTimeout = null;
      }
      activeNarrationPauseHandler = null;
      activeNarrationResumeHandler = null;
      if (requestId === currentSpeechRequestId) {
        emitSpeechEnd();
      }
      if (onDone) {
        try {
          if (failed) onDone(true);
          else onDone();
        } catch {}
      }
    };

    activeNarrationPauseHandler = () => {
      if (isTerminated || requestId !== currentSpeechRequestId) return;
      isNarrationPaused = true;
      if (activeSentenceTimeout) {
        clearTimeout(activeSentenceTimeout);
        activeSentenceTimeout = null;
        pendingSentenceAfterPause = true;
      }
    };
    activeNarrationResumeHandler = () => {
      if (isTerminated || requestId !== currentSpeechRequestId) return;
      isNarrationPaused = false;
      if (pendingSentenceAfterPause) {
        pendingSentenceAfterPause = false;
        void playSentence();
      }
    };

    const effectiveRate = this.getEffectiveSpeechRate(effectiveLang);

    // Sentence execution loop
    const playSentence = async (useDeviceSpeech = false) => {
      if (isTerminated || requestId !== currentSpeechRequestId || !globalSoundEnabled) {
        finishNarration();
        return;
      }

      if (sentenceIdx >= sentences.length) {
        finishNarration();
        return;
      }

      const s = sentences[sentenceIdx];

      // --- PATH A: WEB BROWSER (Audio Element streaming from backend proxy / Google TTS) ---
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const proxyUrl = buildTtsUrl(s.cleanText, effectiveLang);

        let audio: HTMLAudioElement | null = null;
        if (!isCloudTtsOff()) {
          try {
            audio = new Audio(proxyUrl);
          } catch {
            audio = null;
          }
        }

        if (!audio) {
          // Server voice switched off (503) or Audio construction failed: use web synthesis for this sentence
          this.speakWebSynthesis(
            s.cleanText,
            effectiveLang,
            requestId,
            () => {
              sentenceIdx++;
              scheduleNextSentence(220);
            },
            {
              startWordIndex: s.startWordIndex,
              totalGlobalWords: globalWordSpans.length,
              startChar: s.startChar,
            },
            false,
            false,
            undefined,
            () => finishNarration(true),
          );
          return;
        }

        activeWebAudio = audio;
        audio.defaultPlaybackRate = effectiveRate;
        audio.playbackRate = effectiveRate;
        try {
          audio.preservesPitch = true;
        } catch {}

        let timings: WordTiming[] = [];
        let lastReportedIdx = -1;
        let currentSentenceMaxReportedIdx = -1;
        let trackInterval: ReturnType<typeof setInterval> | null = null;

        const ensureTimings = () => {
          if (audio && audio.duration && audio.duration > 0 && !isNaN(audio.duration) && isFinite(audio.duration)) {
            timings = buildWordTimings(s.text, audio.duration, effectiveLang);
          } else if (timings.length === 0) {
            const secondsPerUnit = 0.36 / Math.max(0.75, effectiveRate);
            timings = buildWordTimings(s.text, 0, effectiveLang, secondsPerUnit);
          }
        };

        // Initialize default timings immediately so tracking never halts
        ensureTimings();

        const updatePosition = () => {
          if (isTerminated || requestId !== currentSpeechRequestId || !activeWebAudio || activeWebAudio !== audio) {
            if (trackInterval) clearInterval(trackInterval);
            return;
          }
          ensureTimings();
          if (timings.length === 0) return;

          const t = audio.currentTime;
          for (let i = 0; i < timings.length; i++) {
            const item = timings[i];
            const isLast = i === timings.length - 1;
            if (t >= item.startTime && (isLast || t < item.endTime + item.pauseAfter)) {
              if (i !== lastReportedIdx) {
                lastReportedIdx = i;
                const globalIdx = s.startWordIndex + i;
                if (globalIdx < globalWordSpans.length && globalIdx >= currentSentenceMaxReportedIdx) {
                  currentSentenceMaxReportedIdx = globalIdx;
                  emitWordBoundary({
                    wordIndex: globalIdx,
                    charIndex: globalWordSpans[globalIdx].start,
                    charLength: globalWordSpans[globalIdx].end - globalWordSpans[globalIdx].start,
                    progress: globalIdx / globalWordSpans.length,
                    sessionId: requestId,
                  });
                }
              }
              break;
            }
          }
        };

        audio.onloadedmetadata = () => {
          try { audio.playbackRate = effectiveRate; } catch {}
          ensureTimings();
        };
        audio.ondurationchange = ensureTimings;
        audio.ontimeupdate = updatePosition;

        audio.onplay = () => {
          try { audio.playbackRate = effectiveRate; } catch {}
          if (sentenceIdx === 0) emitSpeechStart();
          ensureTimings();
          updatePosition();
          if (trackInterval) clearInterval(trackInterval);
          trackInterval = setInterval(updatePosition, 20);

          // Preload upcoming sentence audio in background to eliminate transition latency
          if (sentenceIdx + 1 < sentences.length && !isCloudTtsOff()) {
            const nextS = sentences[sentenceIdx + 1];
            const nextProxyUrl = buildTtsUrl(nextS.cleanText, effectiveLang);
            try {
              const preloader = new Audio(nextProxyUrl);
              preloader.preload = 'auto';
            } catch {}
          }
        };

        audio.onpause = () => {
          if (trackInterval) clearInterval(trackInterval);
        };

        const onSentenceFinish = () => {
          if (trackInterval) clearInterval(trackInterval);
          if (activeWebAudio === audio) activeWebAudio = null;
          // Ensure final word of sentence was marked
          const lastGlobalIdx = s.endWordIndex - 1;
          if (lastGlobalIdx < globalWordSpans.length) {
            emitWordBoundary({
              wordIndex: lastGlobalIdx,
              charIndex: globalWordSpans[lastGlobalIdx].start,
              charLength: globalWordSpans[lastGlobalIdx].end - globalWordSpans[lastGlobalIdx].start,
              progress: lastGlobalIdx / globalWordSpans.length,
              sessionId: requestId,
            });
          }
          sentenceIdx++;
          // Natural storytelling breath break before next sentence
          scheduleNextSentence(220);
        };

        audio.onended = onSentenceFinish;

        let sentenceHandledError = false;

        const fallbackSentenceToWebSpeech = () => {
          if (sentenceHandledError || requestId !== currentSpeechRequestId || activeWebAudio !== audio) return;
          sentenceHandledError = true;
          if (trackInterval) clearInterval(trackInterval);
          if (activeWebAudio === audio) activeWebAudio = null;
          this.speakWebSynthesis(
            s.cleanText,
            effectiveLang,
            requestId,
            () => {
              sentenceIdx++;
              scheduleNextSentence(220);
            },
            {
              startWordIndex: s.startWordIndex,
              totalGlobalWords: globalWordSpans.length,
              startChar: s.startChar,
            },
            false,
            false,
            undefined,
            () => finishNarration(true),
          );
        };

        const handleSentenceError = () => {
          if (sentenceHandledError || requestId !== currentSpeechRequestId || activeWebAudio !== audio) return;
          if (trackInterval) clearInterval(trackInterval);
          noteCloudTtsFailure(proxyUrl);
          fallbackSentenceToWebSpeech();
        };

        audio.onerror = handleSentenceError;

        audio.play().catch((err) => {
          const errName = (err as { name?: string } | null)?.name;
          if (errName === 'AbortError' || requestId !== currentSpeechRequestId || activeWebAudio !== audio) {
            return;
          }
          if (IS_DEV) console.log('[AudioService] audio.play() caught:', err);
          handleSentenceError();
        });

        return;
      }

      if (effectiveLang !== 'en' && !useDeviceSpeech) {
        let lastWord = -1;
        await this.speakNativeAudio(s.cleanText, effectiveLang, requestId, () => {
          if (isTerminated || requestId !== currentSpeechRequestId) return;
          sentenceIdx++;
          scheduleNextSentence(220);
        }, {
          onProgress: (progress) => {
            const wordIndex = s.startWordIndex + Math.min(s.words.length - 1, Math.floor(progress * s.words.length));
            const span = globalWordSpans[wordIndex];
            if (!span || wordIndex <= lastWord) return;
            lastWord = wordIndex;
            emitWordBoundary({
              wordIndex,
              charIndex: span.start,
              charLength: span.end - span.start,
              progress: wordIndex / globalWordSpans.length,
              sessionId: requestId,
            });
          },
          onUnavailable: () => { void playSentence(true); },
        });
        return;
      }

      const voices =
        isNativeVoicesLoaded && cachedNativeVoices.length > 0
          ? cachedNativeVoices
          : await this.loadNativeVoices();

      if (isTerminated || requestId !== currentSpeechRequestId || !globalSoundEnabled) {
        finishNarration();
        return;
      }

      const {
        targetLocale: resolvedLocale,
        targetText: sentenceSpeechText,
        selectedVoiceIdentifier,
        voiceIsActuallyMale,
      } = resolveNativeVoiceTarget(
        voices || [],
        s.cleanText,
        effectiveLang,
        this.getLanguageLocale(effectiveLang),
        currentVoiceGender
      );
      if (effectiveLang !== 'en' && !selectedVoiceIdentifier) {
        isNativeVoicesLoaded = false;
        emitSpeechFailure('missing-device-voice');
        finishNarration(true);
        return;
      }
      const targetLocale = Platform.OS === 'android' ? String(resolvedLocale).split('-')[0] : resolvedLocale;
      const speechPitch = effectiveLang === 'en'
        ? getCalibratedPitch(currentVoiceGender, currentVoicePitch, voiceIsActuallyMale)
        : getIndicSpeechPitch();
      const speechRate = effectiveRate;

      let sentenceTrackInterval: ReturnType<typeof setInterval> | null = null;
      let mobileLastReported = -1;
      let mobileMaxReportedIdx = -1;

      const clearSentenceTimer = () => {
        if (sentenceTrackInterval) { clearInterval(sentenceTrackInterval); sentenceTrackInterval = null; }
      };

      // Syllable-calibrated word timings for this sentence with natural speech cadence
      // Calibrated to real Google TTS / Indic speech tempo (~0.32s per syllable at 1.0x rate)
      const secondsPerUnit = (effectiveLang === 'en' ? 0.35 : 0.32) / Math.max(0.72, speechRate);
      const timings = buildWordTimings(s.text, 0, effectiveLang, secondsPerUnit);

      const updateMobilePosition = (elapsedSeconds: number) => {
        if (requestId !== currentSpeechRequestId || isTerminated) {
          clearSentenceTimer();
          return;
        }
        for (let i = 0; i < timings.length; i++) {
          const item = timings[i];
          const isLast = i === timings.length - 1;
          if (elapsedSeconds >= item.startTime && (isLast || elapsedSeconds < item.endTime + item.pauseAfter)) {
            if (i !== mobileLastReported) {
              mobileLastReported = i;
              const globalIdx = s.startWordIndex + i;
              if (globalIdx < globalWordSpans.length && globalIdx >= mobileMaxReportedIdx) {
                mobileMaxReportedIdx = globalIdx;
                emitWordBoundary({
                  wordIndex: globalIdx,
                  charIndex: globalWordSpans[globalIdx].start,
                  charLength: globalWordSpans[globalIdx].end - globalWordSpans[globalIdx].start,
                  progress: globalIdx / globalWordSpans.length,
                  sessionId: requestId,
                });
              }
            }
            break;
          }
        }
      };

      // Android SpeechModule.kt passes options.language to Locale.Builder().setLanguage(it),
      // which throws IllformedLocaleException for hyphenated tags like "hi-IN" / "gu-IN".
      const nativeLocale = Platform.OS === 'android' ? targetLocale.split('-')[0] : targetLocale;

      const speechOptions: DeviceSpeechOptions = {
        language: nativeLocale,
        pitch: speechPitch,
        rate: speechRate,
        voice: selectedVoiceIdentifier,
        onStart: () => {
          if (requestId !== currentSpeechRequestId || isTerminated) return;
          if (sentenceIdx === 0) emitSpeechStart();

          // Compensate for Android/iOS native speech synthesizer audio pipeline delay (~240ms on Android)
          const hardwareLatencyMs = Platform.OS === 'android' ? 240 : Platform.OS === 'ios' ? 80 : 0;
          let startTimestamp = Date.now() + hardwareLatencyMs;
          let pausedAtMs: number | null = null;

          const startSentenceTimer = () => {
            clearSentenceTimer();
            sentenceTrackInterval = setInterval(() => {
              const elapsed = Math.max(0, (Date.now() - startTimestamp) / 1000);
              updateMobilePosition(elapsed);
            }, 20);
          };

          activeNarrationPauseHandler = () => {
            if (requestId !== currentSpeechRequestId || isTerminated) return;
            isNarrationPaused = true;
            pausedAtMs = Date.now();
            clearSentenceTimer();
            if (activeSentenceTimeout) {
              clearTimeout(activeSentenceTimeout);
              activeSentenceTimeout = null;
              pendingSentenceAfterPause = true;
            }
          };
          activeNarrationResumeHandler = () => {
            if (requestId !== currentSpeechRequestId || isTerminated) return;
            isNarrationPaused = false;
            if (pausedAtMs !== null) {
              startTimestamp += Math.max(0, Date.now() - pausedAtMs);
              pausedAtMs = null;
            }
            if (pendingSentenceAfterPause) {
              pendingSentenceAfterPause = false;
              void playSentence();
            } else {
              startSentenceTimer();
            }
          };

          if (hardwareLatencyMs > 0) {
            if (activeSentenceTimeout) clearTimeout(activeSentenceTimeout);
            activeSentenceTimeout = setTimeout(() => {
              activeSentenceTimeout = null;
              if (requestId === currentSpeechRequestId && !isTerminated && pausedAtMs === null) {
                updateMobilePosition(0);
              }
            }, hardwareLatencyMs);
          } else {
            updateMobilePosition(0);
          }

          startSentenceTimer();
        },
        onBoundary: (event: SpeechBoundaryEvent) => {
          if (requestId !== currentSpeechRequestId || isTerminated) return;
          const charIndex = typeof event?.charIndex === 'number' ? event.charIndex : -1;
          if (charIndex >= 0) {
            let localWordIdx = 0;
            for (let i = 0; i < timings.length; i++) {
              if (charIndex >= timings[i].startChar && charIndex <= timings[i].endChar) {
                localWordIdx = i;
                break;
              }
            }
            const globalIdx = s.startWordIndex + localWordIdx;
            if (globalIdx < globalWordSpans.length && globalIdx >= mobileMaxReportedIdx) {
              mobileMaxReportedIdx = globalIdx;
              emitWordBoundary({
                wordIndex: globalIdx,
                charIndex: globalWordSpans[globalIdx].start,
                charLength: globalWordSpans[globalIdx].end - globalWordSpans[globalIdx].start,
                progress: globalIdx / globalWordSpans.length,
                sessionId: requestId,
              });
            }
          }
        },
        onDone: () => {
          clearSentenceTimer();
          if (requestId !== currentSpeechRequestId || isTerminated) return;
          // Sentence is 100% finished on mobile hardware!
          const lastGlobalIdx = s.endWordIndex - 1;
          if (lastGlobalIdx < globalWordSpans.length) {
            emitWordBoundary({
              wordIndex: lastGlobalIdx,
              charIndex: globalWordSpans[lastGlobalIdx].start,
              charLength: globalWordSpans[lastGlobalIdx].end - globalWordSpans[lastGlobalIdx].start,
              progress: lastGlobalIdx / globalWordSpans.length,
              sessionId: requestId,
            });
          }
          sentenceIdx++;
          scheduleNextSentence(220);
        },
        onStopped: () => {
          clearSentenceTimer();
          if (!isNarrationPaused && requestId === currentSpeechRequestId) finishNarration();
        },
        onError: (err) => {
          clearSentenceTimer();
          if (isTerminated || requestId !== currentSpeechRequestId) return;
          if (IS_DEV) console.log('[AudioService] Mobile sentence speech error:', err);
          sentenceIdx++;
          scheduleNextSentence(150);
        },
      };

      try {
        speakDeviceText(sentenceSpeechText, speechOptions);
      } catch (e) {
        if (IS_DEV) console.log('[AudioService] Speech.speak threw:', e);
        sentenceIdx++;
        scheduleNextSentence(150);
      }
    };

    // Begin first sentence
    playSentence();
  },

  /**
   * Pre-resolves text and caches speech utterances for the next upcoming cards.
   */
  preloadSpeech(text: string, lang: AppLanguage = 'en'): void {
    try {
      if (!text || typeof text !== 'string' || !globalSoundEnabled) return;
      const detectedLang = detectContentLanguage(text, lang);
      const normalized = normalizeSpeechText(text, detectedLang);
      if (!normalized) return;

      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        if ('speechSynthesis' in window && cachedWebVoices.length === 0) {
          cachedWebVoices = window.speechSynthesis.getVoices();
        }
        if (SERVER_VOICE_ENABLED && detectedLang === 'en' && normalized) {
          const bestVoice = selectBestVoice(this.getAvailableWebVoices(), 'en', currentVoiceGender);
          if (!isIndianEnglishWebVoice(bestVoice)) {
            const apiBase = safeGetApiBaseUrl();
            const chunks = this.splitIntoSpeechChunks(normalized, 240);
            for (const chunk of chunks) {
              const url = `${apiBase}/tts/indian.mp3?v=2&lang=en&text=${encodeURIComponent(maskPrivateNames(chunk, 'en'))}`;
              enqueueWebAudioPreload(url);
            }
          }
          return;
        }
        if (detectedLang !== 'en' && !isCloudTtsOff()) {
          const offlineKey = `${detectedLang}:${normalized}`;
          const localAudioUrl = WEB_PROMPT_AUDIO_MAP[offlineKey] || WEB_PROMPT_AUDIO_MAP[normalized];
          if (localAudioUrl && currentVoiceGender === 'female') return;
          const voices = this.getAvailableWebVoices();
          const hasPreferredVoice = voices.some((voice) =>
            isPreferredIndicWebVoice(voice, detectedLang) &&
            (currentVoiceGender !== 'male' || isMaleVoiceName(voice.name))
          );
          if (!hasPreferredVoice) {
            const chunks = this.splitIntoSpeechChunks(normalized, 180, (chunk) => maskPrivateNames(chunk, detectedLang).length);
            for (const chunk of chunks) {
              enqueueWebAudioPreload(buildTtsUrl(chunk, detectedLang));
            }
          }
        }
        return;
      }

      if (Platform.OS !== 'web') {
        if (!isNativeVoicesLoaded) {
          void this.loadNativeVoices();
        }
        if (detectedLang !== 'en' && !isCloudTtsOff()) {
          if (currentVoiceGender === 'female' &&
              (PROMPT_AUDIO_MAP[`${detectedLang}:${normalized}`] || PROMPT_AUDIO_MAP[normalized])) return;
          const chunks = this.splitIntoSpeechChunks(normalized, 180, (chunk) => maskPrivateNames(chunk, detectedLang).length);
          for (const chunk of chunks) {
            if (currentVoiceGender === 'female' &&
                (PROMPT_AUDIO_MAP[`${detectedLang}:${chunk}`] || PROMPT_AUDIO_MAP[chunk])) {
              continue;
            }
            enqueueNativeTtsPreload(buildTtsUrl(chunk, detectedLang));
          }
        }
      }
    } catch {}
  },

  /**
   * Speaks joyful, child-friendly congratulatory celebration praises
   * in Gujarati, Hindi, or English.
   */
  async speakCelebration(lang: AppLanguage = 'en'): Promise<void> {
    const list = celebrationPhrases[lang] || celebrationPhrases.en;
    const phrase = list[Math.floor(Math.random() * list.length)];
    await this.speak(phrase, lang);
  },
};
