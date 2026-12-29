import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { KidTone } from '../../theme/kidTheme';
import { clayOnFill, clayTones, kidToClayTone } from '../../theme/clayTheme';

interface CornerRibbonProps {
  label: string;
  tone?: KidTone;
}

/**
 * Playful diagonal clay ribbon for the top-right corner of a card (rim light + darker lip).
 * The parent must have `overflow: 'hidden'` and `position: 'relative'` (the default).
 */
export const CornerRibbon: React.FC<CornerRibbonProps> = ({ label, tone = 'coral' }) => {
  const name = kidToClayTone[tone];
  const t = clayTones[name];
  const ink = clayOnFill(name);
  return (
    <View pointerEvents="none" style={styles.wrap}>
      <View style={[styles.ribbon, { backgroundColor: t.c, borderTopColor: t.hi, borderBottomColor: t.d }]}>
        <Text
          style={[
            styles.text,
            { color: ink },
            ink === '#FFFFFF' && { textShadowColor: t.d, textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 1 },
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 104,
    height: 104,
    overflow: 'hidden',
  },
  ribbon: {
    position: 'absolute',
    top: 20,
    right: -36,
    width: 150,
    paddingVertical: 4,
    alignItems: 'center',
    transform: [{ rotate: '45deg' }],
    borderTopWidth: 1.5,
    borderBottomWidth: 4,
  },
  text: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
});
