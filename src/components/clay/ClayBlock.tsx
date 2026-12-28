import React, { useId, useRef } from 'react';
import { Animated, Platform, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { soundEffects } from '../../services/soundEffects';
import { webStyle } from '../../utils/webStyle';
import { clayDropShadow, clayLip, clayRadii, clayTones, type ClayTone, type ClayToneName } from '../../theme/clayTheme';

const useNative = Platform.OS !== 'web';

export interface ClayBlockProps {
  /** Clay colour (token name or a custom tone). */
  tone?: ClayToneName | ClayTone;
  radius?: number;
  /** Height of the darker extruded bottom edge. */
  lip?: number;
  /** Paint the top-left light gradient on the face (default true). */
  gradient?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  /** Tap sound (default bubble pop). */
  sound?: 'pop' | 'levelUp' | 'none';
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'none' | 'summary' | 'text';
  testID?: string;
  /** Outer box: width, height, margins. */
  style?: StyleProp<ViewStyle>;
  /** Face: padding and layout of the content. */
  faceStyle?: StyleProp<ViewStyle>;
  /** Painted behind the content inside the face. */
  background?: React.ReactNode;
  /** Content, or a render function receiving the press progress (0 -> 1). */
  children?: React.ReactNode | ((press: Animated.Value) => React.ReactNode);
}

/**
 * Toy-box clay block: one soft drop shadow, a darker bottom lip and a face lit from the
 * top-left. When pressable it squashes (0.96) onto its lip and springs back.
 * Kept to 3 flat layers + one SVG gradient so many of them stay at 60 fps on low-end phones.
 */
export const ClayBlock: React.FC<ClayBlockProps> = ({
  tone = 'white',
  radius = clayRadii.tile,
  lip = clayLip.md,
  gradient = true,
  onPress,
  onLongPress,
  disabled = false,
  sound = 'pop',
  accessibilityLabel,
  accessibilityRole,
  testID,
  style,
  faceStyle,
  background,
  children,
}) => {
  const spec = typeof tone === 'string' ? clayTones[tone] : tone;
  const gradId = `clay_${useId().replace(/[^a-zA-Z0-9_]/g, '')}`;
  const press = useRef(new Animated.Value(0)).current;
  const lastPressRef = useRef(0);
  const shadowGap = 3;

  const translateY = press.interpolate({ inputRange: [0, 1], outputRange: [0, Math.max(2, lip * 0.6)] });
  const scale = press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.96] });
  const shadowOpacity = press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] });

  const face = (
    <>
      <Animated.View
        pointerEvents="none"
        style={[styles.shadow, { top: lip + shadowGap + 2, borderRadius: radius, opacity: shadowOpacity }]}
      />
      <View pointerEvents="none" style={[styles.lip, { top: lip, bottom: shadowGap, borderRadius: radius, backgroundColor: spec.d }]} />
      <Animated.View
        style={[
          styles.face,
          { borderRadius: radius, backgroundColor: spec.c, transform: [{ translateY }, { scale }] },
          faceStyle,
        ]}
      >
        {gradient ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id={gradId} x1="0" y1="0" x2="0.55" y2="1">
                  <Stop offset="0" stopColor={spec.hi} />
                  <Stop offset="0.45" stopColor={spec.c} />
                  <Stop offset="1" stopColor={spec.lo} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill={`url(#${gradId})`} />
            </Svg>
          </View>
        ) : null}
        {background ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {background}
          </View>
        ) : null}
        {/* Rim light: bright top-left edge, soft shade along the bottom-right. */}
        <View pointerEvents="none" style={[styles.rim, { borderRadius: radius }]} />
        {typeof children === 'function' ? children(press) : children}
      </Animated.View>
    </>
  );

  const outerStyle = [{ paddingBottom: lip + shadowGap }, style];

  if (!onPress) {
    return (
      <View style={outerStyle} testID={testID} accessibilityLabel={accessibilityLabel} accessibilityRole={accessibilityRole}>
        {face}
      </View>
    );
  }

  const handlePress = () => {
    const now = Date.now();
    if (now - lastPressRef.current < 700) return;
    lastPressRef.current = now;
    if (sound === 'levelUp') soundEffects.playLevelUp();
    else if (sound === 'pop') soundEffects.playBubblePop();
    onPress();
  };

  return (
    <Pressable
      disabled={disabled}
      onPress={handlePress}
      onLongPress={onLongPress}
      onPressIn={() => Animated.timing(press, { toValue: 1, duration: 80, useNativeDriver: useNative }).start()}
      onPressOut={() => Animated.spring(press, { toValue: 0, friction: 4, tension: 160, useNativeDriver: useNative }).start()}
      accessibilityRole={accessibilityRole ?? 'button'}
      accessibilityState={{ disabled }}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={[outerStyle, webStyle({ cursor: disabled ? 'default' : 'pointer', userSelect: 'none' })]}
    >
      {face}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  shadow: {
    position: 'absolute',
    left: 4,
    right: 0,
    bottom: 0,
    backgroundColor: clayDropShadow,
  },
  lip: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  face: {
    flexGrow: 1,
    overflow: 'hidden',
  },
  rim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 2.5,
    borderLeftWidth: 2,
    borderRightWidth: 1.5,
    borderBottomWidth: 3,
    borderTopColor: 'rgba(255,255,255,0.55)',
    borderLeftColor: 'rgba(255,255,255,0.4)',
    borderRightColor: 'rgba(0,0,0,0.04)',
    borderBottomColor: 'rgba(0,0,0,0.07)',
  },
});
