import React from 'react';
import { Animated, StyleProp, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

export interface ClaySparkleProps {
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
  /** Optional 0 -> 1 driver; the sparkle twinkles (scale + fade) with it. */
  twinkle?: Animated.AnimatedInterpolation<number>;
}

/** Four-point candy sparkle. Pass `twinkle` to animate it with a shared loop value. */
export const ClaySparkle: React.FC<ClaySparkleProps> = React.memo(({ size = 18, color = '#FFFFFF', style, twinkle }) => {
  const animated = twinkle
    ? {
        opacity: twinkle.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
        transform: [{ scale: twinkle.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.1] }) }],
      }
    : null;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size }, style, animated]}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M12 0 L14.6 9.4 L24 12 L14.6 14.6 L12 24 L9.4 14.6 L0 12 L9.4 9.4 Z" fill={color} />
      </Svg>
    </Animated.View>
  );
});
