import { env, InferenceSession, Tensor } from './vendor/ort.wasm.min.mjs';
import FFT from './vendor/fft.mjs';

// Model weights are fetched by URL. Narration text stays inside this worker.
const repos = {
  gu: 'gujarati/resolve/95992eb98bdf0c1c173752f26783410747a9e724',
  hi: 'hindi/resolve/0ec944736087f6815201c3efc6403e58b24ae091',
};
const modelUrl = (lang, file) => 'https://huggingface.co/sulabhkatiyar/indic-tiny-tts-' + repos[lang] + '/' + file;
async function fetchModelAsset(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`Voice asset unavailable (HTTP ${response.status})`);
  return response;
}

async function session(url) {
  const weights = new Uint8Array(await (await fetchModelAsset(url)).arrayBuffer());
  return InferenceSession.create(weights, { executionProviders: ['wasm'] });
}
const voices = new Map();
let vocoder;

env.wasm.numThreads = 1;
env.wasm.wasmPaths = new URL('./vendor/', import.meta.url).href;

async function loadVoice(lang) {
  const response = await fetchModelAsset(modelUrl(lang, 'config.json'));
  const config = await response.json();
  const [encoder, decoder] = await Promise.all([
    session(modelUrl(lang, 'onnx/text_encoder.onnx')),
    session(modelUrl(lang, 'onnx/flow_decoder.onnx')),
  ]);
  return { config, encoder, decoder };
}

const int = (values, dims = [values.length]) => new Tensor('int64', BigInt64Array.from(values, BigInt), dims);
const float = (values, dims = [values.length]) => new Tensor('float32', values, dims);

function tokenize(text, config) {
  const vocabulary = new Map(config.vocab.symbols.map((symbol, index) => [symbol.slice(2), index]));
  const clean = text.normalize('NFC')
    .replace(/[\u200c\u200d]/g, '')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[।॥]/g, mark => vocabulary.has(mark) ? mark : '.');
  const ids = [0];
  for (const character of clean) {
    const token = vocabulary.get(character);
    if (token !== undefined) ids.push(token, 0);
    else if (/[\p{L}\p{M}\p{N}]/u.test(character)) return null;
  }
  return ids.length > 1 && ids.length <= 2048 ? ids : null;
}

// Invert the Vocos spectrum using a periodic Hann window with centered padding.
function waveform(real, imag, frames, { n_fft: size, hop_length: hop }) {
  const fft = new FFT(size);
  const spectrum = fft.createComplexArray();
  const frame = fft.createComplexArray();
  const window = Float32Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / size));
  const samples = new Float32Array(size + hop * (frames - 1));
  const envelope = new Float32Array(samples.length);
  for (let t = 0; t < frames; t++) {
    for (let bin = 0; bin <= size / 2; bin++) {
      const offset = bin * frames + t;
      spectrum[2 * bin] = real[offset];
      spectrum[2 * bin + 1] = imag[offset];
    }
    fft.completeSpectrum(spectrum);
    fft.inverseTransform(frame, spectrum);
    for (let i = 0; i < size; i++) {
      const index = t * hop + i;
      samples[index] += frame[2 * i] * window[i];
      envelope[index] += window[i] ** 2;
    }
  }
  return Int16Array.from(samples.subarray(size / 2, samples.length - size / 2),
    (sample, index) => Math.round(32767 * Math.max(-1, Math.min(1, sample / envelope[index + size / 2]))));
}

export async function synthesizeIndicSpeech(text, lang, gender) {
  if (!voices.has(lang)) voices.set(lang, loadVoice(lang));
  // The pinned Hindi and Gujarati exports use byte-identical vocoder weights.
  vocoder ??= session(modelUrl('gu', 'onnx/vocoder.onnx'));
  const [{ config, encoder, decoder }, renderer] = await Promise.all([voices.get(lang), vocoder]);
  const ids = tokenize(text, config);
  if (!ids) return null;

  const speaker = config.voices[gender === 'male' ? 'male' : 'female'];
  const { mu_x: means, logw: durations, cond } = await encoder.run({
    tokens: int(ids, [1, ids.length]),
    token_lengths: int([ids.length]),
    language: int([config.ids.language]),
    speaker: int([config.ids.speakers[speaker]]),
    style: int([config.ids.styles[config.synthesis.style]]),
  });
  const scale = config.synthesis.length_scale[speaker];
  let end = 0;
  const ends = Array.from(durations.data, logDuration => end += Math.ceil(Math.exp(logDuration)) * scale);
  const frames = Math.floor(end);
  if (!Number.isFinite(frames) || frames < 2 || frames > 6000) return null;
  const padded = frames + frames % 2;
  const channels = means.dims[1];
  const shape = [1, channels, padded];
  const meansByFrame = new Float32Array(channels * padded);
  const mask = new Float32Array(padded);
  mask.fill(1, 0, frames);
  for (let frame = 0, token = 0; frame < frames; frame++) {
    while (frame >= ends[token]) token++;
    for (let channel = 0; channel < channels; channel++) {
      meansByFrame[channel * padded + frame] = means.data[channel * ids.length + token];
    }
  }

  const latent = Float32Array.from(meansByFrame, () =>
    Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()) * config.synthesis.temperature);
  const steps = config.synthesis.n_timesteps;
  for (let step = 0; step < steps; step++) {
    const { v } = await decoder.run({
      x: float(latent, shape),
      mu: float(meansByFrame, shape),
      mask: float(mask, [1, 1, padded]),
      t: float([step / steps]),
      cond,
    });
    for (let i = 0; i < latent.length; i++) latent[i] += v.data[i] / steps;
  }
  const [mean, std] = config.mel_stats;
  const mel = new Float32Array(channels * frames);
  for (let channel = 0; channel < channels; channel++) {
    for (let frame = 0; frame < frames; frame++) {
      mel[channel * frames + frame] = latent[channel * padded + frame] * std + mean;
    }
  }
  const { real, imag } = await renderer.run({ mel: float(mel, [1, channels, frames]) });
  return {
    samples: waveform(real.data, imag.data, frames, config.vocoder.head),
    sampleRate: config.sample_rate,
  };
}
