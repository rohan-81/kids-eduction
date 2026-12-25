// Child Name Display Formatter for Clevo Kids
// Preserves user-entered and suggested child names verbatim without translating or transliterating scripts.

import type { AppLanguage } from '../types';

const DEV_TO_GUJ_OFFSET = 0x0180;

export const convertDevanagariToGujarati = (text: string): string => {
  return text
    .split('')
    .map((char) => {
      const code = char.charCodeAt(0);
      if (code >= 0x0900 && code <= 0x097f) {
        return String.fromCharCode(code + DEV_TO_GUJ_OFFSET);
      }
      return char;
    })
    .join('');
};

export const convertGujaratiToDevanagari = (text: string): string => {
  return text
    .split('')
    .map((char) => {
      const code = char.charCodeAt(0);
      if (code >= 0x0a80 && code <= 0x0aff) {
        return String.fromCharCode(code - DEV_TO_GUJ_OFFSET);
      }
      return char;
    })
    .join('');
};

const DEFAULT_STAR_ALIASES = new Set([
  'avatar_3d_boy',
  'null',
  'undefined',
  'little star',
  'little learner',
  'નાનો તારો',
  'छोटा तारा',
]);

/**
 * Normalizes uncustomized default placeholder aliases (e.g. 'Little Star', 'avatar_3d_boy'),
 * while keeping any real child name or picked suggestion exactly as entered across all languages.
 */
export const formatChildName = (rawName: string | undefined | null, lang: AppLanguage): string => {
  if (!rawName || !rawName.trim()) return '';

  const trimmed = rawName.trim();
  if (DEFAULT_STAR_ALIASES.has(trimmed.toLowerCase()) || trimmed.startsWith('avatar_')) {
    return lang === 'gu' ? 'નાનો તારો' : lang === 'hi' ? 'छोटा तारा' : 'Little Star';
  }

  return trimmed;
};
