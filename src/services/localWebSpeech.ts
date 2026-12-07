import type { VoiceGender } from './audioService';

let worker: Worker | undefined;
let nextId = 0;
const pending = new Map<number, { resolve: (audio: Blob) => void; reject: (error: Error) => void }>();

export async function synthesizeLocalWebSpeech(
  text: string,
  lang: 'hi' | 'gu',
  gender: VoiceGender,
  pitch: number,
): Promise<Blob> {
  if (!worker) {
    const engine = new Worker('/speech/worker.js', { type: 'module' });
    worker = engine;
    engine.onmessage = ({ data: { id, wav, error } }) => {
      const request = pending.get(id);
      if (!request) return;
      pending.delete(id);
      if (error) request.reject(new Error(error));
      else request.resolve(new Blob([wav], { type: 'audio/wav' }));
    };
    engine.onerror = () => {
      engine.terminate();
      worker = undefined;
      for (const request of pending.values()) request.reject(new Error('Local speech engine failed to load'));
      pending.clear();
    };
  }

  const engine = worker;
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    try {
      engine.postMessage({ id, text, lang, gender, pitch });
    } catch (error) {
      pending.delete(id);
      reject(error);
    }
  });
}
