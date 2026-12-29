/**
 * Global type guard, imported once at the top of app/_layout.tsx (native only).
 *
 * Every <Text>, <Animated.Text> and <TextInput> in the app gets:
 *  1. A cap on the phone's "large font" setting, so labels cannot outgrow their cards.
 *  2. Sizes scaled to the screen: the mockups are drawn 390 wide, so narrower phones get
 *     proportionally smaller type (never larger than the mockup).
 *  3. Enough line height for Gujarati / Hindi, so matras above and below are never cropped.
 *  4. The Cloud Glass typeface (Montserrat / Anek Gujarati) when a style only sets a weight, so no
 *     screen falls back to Roboto.
 * Transparent <Modal>s also draw their dim behind the status and navigation bars, so popups
 * never leave a bright strip at the bottom of the phone.
 */
import React from 'react';
import * as RN from 'react-native';
import { Dimensions, Platform, StyleSheet, type TextStyle } from 'react-native';
import { cloudFontFor, type CloudWeight } from './cloudTheme';

export const MAX_FONT_SCALE = 1.1;
const DESIGN_WIDTH = 390;
const MIN_TYPE_SCALE = 0.88;
/** Minimum line height / font size for scripts with marks above and below the letters. */
const INDIC_LINE = 1.4;
const INDIC_RE = /[\u0900-\u097F\u0A80-\u0AFF]/;

const shortSide = () => {
  const { width, height } = Dimensions.get('window');
  return Math.min(width, height);
};
export const typeScale = (width: number = shortSide()): number =>
  Math.max(MIN_TYPE_SCALE, Math.min(1, width / DESIGN_WIDTH));

/** Plain text of a node, looking two levels into nested <Text>. */
function plain(node: React.ReactNode, depth = 0): string {
  if (typeof node === 'string') return node;
  if (typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map((n) => plain(n, depth)).join('');
  if (depth < 2 && React.isValidElement<{ children?: React.ReactNode }>(node)) return plain(node.props.children, depth + 1);
  return '';
}

const CLOUD_WEIGHT: Record<string, CloudWeight> = {
  '600': 'semibold', '700': 'bold', bold: 'bold', '800': 'extrabold', '900': 'extrabold',
};
/** Only letters and digits need a face; emoji and symbols keep the system font. */
const HAS_LETTERS = /[A-Za-z0-9\u0A80-\u0AFF]/;

function guardStyle(style: unknown, children: React.ReactNode, k: number): TextStyle | null {
  const flat = StyleSheet.flatten(style as TextStyle) as TextStyle | undefined;
  if (!flat || typeof flat.fontSize !== 'number') return null;
  const fontSize = flat.fontSize * k;
  const text = plain(children);
  const out: { fontSize?: number; lineHeight?: number; fontFamily?: string; fontWeight?: 'normal' } = {};
  if ((!flat.fontFamily || flat.fontFamily === 'Roboto') && HAS_LETTERS.test(text) && !/[\u0900-\u097F]/.test(text)) {
    out.fontFamily = cloudFontFor(text, CLOUD_WEIGHT[String(flat.fontWeight)] ?? 'medium').fontFamily;
    out.fontWeight = 'normal';
  }
  if (k !== 1) out.fontSize = fontSize;
  if (typeof flat.lineHeight === 'number') {
    let lh = flat.lineHeight * k;
    if (INDIC_RE.test(text)) lh = Math.max(lh, fontSize * INDIC_LINE);
    if (lh !== flat.lineHeight) out.lineHeight = lh;
  }
  return out;
}

type AnyProps = Record<string, unknown> & { style?: unknown; children?: React.ReactNode };

/**
 * Android rounds a text box down to whole pixels, sometimes 1px narrower than the text, and then
 * wraps (hides) the last letter or word: "આજે કઈ" -> "આજે", "एक" -> "ए". A trailing space hangs at the
 * line end without being drawn, so it gives every label a few pixels of slack.
 */
function withSlack(children: React.ReactNode): React.ReactNode {
  if (typeof children === 'string') return children && !/\s$/.test(children) ? `${children} ` : children;
  if (typeof children === 'number') return children;
  return Array.isArray(children) && children.length > 0 ? [...children, ' '].map((c, i) => (React.isValidElement(c) ? <React.Fragment key={`s${i}`}>{c}</React.Fragment> : c)) : children;
}

function guard(Base: React.ElementType, name: string, slack = false) {
  const Guarded = (props: AnyProps) => {
    const { style, children } = props;
    const extra = guardStyle(style, children, typeScale());
    const nested = React.useContext(RN.unstable_TextAncestorContext);
    return (
      <Base
        {...props}
        {...(slack && !nested ? { children: withSlack(children) } : null)}
        maxFontSizeMultiplier={Math.min((props.maxFontSizeMultiplier as number) || MAX_FONT_SCALE, MAX_FONT_SCALE)}
        style={extra ? [style, extra] : style}
      />
    );
  };
  Guarded.displayName = name;
  return Guarded;
}

const StockModal = RN.Modal;
function GuardedModal(props: RN.ModalProps) {
  return props.transparent ? <StockModal statusBarTranslucent navigationBarTranslucent {...props} /> : <StockModal {...props} />;
}

function install() {
  if (Platform.OS === 'web') return;
  try {
    const Text = guard(RN.Text, 'Text', Platform.OS === 'android');
    // Keep TextInput's statics (State) for keyboard helpers.
    const TextInput = Object.assign(guard(RN.TextInput, 'TextInput'), { State: RN.TextInput.State });
    const AnimatedText = RN.Animated.createAnimatedComponent(Text as unknown as React.ComponentType<RN.TextProps>);
    // `import * as` may be a copy, so patch the real module object.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const target = require('react-native') as object;
    const Modal = GuardedModal;
    Object.defineProperty(target, 'Modal', { configurable: true, enumerable: true, get: () => Modal });
    Object.defineProperty(target, 'Text', { configurable: true, enumerable: true, get: () => Text });
    Object.defineProperty(target, 'TextInput', { configurable: true, enumerable: true, get: () => TextInput });
    Object.defineProperty(RN.Animated, 'Text', { configurable: true, enumerable: true, get: () => AnimatedText });
  } catch {
    // Leave the stock components if the module object is sealed.
  }
}

install();
