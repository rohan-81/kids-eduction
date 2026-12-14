import type { VoiceGender } from './audioService';

let worker: Worker | undefined;
let nextId = 0;
const pending = new Map<number, (error?: Error, wav?: ArrayBuffer) => void>();
const SYNTHESIS_TIMEOUT_MS = 20000;

function resetWorker(engine: Worker, error: Error): void {
  if (worker !== engine) return;
  worker = undefined;
  engine.terminate();
  for (const finish of pending.values()) finish(error);
}

export async function synthesizeLocalWebSpeech(
  text: string,
  lang: 'hi' | 'gu',
  gender: VoiceGender,
  pitch: number,
  signal?: AbortSignal,
): Promise<Blob> {
  if (signal?.aborted) throw new Error('Local speech cancelled');
  if (!worker) {
    const engine = new Worker('/speech/worker.js', { type: 'module' });
    worker = engine;
    engine.onmessage = ({ data: { id, wav, error } }) => {
      if (worker !== engine) return;
      pending.get(id)?.(error ? new Error(error) : undefined, wav);
    };
    engine.onerror = () => {
      resetWorker(engine, new Error('Local speech engine failed to load'));
    };
  }

  const engine = worker;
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
