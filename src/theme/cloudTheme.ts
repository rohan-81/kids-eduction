/**
 * P3 "Cloud Glass" design tokens (source: design/redesign-concepts/P3/P3_style.md).
 *
 * Calm lavender sky, frosted white glass cards, ONE peach accent, dark navy anchors.
 * Rules of thumb:
 *  - Text >= 15 for kid-facing copy (13 is the absolute floor, labels only).
 *  - Tap targets >= 48. Buttons are pills (56, sm 44).
 *  - One soft shadow per element (use `cloudShadow.*`), never stacked elevation.
 *  - Max one IndigoBanner per screen, max 1-2 pieces of 3D hero art per screen.
 *
 * Fonts: use `cloudFont(weight, lang)` / `cloudType.*` - they set `fontFamily` only.
 * Do NOT also set `fontWeight` on text using these families (each file is already the
 * right weight; adding fontWeight makes Android/web fake-bold it).
 */
import { Platform, type TextStyle, type ViewStyle } from 'react-native';
import type { AppLanguage } from '../types';

export const cloudColors = {
  bgTop: '#EEEBFD',
  bgMid: '#E4E0FB',
  bgBottom: '#DAD5F7',

  navy: '#1F2340',
  ink: '#1F2340',
  grey: '#6B6F8E',
  hint: '#9A9CB8',
  white: '#FFFFFF',

  peach: '#F9A877',
  peachTop: '#FFB98E',
  peachBottom: '#F79A63',
  peachHighlight: '#FFC9A6',
  peachTint: '#FFE8DA',

  indigo: '#7C79E6',
  indigoLight: '#9C99F2',
  indigoTop: '#8F8CF2',
  indigoBottom: '#6E6AE0',

  lav: '#E6E2FD',
  blue: '#DCEBFF',
  mint: '#DAF3E8',
  sun: '#FFF0C7',
  rose: '#FFE1E7',

  success: '#4CC38A',
  successTint: '#E3F7EE',
  heart: '#FF6B81',
  errorTint: '#FFE6EB',
  gold: '#FFC23D',
  goldDeep: '#F0A01C',
  goldInk: '#B86E00',

  glass: 'rgba(255,255,255,0.72)',
  glassStrong: 'rgba(255,255,255,0.85)',
  glassChip: 'rgba(255,255,255,0.75)',
  glassBorder: 'rgba(255,255,255,0.95)',
  divider: 'rgba(31,35,64,0.06)',
  track: '#E1DDF8',
  trackOnBanner: 'rgba(255,255,255,0.35)',
  toggleOff: '#D9D6F2',
  dim: 'rgba(31,35,64,0.48)',
  popupTop: '#FFFFFF',
  popupBottom: '#F4F2FF',
} as const;

export type CloudTint = 'glass' | 'lav' | 'blue' | 'peach' | 'mint' | 'sun' | 'rose';

/** Card tint gradients (160deg, lighter -> tint). `glass` is plain frosted white. */
export const cloudTints: Record<CloudTint, readonly [string, string]> = {
  glass: ['rgba(255,255,255,0.78)', 'rgba(255,255,255,0.66)'],
  lav: ['#F1EFFF', '#E2DEFD'],
  blue: ['#EEF5FF', '#D6E7FF'],
  peach: ['#FFF3EA', '#FFDFCB'],
  mint: ['#EEFBF5', '#D3F1E3'],
  sun: ['#FFF9E6', '#FFEBB5'],
  rose: ['#FFF1F4', '#FFDCE4'],
};

/** Solid colour for the tilted HighlightHeadline block. */
export const cloudHighlight = {
  peach: '#FFC9A6',
  lav: '#CFCBFA',
  mint: '#BFEBD6',
  sun: '#FFE08A',
} as const;
export type CloudHighlight = keyof typeof cloudHighlight;

