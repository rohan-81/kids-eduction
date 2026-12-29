import React, { useRef } from 'react';
import { Animated, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { soundEffects } from '../../services/soundEffects';
import type { ClayTone, ClayToneName } from '../../theme/clayTheme';
import { cloudColors, cloudGradients, cloudShadow, cloudTints, type CloudTint } from '../../theme/cloudTheme';
import { CloudPressable, GlassEdge, GradientFill } from '../cloud';
import { kitTint } from './ClayKit';

export interface CloudBlockProps {
  /** Old clay tone (mapped to a Cloud tint), a Cloud tint, or 'indigo' / 'navy' for hero surfaces. */
  tone?: ClayToneName | ClayTone | CloudTint | 'indigo' | 'navy';
  radius?: number;
  /** Ignored (kept so ClayBlock call sites can switch over unchanged). */
  lip?: number;
  gradient?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  sound?: 'pop' | 'levelUp' | 'none';
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'none' | 'summary' | 'text';
  testID?: string;
  style?: StyleProp<ViewStyle>;
  faceStyle?: StyleProp<ViewStyle>;
  background?: React.ReactNode;
  children?: React.ReactNode | ((press: Animated.Value) => React.ReactNode);
}

const CLOUD_TINTS: ReadonlySet<string> = new Set(['glass', 'lav', 'blue', 'peach', 'mint', 'sun', 'rose']);

/**
 * Drop-in Cloud Glass replacement for ClayBlock (same props, same tap sound + 700ms debounce):
 * frosted glass / pastel tint / indigo gradient, 1.5px white edge, one soft shadow, 0.96 press.
 */
export const CloudBlock: React.FC<CloudBlockProps> = ({
  tone = 'white',
  radius = 28,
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
  const press = useRef(new Animated.Value(0)).current;
  const lastPressRef = useRef(0);
  const hero = tone === 'indigo' || tone === 'navy';
  const tint: CloudTint = hero
    ? 'glass'
    : typeof tone === 'string' && CLOUD_TINTS.has(tone)
    ? (tone as CloudTint)
    : kitTint(tone as ClayToneName | ClayTone);

  const surface: ViewStyle = {
    borderRadius: radius,
    backgroundColor: tone === 'navy' ? cloudColors.navy : tone === 'indigo' ? cloudColors.indigo : tint === 'glass' ? cloudColors.glass : cloudTints[tint][1],
    ...(hero ? cloudShadow.banner : cloudShadow.card),
  };
  const content = typeof children === 'function' ? children(press) : children;
  const body = (
    <>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
        {tone === 'indigo' ? (
          <GradientFill colors={cloudGradients.indigo} angle={135} radius={radius} />
        ) : !hero && tint !== 'glass' ? (
          <GradientFill colors={cloudTints[tint]} angle={160} radius={radius} />
        ) : null}
        {background}
      </View>
      {!hero ? <GlassEdge radius={radius} /> : null}
      <View style={[styles.face, faceStyle]}>{content}</View>
    </>
  );

  if (!onPress) {
    return (
      <View style={[surface, style]} testID={testID} accessibilityLabel={accessibilityLabel} accessibilityRole={accessibilityRole}>
        {body}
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
    <CloudPressable
      onPress={handlePress}
      onLongPress={onLongPress}
      disabled={disabled}
      containerStyle={style}
      style={[surface, styles.fill]}
      accessibilityRole={accessibilityRole ?? 'button'}
      accessibilityState={{ disabled }}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      {body}
    </CloudPressable>
  );
};

const styles = StyleSheet.create({
  face: { position: 'relative', flexGrow: 1 },
  fill: { flexGrow: 1 },
});
