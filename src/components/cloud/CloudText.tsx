import React from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';
import { INDIC_LINE_RATIO, cloudFont, cloudTextStyle, type CloudTypeKey, type CloudWeight } from '../../theme/cloudTheme';

/** Guess the script of plain-string children: Gujarati -> 'gu', Devanagari -> 'hi', else 'en'. */
export function scriptOf(children: React.ReactNode): 'gu' | 'hi' | 'en' {
  const flat = React.Children.toArray(children)
    .filter((c) => typeof c === 'string' || typeof c === 'number')
    .join('');
  if (/[\u0A80-\u0AFF]/.test(flat)) return 'gu';
  if (/[\u0900-\u097F]/.test(flat)) return 'hi';
  return 'en';
}

export interface CloudTextProps extends TextProps {
  /** Type scale key (h1, h2, h3, title, body, bodyStrong, small, label, button, buttonSm, number). */
  variant?: CloudTypeKey;
  weight?: CloudWeight;
  color?: string;
  size?: number;
  align?: TextStyle['textAlign'];
  /** Force a language face; by default it is detected from the text. */
  lang?: 'gu' | 'hi' | 'en';
}

/** Text with the Cloud Glass type scale; picks Anek Gujarati / Montserrat / system Hindi automatically. */
export const CloudText: React.FC<CloudTextProps> = ({
  variant = 'body',
  weight,
  color,
  size,
  align,
  lang,
  style,
  children,
  ...rest
}) => {
  const l = lang ?? scriptOf(children);
  const base = cloudTextStyle(variant, l);
  const extra: { -readonly [K in keyof TextStyle]: TextStyle[K] } = {};
  if (weight) Object.assign(extra, cloudFont(weight, l));
  if (color) extra.color = color;
  if (size) {
    extra.fontSize = l === 'gu' ? size + 1 : size;
    extra.lineHeight = Math.round(extra.fontSize * (l === 'en' ? 1.3 : INDIC_LINE_RATIO));
  }
  if (align) extra.textAlign = align;
  return (
    <Text {...rest} style={[base, extra, style]}>
      {children}
    </Text>
  );
};
