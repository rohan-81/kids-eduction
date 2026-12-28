import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { ClayBlock } from './ClayBlock';
import { clayInk, clayLip, clayRadii, type ClayTone, type ClayToneName } from '../../theme/clayTheme';

export interface ClayStatPillProps {
  icon: React.ReactNode;
  value: string;
  tone?: ClayToneName | ClayTone;
  /** Value text colour (default clay ink). */
  color?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** White clay counter pill: 3D icon + big number (stars, coins, streak). */
export const ClayStatPill: React.FC<ClayStatPillProps> = ({ icon, value, tone = 'white', color, accessibilityLabel, style }) => (
  <ClayBlock
    tone={tone}
    radius={clayRadii.pill}
    lip={clayLip.sm}
    accessibilityLabel={accessibilityLabel}
    accessibilityRole="text"
    style={style}
    faceStyle={styles.face}
  >
    <View style={styles.icon}>{icon}</View>
    <Text style={[styles.value, color ? { color } : null]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
      {value}
    </Text>
  </ClayBlock>
);

const styles = StyleSheet.create({
  face: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  icon: {
    width: 28,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    flexShrink: 1,
    fontSize: 18,
    fontWeight: '800',
    color: clayInk.ink,
  },
});