export const cloudGradients = {
  background: ['#EEEBFD', '#E4E0FB', '#DAD5F7'] as const,
  peach: ['#FFB98E', '#F79A63'] as const,
  indigo: ['#8F8CF2', '#6E6AE0'] as const,
  popup: ['#FFFFFF', '#F4F2FF'] as const,
  barOnBanner: ['#FFD7B8', '#FFB27F'] as const,
  barOnLight: ['#9C99F2', '#6E6AE0'] as const,
  coin: ['#FFE9A3', '#FFC93D', '#F0A01C'] as const,
};

export const cloudRadii = {
  hero: 36,
  popup: 38,
  card: 28,
  banner: 30,
  tile: 22,
  input: 20,
  icon: 14,
  pill: 999,
} as const;

export const cloudSpace = {
  screen: 14,
  card: 14,
  section: 20,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  xxl: 28,
} as const;

export const cloudSizes = {
  button: 56,
  buttonSm: 44,
  roundButton: 48,
  roundButtonLg: 64,
  roundButtonPlay: 84,
  chip: 44,
  input: 58,
  nav: 74,
  navInset: 22,
  navActive: 54,
  bubble: 72,
  bubbleArt: 54,
  ring: 54,
  hud: 48,
  statPill: 40,
  listRow: 62,
  toggleW: 52,
  toggleH: 30,
  minTap: 48,
} as const;

/** One soft shadow per element. Tightened blur radii keep scrolling locked at 60 FPS on low-end phones & web. */
export const cloudShadow = {
  card: { boxShadow: '0px 6px 14px -6px rgba(76,66,170,0.22)' },
  small: { boxShadow: '0px 4px 10px -4px rgba(76,66,170,0.2)' },
  chip: { boxShadow: '0px 2px 6px -3px rgba(76,66,170,0.2)' },
  peach: { boxShadow: '0px 6px 12px -5px rgba(240,130,70,0.52)' },
  navy: { boxShadow: '0px 6px 12px -5px rgba(31,35,64,0.48)' },
  round: { boxShadow: '0px 5px 10px -4px rgba(31,35,64,0.45)' },
  banner: { boxShadow: '0px 10px 18px -8px rgba(92,86,220,0.48)' },
  nav: { boxShadow: '0px 10px 16px -6px rgba(31,35,64,0.48)' },
  navActive: { boxShadow: '0px 4px 10px -3px rgba(249,168,119,0.7)' },
  popup: { boxShadow: '0px 16px 24px -10px rgba(20,16,60,0.45)' },
  sheet: { boxShadow: '0px -10px 22px -10px rgba(20,16,60,0.4)' },
  none: {},
} as const;

/* ---------------- Fonts ---------------- */

export type CloudWeight = 'medium' | 'semibold' | 'bold' | 'extrabold';

export const cloudFonts = {
  latin: {
    medium: 'Montserrat-Medium',
    semibold: 'Montserrat-SemiBold',
    bold: 'Montserrat-Bold',
    extrabold: 'Montserrat-ExtraBold',
  },
  gujarati: {
    medium: 'AnekGujarati-Medium',
    semibold: 'AnekGujarati-SemiBold',
    bold: 'AnekGujarati-Bold',
    extrabold: 'AnekGujarati-ExtraBold',
  },
} as const;

const SYSTEM_WEIGHT: Record<CloudWeight, TextStyle['fontWeight']> = {
  medium: '500',
  semibold: '600',
  bold: '700',
  extrabold: '800',
};

const GUJARATI_RE = /[\u0A80-\u0AFF]/;

/** True when the text contains Gujarati letters (use to pick the Gujarati face for mixed UI). */
export function hasGujarati(text?: string | null): boolean {
  return !!text && GUJARATI_RE.test(text);
}

/**
 * Font style for a weight + language.
 * - 'gu' -> Anek Gujarati (also renders Latin), sized +1 by `cloudText` helpers.
 * - 'en' -> Montserrat.
 * - 'hi' -> system font with a numeric weight (Devanagari isn't bundled yet).
 */
export function cloudFont(weight: CloudWeight = 'bold', lang?: AppLanguage | string): TextStyle {
  if (lang === 'hi') return { fontWeight: SYSTEM_WEIGHT[weight] };
  if (lang === 'gu') return { fontFamily: cloudFonts.gujarati[weight] };
  return { fontFamily: cloudFonts.latin[weight] };
}

