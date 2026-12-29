import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle, type DimensionValue } from 'react-native';
import type { KidTone } from '../../theme/kidTheme';
import { cloudShadow, cloudTints, type CloudTint } from '../../theme/cloudTheme';

interface SpeechBubbleProps {
  children: React.ReactNode;
  tone?: KidTone | 'plain';
  /** Where the cartoon pointer sits. */
  pointer?: 'top' | 'bottom' | 'none';
  /** Horizontal position of the pointer, 0..1 across the bubble. */
  pointerAt?: number;
  style?: StyleProp<ViewStyle>;
}

const POINTER = 14;

/** Legacy tones -> Cloud Glass tints. */
const TONE_TINT: Record<KidTone | 'plain', CloudTint> = {
  plain: 'glass',
  white: 'glass',
  sky: 'blue',
  sun: 'sun',
  mint: 'mint',
  lavender: 'lav',
  coral: 'peach',
};

/**
 * Cloud Glass speech bubble (white glass or a soft tint, white edge, one soft shadow)
 * with a triangular pointer drawn with the border-triangle trick (web, iOS, Android).
 */
export const SpeechBubble: React.FC<SpeechBubbleProps> = ({ children, tone = 'plain', pointer = 'top', pointerAt = 0.2, style }) => {
  const tint = TONE_TINT[tone] ?? 'glass';
  // Solid colour so the pointer matches the bubble exactly.
  const bg = tint === 'glass' ? '#FBFAFF' : cloudTints[tint][0];

  const tri = (color: string, size: number, dir: 'up' | 'down') => ({
    width: 0,
    height: 0,
    borderLeftWidth: size,
    borderRightWidth: size,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    ...(dir === 'up' ? { borderBottomWidth: size, borderBottomColor: color } : { borderTopWidth: size, borderTopColor: color }),
  });

  const pointerStyle = {
    position: 'absolute' as const,
    left: `${Math.round(pointerAt * 100)}%` as DimensionValue,
    marginLeft: -POINTER,
  };

  return (
    <View style={[{ marginTop: pointer === 'top' ? POINTER : 0, marginBottom: pointer === 'bottom' ? POINTER : 0 }, style]}>
      <View style={[styles.bubble, { backgroundColor: bg }]}>{children}</View>
      {pointer === 'top' && <View pointerEvents="none" style={[pointerStyle, { top: -POINTER + 1 }, tri(bg, POINTER, 'up')]} />}
      {pointer === 'bottom' && <View pointerEvents="none" style={[pointerStyle, { bottom: -POINTER + 1 }, tri(bg, POINTER, 'down')]} />}
    </View>
  );
};

const styles = StyleSheet.create({
  bubble: {
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    padding: 18,
    ...cloudShadow.small,
  },
});
