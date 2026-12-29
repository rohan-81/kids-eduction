import React, { useState, useRef, useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity, useWindowDimensions, type ImageSourcePropType } from 'react-native';
import { AppLanguage } from '../types';
import { Glyph } from './fun';
import { cloudColors, cloudGradients, cloudShadow } from '../theme/cloudTheme';
import { GradientFill } from './cloud/primitives';
import { STORY_CHARACTER_IMAGES, ANIMAL_CHARACTER_IMAGES } from '../utils/imageHelper';
import { PawArt } from './art3d/Art3D';
import { Remote3DImage } from './common/Remote3DImage';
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

export interface PhonicsPromptInfo {
  phoneme: string;
  text: string;
  emoji?: string;
}

export interface RealVoiceInfo {
  emoji?: string;
  soundKey?: string;
}

export interface SpeechFeedbackInfo {
  status: 'idle' | 'success';
  msg?: string;
}

export interface LessonActionSectionProps {
  language: AppLanguage;
  onSpeak: () => void;
  onPlayRealVoice?: () => void;
  hasRealVoice?: boolean;
  realVoiceInfo?: RealVoiceInfo | null;
  characterImage?: ImageSourcePropType;
  phonicsPrompt?: PhonicsPromptInfo | null;
  onPlayPhonics?: () => void;
  canTrace?: boolean;
  isTracingOpen?: boolean;
  onToggleTracing?: () => void;
  isNumberLesson?: boolean;
  speechFeedback?: SpeechFeedbackInfo;
  hasPrevious?: boolean;
  hasNext?: boolean;
  onPrevious?: () => void;
  onComplete: () => void;
  onNext?: () => void;
}

