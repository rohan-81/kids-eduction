import { useMemo } from 'react';
import type { TextStyle } from 'react-native';
import { useApp } from '../../context/AppContext';
import { cloudFonts, type CloudWeight } from '../../theme/cloudTheme';

/**
 * Game screens build their StyleSheets with Latin Cloud faces (`cloudFont(w)` = Montserrat).
 * This swaps every Montserrat face for the matching Anek Gujarati face (+1 size) in Gujarati,
 * or for the system font + numeric weight in Hindi (Devanagari is not bundled), once per language.
 */
const LATIN_TO_WEIGHT: Record<string, CloudWeight> = {
  [cloudFonts.latin.medium]: 'medium',
  [cloudFonts.latin.semibold]: 'semibold',
  [cloudFonts.latin.bold]: 'bold',
  [cloudFonts.latin.extrabold]: 'extrabold',
};
const SYSTEM_WEIGHT: Record<CloudWeight, TextStyle['fontWeight']> = {
  medium: '500',
  semibold: '600',
  bold: '700',
  extrabold: '800',
};

export function localizeCloudStyles<T extends Record<string, unknown>>(styles: T, lang: string): T {
  if (lang !== 'gu' && lang !== 'hi') return styles;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(styles)) {
    const raw = styles[key];
    const family = raw && typeof raw === 'object' ? (raw as TextStyle).fontFamily : undefined;
    const w = typeof family === 'string' ? LATIN_TO_WEIGHT[family] : undefined;
    if (!w) {
      out[key] = raw;
      continue;
    }
    const s = raw as TextStyle;
    if (lang === 'gu') {
      out[key] = {
        ...s,
        fontFamily: cloudFonts.gujarati[w],
        ...(typeof s.fontSize === 'number' ? { fontSize: s.fontSize + 1 } : null),
        ...(typeof s.lineHeight === 'number' ? { lineHeight: s.lineHeight + 2 } : null),
      };
    } else {
      const { fontFamily: _drop, ...rest } = s;
      out[key] = { ...rest, fontWeight: SYSTEM_WEIGHT[w] };
    }
  }
  return out as T;
}

/** Language-aware copy of a Cloud StyleSheet (see localizeCloudStyles). */
export function useCloudStyles<T extends Record<string, unknown>>(styles: T): T {
  const { language } = useApp();
  return useMemo(() => localizeCloudStyles(styles, language), [styles, language]);
}
