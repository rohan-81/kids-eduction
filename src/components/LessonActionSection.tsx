import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, Easing, Platform, useWindowDimensions, type ImageSourcePropType } from 'react-native';
import { AppLanguage } from '../types';
import { ClayIconButton } from './clay';
import { Glyph } from './fun';
import { clayTones, clayInk, clayDropShadow } from '../theme/clayTheme';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { STORY_CHARACTER_IMAGES, ANIMAL_CHARACTER_IMAGES } from '../utils/imageHelper';
import { PawArt, MegaphoneArt } from './art3d/Art3D';
import { Remote3DImage } from './common/Remote3DImage';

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
  phonicsPrompt,
  onPlayPhonics,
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

  // Localized phonics label
  const phonicsLabel =
    language === 'gu'
      ? 'ફોનિક્સ અવાજ'
      : language === 'hi'
      ? 'फोनिक्स ध्वनि'
      : 'Phonics Sound';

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

  // Clay "breathing" halo behind the big listen button (stops when Reduce Motion is on).
  const reduceMotion = useReduceMotion();
  const halo = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduceMotion) {
      halo.setValue(0);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(halo, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(halo, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [halo, reduceMotion]);
  const haloScale = halo.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] });
  const haloOpacity = halo.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });

  const speakSize = isNarrow ? 86 : 100;
  const navSize = isNarrow ? 56 : 64;
  const realSize = isNarrow ? 60 : 68;

  return (
    <View style={styles.actionContainer}>
      {/* 1. HELPER PILLS: phonics sound + finger tracing ("lakho") */}
      {(phonicsPrompt && onPlayPhonics) || (canTrace && onToggleTracing) ? (
        <View style={styles.pillRow}>
          {phonicsPrompt && onPlayPhonics ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`${phonicsLabel} ${phonicsPrompt.phoneme.replace(/\//g, '')}`}
              onPress={onPlayPhonics}
              activeOpacity={0.8}
              style={styles.phonicsBtn}
            >
              <Glyph name="volume" size={18} color="#FFFFFF" strokeWidth={2.6} />
              <Text style={styles.phonicsText} numberOfLines={2}>{phonicsLabel}</Text>
              <View style={styles.phonemeBadge}>
                <Text style={styles.phonemeText}>{phonicsPrompt.phoneme}</Text>
              </View>
            </TouchableOpacity>
          ) : null}

          {canTrace && onToggleTracing ? (
            <TouchableOpacity
              onPress={onToggleTracing}
              style={[styles.traceBtn, isTracingOpen && styles.traceBtnOpen]}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={traceButtonLabel}
            >
              {!isTracingOpen ? <Glyph name="pencil" size={18} color={clayInk.ink} strokeWidth={2.6} /> : null}
              <Text style={styles.traceBtnText} numberOfLines={2}>{traceButtonLabel}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {/* 2. SPEECH FEEDBACK BUBBLE */}
      {speechFeedback && speechFeedback.status !== 'idle' && speechFeedback.msg ? (
        <View style={styles.speechBubble}>
          <Text style={styles.speechBubbleText}>{speechFeedback.msg}</Text>
        </View>
      ) : null}

      {/* 3. CONTROL DOCK: purple Prev, big coral Listen (+ optional real voice), green Next */}
      <View style={[styles.navRow, isNarrow && styles.navRowNarrow]}>
        <View style={styles.navCol}>
          {hasPrevious && onPrevious ? (
            <>
              <ClayIconButton
                tone="purple"
                size={navSize}
                sound={false}
                onPress={onPrevious}
                accessibilityLabel={prevA11y}
                icon={<Glyph name="back" size={isNarrow ? 24 : 28} color="#FFFFFF" strokeWidth={3.6} />}
              />
              <Text style={styles.navLabel} numberOfLines={1}>{prevA11y}</Text>
            </>
          ) : (
            <View style={[styles.navArrowPlaceholder, { width: navSize, height: navSize }]} />
          )}
        </View>

        <View style={[styles.audioRow, isNarrow && styles.audioRowNarrow]}>
          {/* Listen / Pronounce Button */}
          <View style={styles.audioItemCol}>
            <View style={{ width: speakSize + 22, height: speakSize + 22, alignItems: 'center', justifyContent: 'center' }}>
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.speakHalo,
                  { width: speakSize + 22, height: speakSize + 22, borderRadius: (speakSize + 22) / 2, opacity: haloOpacity, transform: [{ scale: haloScale }] },
                ]}
              />
              <View pointerEvents="none" style={[styles.circleShadow, { width: speakSize, height: speakSize, borderRadius: speakSize / 2, top: 11 + 9 }]} />
              <View pointerEvents="none" style={[styles.circleLip, { width: speakSize, height: speakSize, borderRadius: speakSize / 2, top: 11 + 6, backgroundColor: clayTones.coral.d }]} />
              <TouchableOpacity
                onPress={handleSpeakPress}
                activeOpacity={0.9}
                accessibilityRole="button"
                accessibilityLabel={speakBtnLabel}
                style={[
                  styles.circleBtn,
                  styles.speakCircle,
                  { width: speakSize, height: speakSize, borderRadius: speakSize / 2 },
                  isPressingSpeak && styles.speakCirclePressed,
                ]}
              >
                <View pointerEvents="none" style={styles.speakInner}>
                  <Glyph name="volume" size={isNarrow ? 30 : 36} color="#FFFFFF" strokeWidth={2.8} />
                  <Text style={[styles.speakLabel, isNarrow && styles.speakLabelNarrow]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>
                    {speakBtnLabel}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>

          {/* Real Voice Button (Available for animals/birds across all languages) */}
          {hasRealVoice && (
            <View style={styles.audioItemCol}>
              <View style={{ width: realSize, height: realSize + 6 }}>
                <View pointerEvents="none" style={[styles.circleLip, { width: realSize, height: realSize, borderRadius: realSize / 2, top: 6, backgroundColor: clayTones.orange.d }]} />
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
                        style={{ width: realSize - 18, height: realSize - 18, borderRadius: (realSize - 18) / 2 }}
                        contentFit="contain"
                        fallback={
                          realVoiceInfo?.emoji ? (
                            <Text style={{ fontSize: 30 }}>{realVoiceInfo.emoji}</Text>
                          ) : (
                            <PawArt size={40} />
                          )
                        }
                      />
                    ) : (
                      <PawArt size={40} />
                    );
                  })()}
                </TouchableOpacity>
              </View>
              <Text style={styles.circleLabel} numberOfLines={2}>
                {realVoiceLabel}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.navCol}>
          <ClayIconButton
            tone="green"
            size={navSize}
            sound={false}
            onPress={hasNext && onNext ? onNext : onComplete}
            accessibilityLabel={nextA11y}
            icon={<Glyph name="next" size={isNarrow ? 24 : 28} color="#FFFFFF" strokeWidth={3.6} />}
          />
          <Text style={styles.navLabel} numberOfLines={1}>{nextA11y}</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  actionContainer: {
    width: '100%',
    alignItems: 'center',
    marginTop: 6,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    marginBottom: 6,
  },
  audioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    flexShrink: 1,
  },
  audioRowNarrow: {
    gap: 6,
  },
  audioItemCol: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleShadow: {
    position: 'absolute',
    left: 13,
    backgroundColor: clayDropShadow,
  },
  circleLip: {
    position: 'absolute',
    left: 11,
  },
  circleBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 2.5,
    borderLeftWidth: 1.5,
    borderBottomWidth: 2,
  },
  speakHalo: {
    position: 'absolute',
    top: 0,
    left: 0,
    borderWidth: 5,
    borderColor: 'rgba(255, 117, 99, 0.28)',
    backgroundColor: 'rgba(255, 117, 99, 0.08)',
  },
  speakCircle: {
    position: 'absolute',
    top: 11,
    left: 11,
    backgroundColor: clayTones.coral.c,
    borderTopColor: clayTones.coral.hi,
    borderLeftColor: clayTones.coral.hi,
    borderBottomColor: clayTones.coral.lo,
  },
  speakCirclePressed: {
    transform: [{ translateY: 4 }, { scale: 0.96 }],
  },
  speakInner: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  speakLabel: {
    marginTop: 2,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
    textShadowColor: clayTones.coral.d,
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 1,
  },
  speakLabelNarrow: {
    fontSize: 15,
    lineHeight: 20,
  },
  realCircle: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: clayTones.orange.c,
    borderTopColor: clayTones.orange.hi,
    borderLeftColor: clayTones.orange.hi,
    borderBottomColor: clayTones.orange.lo,
  },
  realCirclePressed: {
    transform: [{ translateY: 4 }, { scale: 0.96 }],
  },
  circleLabel: {
    marginTop: 6,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '800',
    color: clayInk.sub,
    textAlign: 'center',
    maxWidth: 90,
  },
  phonicsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 46,
    backgroundColor: clayTones.purple.c,
    borderTopWidth: 2,
    borderTopColor: clayTones.purple.hi,
    borderBottomWidth: 5,
    borderBottomColor: clayTones.purple.d,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 23,
    gap: 8,
    maxWidth: '100%',
  },
  phonemeBadge: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 10,
  },
  phonemeText: {
    fontSize: 15,
    fontWeight: '900',
    color: clayTones.purple.ink,
  },
  phonicsText: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '900',
    color: '#FFFFFF',
    flexShrink: 1,
  },
  speechBubble: {
    marginTop: 6,
    marginBottom: 4,
    backgroundColor: '#EAFBE4',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 5,
    borderBottomColor: clayTones.green.c,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 18,
    maxWidth: '95%',
    alignItems: 'center',
  },
  speechBubbleText: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '800',
    color: clayTones.green.ink,
    textAlign: 'center',
  },
  traceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    backgroundColor: '#FBEFD9',
    borderTopWidth: 2,
    borderTopColor: '#FFFFFF',
    borderBottomWidth: 5,
    borderBottomColor: '#EBCB98',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 23,
    maxWidth: '100%',
  },
  traceBtnOpen: {
    backgroundColor: '#FFFFFF',
    borderBottomColor: '#E6DCF2',
  },
  traceBtnText: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '900',
    color: clayInk.ink,
    textAlign: 'center',
    flexShrink: 1,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 6,
    gap: 6,
  },
  navRowNarrow: {
    gap: 4,
    marginTop: 4,
  },
  navCol: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 72,
  },
  navLabel: {
    marginTop: 4,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '900',
    color: clayInk.sub,
    textAlign: 'center',
  },
  navArrowPlaceholder: {
    opacity: 0,
  },
});
