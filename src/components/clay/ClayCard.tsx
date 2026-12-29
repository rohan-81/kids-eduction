import React, { useRef } from 'react';
import { Animated, Pressable, View, Platform, StyleProp, ViewStyle } from 'react-native';
import type { KidTone } from '../../theme/kidTheme';
import { clayTints, clayTones, kidToClayTone } from '../../theme/clayTheme';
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

/** Toy-box clay edge per tint: thick darker bottom lip + bright top rim. */
const CLAY_EDGE: Record<KidTone | 'plain', string> = {
  plain: clayTones.white.d,
  white: clayTones.white.d,
  sky: '#B7DDF5',
  sun: '#F2D29A',
  mint: '#B5E5C4',
  lavender: '#D5C8F2',
  coral: '#F5C2BC',
};

/** Clay surface: soft tint (white for plain), white rim, darker bottom lip, ONE soft drop shadow. */
function claySurfaceStyle(tone: KidTone | 'plain', elevation: 1 | 2 | 3): ViewStyle {
  const bg = tone === 'plain' || tone === 'white' ? '#FFFFFF' : clayTints[kidToClayTone[tone]];
  const lift = elevation * 3 + 2;
  const base: ViewStyle = {
    backgroundColor: bg,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.9)',
    borderBottomWidth: 5,
    borderBottomColor: CLAY_EDGE[tone],
    shadowColor: '#32235A',
    shadowOffset: { width: 2, height: lift },
    shadowOpacity: 0.1 + elevation * 0.02,
    shadowRadius: 6 + elevation * 4,
    elevation: elevation + 1,
  };
  if (Platform.OS !== 'web') return base;
  return { ...base, ...webStyle({ boxShadow: `inset 2px 3px 0 rgba(255,255,255,0.6), 3px ${lift + 2}px ${10 + elevation * 4}px rgba(50,35,90,${0.1 + elevation * 0.03})` }) };
}

/** Rounded clay bubble card (radius 24, white rim, tinted bottom lip, one soft shadow). Squashes on tap. */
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
  const surface = [claySurfaceStyle(tone, elevation), { padding: 16 }, style];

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
