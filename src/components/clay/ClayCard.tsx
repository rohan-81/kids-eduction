import React, { useRef } from 'react';
import { Animated, Pressable, View, Platform, StyleProp, ViewStyle } from 'react-native';
import { claySurface, KidTone } from '../../theme/kidTheme';
import { clayTones } from '../../theme/clayTheme';
import { soundEffects } from '../../services/soundEffects';
import { webStyle } from '../../utils/webStyle';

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

/** Toy-box clay edge per tint: thick darker bottom lip + bright top rim (one soft shadow from claySurface). */
const CLAY_EDGE: Record<KidTone | 'plain', string> = {
  plain: clayTones.white.d,
  white: clayTones.white.d,
  sky: '#B7DDF5',
  sun: '#F2D29A',
  mint: '#B5E5C4',
  lavender: '#D5C8F2',
  coral: '#F5C2BC',
};

function clayEdge(tone: KidTone | 'plain'): ViewStyle {
  return {
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.9)',
    borderBottomWidth: 5,
    borderBottomColor: CLAY_EDGE[tone],
  };
}

/** Rounded pastel bubble card (radius 24, border 1.5 #E2E8F0, soft layered shadow). Springs on tap. */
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
  const scale = useRef(new Animated.Value(1)).current;
  const surface = [claySurface(tone, elevation), clayEdge(tone), { padding: 16 }, style];

  if (!onPress) {
    return (
      <View style={surface} testID={testID}>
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
      onPressIn={() => Animated.timing(scale, { toValue: 0.96, duration: 80, useNativeDriver: useNative }).start()}
      onPressOut={() => Animated.spring(scale, { toValue: 1, friction: 4, tension: 140, useNativeDriver: useNative }).start()}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={webStyle({ cursor: 'pointer' })}
    >
      <Animated.View style={[surface, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
};
