import { env, InferenceSession, Tensor } from './vendor/ort.wasm.min.mjs';
import FFT from './vendor/fft.mjs';

// Self-hosted Indic Tiny TTS models (CC-BY-4.0 acoustic weights + MIT Vocos vocoder).
// Trained on AI4Bharat Rasa studio recordings (Gujarati & Hindi).
// All model weights are served from the same origin (/speech/models/) so CSP connect-src 'self'
// allows loading and ZERO narration text ever leaves the browser.
const MODEL_VERSION = 'indic-v2';
const MODEL_FILES = {
  gu: {
    config: `/speech/models/gu/config.json?v=${MODEL_VERSION}`,
    encoder: `/speech/models/gu/onnx/text_encoder.onnx?v=${MODEL_VERSION}`,
    decoder: `/speech/models/gu/onnx/flow_decoder.onnx?v=${MODEL_VERSION}`,
  },
  hi: {
    config: `/speech/models/hi/config.json?v=${MODEL_VERSION}`,
    encoder: `/speech/models/hi/onnx/text_encoder.onnx?v=${MODEL_VERSION}`,
    decoder: `/speech/models/hi/onnx/flow_decoder.onnx?v=${MODEL_VERSION}`,
  },
};
// Gujarati and Hindi exports share the byte-identical Vocos mel-to-wave vocoder.
const VOCODER_URL = `/speech/models/gu/onnx/vocoder.onnx?v=${MODEL_VERSION}`;

