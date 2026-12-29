import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Glyph } from './fun/KidIcons';
import { LessonItem, AppLanguage } from '../types';
import { kidPalette, kidRadii } from '../theme/kidTheme';
import { cloudShadow } from '../theme/cloudTheme';
import { soundEffects } from '../services/soundEffects';
import { PATTERN_PUZZLES_MAP, PatternPuzzleDef } from '../data/patternsData';
import { Text as CloudBaseText, StyleSheet as CloudSheet, type TextProps as CloudTextBaseProps } from 'react-native';
import { scriptOf as cloudScriptOf } from './cloud/CloudText';
import { cloudFont, type CloudWeight } from '../theme/cloudTheme';

// Cloud Glass type: maps each style's fontWeight onto the bundled Montserrat / Anek Gujarati face
// (Hindi keeps the system face), so text never gets a fake-bold weight on top of a Cloud font.
const CLOUD_WEIGHT: Record<string, CloudWeight> = {
  '100': 'medium', '200': 'medium', '300': 'medium', '400': 'medium', normal: 'medium', '500': 'medium',
  '600': 'semibold', '700': 'bold', bold: 'bold', '800': 'extrabold', '900': 'extrabold',
};
const CText: React.FC<CloudTextBaseProps> = ({ style, children, ...rest }) => {
  const flat = CloudSheet.flatten(style) || {};
  const lang = cloudScriptOf(children);
  const face = cloudFont(CLOUD_WEIGHT[String(flat.fontWeight ?? '600')] ?? 'semibold', lang);
  return (
    <CloudBaseText {...rest} style={[style, face, lang !== 'hi' && cloudNoWeight]}>
      {children}
    </CloudBaseText>
  );
};
const cloudNoWeight = { fontWeight: 'normal' as const };

export type { PatternPuzzleDef };
export { PATTERN_PUZZLES_MAP };

/**
 * 1. Compact Puzzle Card Visual for Lesson Lists
 * Renders the pattern sequence with a missing "?" slot so kids know it is a puzzle to solve.
 */
export const PatternCardVisual: React.FC<{ item: LessonItem; size?: number }> = ({ item, size = 64 }) => {
  const pz = PATTERN_PUZZLES_MAP[item.id];
  const sequence = pz ? pz.sequence : ['🔴', '🟡', '🔴'];

  return (
    <View style={styles.cardWrap}>
      <View style={styles.sequenceRowCard}>
        {sequence.map((sym, idx) => (
          <View key={`seq-${idx}`} style={[styles.symBubbleCard, cloudShadow.small]}>
            <CText style={styles.symTextCard}>{sym}</CText>
          </View>
        ))}
        {/* Missing Blank Slot with "?" */}
        <View style={[styles.missingBubbleCard, cloudShadow.small]}>
          <CText style={styles.missingQuestionCard}>❓</CText>
        </View>
      </View>
    </View>
  );
};

/**
 * 2. Interactive Pattern Lesson Detail Component
 * Allows kids to tap options, validates the answer, plays audio, fills slot with animation.
 */
