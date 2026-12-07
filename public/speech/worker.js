import initialize from './vendor/espeak-ng.js';

const engine = initialize().then(module => new module.eSpeakNGWorker());

self.onmessage = async ({ data: { id, text, lang, gender, pitch } }) => {
  try {
    const voice = await engine;
    const variant = gender === 'female' ? '+f2' : gender === 'child' ? '+f4' : '';
    voice.set_voice(lang + variant);
    voice.set_pitch(Math.min(99, Math.round(45 * pitch)));

    const chunks = [];
    let sampleCount = 0;
    voice.synthesize(text, samples => {
      chunks.push(samples);
      sampleCount += samples.length;
      return false;
    });
    if (!sampleCount) throw new Error('Local speech produced no audio');

    const sampleRate = voice.get_samplerate();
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
};