const DIGIT_MAP = {
  '૦': '0', '૧': '1', '૨': '2', '૩': '3', '૪': '4',
  '૫': '5', '૬': '6', '૭': '7', '૮': '8', '૯': '9',
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

const GU_NUMS = [
  'શૂન્ય', 'એક', 'બે', 'ત્રણ', 'ચાર', 'પાંચ', 'છ', 'સાત', 'આઠ', 'નવ',
  'દસ', 'અગિયાર', 'બાર', 'તેર', 'ચૌદ', 'પંદર', 'સોળ', 'સત્તર', 'અઢાર', 'ઓગણીસ',
  'વીસ', 'એકવીસ', 'બાવીસ', 'ત્રેવીસ', 'ચોવીસ', 'પચ્ચીસ', 'છવ્વીસ', 'સત્તાવીસ', 'અઠ્ઠાવીસ', 'ઓગણત્રીસ',
  'ત્રીસ', 'એકત્રીસ', 'બત્રીસ', 'તેત્રીસ', 'ચોત્રીસ', 'પાંત્રીસ', 'છત્રીસ', 'સાડત્રીસ', 'આડત્રીસ', 'ઓગણચાલીસ',
  'ચાલીસ', 'એકતાલીસ', 'બેતાલીસ', 'તેતાલીસ', 'ચુંમાલીસ', 'પિસ્તાલીસ', 'છેતાલીસ', 'સુડતાલીસ', 'અડતાલીસ', 'ઓગણપચાસ',
  'પચાસ', 'એકાવન', 'બાવન', 'ત્રેપન', 'ચોપન', 'પંચાવન', 'છપ્પન', 'સત્તાવન', 'અઠ્ઠાવન', 'ઓગણસાઠ',
  'સાઠ', 'એકસઠ', 'બાસઠ', 'ત્રેસઠ', 'ચોસઠ', 'પાંસઠ', 'છાસઠ', 'સડસઠ', 'અડસઠ', 'ઓગણસિત્તેર',
  'સિત્તેર', 'એકોતેર', 'બોતેર', 'તોતેર', 'ચુંમોતેર', 'પંચોતેર', 'છોતેર', 'સિત્યોતેર', 'ઇઠ્યોતેર', 'ઓગણ્યાએંસી',
  'એંસી', 'એક્યાસી', 'બ્યાસી', 'ત્યાસી', 'ચોર્યાસી', 'પંચાસી', 'છ્યાસી', 'સિત્યાસી', 'અઠ્યાસી', 'નેવ્યાસી',
  'નેવું', 'એકાણું', 'બાણું', 'ત્રાણું', 'ચોરાણું', 'પંચાણું', 'છન્નું', 'સત્તાણું', 'અઠ્ઠાણું', 'નવ્વાણું',
  'સો',
];

const HI_NUMS = [
  'शून्य', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ',
  'दस', 'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस',
  'बीस', 'इक्कीस', 'बाईस', 'तेईस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस', 'उनतीस',
  'तीस', 'इकतीस', 'बत्तीस', 'तैंतीस', 'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस',
  'चालीस', 'इकतालीस', 'बयालीस', 'तैंतालीस', 'चवालीस', 'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास',
  'पचास', 'इक्यावन', 'बावन', 'तिरेपन', 'चौवन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन', 'उनसठ',
  'साठ', 'इकसठ', 'बासठ', 'तिरेसठ', 'चौंसठ', 'पैंसठ', 'छियासठ', 'सड़सठ', 'अड़सठ', 'उनहत्तर',
  'सत्तर', 'इकहत्तर', 'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छिहत्तर', 'सतहत्तर', 'अठहत्तर', 'उनासी',
  'अस्सी', 'इक्यासी', 'बयासी', 'तिरासी', 'चौरासी', 'पचासी', 'छियासी', 'सतासी', 'अठासी', 'नवासी',
  'नब्बे', 'इक्यानवे', 'बानवे', 'तिरानवे', 'चौरानवे', 'पचानवे', 'छियानवे', 'सत्तानवे', 'अट्ठानवे', 'निन्यानवे',
  'सौ',
];

const MATH_WORDS = {
  gu: { '+': ' વત્તા ', '−': ' ઓછા ', '=': ' બરાબર ', '×': ' ગુણ્યા ', '÷': ' ભાગ્યા ' },
  hi: { '+': ' जमा ', '−': ' घटा ', '=': ' बराबर ', '×': ' गुणा ', '÷': ' भाग ' },
};

function numberToWords(numStr, lang) {
  const ascii = numStr.replace(/[૦-૯०-९]/g, ch => DIGIT_MAP[ch] ?? ch);
  const table = lang === 'gu' ? GU_NUMS : HI_NUMS;
  const n = Number(ascii);
  if (Number.isInteger(n) && n >= 0 && n <= 100 && !/^0\d/.test(ascii)) {
    return table[n];
  }
  return Array.from(ascii, ch => table[Number(ch)] ?? ch).join(' ');
}

function normalizeIndicText(text, lang) {
  let clean = String(text || '').normalize('NFC')
    .replace(/[\u200c\u200d]/g, '')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[•·]/g, ', ');

  const ops = MATH_WORDS[lang] || MATH_WORDS.hi;
  clean = clean.replace(/[+−=×÷]/g, op => ops[op] ?? op);
  // Expand standalone hyphen used as minus between digits (e.g. "5 - 2")
  clean = clean.replace(/(\s)-(\s)/g, (_, a, b) => `${a}${lang === 'gu' ? 'ઓછા' : 'घटा'}${b}`);
  // Expand Gujarati, Devanagari, and ASCII numbers because the ONNX vocab has no digit tokens.
  clean = clean.replace(/[0-9૦-૯०-९]+/g, m => ` ${numberToWords(m, lang)} `);
  clean = clean.replace(/\s+/g, ' ').trim();
  return clean;
}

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
let vocoderPromise;

env.wasm.numThreads = 1;
env.wasm.wasmPaths = new URL('./vendor/', import.meta.url).href;

async function loadVoice(lang) {
  const files = MODEL_FILES[lang];
  if (!files) throw new Error(`Unsupported Indic language: ${lang}`);
  const response = await fetchModelAsset(files.config);
  const config = await response.json();
  const [encoder, decoder] = await Promise.all([
    session(files.encoder),
    session(files.decoder),
  ]);
  return { config, encoder, decoder };
}

export async function preloadIndicVoice(lang) {
  if (!MODEL_FILES[lang]) return false;
  if (!voices.has(lang)) {
    const p = loadVoice(lang).catch(err => {
      voices.delete(lang); // Allow retry on next call instead of poisoning session.
      throw err;
    });
    voices.set(lang, p);
  }
  if (!vocoderPromise) {
    vocoderPromise = session(VOCODER_URL).catch(err => {
      vocoderPromise = undefined;
      throw err;
    });
  }
  await Promise.all([voices.get(lang), vocoderPromise]);
  return true;
}

