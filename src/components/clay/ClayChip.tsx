import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { clayButtonText, clayTones, type ClayTone, type ClayToneName } from '../../theme/clayTheme';
import { webStyle } from '../../utils/webStyle';

export interface ClayChipProps {
  label: string;
  icon?: React.ReactNode;
  /** Selected chips fill with the tone; unselected chips are white clay. */
  selected?: boolean;
  tone?: ClayToneName | ClayTone;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** Small clay pill for tags, filters and tabs (min height 40 dp). */
export const ClayChip: React.FC<ClayChipProps> = ({ label, icon, selected = false, tone = 'purple', onPress, accessibilityLabel, style }) => {
  const spec = typeof tone === 'string' ? clayTones[tone] : tone;
  const face: ViewStyle = selected
    ? { backgroundColor: spec.c, borderTopColor: spec.hi, borderBottomColor: spec.d }
    : { backgroundColor: '#FFFFFF', borderTopColor: '#FFFFFF', borderBottomColor: clayTones.white.d };
  const color = selected ? (typeof tone === 'string' ? (clayButtonText(tone).color as string) : spec.ink) : clayTones.white.ink;
  const content = (
    <>
      {icon ? <View>{icon}</View> : null}
      <Text style={[styles.text, { color }]} numberOfLines={1}>
        {label}
      </Text>
    </>
  );
  if (!onPress) return <View style={[styles.chip, face, style]}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [styles.chip, face, pressed && styles.pressed, webStyle({ cursor: 'pointer' }), style]}
    >
      {content}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderTopWidth: 1.5,
    borderBottomWidth: 4,
  },
  pressed: { transform: [{ translateY: 2 }, { scale: 0.97 }] },
  text: { fontSize: 15, fontWeight: '800', flexShrink: 1 },
});
