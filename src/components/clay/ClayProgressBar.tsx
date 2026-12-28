import React, { useEffect, useRef } from 'react';
import { Animated, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { clayTones, type ClayTone, type ClayToneName } from '../../theme/clayTheme';
import { useReduceMotion } from '../../hooks/useReduceMotion';

export interface ClayProgressBarProps {
  /** 0 -> 1 */
  progress: number;
  tone?: ClayToneName | ClayTone;
  height?: number;
  /** Track colour (default soft white). */
  trackColor?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** Sunken white track with a raised clay fill that eases to the new value. */
export const ClayProgressBar: React.FC<ClayProgressBarProps> = ({
  progress,
  tone = 'sky',
  height = 16,
  trackColor = 'rgba(255,255,255,0.85)',
  accessibilityLabel,
  style,
}) => {
  const spec = typeof tone === 'string' ? clayTones[tone] : tone;
  const reduceMotion = useReduceMotion();
  const clamped = Math.max(0, Math.min(1, progress || 0));
  const anim = useRef(new Animated.Value(clamped)).current;

  useEffect(() => {
    if (reduceMotion) {
      anim.setValue(clamped);
      return;
    }
    // Width can't use the native driver; this runs only when progress changes.
    Animated.timing(anim, { toValue: clamped, duration: 420, useNativeDriver: false }).start();
  }, [clamped, anim, reduceMotion]);

  const width = anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  const r = height / 2;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={[styles.track, { height, borderRadius: r, backgroundColor: trackColor }, style]}
    >
      <Animated.View
        style={[
          styles.fill,
          {
            width,
            borderRadius: r,
            backgroundColor: spec.c,
            borderTopColor: spec.hi,
            borderBottomColor: spec.d,
            borderBottomWidth: Math.max(2, Math.round(height * 0.22)),
            minWidth: clamped > 0 ? height : 0,
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
    borderTopWidth: 2,
    borderTopColor: 'rgba(43,39,87,0.07)',
  },
  fill: {
    height: '100%',
    borderTopWidth: 1.5,
  },
});
