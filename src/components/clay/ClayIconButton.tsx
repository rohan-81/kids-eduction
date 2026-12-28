import React, { useRef } from 'react';
import { Animated, Platform, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { soundEffects } from '../../services/soundEffects';
import { webStyle } from '../../utils/webStyle';
import { clayDropShadow, clayTones, type ClayTone, type ClayToneName } from '../../theme/clayTheme';

const useNative = Platform.OS !== 'web';

export interface ClayIconButtonProps {
  icon: React.ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
  tone?: ClayToneName | ClayTone;
  /** Diameter in dp (default 48). */
  size?: number;
  disabled?: boolean;
  sound?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Round clay button (back, close, play, next...). Squashes onto its lip when pressed. */
export const ClayIconButton: React.FC<ClayIconButtonProps> = ({
  icon,
  onPress,
  accessibilityLabel,
  tone = 'white',
  size = 48,
  disabled = false,
  sound = true,
  style,
  testID,
}) => {
  const spec = typeof tone === 'string' ? clayTones[tone] : tone;
  const press = useRef(new Animated.Value(0)).current;
  const lip = Math.max(4, Math.round(size * 0.1));
  const translateY = press.interpolate({ inputRange: [0, 1], outputRange: [0, lip - 1] });
  const scale = press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.94] });
  const r = size / 2;

  return (
    <Pressable
      onPress={() => {
        if (sound) soundEffects.playBubblePop();
        onPress();
      }}
      onPressIn={() => Animated.timing(press, { toValue: 1, duration: 70, useNativeDriver: useNative }).start()}
      onPressOut={() => Animated.spring(press, { toValue: 0, friction: 4, tension: 170, useNativeDriver: useNative }).start()}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      testID={testID}
      style={[{ width: size, height: size + lip }, disabled && styles.disabled, webStyle({ cursor: disabled ? 'default' : 'pointer' }), style]}
    >
      <View pointerEvents="none" style={[styles.abs, { top: lip + 3, left: 2, width: size, height: size, borderRadius: r, backgroundColor: clayDropShadow }]} />
      <View pointerEvents="none" style={[styles.abs, { top: lip, width: size, height: size, borderRadius: r, backgroundColor: spec.d }]} />
      <Animated.View
        style={[
          styles.face,
          {
            width: size,
            height: size,
            borderRadius: r,
            backgroundColor: spec.c,
            borderTopColor: spec.hi,
            borderLeftColor: spec.hi,
            borderBottomColor: spec.lo,
            transform: [{ translateY }, { scale }],
          },
        ]}
      >
        {icon}
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  abs: { position: 'absolute', left: 0 },
  face: {
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 2,
    borderLeftWidth: 1.5,
    borderBottomWidth: 2,
  },
  disabled: { opacity: 0.5 },
});
