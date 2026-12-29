import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { CloudIcon, CloudPressable } from '../cloud';
import { cloudColors, cloudFont, cloudShadow } from '../../theme/cloudTheme';
import { useCloudStyles } from './useCloudStyles';

export interface GamePromptPillProps {
  /** The instruction text (or custom node). */
  prompt: React.ReactNode;
  /** Peach speaker on the right; omit to hide it. */
  onSpeak?: () => void;
  speakLabel?: string;
  /** Optional content under the text (fill-in-the-blank, sequence row...). */
  children?: React.ReactNode;
  /** Larger text for short prompts. */
  big?: boolean;
  numberOfLines?: number;
  /** Small grey line above the prompt ("Round 6 of 10"). */
  caption?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * P3 Cloud Glass instruction card (05_game): frosted white glass, radius 28, navy extrabold text
 * on the left and a round peach speaker button on the right. One soft shadow.
 */
export const GamePromptPill: React.FC<GamePromptPillProps> = ({
  prompt,
  onSpeak,
  speakLabel = 'Listen',
  children,
  big = false,
  numberOfLines = 3,
  caption,
  style,
}) => {
  const styles = useCloudStyles(baseStyles);
  return (
    <View style={[styles.wrap, style]}>
      <View style={styles.row}>
        <View style={styles.textCol}>
          {caption ? (
            <Text style={styles.caption} numberOfLines={1}>
              {caption}
            </Text>
          ) : null}
          {typeof prompt === 'string' ? (
            <Text style={[styles.text, big && styles.textBig]} numberOfLines={numberOfLines} maxFontSizeMultiplier={1.4}>
              {prompt}
            </Text>
          ) : (
            <View>{prompt}</View>
          )}
        </View>
        {onSpeak ? (
          <CloudPressable onPress={onSpeak} accessibilityRole="button" accessibilityLabel={speakLabel} hitSlop={4} style={styles.speak}>
            <CloudIcon name="volume" size={24} color={cloudColors.navy} />
          </CloudPressable>
        ) : null}
      </View>
      {children ? <View style={styles.below}>{children}</View> : null}
    </View>
  );
};

const baseStyles = StyleSheet.create({
  wrap: {
    width: '100%',
    marginBottom: 14,
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    paddingVertical: 12,
    paddingLeft: 18,
    paddingRight: 12,
    ...cloudShadow.card,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  textCol: { flex: 1, gap: 2 },
  caption: { ...cloudFont('semibold'), fontSize: 13, lineHeight: 17, color: cloudColors.grey },
  text: { ...cloudFont('extrabold'), fontSize: 20, lineHeight: 27, color: cloudColors.navy },
  textBig: { fontSize: 22, lineHeight: 29 },
  speak: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: cloudColors.peach,
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.peach,
  },
  below: { alignItems: 'center', marginTop: 10, gap: 8 },
});

/** Accent colour used for the highlighted letter / word inside a prompt. */
export const PROMPT_ACCENT = '#E07A3E';
