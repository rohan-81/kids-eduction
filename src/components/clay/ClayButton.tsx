import React, { useRef } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  Platform,
  StyleProp,
  ViewStyle,
  TextStyle,
  ActivityIndicator,
} from 'react-native';
import { kidSizes, KidTone } from '../../theme/kidTheme';
import type { ClayToneName } from '../../theme/clayTheme';
import { cloudColors, cloudFontFor, cloudGradients, cloudShadow } from '../../theme/cloudTheme';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { soundEffects } from '../../services/soundEffects';
import { webStyle } from '../../utils/webStyle';
import { GlassEdge, GradientFill } from '../cloud/primitives';

export interface ClayButtonProps {
  title?: string;
  onPress: () => void;
  /** Design-system tone (sky, sun, mint, lavender, coral, white) or any clay tone (orange, green, purple, pink, teal, yellow, button...). */
  tone?: KidTone | ClayToneName;
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  /** Render custom content instead of icon + title. */
  children?: React.ReactNode;
  disabled?: boolean;
  loading?: boolean;
  /** Play the bubble-pop tap sound (default true). */
  sound?: boolean;
  style?: StyleProp<ViewStyle>;
  faceStyle?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
  testID?: string;
  numberOfLines?: number;
}

const HEIGHTS = { sm: Math.max(44, kidSizes.buttonSm), md: Math.max(56, kidSizes.buttonMd), lg: Math.max(60, kidSizes.buttonLg) };
const FONT = { sm: 15, md: 17, lg: 18 };
const useNative = Platform.OS !== 'web';

/** Cloud Glass looks a clay tone maps to (same API, calmer palette). */
type CloudLook = 'peach' | 'navy' | 'indigo' | 'green' | 'rose' | 'ghost' | 'disabled';

const TONE_LOOK: Record<string, CloudLook> = {
  sun: 'peach',
  orange: 'peach',
  yellow: 'peach',
  button: 'peach',
  pink: 'peach',
  coral: 'rose',
  sky: 'navy',
  teal: 'navy',
  purple: 'indigo',
  lavender: 'indigo',
  mint: 'green',
  green: 'green',
  white: 'ghost',
};

const LOOK_SPEC: Record<CloudLook, { bg: string; text: string; gradient?: readonly string[]; shadow: ViewStyle }> = {
  peach: { bg: cloudColors.peach, text: cloudColors.navy, gradient: cloudGradients.peach, shadow: cloudShadow.peach },
  navy: { bg: cloudColors.navy, text: '#FFFFFF', shadow: cloudShadow.navy },
  indigo: { bg: cloudColors.indigo, text: '#FFFFFF', gradient: cloudGradients.indigo, shadow: cloudShadow.banner },
  green: { bg: cloudColors.success, text: '#FFFFFF', gradient: ['#62D19B', '#3FB57E'], shadow: { boxShadow: '0px 10px 22px -8px rgba(60,170,120,0.6)' } },
  rose: { bg: cloudColors.heart, text: '#FFFFFF', gradient: ['#FF8497', '#F55A72'], shadow: { boxShadow: '0px 10px 22px -8px rgba(240,90,115,0.55)' } },
  ghost: { bg: 'rgba(255,255,255,0.85)', text: cloudColors.navy, shadow: cloudShadow.small },
  disabled: { bg: '#E6E3F5', text: cloudColors.hint, shadow: {} },
};

/** Resolves a tone name to its Cloud Glass colours and text colour (kept for older callers). */
export function resolveClayButtonTone(tone: KidTone | ClayToneName, disabled = false) {
  const look: CloudLook = disabled ? 'disabled' : TONE_LOOK[tone] ?? 'navy';
  const spec = LOOK_SPEC[look];
  return {
    look,
    spec: { c: spec.bg, hi: spec.bg, lo: spec.bg, d: spec.bg, ink: spec.text },
    text: spec.text,
    shadowText: false,
  };
}

