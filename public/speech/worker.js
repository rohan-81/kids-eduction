let fallbackEngine;
let neuralModule;
const neuralReady = new Map();
const neuralWarming = new Set();

function warmNeural(lang) {
  if (neuralReady.has(lang) || neuralWarming.has(lang)) return;
  neuralWarming.add(lang);
  neuralModule ??= import('./indic-neural.mjs');
  neuralModule
    .then(module => module.synthesizeIndicSpeech(' ', lang, 'female'))
    .then(() => {
      neuralReady.set(lang, true);
    })
    .catch(() => {
      neuralReady.set(lang, false);
    })
    .finally(() => {
      neuralWarming.delete(lang);
    });
}

async function synthesize(text, lang, gender, pitch) {
  if (neuralReady.get(lang) === true) {
    let deadline;
    try {
      neuralModule ??= import('./indic-neural.mjs');
      const neural = await Promise.race([
        neuralModule.then(module => module.synthesizeIndicSpeech(text, lang, gender)),
        new Promise(resolve => { deadline = setTimeout(() => resolve(null), 3000); }),
      ]);
      if (neural?.samples.length) return { chunks: [neural.samples], sampleRate: neural.sampleRate };
    } catch (error) {
      console.warn('Neural speech is temporarily unavailable', error);
    } finally {
      clearTimeout(deadline);
    }
  } else {
    warmNeural(lang);
  }

  fallbackEngine ??= import('./vendor/espeak-ng.js')
    .then(({ default: initialize }) => initialize())
    .then(module => new module.eSpeakNGWorker());
  const voice = await fallbackEngine;
  const variant = gender === 'male' ? '' : '+f2';
  // A failed selection can leave the previous language active in the shared engine.
  if (voice.set_voice(lang + variant) !== 0 && voice.set_voice(lang) !== 0) {
    throw new Error('Local voice unavailable for ' + lang);
  }
  voice.set_pitch(Math.round(50 * pitch));
  const chunks = [];
  voice.synthesize(text, samples => {
    chunks.push(samples.slice());
    return false;
  });
  return { chunks, sampleRate: voice.get_samplerate() };
}

async function speak({ id, text, lang, gender, pitch }) {
  try {
    const { chunks, sampleRate } = await synthesize(text, lang, gender, pitch);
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
    self.postMessage({ id, wav }, [wav]);
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
}

let queue = Promise.resolve();
self.onmessage = ({ data }) => {
  queue = queue.then(() => speak(data));
};