export const InteractivePatternLessonView: React.FC<{
  item: LessonItem;
  language: AppLanguage;
  onCorrectSolved?: () => void;
}> = ({ item, language, onCorrectSolved }) => {
  const pz = PATTERN_PUZZLES_MAP[item.id] || PATTERN_PUZZLES_MAP['cs-pattern-ab-color'];
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [isCorrect, setIsCorrect] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const handleOptionPress = (option: string) => {
    soundEffects.playBubblePop();
    setSelectedAnswer(option);

    if (option === pz.correctOption) {
      setIsCorrect(true);
      soundEffects.playCorrectSound();
      const msg =
        language === 'gu'
          ? '🎉 શાબાશ! ખૂબ સરસ! સાચો જવાબ!'
          : language === 'hi'
          ? '🎉 शाबाश! बहुत बढ़िया! सही जवाब!'
          : '🎉 Great job! You found the pattern!';
      setFeedbackMsg(msg);
      if (onCorrectSolved) onCorrectSolved();
    } else {
      setIsCorrect(false);
      soundEffects.playWrongSound();
      const hint = pz.hint[language] || pz.hint.en;
      setFeedbackMsg(`🤔 ${hint}`);
    }
  };

  const questionPrompt = pz.questionPrompt[language] || pz.questionPrompt.en;

  return (
    <View style={[styles.detailContainer, cloudShadow.small]}>
      {/* Question Header Tag */}
      <View style={styles.questionTag}>
        <CText style={styles.questionTagText}>
          {language === 'gu' ? '🧩 પેટર્ન પૂર્ણ કરો' : language === 'hi' ? '🧩 पैटर्न पूरा करें' : '🧩 Complete the Pattern'}
        </CText>
      </View>

      <CText style={styles.questionPromptText}>{questionPrompt}</CText>

      {/* Sequence Track */}
      <View style={styles.detailTrackRow}>
        {pz.sequence.map((sym, idx) => (
          <React.Fragment key={`dt-${idx}`}>
            <View style={[styles.symBubbleDetail, cloudShadow.small]}>
              <CText style={styles.symTextDetail}>{sym}</CText>
            </View>
            <Glyph name="next" size={18} color="#9A9CB8" strokeWidth={3} />
          </React.Fragment>
        ))}

        {/* Missing / Answer Slot */}
        <View
          style={[
            styles.targetSlotDetail,
            isCorrect ? styles.targetSlotCorrect : styles.targetSlotEmpty,
            cloudShadow.small,
          ]}
        >
          <CText style={[styles.targetSlotText, isCorrect && styles.targetSlotTextCorrect]}>
            {isCorrect ? selectedAnswer : '❓'}
          </CText>
          {isCorrect && <CText style={styles.correctStar}>✨</CText>}
        </View>
      </View>

      {/* Feedback Message */}
      {feedbackMsg ? (
        <View style={[styles.feedbackBanner, isCorrect ? styles.feedbackCorrect : styles.feedbackHint]}>
          <CText style={[styles.feedbackText, isCorrect ? styles.feedbackTextCorrect : styles.feedbackTextHint]}>
            {feedbackMsg}
          </CText>
        </View>
      ) : null}

      {/* Options Selection Row */}
      <View style={styles.optionsSection}>
        <CText style={styles.optionsHeader}>
          {language === 'gu'
            ? 'સાચો વિકલ્પ પસંદ કરો:'
            : language === 'hi'
            ? 'सही विकल्प चुनें:'
            : 'Choose the correct option:'}
        </CText>
        <View style={styles.optionsRow}>
          {pz.options.map((opt, i) => {
            const isSelected = selectedAnswer === opt;
            const isOptionCorrect = isSelected && isCorrect;
            return (
              <TouchableOpacity
                key={`opt-${i}`}
                onPress={() => handleOptionPress(opt)}
                activeOpacity={0.8}
                style={[
                  styles.optionBtn,
                  cloudShadow.small,
                  isSelected && (isOptionCorrect ? styles.optionBtnCorrect : styles.optionBtnWrong),
                ]}
              >
                <CText style={styles.optionBtnText}>{opt}</CText>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  cardWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    width: '100%',
  },
  sequenceRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  symBubbleCard: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  symTextCard: {
    fontSize: 16,
  },
  missingBubbleCard: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFF0C7',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#FFC23D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  missingQuestionCard: {
    fontSize: 14,
    fontWeight: '700',
    color: '#B86E00',
  },
  detailContainer: {
    backgroundColor: '#F4F2FF',
    borderRadius: kidRadii.card,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    padding: 16,
    marginVertical: 12,
    alignItems: 'center',
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  questionTag: {
    backgroundColor: '#DCEBFF',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    marginBottom: 8,
  },
  questionTagText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6E6AE0',
  },
  questionPromptText: {
    fontSize: 15,
    fontWeight: '700',
    color: kidPalette.ink,
    textAlign: 'center',
    marginBottom: 16,
    paddingHorizontal: 8,
  },
  detailTrackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 16,
    flexWrap: 'wrap',
  },
  symBubbleDetail: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  symTextDetail: {
    fontSize: 28,
  },
  targetSlotDetail: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  targetSlotEmpty: {
    backgroundColor: '#FFF0C7',
    borderWidth: 2.5,
    borderStyle: 'dashed',
    borderColor: '#FFC23D',
  },
  targetSlotCorrect: {
    backgroundColor: '#DAF3E8',
    borderWidth: 2.5,
    borderColor: '#4CC38A',
  },
  targetSlotText: {
    fontSize: 26,
    fontWeight: '700',
    color: '#B86E00',
  },
  targetSlotTextCorrect: {
    fontSize: 30,
  },
  correctStar: {
    position: 'absolute',
    top: -4,
    right: -4,
    fontSize: 16,
  },
  feedbackBanner: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    marginBottom: 14,
    width: '100%',
    alignItems: 'center',
  },
  feedbackCorrect: {
    backgroundColor: '#DAF3E8',
    borderWidth: 1.5,
    borderColor: '#4CC38A',
  },
  feedbackHint: {
    backgroundColor: '#FFF0C7',
    borderWidth: 1.5,
    borderColor: '#FFC23D',
  },
  feedbackText: {
    fontSize: 13.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  feedbackTextCorrect: {
    color: '#1E7A50',
  },
  feedbackTextHint: {
    color: '#B86E00',
  },
  optionsSection: {
    width: '100%',
    alignItems: 'center',
    marginTop: 4,
  },
  optionsHeader: {
    fontSize: 13,
    fontWeight: '600',
    color: kidPalette.inkMuted,
    marginBottom: 10,
  },
  optionsRow: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'center',
  },
  optionBtn: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionBtnCorrect: {
    backgroundColor: '#DAF3E8',
    borderColor: '#4CC38A',
  },
  optionBtnWrong: {
    backgroundColor: '#FFE1E7',
    borderColor: '#FF6B81',
  },
  optionBtnText: {
    fontSize: 26,
  },
});