/**
 * Cloud Glass pill button (legacy ClayButton API): peach / navy / indigo / green / rose / glass,
 * one soft shadow, press = scale 0.97 with a spring release.
 */
export const ClayButton: React.FC<ClayButtonProps> = ({
  title,
  onPress,
  tone = 'sky',
  size = 'md',
  icon,
  children,
  disabled = false,
  loading = false,
  sound = true,
  style,
  faceStyle,
  textStyle,
  accessibilityLabel,
  testID,
  numberOfLines = 1,
}) => {
  const reduceMotion = useReduceMotion();
  const press = useRef(new Animated.Value(0)).current;
  const lastPressRef = useRef(0);
  const { look, text: textColor } = resolveClayButtonTone(tone, disabled);
  const spec = LOOK_SPEC[look];
  const height = HEIGHTS[size];

  const animateTo = (toValue: number) => {
    if (reduceMotion) return;
    if (toValue === 1) {
      Animated.timing(press, { toValue, duration: 110, useNativeDriver: useNative }).start();
    } else {
      Animated.spring(press, { toValue, damping: 14, stiffness: 260, mass: 0.7, useNativeDriver: useNative }).start();
    }
  };

  const scale = press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.97] });

  const handlePress = () => {
    if (disabled || loading) return;
    const now = Date.now();
    if (now - lastPressRef.current < 700) return;
    lastPressRef.current = now;

    if (sound) soundEffects.playBubblePop();
    onPress();
  };

  return (
    <Pressable
      onPress={handlePress}
      onPressIn={() => !disabled && animateTo(1)}
      onPressOut={() => animateTo(0)}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
      accessibilityLabel={accessibilityLabel || title}
      testID={testID}
      style={[
        styles.button,
        { height, minWidth: height },
        webStyle({ cursor: disabled ? 'default' : 'pointer', userSelect: 'none', outlineStyle: 'none' }),
        style,
      ]}
    >
      <Animated.View
        style={[
          styles.face,
          { height, borderRadius: height / 2, backgroundColor: spec.bg, transform: [{ scale }] },
          spec.shadow,
          faceStyle,
        ]}
      >
        {spec.gradient ? <GradientFill colors={spec.gradient} angle={look === 'indigo' ? 135 : 180} radius={height / 2} /> : null}
        {look === 'ghost' ? <GlassEdge radius={height / 2} color="#FFFFFF" /> : null}
        <View style={[styles.contentRow, size === 'sm' && styles.contentRowSm]} pointerEvents="none">
          {loading ? (
            <ActivityIndicator color={textColor} />
          ) : children ? (
            children
          ) : (
            <View style={styles.centerRow}>
              {icon ? <View style={title ? [styles.iconWithText, size === 'sm' && styles.iconWithTextSm] : undefined}>{icon}</View> : null}
              {title ? (
                <Text
                  style={[
                    styles.text,
                    cloudFontFor(title, 'bold'),
                    { color: textColor, fontSize: FONT[size], lineHeight: Math.round(FONT[size] * 1.4) },
                    textStyle,
                  ]}
                  numberOfLines={numberOfLines}
                  adjustsFontSizeToFit={numberOfLines === 1}
                  minimumFontScale={0.78}
                  maxFontSizeMultiplier={1.35}
                >
                  {title}
                </Text>
              ) : null}
            </View>
          )}
        </View>
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    alignItems: 'stretch',
    justifyContent: 'center',
  },
  face: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  contentRow: {
    width: '100%',
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    zIndex: 2,
  },
  contentRowSm: {
    paddingHorizontal: 12,
  },
  centerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: '100%',
    minWidth: 0,
  },
  iconWithText: {
    marginRight: 8,
    flexShrink: 0,
  },
  iconWithTextSm: {
    marginRight: 6,
  },
  text: {
    textAlign: 'center',
    // Lets a long Gujarati / Hindi label shrink inside the row instead of pushing past the pill.
    flexShrink: 1,
    minWidth: 0,
  },
});
