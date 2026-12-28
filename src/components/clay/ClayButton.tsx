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
import { kidRadii, kidSizes, CLAY_DEPTH, KidTone } from '../../theme/kidTheme';
import { clayTones, clayDropShadow, type ClayTone, type ClayToneName } from '../../theme/clayTheme';
import { soundEffects } from '../../services/soundEffects';
import { webStyle } from '../../utils/webStyle';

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

const HEIGHTS = { sm: kidSizes.buttonSm, md: kidSizes.buttonMd, lg: kidSizes.buttonLg };
const FONT = { sm: 15, md: 17, lg: 19 };
const useNative = Platform.OS !== 'web';

/** Older tone names -> Toy-box clay colours. */
const KID_TO_CLAY: Record<string, ClayToneName> = { sun: 'orange', mint: 'green', lavender: 'purple' };
/** Tones light enough to need dark ink; the rest get white text with a lip-coloured drop. */
const DARK_INK = new Set<ClayToneName>(['white', 'orange', 'yellow', 'button', 'sky', 'green']);
const DISABLED_TONE: ClayTone = { c: '#E7E3F0', hi: '#F1EEF7', lo: '#E1DCEC', d: '#CFC8DE', ink: '#8D87AE' };

/** Resolves a tone name to its clay colours and text colour. */
export function resolveClayButtonTone(tone: KidTone | ClayToneName, disabled = false) {
  if (disabled) return { spec: DISABLED_TONE, text: DISABLED_TONE.ink, shadowText: false };
  const name = (KID_TO_CLAY[tone] ?? tone) as ClayToneName;
  const spec = clayTones[name] ?? clayTones.sky;
  const dark = DARK_INK.has(name);
  return { spec, text: dark ? spec.ink : '#FFFFFF', shadowText: !dark };
}

/**
 * Chunky tactile 3D pill button: a darker "lip" sits under the face; pressing pushes
 * the face down onto the lip with a springy release.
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
  const press = useRef(new Animated.Value(0)).current;
  const lastPressRef = useRef(0);
  const { spec, text: textColor, shadowText } = resolveClayButtonTone(tone, disabled);
  const height = HEIGHTS[size];

  const animateTo = (toValue: number) => {
    if (toValue === 1) {
      Animated.timing(press, { toValue, duration: 70, useNativeDriver: useNative }).start();
    } else {
      Animated.spring(press, { toValue, friction: 4, tension: 160, useNativeDriver: useNative }).start();
    }
  };

  const translateY = press.interpolate({ inputRange: [0, 1], outputRange: [0, CLAY_DEPTH - 1] });
  const scale = press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.96] });
  const shadowOpacity = press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] });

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
        { height: height + CLAY_DEPTH, minWidth: height },
        webStyle({ cursor: disabled ? 'default' : 'pointer', userSelect: 'none', outlineStyle: 'none' }),
        style,
      ]}
    >
      {/* One soft drop shadow + the darker clay lip under the face. */}
      <Animated.View
        pointerEvents="none"
        style={[styles.shadow, { top: CLAY_DEPTH + 4, borderRadius: kidRadii.pill, opacity: disabled ? 0 : shadowOpacity }]}
      />
      <View
        style={[styles.lip, { top: CLAY_DEPTH, backgroundColor: spec.d, borderRadius: kidRadii.pill }]}
      />
      <Animated.View
        style={[
          styles.face,
          {
            height,
            backgroundColor: spec.c,
            borderRadius: kidRadii.pill,
            // Rim light from the top-left, soft shade at the bottom edge.
            borderTopWidth: 2,
            borderLeftWidth: 1.5,
            borderBottomWidth: 2,
            borderTopColor: spec.hi,
            borderLeftColor: spec.hi,
            borderBottomColor: spec.lo,
            transform: [{ translateY }, { scale }],
          },
          faceStyle,
        ]}
      >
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
                    { color: textColor, fontSize: FONT[size], lineHeight: Math.round(FONT[size] * 1.45) },
                    shadowText && { textShadowColor: spec.d, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 1 },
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
  shadow: {
    position: 'absolute',
    left: 3,
    right: 0,
    bottom: -4,
    backgroundColor: clayDropShadow,
  },
  lip: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  face: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  contentRow: {
    width: '100%',
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    zIndex: 2,
  },
  contentRowSm: {
    paddingHorizontal: 6,
  },
  centerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: '100%',
    minWidth: 0,
  },
  iconWithText: {
    marginRight: 6,
    flexShrink: 0,
  },
  iconWithTextSm: {
    marginRight: 4,
  },
  text: {
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.2,
    // Lets a long Gujarati / Hindi label shrink inside the row instead of pushing past the pill.
    flexShrink: 1,
    minWidth: 0,
  },
});
