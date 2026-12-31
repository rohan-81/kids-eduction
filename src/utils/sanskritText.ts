import type { AppLanguage } from '../types';

const CONSONANTS: Record<string, string> = {
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n',
  ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n',
  प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', ळ: 'l', व: 'v',
  श: 'sh', ष: 'sh', स: 's', ह: 'h',
};
const VOWELS: Record<string, string> = {
  अ: 'a', आ: 'aa', इ: 'i', ई: 'ee', उ: 'u', ऊ: 'oo', ऋ: 'ri', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au',
};
const SIGNS: Record<string, string> = {
  'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
};
const VIRAMA = '्';

/** Easy English spelling of a Devanagari line, e.g. "वक्रतुण्ड महाकाय" -> "vakratunda mahaakaaya". */
export function toRoman(text: string): string {
  const s = text.normalize('NFC').replace(/ज्ञ/g, 'ग्य').replace(/[।॥]/g, '').trim();
  let out = '';
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    const next = s[i + 1];
    if (CONSONANTS[ch]) {
      out += CONSONANTS[ch];
      if (next === VIRAMA) i += 1;
      else if (next && SIGNS[next]) {
        out += SIGNS[next];
        i += 1;
      } else out += 'a';
    } else if (VOWELS[ch]) out += VOWELS[ch];
    else if (ch === 'ं') out += /[पफबभम]/.test(next ?? '') || !next || next === ' ' ? 'm' : 'n';
    else if (ch === 'ँ') out += 'n';
    else if (ch === 'ः') out += 'h';
    else if (ch === 'ॐ') out += 'om';
    else if (ch === 'ऽ') out += '’';
    else out += ch;
  }
  return out;
}

/** The same sounds in Gujarati letters (the two scripts match one to one). */
export function toGujarati(text: string): string {
  return text
    .normalize('NFC')
    // Gujarati writes these nasals as a dot: સઙ્ગ -> સંગ, ચઞ્ચલ -> ચંચલ, તુણ્ડ -> તુંડ.
    .replace(/ङ्(?=[कखगघ])|ञ्(?=[चछजझ])|ण्(?=[टठडढ])/g, 'ं')
    .replace(/[\u0900-\u0963\u0966-\u097F]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x180));
}

/** Pronunciation help under a Sanskrit line; empty for Hindi readers, who already read Devanagari. */
export function pronunciation(text: string, lang: AppLanguage): string {
  if (lang === 'gu') return toGujarati(text);
  return lang === 'en' ? toRoman(text) : '';
}

/** Verse text for the Hindi voice: no dandas, verse numbers or avagraha (they are not spoken). */
export function speakable(text: string): string {
  return text.replace(/ॐ/g, 'ओम्').replace(/[।॥०-९]/g, ' ').replace(/ऽ/g, '').replace(/\s+/g, ' ').trim();
}
