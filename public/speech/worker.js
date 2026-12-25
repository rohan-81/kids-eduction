let fallbackEngine;
let neuralModule;

function getNeuralModule() {
  neuralModule ??= import('./indic-neural.mjs?v=indic-v3');
  return neuralModule;
}

async function synthesize(text, lang, gender, pitch) {
  // Always attempt self-hosted Indic Tiny TTS first (AI4Bharat Rasa, CC-BY-4.0).
  // Never poison neuralReady permanently on a transient timeout or error.
  try {
    const module = await getNeuralModule();
    const neural = await module.synthesizeIndicSpeech(text, lang, gender);
    if (neural?.samples?.length) {
      return { chunks: [neural.samples], sampleRate: neural.sampleRate, engine: 'indic-neural' };
    }
  } catch (error) {
    console.warn('Self-hosted Indic neural TTS unavailable, trying offline fallback:', error);
  }

  // Last-resort offline language-specific fallback (never English).
  fallbackEngine ??= import('./vendor/espeak-ng.js')
    .then(({ default: initialize }) => initialize())
    .then(module => new module.eSpeakNGWorker());
  const voice = await fallbackEngine;
  const variant = gender === 'male' ? '' : '+f2';
  if (voice.set_voice(lang + variant) !== 0 && voice.set_voice(lang) !== 0) {
    throw new Error('Local voice unavailable for ' + lang);
  }
  voice.set_pitch(Math.round(50 * pitch));
  const chunks = [];
  voice.synthesize(text, samples => {
    chunks.push(samples.slice());
    return false;
  });
  return { chunks, sampleRate: voice.get_samplerate(), engine: 'espeak-fallback' };
}

async function speak({ id, text, lang, gender, pitch }) {
  try {
    const { chunks, sampleRate, engine } = await synthesize(text, lang, gender, pitch);
    const sampleCount = chunks.reduce((count, samples) => count + samples.length, 0);
    if (!sampleCount) throw new Error('Local speech produced no audio');

    const wav = new ArrayBuffer(44 + sampleCount * 2);
    const header = new DataView(wav);
    header.setUint32(0, 0x52494646); // RIFF
    header.setUint32(4, wav.byteLength - 8, true);
    header.setUint32(8, 0x57415645); // WAVE
    header.setUint32(12, 0x666d7420); // fmt
    header.setUint32(16, 16, true);
    header.setUint16(20, 1, true); // PCM
    header.setUint16(22, 1, true); // Mono
    header.setUint32(24, sampleRate, true);
    header.setUint32(28, sampleRate * 2, true);
    header.setUint16(32, 2, true);
    header.setUint16(34, 16, true);
    header.setUint32(36, 0x64617461); // data
    header.setUint32(40, sampleCount * 2, true);
    let offset = 44;
    for (const chunk of chunks) {
      for (const sample of chunk) {
        header.setInt16(offset, sample, true);
        offset += 2;
      }
    }
    self.postMessage({ id, wav, engine }, [wav]);
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
}

async function warm({ id, lang }) {
  try {
    const module = await getNeuralModule();
    await module.preloadIndicVoice(lang);
    self.postMessage({ id, warmed: true, engine: 'indic-neural' });
  } catch (error) {
    self.postMessage({ id, warmed: false, error: String(error) });
  }
}

let queue = Promise.resolve();
self.onmessage = ({ data }) => {
  if (data?.type === 'warm') {
    queue = queue.then(() => warm(data));
    return;
  }
  queue = queue.then(() => speak(data));
};