const int = (values, dims = [values.length]) => new Tensor('int64', BigInt64Array.from(values, BigInt), dims);
const float = (values, dims = [values.length]) => new Tensor('float32', values, dims);

function tokenize(text, config, lang) {
  const vocabulary = new Map(config.vocab.symbols.map((symbol, index) => [symbol.slice(2), index]));
  let clean = normalizeIndicText(text, lang)
    .replace(/[।॥]/g, mark => vocabulary.has(mark) ? mark : '.');
  const ids = [0];
  for (const character of clean) {
    const token = vocabulary.get(character);
    if (token !== undefined) ids.push(token, 0);
    else if (/[\p{L}\p{M}\p{N}]/u.test(character)) return null;
  }
  return ids.length > 1 && ids.length <= 2048 ? ids : null;
}

// Deterministic seeded PRNG (Mulberry32) for consistent, calm preschool-teacher prosody.
function seededRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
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
    (sample, index) => Math.round(32767 * Math.max(-1, Math.min(1, sample / Math.max(envelope[index + size / 2], 1e-8)))));
}

function splitSentences(text) {
  const parts = String(text || '').match(/[^.!?।\n]+[.!?।\n]*/g) || [String(text || '')];
  return parts.map(p => p.trim()).filter(Boolean);
}

async function synthesizeSegment(segment, lang, speaker, config, encoder, decoder, renderer) {
  const ids = tokenize(segment, config, lang);
  if (!ids) return null;

  const { mu_x: means, logw: durations, cond } = await encoder.run({
    tokens: int(ids, [1, ids.length]),
    token_lengths: int([ids.length]),
    language: int([config.ids.language]),
    speaker: int([config.ids.speakers[speaker]]),
    style: int([config.ids.styles[config.synthesis.style]]),
  });
  // Slightly warmer, clearer teacher cadence for children aged 2–8.
  const baseScale = config.synthesis.length_scale[speaker] * 1.06;
  let end = 0;
  const ends = Array.from(durations.data, logDuration => end += Math.ceil(Math.exp(logDuration)) * baseScale);
  const frames = Math.floor(end);
  if (!Number.isFinite(frames) || frames < 2 || frames > 6000) return null;
  const padded = frames + frames % 2;
  const channels = means.dims[1];
  const shape = [1, channels, padded];
  const meansByFrame = new Float32Array(channels * padded);
  const mask = new Float32Array(padded);
  mask.fill(1, 0, frames);
  for (let frame = 0, token = 0; frame < frames; frame++) {
    while (token < ends.length - 1 && frame >= ends[token]) token++;
    for (let channel = 0; channel < channels; channel++) {
      meansByFrame[channel * padded + frame] = means.data[channel * ids.length + token];
    }
  }

  const rand = seededRng(20261225);
  const temp = Math.min(config.synthesis.temperature, 0.62);
  const latent = Float32Array.from(meansByFrame, () => {
    const u1 = Math.max(1e-6, 1 - rand());
    const u2 = rand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * temp;
  });
  // 8 flow-matching Euler steps yield noticeably cleaner Indic matras/conjuncts than default 4.
  const steps = Math.max(8, config.synthesis.n_timesteps);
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
  return waveform(real.data, imag.data, frames, config.vocoder.head);
}

export async function synthesizeIndicSpeech(text, lang, gender) {
  await preloadIndicVoice(lang);
  const [{ config, encoder, decoder }, renderer] = await Promise.all([voices.get(lang), vocoderPromise]);
  const speaker = config.voices[gender === 'male' ? 'male' : 'female'];
  const segments = splitSentences(text);
  if (!segments.length) return null;

  const pauseSamples = Math.round(Math.max(0.32, config.synthesis.sentence_pause_s || 0) * config.sample_rate);
  const pauseChunk = new Int16Array(pauseSamples);
  const chunks = [];
  for (let i = 0; i < segments.length; i++) {
    const wave = await synthesizeSegment(segments[i], lang, speaker, config, encoder, decoder, renderer);
    if (!wave) return null;
    chunks.push(wave);
    if (i < segments.length - 1) chunks.push(pauseChunk);
  }
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const merged = new Int16Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }
  return {
    samples: merged,
    sampleRate: config.sample_rate,
  };
}
