import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle, type DimensionValue } from 'react-native';
import type { KidTone } from '../../theme/kidTheme';
import { clayTints, clayTones, kidToClayTone } from '../../theme/clayTheme';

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

/**
 * Friendly clay speech bubble (soft tint, white rim, tone-coloured bottom lip, one soft shadow)
 * with a triangular cartoon pointer drawn with the border-triangle trick (web, iOS, Android).
 */
export const SpeechBubble: React.FC<SpeechBubbleProps> = ({ children, tone = 'plain', pointer = 'top', pointerAt = 0.2, style }) => {
  const clay = tone === 'plain' ? 'white' : kidToClayTone[tone];
  const bg = clayTints[clay];
  const lip = tone === 'plain' ? clayTones.white.d : clayTones[clay].hi;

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
      <View style={[styles.bubble, { backgroundColor: bg, borderBottomColor: lip }]}>{children}</View>
      {pointer === 'top' && <View pointerEvents="none" style={[pointerStyle, { top: -POINTER + 1 }, tri(bg, POINTER, 'up')]} />}
      {pointer === 'bottom' && <View pointerEvents="none" style={[pointerStyle, { bottom: -POINTER + 1 }, tri(lip, POINTER, 'down')]} />}
    </View>
  );
};

const styles = StyleSheet.create({
  bubble: {
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 6,
    padding: 18,
    shadowColor: '#32235A',
    shadowOffset: { width: 2, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 3,
  },
});
