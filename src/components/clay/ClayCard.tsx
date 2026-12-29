import React, { useRef } from 'react';
import { Animated, Pressable, View, Platform, StyleProp, ViewStyle } from 'react-native';
import type { KidTone } from '../../theme/kidTheme';
import { cloudColors, cloudRadii, cloudShadow, cloudTints, type CloudTint } from '../../theme/cloudTheme';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { soundEffects } from '../../services/soundEffects';
import { webStyle } from '../../utils/webStyle';
import { GlassEdge, GradientFill } from '../cloud/primitives';

export interface ClayCardProps {
  children: React.ReactNode;
  /** Pastel tint tone; 'plain' is a white card. */
  tone?: KidTone | 'plain';
  elevation?: 1 | 2 | 3;
  onPress?: () => void;
  sound?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

const useNative = Platform.OS !== 'web';

/** Legacy clay tones -> Cloud Glass card tints. */
const TONE_TINT: Record<KidTone | 'plain', CloudTint> = {
  plain: 'glass',
  white: 'glass',
  sky: 'blue',
  sun: 'sun',
  mint: 'mint',
  lavender: 'lav',
  coral: 'peach',
};

/** Glass card surface (radius 28, white edge, ONE soft shadow; elevation 1 = small shadow). */
function cloudSurfaceStyle(tint: CloudTint, elevation: 1 | 2 | 3): ViewStyle {
  return {
    backgroundColor: tint === 'glass' ? cloudColors.glass : cloudTints[tint][1],
    borderRadius: cloudRadii.card,
    ...(elevation === 1 ? cloudShadow.small : cloudShadow.card),
  };
}

/** Cloud Glass card with the legacy ClayCard API. Gently scales on tap. */
export const ClayCard: React.FC<ClayCardProps> = ({
  children,
  tone = 'plain',
  elevation = 2,
  onPress,
  sound = true,
  style,
  accessibilityLabel,
  testID,
}) => {
  const reduceMotion = useReduceMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const tint = TONE_TINT[tone] ?? 'glass';
  const surface = [cloudSurfaceStyle(tint, elevation), { padding: 16 }, style];
  const decor = (
    <>
      {tint !== 'glass' ? <GradientFill colors={cloudTints[tint]} angle={160} radius={cloudRadii.card} /> : null}
      <GlassEdge radius={cloudRadii.card} />
    </>
  );

  if (!onPress) {
    return (
      <View style={surface} testID={testID}>
        {decor}
        {children}
      </View>
    );
  }

  return (
    <Pressable
      onPress={() => {
        if (sound) soundEffects.playBubblePop();
        onPress();
      }}
      onPressIn={() =>
        !reduceMotion && Animated.timing(scale, { toValue: 0.97, duration: 110, useNativeDriver: useNative }).start()
      }
      onPressOut={() =>
        !reduceMotion &&
        Animated.spring(scale, { toValue: 1, damping: 14, stiffness: 260, mass: 0.7, useNativeDriver: useNative }).start()
      }
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={webStyle({ cursor: 'pointer' })}
    >
      <Animated.View style={[surface, { transform: [{ scale }] }]}>
        {decor}
        {children}
      </Animated.View>
    </Pressable>
  );
};
