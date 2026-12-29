import type { TextStyle, ViewStyle } from 'react-native';

/**
 * "A2 Toy-box Clay" design tokens (approved redesign, phase 2).
 *
 * Clay look: light from the top-left, a lighter tint fading into the base colour,
 * a thick darker bottom "lip" (the extruded edge) and one soft drop shadow below.
 * Each tone has: c = base fill, hi = top-left highlight tint, lo = bottom tint,
 * d = darker lip / edge, ink = text drawn on the fill.
 */
export interface ClayTone {
  c: string;
  hi: string;
  lo: string;
  d: string;
  ink: string;
}

export const clayInk = {
  ink: '#2B2757',
  sub: '#5F5A8E',
  muted: '#7C77A8',
  faint: '#ADA6D6',
  link: '#2F7FC8',
} as const;

export const clayTones = {
  orange: { c: '#FFB547', hi: '#FFCE85', lo: '#F5A83A', d: '#D98318', ink: '#6B3300' },
  pink: { c: '#FF8DB0', hi: '#FFB1C9', lo: '#F57FA3', d: '#D95C86', ink: '#7A1840' },
  sky: { c: '#5CC6FF', hi: '#8ED7FF', lo: '#4DB8F2', d: '#2D93D6', ink: '#0B4A75' },
  green: { c: '#7FD86C', hi: '#A5E496', lo: '#70CB5D', d: '#46A835', ink: '#1F5A14' },
  purple: { c: '#A88BFF', hi: '#C3B0FF', lo: '#9A7CF5', d: '#7457DA', ink: '#3A2A85' },
  teal: { c: '#45D3BF', hi: '#7BE0D2', lo: '#38C4B0', d: '#1C9F8C', ink: '#0B4E45' },
  yellow: { c: '#FFCF45', hi: '#FFDE80', lo: '#F5C236', d: '#D49F00', ink: '#6B3B00' },
  coral: { c: '#FF7563', hi: '#FF9F91', lo: '#F5665A', d: '#CF4232', ink: '#FFFFFF' },
  button: { c: '#FFD84A', hi: '#FFE88A', lo: '#FFCB2E', d: '#D9A000', ink: '#6B3300' },
  white: { c: '#FFFFFF', hi: '#FFFFFF', lo: '#FBF8FF', d: '#E6DCF2', ink: '#2B2757' },
} satisfies Record<string, ClayTone>;

export type ClayToneName = keyof typeof clayTones;

/** Sky background (cream -> light sky), top to bottom. */
export const claySky = {
  top: '#CDEEFF',
  upper: '#E8F7FF',
  mid: '#FFF6EA',
  bottom: '#FFF3E4',
} as const;

export const clayRadii = {
  pill: 18,
  tile: 22,
  card: 26,
  dock: 28,
} as const;

/** Lip (extruded bottom edge) heights in dp. */
export const clayLip = {
  sm: 4,
  md: 6,
  lg: 7,
} as const;

/** The single soft drop shadow used under clay blocks (no blur stacks on Android). */
export const clayDropShadow = 'rgba(50, 35, 90, 0.13)';

/** Web-only layered clay shadow (cheap in the browser). */
export function clayWebShadow(lip: number, d: string): string {
  return `inset 2px 3px 0 rgba(255,255,255,0.38), inset -2px -4px 0 rgba(0,0,0,0.06), 0 ${lip}px 0 ${d}, 4px ${lip + 8}px 16px rgba(50,35,90,0.18)`;
}

/** Shared clay modal / sheet styles (dim lilac backdrop, cream clay card with a thick lip). */
export const clayModal = {
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(40, 30, 90, 0.62)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  } as ViewStyle,
  card: {
    backgroundColor: '#FFF9F0',
    borderRadius: 30,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 8,
    borderBottomColor: '#E8D3B4',
    shadowColor: '#32235A',
    shadowOffset: { width: 4, height: 14 },
    shadowOpacity: 0.22,
    shadowRadius: 22,
    elevation: 12,
  } as ViewStyle,
  title: {
    color: clayInk.ink,
    fontWeight: '900',
  } as TextStyle,
  body: {
    color: clayInk.sub,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600',
  } as TextStyle,
} as const;

/** Flat-style clay button face for TouchableOpacity buttons (rim light on top, thick darker lip). */
export function clayButtonFace(tone: ClayToneName = 'green', radius = 22): ViewStyle {
  const t = clayTones[tone];
  return {
    backgroundColor: t.c,
    borderRadius: radius,
    borderTopWidth: 2,
    borderTopColor: t.hi,
    borderBottomWidth: 5,
    borderBottomColor: t.d,
  };
}

/** Text colour that reads on a clay button of this tone. */
export function clayButtonText(tone: ClayToneName = 'green'): TextStyle {
  const t = clayTones[tone];
  const dark = tone === 'white' || tone === 'orange' || tone === 'yellow' || tone === 'button' || tone === 'sky' || tone === 'green';
  return dark
    ? { color: t.ink, fontWeight: '900' }
    : { color: '#FFFFFF', fontWeight: '900', textShadowColor: t.d, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 1 };
}

/** Soft pastel fill per tone for text-heavy clay surfaces (bubbles, info boxes); pair with a tone lip. */
export const clayTints: Record<ClayToneName, string> = {
  orange: '#FFF0DA',
  pink: '#FFE8F0',
  sky: '#E4F5FF',
  green: '#EAF9E4',
  purple: '#F0EAFF',
  teal: '#DFF8F3',
  yellow: '#FFF5D1',
  coral: '#FFE9E5',
  button: '#FFF5D1',
  white: '#FFFFFF',
};

/** Legacy kidTheme tone keys -> A2 clay tone, so older props (tone="sun") render in clay colours. */
export const kidToClayTone: Record<'sky' | 'sun' | 'coral' | 'mint' | 'lavender' | 'white', ClayToneName> = {
  sky: 'sky',
  sun: 'yellow',
  coral: 'coral',
  mint: 'green',
  lavender: 'purple',
  white: 'white',
};

/** Readable ink for text drawn ON a tone's fill (dark ink on light fills, white on deep ones). */
export function clayOnFill(tone: ClayToneName): string {
  return tone === 'coral' || tone === 'purple' || tone === 'pink' ? '#FFFFFF' : clayTones[tone].ink;
}
