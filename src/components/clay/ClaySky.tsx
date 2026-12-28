import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { claySky } from '../../theme/clayTheme';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { useScreenActive } from '../../hooks/useScreenActive';
import { webStyle } from '../../utils/webStyle';

const useNative = Platform.OS !== 'web';

/** Soft clay cloud: three white puffs with a cool shade on their lower-right. */
const ClayCloud: React.FC<{ scale: number }> = ({ scale }) => {
  const puff = (left: number, top: number, w: number, h: number) => (
    <View
      style={[
        styles.puff,
        { left: left * scale, top: top * scale, width: w * scale, height: h * scale, borderRadius: (h * scale) / 2 },
      ]}
    />
  );
  return (
    <View style={{ width: 82 * scale, height: 32 * scale }}>
      {puff(0, 12, 46, 20)}
      {puff(19, 0, 38, 31)}
      {puff(46, 9, 35, 22)}
    </View>
  );
};

export interface ClaySkyProps {
  id?: string;
}

/**
 * Toy-box sky: cream -> light sky gradient with two soft clay clouds that drift slowly.
 * The drift pauses off-screen and is skipped with Reduce Motion.
 */
export const ClaySky: React.FC<ClaySkyProps> = React.memo(({ id = 'claySkyGrad' }) => {
  const { width } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const isActive = useScreenActive();
  const drift = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion || !isActive) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, { toValue: 1, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
        Animated.timing(drift, { toValue: 0, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [drift, reduceMotion, isActive]);

  const driftA = drift.interpolate({ inputRange: [0, 1], outputRange: [0, -26] });
  const driftB = drift.interpolate({ inputRange: [0, 1], outputRange: [0, 20] });
  const cloudScale = width >= 768 ? 1.5 : 1.1;

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: -1 }]}>
      {Platform.OS === 'web' ? (
        <View
          style={[
            StyleSheet.absoluteFill,
            webStyle({
              backgroundImage: `linear-gradient(180deg, ${claySky.top} 0%, ${claySky.upper} 16%, ${claySky.mid} 38%, ${claySky.bottom} 100%)`,
              backgroundAttachment: 'fixed',
            }),
          ]}
        />
      ) : (
        <View style={StyleSheet.absoluteFill} renderToHardwareTextureAndroid={true} shouldRasterizeIOS={true}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={claySky.top} />
                <Stop offset="0.16" stopColor={claySky.upper} />
                <Stop offset="0.38" stopColor={claySky.mid} />
                <Stop offset="1" stopColor={claySky.bottom} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${id})`} />
          </Svg>
        </View>
      )}
      <Animated.View style={[styles.cloud, { top: 30, right: width * 0.08, opacity: 0.9, transform: [{ translateX: driftA }] }]}>
        <ClayCloud scale={cloudScale} />
      </Animated.View>
      <Animated.View style={[styles.cloud, { top: 300, left: -18, opacity: 0.55, transform: [{ translateX: driftB }] }]}>
        <ClayCloud scale={cloudScale * 0.8} />
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  cloud: {
    position: 'absolute',
  },
  puff: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    borderRightWidth: 2,
    borderBottomWidth: 3,
    borderRightColor: 'rgba(160,190,220,0.28)',
    borderBottomColor: 'rgba(160,190,220,0.32)',
  },
});
