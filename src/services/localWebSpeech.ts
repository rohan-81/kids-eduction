import type { VoiceGender } from './audioService';

export type LocalSpeechEngine = 'indic-neural' | 'espeak-fallback' | null;

let worker: Worker | undefined;
let nextId = 0;
let lastEngine: LocalSpeechEngine = null;
const pending = new Map<number, (error?: Error, wav?: ArrayBuffer, engine?: LocalSpeechEngine) => void>();
const SYNTHESIS_TIMEOUT_MS = 20000;
const WORKER_SCRIPT_URL = '/speech/worker.js?v=indic-v3';

function ensureWorker(): Worker {
  if (!worker) {
    const engine = new Worker(WORKER_SCRIPT_URL, { type: 'module' });
    worker = engine;
    engine.onmessage = ({ data: { id, wav, error, engine: usedEngine } }) => {
      if (worker !== engine) return;
      if (usedEngine === 'indic-neural' || usedEngine === 'espeak-fallback') {
        lastEngine = usedEngine;
      }
      pending.get(id)?.(error ? new Error(error) : undefined, wav, usedEngine ?? null);
    };
    engine.onerror = () => {
      resetWorker(engine, new Error('Local speech engine failed to load'));
    };
  }
  return worker;
}

function resetWorker(engine: Worker, error: Error): void {
  if (worker !== engine) return;
  worker = undefined;
  engine.terminate();
  for (const finish of pending.values()) finish(error);
}

/** Reports which local speech engine produced the most recent Gujarati/Hindi clip. */
export function getLastLocalSpeechEngine(): LocalSpeechEngine {
  return lastEngine;
}

/** Proactively warms the self-hosted Indic neural TTS model in the browser worker. */
export function warmLocalWebSpeech(lang: 'hi' | 'gu'): void {
  if (typeof Worker === 'undefined') return;
  try {
    const engine = ensureWorker();
    const id = ++nextId;
    engine.postMessage({ id, type: 'warm', lang });
  } catch {}
}

export async function synthesizeLocalWebSpeech(
  text: string,
  lang: 'hi' | 'gu',
  gender: VoiceGender,
  pitch: number,
  signal?: AbortSignal,
): Promise<Blob> {
  if (signal?.aborted) throw new Error('Local speech cancelled');
  const engine = ensureWorker();
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    const finish = (error?: Error, wav?: ArrayBuffer) => {
      pending.delete(id);
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
      if (error) reject(error);
      else if (wav) resolve(new Blob([wav], { type: 'audio/wav' }));
      else reject(new Error('Local speech produced no audio'));
    };
    const cancel = () => finish(new Error('Local speech cancelled'));
    const timer = setTimeout(() => resetWorker(engine, new Error('Local speech timed out')), SYNTHESIS_TIMEOUT_MS);
    pending.set(id, finish);
    signal?.addEventListener('abort', cancel, { once: true });
    try {
      engine.postMessage({ id, text, lang, gender, pitch: Math.max(0.92, Math.min(1.08, pitch)) });
    } catch (error) {
      finish(error instanceof Error ? error : new Error(String(error)));
    }
  });
}
