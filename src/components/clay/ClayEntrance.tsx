import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleProp, ViewStyle } from 'react-native';
import { useReduceMotion } from '../../hooks/useReduceMotion';

const useNative = Platform.OS !== 'web';

export interface ClayEntranceProps {
  /** Position in the stagger (each step waits 70 ms). */
  index?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/** One-shot staggered entrance: fade in and rise 18 dp. Skipped when Reduce Motion is on. */
export const ClayEntrance: React.FC<ClayEntranceProps> = ({ index = 0, style, children }) => {
  const reduceMotion = useReduceMotion();
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) {
      progress.setValue(1);
      return;
    }
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 420,
      delay: Math.min(index, 8) * 70,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: useNative,
    });
    anim.start();
    return () => anim.stop();
  }, [reduceMotion, index, progress]);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [18, 0] });
  return <Animated.View style={[style, { opacity: progress, transform: [{ translateY }] }]}>{children}</Animated.View>;
};
