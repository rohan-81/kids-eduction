import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { ClayIconButton } from '../clay/ClayIconButton';
import { Glyph } from '../fun/KidIcons';
import { clayInk, clayTones, clayDropShadow } from '../../theme/clayTheme';

export interface GamePromptPillProps {
  /** The instruction text (or custom node). */
  prompt: React.ReactNode;
  /** Coral speaker on the left; omit to hide it. */
  onSpeak?: () => void;
  speakLabel?: string;
  /** Optional content under the text (fill-in-the-blank, sequence row...). */
  children?: React.ReactNode;
  /** Larger text for short prompts. */
  big?: boolean;
  numberOfLines?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * A2 white clay instruction pill: coral speaker button on the left, bold ink text on the right,
 * light rim on top, a lilac lip and one soft drop shadow (mockup A2_game).
 */
export const GamePromptPill: React.FC<GamePromptPillProps> = ({
  prompt,
  onSpeak,
  speakLabel = 'Listen',
  children,
  big = false,
  numberOfLines = 3,
  style,
}) => (
  <View style={[styles.wrap, style]}>
    <View pointerEvents="none" style={styles.shadow} />
    <View style={styles.face}>
      <View style={styles.row}>
        {onSpeak ? (
          <ClayIconButton
            tone="coral"
            size={46}
            sound={false}
            accessibilityLabel={speakLabel}
            onPress={onSpeak}
            icon={<Glyph name="volume" size={24} color="#FFFFFF" strokeWidth={2.8} />}
          />
        ) : null}
        {typeof prompt === 'string' ? (
          <Text style={[styles.text, big && styles.textBig]} numberOfLines={numberOfLines} maxFontSizeMultiplier={1.4}>
            {prompt}
          </Text>
        ) : (
          <View style={styles.custom}>{prompt}</View>
        )}
      </View>
      {children ? <View style={styles.below}>{children}</View> : null}
    </View>
  </View>
);

const styles = StyleSheet.create({
  wrap: { width: '100%', marginBottom: 14 },
  shadow: {
    position: 'absolute',
    left: 6,
    right: 0,
    top: 14,
    bottom: -8,
    borderRadius: 30,
    backgroundColor: clayDropShadow,
  },
  face: {
    backgroundColor: '#FFFFFF',
    borderRadius: 30,
    borderTopWidth: 2,
    borderTopColor: '#FFFFFF',
    borderBottomWidth: 6,
    borderBottomColor: '#DCE6F7',
    paddingVertical: 10,
    paddingLeft: 10,
    paddingRight: 16,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  text: { flex: 1, fontSize: 20, lineHeight: 28, fontWeight: '900', color: clayInk.ink },
  textBig: { fontSize: 23, lineHeight: 32 },
  custom: { flex: 1 },
  below: { alignItems: 'center', marginTop: 8, gap: 8 },
});

/** Accent colour used for the highlighted letter / word inside a prompt. */
export const PROMPT_ACCENT = clayTones.coral.d;
