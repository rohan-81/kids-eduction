import React from 'react';
import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';
import { cloudFonts, type CloudWeight } from '../../theme/cloudTheme';
import { scriptOf } from '../cloud';

/** Montserrat face -> weight, so the same weight can be re-picked for Gujarati / Hindi text. */
const LATIN_WEIGHT: Record<string, CloudWeight> = {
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

/**
 * Drop-in <Text> for Cloud Glass screens whose styles use the Latin face (`cloudFont(...)`):
 * Gujarati text switches to the same-weight Anek Gujarati file (+1px), Hindi text to the
 * system font at that weight. Everything else renders exactly like <Text>.
 */
export const ScriptText = React.forwardRef<React.ElementRef<typeof Text>, TextProps>(({ style, children, ...rest }, ref) => {
  const script = scriptOf(children);
  if (script === 'en') {
    return (
      <Text ref={ref} style={style} {...rest}>
        {children}
      </Text>
    );
  }
  const flat = (StyleSheet.flatten(style) || {}) as TextStyle;
  const weight = flat.fontFamily ? LATIN_WEIGHT[flat.fontFamily] : undefined;
  if (!weight) {
    return (
      <Text ref={ref} style={style} {...rest}>
        {children}
      </Text>
    );
  }
  const fix: TextStyle =
    script === 'gu'
      ? {
          fontFamily: cloudFonts.gujarati[weight],
          ...(flat.fontSize ? { fontSize: flat.fontSize + 1 } : null),
          ...(flat.lineHeight ? { lineHeight: Math.max(flat.lineHeight, Math.round(((flat.fontSize ?? 15) + 1) * 1.3)) } : null),
          ...(flat.letterSpacing && flat.letterSpacing < 0 ? { letterSpacing: 0 } : null),
        }
      : { fontFamily: undefined, fontWeight: SYSTEM_WEIGHT[weight] };
  return (
    <Text ref={ref} style={[style, fix]} {...rest}>
      {children}
    </Text>
  );
});
ScriptText.displayName = 'ScriptText';
