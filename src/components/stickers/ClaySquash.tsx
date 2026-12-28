import React, { useRef } from 'react';
import { Animated, Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

const useNative = Platform.OS !== 'web';
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface ClaySquashProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  /** Accepted for drop-in compatibility with TouchableOpacity (the squash replaces the fade). */
  activeOpacity?: number;
  /** TouchableOpacity-only flag; ignored (Pressable already lets a parent ScrollView take over). */
  rejectResponderTermination?: boolean;
  /** Squash scale while pressed (default 0.96). */
  pressScale?: number;
}

/**
 * Drop-in replacement for TouchableOpacity on Toy-box clay screens: instead of fading, the
 * clay surface squashes to 0.96 and springs back (native driver). Visual only; props pass through.
 */
export const ClaySquash = React.forwardRef<React.ElementRef<typeof Pressable>, ClaySquashProps>(
  ({ style, children, activeOpacity: _activeOpacity, rejectResponderTermination: _reject, pressScale = 0.96, onPressIn, onPressOut, disabled, ...rest }, ref) => {
    const scale = useRef(new Animated.Value(1)).current;
    return (
      <AnimatedPressable
        ref={ref}
        disabled={disabled}
        onPressIn={(e) => {
          Animated.timing(scale, { toValue: pressScale, duration: 80, useNativeDriver: useNative }).start();
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          Animated.spring(scale, { toValue: 1, friction: 4, tension: 160, useNativeDriver: useNative }).start();
          onPressOut?.(e);
        }}
        {...rest}
        style={[style, { transform: [{ scale }] }]}
      >
        {children}
      </AnimatedPressable>
    );
  },
);
ClaySquash.displayName = 'ClaySquash';