export const LessonActionSection: React.FC<LessonActionSectionProps> = ({
  language,
  onSpeak,
  onPlayRealVoice,
  hasRealVoice = false,
  realVoiceInfo,
  characterImage,
  canTrace = false,
  isTracingOpen = false,
  onToggleTracing,
  isNumberLesson = false,
  speechFeedback,
  hasPrevious = false,
  hasNext = false,
  onPrevious,
  onComplete,
  onNext,
}) => {
  const [isPressingSpeak, setIsPressingSpeak] = useState(false);
  const [isPressingReal, setIsPressingReal] = useState(false);
  const speakPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const realPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (speakPressTimerRef.current) clearTimeout(speakPressTimerRef.current);
      if (realPressTimerRef.current) clearTimeout(realPressTimerRef.current);
    };
  }, []);

  const handleSpeakPress = () => {
    if (speakPressTimerRef.current) clearTimeout(speakPressTimerRef.current);
    setIsPressingSpeak(true);
    onSpeak();
    speakPressTimerRef.current = setTimeout(() => setIsPressingSpeak(false), 300);
  };

  const handleRealPress = () => {
    if (!onPlayRealVoice) return;
    if (realPressTimerRef.current) clearTimeout(realPressTimerRef.current);
    setIsPressingReal(true);
    onPlayRealVoice();
    realPressTimerRef.current = setTimeout(() => setIsPressingReal(false), 300);
  };

  // Localized audio button labels
  const speakBtnLabel = hasRealVoice
    ? language === 'gu'
      ? 'નામ સાંભળો'
      : language === 'hi'
      ? 'नाम सुनें'
      : 'Speak Name'
    : language === 'gu'
    ? 'સાંભળો'
    : language === 'hi'
    ? 'सुनें'
    : 'Listen';

  const realVoiceLabel =
    language === 'gu'
      ? 'અસલી અવાજ'
      : language === 'hi'
      ? 'असली आवाज़'
      : 'Real Voice';

  // Localized tracing button label
  const traceButtonLabel = isTracingOpen
    ? language === 'gu'
      ? '▲ ટ્રેસિંગ છુપાવો'
      : language === 'hi'
      ? '▲ ट्रेसिंग छुपाएं'
      : '▲ Hide Tracing'
    : isNumberLesson
    ? language === 'gu'
      ? 'અંક ઘૂંટો'
      : language === 'hi'
      ? 'अंक ट्रेस करें'
      : 'Trace Number'
    : language === 'gu'
    ? 'આંગળીથી ટ્રેસ કરો'
    : language === 'hi'
    ? 'उंगली से ट्रेस करें'
    : 'Finger Trace';

  const { width } = useWindowDimensions();
  const isNarrow = width < 360;

  // Localized nav button accessibility labels (rendered as arrow-only icons)
  const prevA11y =
    language === 'gu'
      ? 'પાછળ'
      : language === 'hi'
      ? 'पिछला'
      : 'Previous';

  const nextA11y = hasNext
    ? language === 'gu'
      ? 'આગળ'
      : language === 'hi'
      ? 'अगला'
      : 'Next'
    : language === 'gu'
    ? 'સમાપ્ત'
    : language === 'hi'
    ? 'समाप्त'
    : 'Done';

  // With the extra real-voice button the dock gets a little tighter so the Listen label fits.
  const navSize = isNarrow || hasRealVoice ? 56 : 64;
  const realSize = isNarrow || hasRealVoice ? 56 : 64;

  return (
    <View style={styles.actionContainer}>
      {/* 1. HELPER PILL: finger tracing ("lakho") */}
      {canTrace && onToggleTracing ? (
        <View style={styles.pillRow}>
          <TouchableOpacity
            onPress={onToggleTracing}
            style={[styles.traceBtn, isTracingOpen && styles.traceBtnOpen]}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={traceButtonLabel}
          >
            {!isTracingOpen ? (
              <View style={styles.traceIconDot}>
                <Glyph name="pencil" size={16} color="#FFFFFF" strokeWidth={2.4} />
              </View>
            ) : null}
            <CText style={styles.traceBtnText} numberOfLines={2}>{traceButtonLabel}</CText>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* 2. SPEECH FEEDBACK BUBBLE */}
      {speechFeedback && speechFeedback.status !== 'idle' && speechFeedback.msg ? (
        <View style={styles.speechBubble}>
          <View style={styles.speechCheck}>
            <Glyph name="check" size={14} color="#FFFFFF" strokeWidth={3} />
          </View>
          <CText style={styles.speechBubbleText}>{speechFeedback.msg}</CText>
        </View>
      ) : null}

      {/* 3. CONTROL DOCK: white round Prev, peach Listen pill (+ optional real voice), navy round Next */}
      <View style={[styles.navRow, (isNarrow || hasRealVoice) && styles.navRowNarrow]}>
        <View style={styles.navCol}>
          {hasPrevious && onPrevious ? (
            <TouchableOpacity
              onPress={onPrevious}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={prevA11y}
              style={[styles.roundNav, styles.roundNavWhite, { width: navSize, height: navSize, borderRadius: navSize / 2 }]}
            >
              <Glyph name="back" size={isNarrow ? 22 : 24} color={cloudColors.navy} strokeWidth={2.8} />
            </TouchableOpacity>
          ) : (
            <View style={[styles.navArrowPlaceholder, { width: navSize, height: navSize }]} />
          )}
        </View>

        <View style={[styles.audioRow, (isNarrow || hasRealVoice) && styles.audioRowNarrow]}>
          {/* Listen / Pronounce Button */}
          <TouchableOpacity
            onPress={handleSpeakPress}
            activeOpacity={0.9}
            accessibilityRole="button"
            accessibilityLabel={speakBtnLabel}
            style={[
              styles.circleBtn,
              styles.speakCircle,
              { height: navSize, borderRadius: navSize / 2 },
              isPressingSpeak && styles.speakCirclePressed,
            ]}
          >
            <GradientFill colors={cloudGradients.peach} angle={180} radius={navSize / 2} />
            <View pointerEvents="none" style={styles.speakInner}>
              {!hasRealVoice ? <Glyph name="volume" size={isNarrow ? 20 : 22} color={cloudColors.navy} strokeWidth={2.6} /> : null}
              <CText style={[styles.speakLabel, isNarrow && styles.speakLabelNarrow]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                {speakBtnLabel}
              </CText>
            </View>
          </TouchableOpacity>

          {/* Real Voice Button (Available for animals/birds across all languages) */}
          {hasRealVoice && (
            <TouchableOpacity
              onPress={handleRealPress}
              activeOpacity={0.9}
              accessibilityRole="button"
              accessibilityLabel={realVoiceLabel}
              style={[
                styles.circleBtn,
                styles.realCircle,
                { width: realSize, height: realSize, borderRadius: realSize / 2 },
                isPressingReal && styles.realCirclePressed,
              ]}
            >
              {(() => {
                const charImg =
                  characterImage ||
                  (realVoiceInfo?.soundKey && ANIMAL_CHARACTER_IMAGES[realVoiceInfo.soundKey]) ||
                  (realVoiceInfo?.emoji && STORY_CHARACTER_IMAGES[realVoiceInfo.emoji]) ||
                  null;
                return charImg ? (
                  <Remote3DImage
                    source={charImg}
                    style={{ width: realSize - 16, height: realSize - 16, borderRadius: (realSize - 16) / 2 }}
                    contentFit="contain"
                    fallback={
                      realVoiceInfo?.emoji ? (
                        <CText style={{ fontSize: 28 }}>{realVoiceInfo.emoji}</CText>
                      ) : (
                        <PawArt size={36} />
                      )
                    }
                  />
                ) : (
                  <PawArt size={36} />
                );
              })()}
              <View pointerEvents="none" style={styles.realBadge}>
                <Glyph name="volume" size={11} color="#FFFFFF" strokeWidth={2.8} />
              </View>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.navCol}>
          <TouchableOpacity
            onPress={hasNext && onNext ? onNext : onComplete}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={nextA11y}
            style={[styles.roundNav, styles.roundNavNavy, { width: navSize, height: navSize, borderRadius: navSize / 2 }]}
          >
            <Glyph name="next" size={isNarrow ? 22 : 24} color="#FFFFFF" strokeWidth={2.8} />
          </TouchableOpacity>
        </View>
      </View>
      {hasRealVoice ? (
        <CText style={styles.circleLabel} numberOfLines={1}>
          {realVoiceLabel}
        </CText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  actionContainer: {
    width: '100%',
    alignItems: 'center',
    marginTop: 18,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    marginBottom: 12,
  },
  audioRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minWidth: 0,
  },
  audioRowNarrow: {
    gap: 6,
  },
  circleBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  speakCircle: {
    flex: 1,
    maxWidth: 240,
    overflow: 'hidden',
    backgroundColor: cloudColors.peach,
    ...cloudShadow.peach,
  },
  speakCirclePressed: {
    transform: [{ scale: 0.96 }],
  },
  speakInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 12,
  },
  speakLabel: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '800',
    color: cloudColors.navy,
    textAlign: 'center',
    flexShrink: 1,
  },
  speakLabelNarrow: {
    fontSize: 16,
    lineHeight: 22,
  },
  realCircle: {
    backgroundColor: cloudColors.peachTint,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.small,
  },
  realCirclePressed: {
    transform: [{ scale: 0.96 }],
  },
  realBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: cloudColors.navy,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleLabel: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
    color: cloudColors.grey,
    textAlign: 'center',
  },
  speechBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
    marginBottom: 10,
    backgroundColor: cloudColors.mint,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    maxWidth: '95%',
  },
  speechCheck: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: cloudColors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speechBubbleText: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
    color: '#1E7A50',
    flexShrink: 1,
  },
  traceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 48,
    backgroundColor: cloudColors.glassStrong,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    paddingLeft: 8,
    paddingRight: 18,
    paddingVertical: 6,
    borderRadius: 24,
    maxWidth: '100%',
    ...cloudShadow.chip,
  },
  traceBtnOpen: {
    paddingLeft: 18,
    backgroundColor: cloudColors.lav,
  },
  traceIconDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: cloudColors.indigo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  traceBtnText: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
    color: cloudColors.navy,
    textAlign: 'center',
    flexShrink: 1,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    gap: 12,
  },
  navRowNarrow: {
    gap: 8,
  },
  navCol: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundNav: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundNavWhite: {
    backgroundColor: cloudColors.glassStrong,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.small,
  },
  roundNavNavy: {
    backgroundColor: cloudColors.navy,
    ...cloudShadow.round,
  },
  navArrowPlaceholder: {
    opacity: 0,
  },
});