/** Pick the face from the text itself (Gujarati letters -> Anek, otherwise Montserrat; Devanagari -> system). */
export function cloudFontFor(text: string | null | undefined, weight: CloudWeight = 'bold'): TextStyle {
  if (!text) return cloudFont(weight);
  if (/[\u0900-\u097F]/.test(text)) return cloudFont(weight, 'hi');
  return cloudFont(weight, GUJARATI_RE.test(text) ? 'gu' : 'en');
}

/** Type scale from P3_style.md (Latin faces; pass a lang to `cloudTextStyle` for Gujarati/Hindi). */
export const cloudType = {
  h1: { ...cloudFont('extrabold'), fontSize: 30, lineHeight: 36, letterSpacing: -0.6, color: cloudColors.navy },
  h2: { ...cloudFont('extrabold'), fontSize: 22, lineHeight: 27, letterSpacing: -0.3, color: cloudColors.navy },
  h3: { ...cloudFont('bold'), fontSize: 17, lineHeight: 22, color: cloudColors.navy },
  title: { ...cloudFont('bold'), fontSize: 18, lineHeight: 23, color: cloudColors.navy },
  body: { ...cloudFont('medium'), fontSize: 15, lineHeight: 22, color: cloudColors.grey },
  bodyStrong: { ...cloudFont('semibold'), fontSize: 15, lineHeight: 22, color: cloudColors.navy },
  small: { ...cloudFont('semibold'), fontSize: 13, lineHeight: 17, color: cloudColors.grey },
  label: {
    ...cloudFont('bold'),
    fontSize: 13,
    lineHeight: 17,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: cloudColors.hint,
  },
  button: { ...cloudFont('bold'), fontSize: 17, color: cloudColors.navy },
  buttonSm: { ...cloudFont('bold'), fontSize: 15, color: cloudColors.navy },
  number: { ...cloudFont('extrabold'), fontSize: 16, color: cloudColors.navy },
} satisfies Record<string, TextStyle>;

export type CloudTypeKey = keyof typeof cloudType;

/** Line height / font size for Gujarati and Hindi. */
export const INDIC_LINE_RATIO = 1.42;

const WEIGHT_OF: Record<CloudTypeKey, CloudWeight> = {
  h1: 'extrabold',
  h2: 'extrabold',
  h3: 'bold',
  title: 'bold',
  body: 'medium',
  bodyStrong: 'semibold',
  small: 'semibold',
  label: 'bold',
  button: 'bold',
  buttonSm: 'bold',
  number: 'extrabold',
};

/** Type style adapted to a language: Gujarati gets Anek +1px and no negative tracking, Hindi uses system. */
export function cloudTextStyle(key: CloudTypeKey, lang?: AppLanguage | string): TextStyle {
  const base = cloudType[key] as TextStyle;
  if (lang !== 'gu' && lang !== 'hi') return base;
  const size = (base.fontSize ?? 15) + 1;
  return {
    ...base,
    ...cloudFont(WEIGHT_OF[key], lang),
    fontFamily: lang === 'hi' ? undefined : cloudFonts.gujarati[WEIGHT_OF[key]],
    fontSize: size,
    // Room for matras above and below the letters (Android crops anything outside the line).
    lineHeight: Math.round(size * INDIC_LINE_RATIO),
    letterSpacing: key === 'label' ? 0.4 : 0,
  };
}

/* ---------------- Ready-made styles ---------------- */

/** Popup / sheet styles for screens that build their own <Modal> (navy dim, white -> lavender card). */
export const cloudModal = {
  overlay: {
    flex: 1,
    backgroundColor: cloudColors.dim,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 22,
  } as ViewStyle,
  card: {
    backgroundColor: '#FAF9FF',
    borderRadius: cloudRadii.popup,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.popup,
  } as ViewStyle,
  sheet: {
    backgroundColor: '#FAF9FF',
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    ...cloudShadow.sheet,
  } as ViewStyle,
  title: {
    ...cloudFont('extrabold'),
    color: cloudColors.navy,
    fontSize: 22,
    lineHeight: 28,
  } as TextStyle,
  body: {
    ...cloudFont('medium'),
    color: cloudColors.grey,
    fontSize: 15,
    lineHeight: 22,
  } as TextStyle,
} as const;

