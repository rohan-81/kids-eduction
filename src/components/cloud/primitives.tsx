import React, { useEffect, useId, useRef } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { cloudMotion } from '../../theme/cloudTheme';
import { webStyle } from '../../utils/webStyle';

/* ------------------------------------------------------------------ */
/* GradientFill: absolute SVG linear gradient (CSS angle semantics).  */
/* ------------------------------------------------------------------ */

export interface GradientFillProps {
  colors: readonly string[];
  /** CSS-style angle in degrees (180 = top -> bottom, 135 = top-left -> bottom-right). */
  angle?: number;
  radius?: number;
  /** Optional stop offsets 0..1, same length as colors. */
  locations?: readonly number[];
  style?: StyleProp<ViewStyle>;
}

/** react-native-svg ignores alpha inside `rgba()` stops on Android, so pass it as stopOpacity. */
const stopOf = (c: string) => {
  const m = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(c);
  return m ? { stopColor: `rgb(${m[1]},${m[2]},${m[3]})`, stopOpacity: Number(m[4]) } : { stopColor: c, stopOpacity: 1 };
};

export const GradientFill = React.memo<GradientFillProps>(({ colors, angle = 180, radius = 0, locations, style }) => {
  const id = `cg_${useId().replace(/[^a-zA-Z0-9_]/g, '')}`;
  if (Platform.OS === 'web') {
    const stops = colors
      .map((c, i) => {
        const pct = Math.round((locations?.[i] ?? (colors.length === 1 ? 0 : i / (colors.length - 1))) * 100);
        return `${c} ${pct}%`;
      })
      .join(', ');
    return (
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: radius },
          webStyle({ backgroundImage: `linear-gradient(${angle}deg, ${stops})` }),
          style,
        ]}
      />
    );
  }
  const rad = (angle * Math.PI) / 180;
  const sx = Math.sin(rad) / 2;
  const sy = Math.cos(rad) / 2;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1={0.5 - sx} y1={0.5 + sy} x2={0.5 + sx} y2={0.5 - sy}>
            {colors.map((c, i) => (
              <Stop
                key={`${c}-${i}`}
                offset={locations?.[i] ?? (colors.length === 1 ? 0 : i / (colors.length - 1))}
                {...stopOf(c)}
              />
            ))}
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" rx={radius} ry={radius} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
});

/** White glass edge drawn above a GradientFill (RN draws a View's own border under its children). */
export const GlassEdge = React.memo<{ radius: number; width?: number; color?: string }>(
  ({ radius, width = 1.5, color = 'rgba(255,255,255,0.95)' }) => (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: width, borderColor: color }]}
    />
  ),
);

/* ------------------------------------------------------------------ */
/* CloudPressable: press scale 0.97 + spring back (native driver).    */
/* ------------------------------------------------------------------ */

export interface CloudPressableProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>;
  /** Style for the outer Pressable (layout: flex, width, margins). */
  containerStyle?: StyleProp<ViewStyle>;
  pressScale?: number;
  children?: React.ReactNode;
}

export const CloudPressable: React.FC<CloudPressableProps> = ({
  style,
  containerStyle,
  pressScale = cloudMotion.pressScale,
  onPressIn,
  onPressOut,
  disabled,
  children,
  ...rest
}) => {
  const reduceMotion = useReduceMotion();
  const scale = useRef(new Animated.Value(1)).current;

  const handleIn = (e: GestureResponderEvent) => {
    if (!reduceMotion) {
      Animated.timing(scale, {
        toValue: pressScale,
        duration: cloudMotion.pressIn,
        easing: Easing.out(Easing.quad),
        useNativeDriver: cloudMotion.native,
      }).start();
    }
    onPressIn?.(e);
  };
  const handleOut = (e: GestureResponderEvent) => {
    if (!reduceMotion) {
      Animated.spring(scale, {
        toValue: 1,
        damping: cloudMotion.springDamping,
        stiffness: 260,
        mass: 0.7,
        useNativeDriver: cloudMotion.native,
      }).start();
    }
    onPressOut?.(e);
  };

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      onPressIn={handleIn}
      onPressOut={handleOut}
      style={[containerStyle, webStyle({ cursor: disabled ? 'default' : 'pointer' })]}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
};

/* ------------------------------------------------------------------ */
/* CloudEntrance: rise 12px + fade, staggered by index.               */
/* ------------------------------------------------------------------ */

export const CloudEntrance: React.FC<{
  index?: number;
  delay?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}> = ({ index = 0, delay = 0, style, children }) => {
  const reduceMotion = useReduceMotion();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.timing(v, {
      toValue: 1,
      duration: reduceMotion ? 160 : cloudMotion.enterDuration,
      delay: delay + index * cloudMotion.enterStagger,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: cloudMotion.native,
    });
    anim.start();
    return () => anim.stop();
  }, [v, index, delay, reduceMotion]);
  const translateY = v.interpolate({
    inputRange: [0, 1],
    outputRange: [reduceMotion ? 0 : cloudMotion.enterRise, 0],
  });
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY }] }]}>{children}</Animated.View>;
};

/* ------------------------------------------------------------------ */
/* CloudFloat: gentle +/-4px loop for 3D hero art.                    */
/* ------------------------------------------------------------------ */

export const CloudFloat: React.FC<{ style?: StyleProp<ViewStyle>; children?: React.ReactNode; amplitude?: number }> = ({
  style,
  children,
  amplitude = cloudMotion.floatAmplitude,
}) => {
  const reduceMotion = useReduceMotion();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduceMotion) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, {
          toValue: 1,
          duration: cloudMotion.floatPeriod / 2,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: cloudMotion.native,
        }),
        Animated.timing(v, {
          toValue: 0,
          duration: cloudMotion.floatPeriod / 2,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: cloudMotion.native,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, reduceMotion]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [amplitude, -amplitude] });
  return <Animated.View style={[style, { transform: [{ translateY }] }]}>{children}</Animated.View>;
};
