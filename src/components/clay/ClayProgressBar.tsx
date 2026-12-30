import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { clayTones, type ClayTone, type ClayToneName } from '../../theme/clayTheme';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { webStyle } from '../../utils/webStyle';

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

/** Sunken white track with a raised clay fill that eases to the new value (GPU scaleX). */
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
  const [measuredW, setMeasuredW] = useState(0);

  useEffect(() => {
    if (reduceMotion) {
      anim.setValue(clamped);
      return;
    }
    Animated.timing(anim, {
      toValue: clamped,
      duration: 360,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [clamped, anim, reduceMotion]);

  const tx = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [-(measuredW || 1) / 2, 0],
  });
  const r = height / 2;
  return (
    <View
      onLayout={
        Platform.OS === 'web'
          ? undefined
          : (e) => {
              const w = Math.round(e.nativeEvent.layout.width);
              if (w > 0 && w !== measuredW) setMeasuredW(w);
            }
      }
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={[styles.track, { height, borderRadius: r, backgroundColor: trackColor }, style]}
    >
      <Animated.View
        style={[
          styles.fill,
          {
            width: '100%',
            borderRadius: r,
            backgroundColor: spec.c,
            borderTopColor: spec.hi,
            borderBottomColor: spec.d,
            borderBottomWidth: Math.max(2, Math.round(height * 0.22)),
            transform: Platform.OS === 'web' ? [{ scaleX: anim }] : [{ translateX: tx }, { scaleX: anim }],
          },
          Platform.OS === 'web' ? webStyle({ transformOrigin: 'left center' }) : null,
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