export type CloudButtonLook = 'peach' | 'navy' | 'ghost' | 'indigo' | 'green' | 'rose';

/** Pill face for TouchableOpacity buttons (solid colour; add <GradientFill> inside for the peach gradient). */
export function cloudButtonFace(look: CloudButtonLook = 'peach', height: number = cloudSizes.button): ViewStyle {
  const bg: Record<CloudButtonLook, string> = {
    peach: cloudColors.peach,
    navy: cloudColors.navy,
    ghost: 'rgba(255,255,255,0.85)',
    indigo: cloudColors.indigo,
    green: cloudColors.success,
    rose: cloudColors.heart,
  };
  const shadow: Record<CloudButtonLook, ViewStyle> = {
    peach: cloudShadow.peach,
    navy: cloudShadow.navy,
    ghost: cloudShadow.small,
    indigo: cloudShadow.banner,
    green: { boxShadow: '0px 10px 22px -8px rgba(60,170,120,0.6)' },
    rose: { boxShadow: '0px 10px 22px -8px rgba(240,90,115,0.55)' },
  };
  return {
    minHeight: height,
    borderRadius: height / 2,
    backgroundColor: bg[look],
    borderWidth: look === 'ghost' ? 1.5 : 0,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    overflow: 'hidden',
    ...shadow[look],
  };
}

/** Label style matching cloudButtonFace (navy on peach / ghost, white on the dark looks). */
export function cloudButtonText(look: CloudButtonLook = 'peach', lang?: AppLanguage | string): TextStyle {
  const dark = look === 'peach' || look === 'ghost';
  return { ...cloudFont('bold', lang), fontSize: 17, color: dark ? cloudColors.navy : '#FFFFFF', textAlign: 'center' };
}

/* ---------------- Motion ---------------- */

export const cloudMotion = {
  pressScale: 0.97,
  pressIn: 90,
  springDamping: 16,
  enterDuration: 180,
  enterStagger: 20,
  enterRise: 8,
  floatAmplitude: 4,
  floatPeriod: 3200,
  /** Use the native driver everywhere except web (RN web has no native module). */
  native: Platform.OS !== 'web',
} as const;

export const cloudTheme = {
  colors: cloudColors,
  tints: cloudTints,
  highlight: cloudHighlight,
  gradients: cloudGradients,
  radii: cloudRadii,
  space: cloudSpace,
  sizes: cloudSizes,
  shadow: cloudShadow,
  fonts: cloudFonts,
  type: cloudType,
  motion: cloudMotion,
} as const;

export default cloudTheme;

/** Cloud Glass values for the older `kidTones` keys (same shape), used by screens that colour parts by tone. */
export const cloudTones = {
  sky: { fill: '#7C79E6', edge: '#6E6AE0', text: '#5B57CC', onFill: '#FFFFFF', tint: '#DCEBFF', tintBorder: '#FFFFFF' },
  sun: { fill: '#FFC23D', edge: '#F5B400', text: '#94590A', onFill: '#1F2340', tint: '#FFF0C7', tintBorder: '#FFFFFF' },
  coral: { fill: '#F9A877', edge: '#F79A63', text: '#B4552A', onFill: '#1F2340', tint: '#FFE8DA', tintBorder: '#FFFFFF' },
  mint: { fill: '#4CC38A', edge: '#3DAE79', text: '#1E7A50', onFill: '#FFFFFF', tint: '#DAF3E8', tintBorder: '#FFFFFF' },
  lavender: { fill: '#7C79E6', edge: '#6E6AE0', text: '#5B57CC', onFill: '#FFFFFF', tint: '#E6E2FD', tintBorder: '#FFFFFF' },
  white: { fill: '#FFFFFF', edge: '#FFFFFF', text: '#1F2340', onFill: '#1F2340', tint: '#FFFFFF', tintBorder: '#FFFFFF' },
} as const;
