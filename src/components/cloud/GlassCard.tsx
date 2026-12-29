import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle, type AccessibilityRole } from 'react-native';
import { cloudColors, cloudRadii, cloudShadow, cloudTints, type CloudTint } from '../../theme/cloudTheme';
import { CloudPressable, GlassEdge, GradientFill } from './primitives';

export interface GlassCardProps {
  /** 'glass' (frosted white, default) or a pastel tint: lav, blue, peach, mint, sun, rose. */
  tint?: CloudTint;
  radius?: number;
  padding?: number;
  /** 'card' (default soft shadow), 'small', or 'none'. */
  shadow?: 'card' | 'small' | 'none';
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Layout style for the outer press wrapper (flex, width) when onPress is set. */
  containerStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityRole?: AccessibilityRole;
  accessibilityHint?: string;
  testID?: string;
  children?: React.ReactNode;
}

/** Frosted glass card (radius 28, 1.5px white edge, one soft shadow). Pressable when onPress is set. */
export const GlassCard: React.FC<GlassCardProps> = ({
  tint = 'glass',
  radius = cloudRadii.card,
  padding = 18,
  shadow = 'card',
  onPress,
  disabled,
  style,
  containerStyle,
  accessibilityLabel,
  accessibilityRole,
  accessibilityHint,
  testID,
  children,
}) => {
  const surface: ViewStyle = {
    borderRadius: radius,
    padding,
    backgroundColor: tint === 'glass' ? cloudColors.glass : cloudTints[tint][1],
    ...(shadow === 'none' ? null : cloudShadow[shadow]),
  };
  const body = (
    <>
      {tint !== 'glass' && <GradientFill colors={cloudTints[tint]} angle={160} radius={radius} />}
      <GlassEdge radius={radius} />
      {children}
    </>
  );
  if (onPress) {
    return (
      <CloudPressable
        onPress={onPress}
        disabled={disabled}
        containerStyle={containerStyle}
        style={[styles.base, surface, style]}
        accessibilityRole={accessibilityRole ?? 'button'}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled: !!disabled }}
        testID={testID}
      >
        {body}
      </CloudPressable>
    );
  }
  return (
    <View
      style={[styles.base, surface, style]}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      testID={testID}
    >
      {body}
    </View>
  );
};

const styles = StyleSheet.create({
  base: { position: 'relative' },
});
