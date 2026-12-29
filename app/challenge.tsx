import { accessibilityText } from '../src/localization/accessibility';
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  TextInput,
  Platform,
  type StyleProp,
  type ViewStyle,
  type TextStyle
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../src/theme/colors';
import { spacing, radii, shadows } from '../src/theme/spacing';
import { Header } from '../src/components/Header';
import { BottomNav } from '../src/components/BottomNav';
import { AppIcon } from '../src/components/AppIcon';
import { useApp } from '../src/context/AppContext';
import { soundEffects } from '../src/services/soundEffects';
import { audioService } from '../src/services/audioService';
import { getTodayDateKey, getRemainingTimeToMidnight, storageService } from '../src/services/storageService';
import { saveDailyLockDate, useDailyLock } from '../src/utils/dailyLocks';
import { evaluateBadgeUnlocksAndBonuses } from '../src/data/badgesData';
import { ClayButton } from '../src/components/clay/ClayButton';
import { ANSWER_TONES } from '../src/components/games/gameTiles';
import { clayTones } from '../src/theme/clayTheme';
import { ConfettiCelebration } from '../src/components/common/ConfettiCelebration';
import { kidTones, kidPalette, claySurface, clayShadow, kidRadii } from '../src/theme/kidTheme';
import { formatNumberDigits, formatMathExpression } from '../src/utils/languageData';
import { resolveChildName } from '../src/utils/childName';
import { formatChildName } from '../src/utils/nameTransliterator';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { webStyle } from '../src/utils/webStyle';
import {
  TestQuestion,
  TEST_QUESTIONS,
  getRandomChallengeQuestions,
} from '../src/data/challengeData';
import * as Art from '../src/components/art3d/Art3D';
import { Glyph } from '../src/components/fun/KidIcons';
import { EmojiArt, splitEmojiLabel } from '../src/components/art3d/ContentArt';
import { GoldCoinIcon } from '../src/components/common/GoldCoinIcon';

export { TestQuestion, TEST_QUESTIONS };

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
const OPTION_TONES: (keyof typeof kidTones)[] = ['sky', 'sun', 'lavender', 'coral'];

export default function ChallengeCertificateScreen() {
  const router = useRouter();
  const { speak, progress, updateProgress, language, ageGroup, soundEnabled, currentUser, activeProfileId } = useApp();

  const scopeToken = `${currentUser?.id ?? 'guest'}:${activeProfileId}`;
  const { isClaimedToday: isChallengeDoneToday, isHydrated: isLockHydrated } = useDailyLock(
    'challenge',
    progress.lastChallengeDate,
    scopeToken
  );

  const [questions, setQuestions] = useState<TestQuestion[]>(() => getRandomChallengeQuestions(5, ageGroup));
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [testFinished, setTestFinished] = useState(false);
  const [justCompletedSession, setJustCompletedSession] = useState(false);
  const [countdown, setCountdown] = useState<string>(() => getRemainingTimeToMidnight());
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isAnswered, setIsAnswered] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ isCorrect: boolean; text: string } | null>(null);
  const [isEditingName, setIsEditingName] = useState(false);

  const isMountedRef = useRef(true);
  const isAnsweredRef = useRef(false);
  const scoreRef = useRef(0);
  const finishCommittedRef = useRef(false);
  const speechTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speakRef = useRef(speak);
  speakRef.current = speak;

  const showCompletedScreen = testFinished || isChallengeDoneToday;

  useEffect(() => {
    if (!showCompletedScreen) return;
    setCountdown(getRemainingTimeToMidnight());
    const timer = setInterval(() => {
      setCountdown(getRemainingTimeToMidnight());
    }, 1000);
    return () => clearInterval(timer);
  }, [showCompletedScreen]);

  const clearPendingTimers = useCallback(() => {
    if (speechTimerRef.current) {
      clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearPendingTimers();
    };
  }, [clearPendingTimers]);

  // Stop audio and pending transitions immediately when leaving this screen
  useFocusEffect(
    useCallback(() => {
      return () => {
        clearPendingTimers();
        audioService.stop();
        soundEffects.stopAnimalSound();
      };
    }, [clearPendingTimers])
  );

  // Every time age group changes (and challenge isn't already done today), generate a fresh set of questions
  useEffect(() => {
    clearPendingTimers();
    isAnsweredRef.current = false;
    if (isChallengeDoneToday) {
      audioService.stop();
      soundEffects.stopAnimalSound();
      return;
    }
    scoreRef.current = 0;
    finishCommittedRef.current = false;
    setQuestions(getRandomChallengeQuestions(5, ageGroup));
    setCurrentQIndex(0);
    setScore(0);
    setTestFinished(false);
    setJustCompletedSession(false);
    setSelectedOption(null);
    setIsAnswered(false);
    setFeedback(null);

    return () => {
      clearPendingTimers();
      audioService.stop();
      soundEffects.stopAnimalSound();
    };
  }, [ageGroup, clearPendingTimers, isChallengeDoneToday]);

  // Auto-play question audio when question index changes or test starts
  useEffect(() => {
    if (!isLockHydrated || showCompletedScreen || !questions || questions.length === 0) return;

    // Stop any leftover speech or feedback immediately
    audioService.stop();

    const activeQ = questions[currentQIndex] || TEST_QUESTIONS[0];
    if (!activeQ) return;

    const promptText =
      language === 'hi'
        ? activeQ.promptHi
        : language === 'en'
        ? activeQ.promptEn
        : activeQ.promptGu;

    const timer = setTimeout(() => {
      if (isMountedRef.current) {
        speakRef.current(promptText, language);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      audioService.stop();
    };
  }, [currentQIndex, showCompletedScreen, isLockHydrated, language, questions]);

  const rawDefaultName = resolveChildName(progress);
  const localizedChildName =
    formatChildName(rawDefaultName, language) ||
    (language === 'gu' ? 'બાળમિત્ર' : language === 'hi' ? 'बालमित्र' : 'Little Champion');

  const [childName, setChildName] = useState(localizedChildName);
  const hasCustomNameRef = useRef(false);

  useEffect(() => {
    if (!hasCustomNameRef.current) {
      setChildName(localizedChildName);
    }
  }, [localizedChildName]);

  const totalQuestions = questions.length || 5;
  const savedScore =
    isChallengeDoneToday && typeof progress.lastChallengeScore === 'number'
      ? progress.lastChallengeScore
      : score;
  const savedTotal =
    isChallengeDoneToday && typeof progress.lastChallengeTotal === 'number' && progress.lastChallengeTotal > 0
      ? progress.lastChallengeTotal
      : totalQuestions;
  const displayScore = justCompletedSession ? score : savedScore;
  const displayTotal = justCompletedSession ? totalQuestions : savedTotal;
  const q = questions[currentQIndex] || questions[0] || TEST_QUESTIONS[0];

  const rawOptions =
    language === 'hi' ? q.optionsHi : language === 'en' ? q.optionsEn : q.optionsGu;
  const currentOptionEntries = useMemo(() => {
    const entries = rawOptions.map((text, idx) => ({
      text,
      enFallback: q.optionsEn[idx] ?? '',
    }));
    for (let i = entries.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [entries[i], entries[j]] = [entries[j], entries[i]];
    }
    return entries;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.id, language]);
  const currentOptions = currentOptionEntries.map((e) => e.text);
  const currentCorrectAnswer =
    language === 'hi'
      ? q.correctAnswerHi
      : language === 'en'
      ? q.correctAnswerEn
      : q.correctAnswerGu;

  const handleSelectOption = (opt: string) => {
    if (isAnsweredRef.current || isAnswered || showCompletedScreen) return; // Prevent double taps / replay
    isAnsweredRef.current = true;

    // Stop question audio and any stale timers when child answers
    clearPendingTimers();
    audioService.stop();

    setIsAnswered(true);
    setSelectedOption(opt);

    const isCorrect = opt === currentCorrectAnswer;
    let feedbackText: string;
    if (isCorrect) {
      soundEffects.playCorrectSound();
      const nextScore = scoreRef.current + 1;
      scoreRef.current = nextScore;
      setScore(nextScore);
      feedbackText =
        language === 'gu'
          ? 'સાચો જવાબ! શાબાશ!'
          : language === 'hi'
          ? 'सही जवाब! शाबाश!'
          : 'Correct Answer! Great Job!';
      setFeedback({ isCorrect: true, text: feedbackText });
    } else {
      soundEffects.playBuzzer();
      feedbackText =
        language === 'gu'
          ? 'ફરીથી પ્રયત્ન કરો!'
          : language === 'hi'
          ? 'फिर से कोशिश करें!'
          : 'Try again!';
      setFeedback({ isCorrect: false, text: feedbackText });
    }

    let hasAdvanced = false;
    const advanceSafely = () => {
      if (!isMountedRef.current || hasAdvanced) return;
      hasAdvanced = true;
      clearPendingTimers();

      isAnsweredRef.current = false;
      setSelectedOption(null);
      setIsAnswered(false);
      setFeedback(null);

      if (currentQIndex < totalQuestions - 1) {
        setCurrentQIndex((prev) => prev + 1);
      } else {
        // Test finished! Persist daily lock & +30 coin reward atomically once per day.
        const finalScore = scoreRef.current;
        const activeToday = getTodayDateKey();
        setTestFinished(true);
        if (!finishCommittedRef.current) {
          finishCommittedRef.current = true;
          void (async () => {
            const { result: awarded, progress: latestProg } = await storageService.mutateProgress<boolean>((cur) => {
              if (cur.lastChallengeDate === activeToday) {
                return { patch: null, result: false };
              }
              const baseCoins = (cur.coins || 0) + 30;
              const nextSnapshot = { ...cur, coins: baseCoins };
              const { earnedBadges, rewardedBadges, bonusCoins } = evaluateBadgeUnlocksAndBonuses(nextSnapshot);
              return {
                patch: {
                  coins: baseCoins + bonusCoins,
                  lastChallengeDate: activeToday,
                  lastChallengeScore: finalScore,
                  lastChallengeTotal: totalQuestions,
                  earnedBadges,
                  rewardedBadges,
                },
                result: true,
              };
            });
            await saveDailyLockDate('challenge', activeToday);
            if (awarded) {
              if (isMountedRef.current) {
                setJustCompletedSession(true);
              }
              soundEffects.playTadaaa();
              await updateProgress({
                coins: latestProg.coins,
                lastChallengeDate: activeToday,
                lastChallengeScore: finalScore,
                lastChallengeTotal: totalQuestions,
                earnedBadges: latestProg.earnedBadges,
                rewardedBadges: latestProg.rewardedBadges,
              });
              const praiseMsg =
                language === 'gu'
                  ? 'અભિનંદન! તમે ટેસ્ટ સફળતાપૂર્વક પાસ કરી લીધી! તમારું ગોલ્ડન સર્ટિફિકેટ તૈયાર છે!'
                  : language === 'hi'
                  ? 'बधाई हो! आपने टेस्ट सफलतापूर्वक पास कर लिया! आपका गोल्डन प्रमाणपत्र तैयार है!'
                  : 'Congratulations! You completed the challenge! Your Golden Certificate is ready!';
              speechTimerRef.current = setTimeout(() => {
                if (isMountedRef.current) {
                  speakRef.current(praiseMsg, language);
                }
              }, 250);
            }
          })();
        }
      }
    };

    // Wait 180ms after chime, speak full feedback, and advance ONLY after audio finishes naturally
    const postSpeechPauseMs = soundEnabled ? 550 : 1200;
    speechTimerRef.current = setTimeout(() => {
      if (!isMountedRef.current) return;
      speakRef.current(feedbackText, language, () => {
        if (!isMountedRef.current || hasAdvanced) return;
        if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = setTimeout(advanceSafely, postSpeechPauseMs);
      });
    }, 180);

    // Generous safety fallback ONLY if TTS callback fails or stalls (never cuts off normal speech)
    advanceTimerRef.current = setTimeout(() => {
      audioService.stop();
      advanceSafely();
    }, 7500);
  };

  const screenTitle =
    language === 'gu'
      ? 'ચેલેન્જ ટેસ્ટ'
      : language === 'hi'
      ? 'चैलेंज टेस्ट'
      : 'Challenge Quiz';

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="challengeBgGrad" />
      <Header title={screenTitle} showBack={true} backHref="/home" />

      {/* Confetti celebration when test is completed */}
      <ConfettiCelebration visible={justCompletedSession} language={language} speakPraise={false} />

      <ScrollView
        scrollEnabled={showCompletedScreen}
        style={!showCompletedScreen ? webStyle({ overflowY: 'hidden' }) : undefined}
        contentContainerStyle={[styles.container, !showCompletedScreen && styles.containerQuiz]}
        showsVerticalScrollIndicator={false}
      >
        {!showCompletedScreen ? (
          /* ========================================================= */
          /* QUIZ IN PROGRESS - 3D CLAY AESTHETIC MATCHING HOMEPAGE     */
          /* ========================================================= */
          <View style={styles.contentWrap}>
            {/* 1. Hero Challenge Dashboard Banner */}
            <View style={styles.heroBanner}>
              <View style={styles.heroTopRow}>
                <View style={styles.heroTitleGroup}>
                  <AppIcon name="fire" size={26} />
                  <View style={{ flexShrink: 1 }}>
                    <Text style={styles.heroTitle}>
                      {language === 'gu'
                        ? 'આજનો પડકાર'
                        : language === 'hi'
                        ? 'आज की चुनौती'
                        : "Today's Quest"}
                    </Text>
                    <Text style={styles.heroSubtitle}>
                      {language === 'gu'
                        ? '૫ માંથી ૫ લાવો અને ગોલ્ડ સર્ટિફિકેટ જીતો!'
                        : language === 'hi'
                        ? '५ में से ५ लाएं और गोल्ड सर्टिफिकेट जीतें!'
                        : 'Answer 5 questions to win your Gold Medal!'}
                    </Text>
                  </View>
                </View>

                {/* Live Coins Reward Badge */}
                <View style={styles.rewardBadge}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <GoldCoinIcon size={18} />
                    <Text style={styles.rewardBadgeText}>+30</Text>
                  </View>
                </View>
              </View>

              {/* 2. Step Progress Indicators (5 Segments) */}
              <View style={styles.progressRow}>
                {Array.from({ length: totalQuestions }).map((_, idx) => {
                  const isDone = idx < currentQIndex;
                  const isCurrent = idx === currentQIndex;
                  return (
                    <View
                      key={`step-${idx}`}
                      style={[
                        styles.progressStep,
                        isDone && styles.progressStepDone,
                        isCurrent && styles.progressStepCurrent,
                      ]}
                    >
                      <Text
                        style={[
                          styles.progressStepText,
                          isDone && styles.progressStepTextDone,
                          isCurrent && styles.progressStepTextCurrent,
                        ]}
                      >
                        {isDone ? '✓' : formatNumberDigits(idx + 1, language)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* 3. Main Question Card */}
            <View style={styles.questionCard}>
              <View style={styles.questionHeader}>
                <View style={styles.subjectPill}>
                  <Text style={styles.subjectPillText}>
                    {language === 'gu' ? q.subjectGu : language === 'hi' ? q.subjectHi : q.subjectEn}
                  </Text>
                </View>

                <View style={styles.scoreCounterPill}>
                  <Text style={styles.scoreCounterText}>
                    {formatNumberDigits(score, language)} / {formatNumberDigits(totalQuestions, language)}
                  </Text>
                </View>
              </View>

              {/* Question Prompt & Large Audio Button */}
              <View style={styles.qPromptRow}>
                <Text style={styles.qPromptText}>
                  {language === 'gu' ? q.promptGu : language === 'hi' ? q.promptHi : q.promptEn}
                </Text>

                <TouchableOpacity hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  style={[styles.speakerBtn, shadows.card]}
                  onPress={() => {
                    soundEffects.playBubblePop();
                    audioService.stop();
                    const promptToSpeak =
                      language === 'hi' ? q.promptHi : language === 'en' ? q.promptEn : q.promptGu;
                    speak(promptToSpeak, language);
                  }}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={accessibilityText(language, "Listen again")}
                >
                  <AppIcon name="speaker" size={20} />
                </TouchableOpacity>
              </View>

              {language !== 'en' && <Text style={styles.qPromptEnSubtitle}>{q.promptEnSubtitle ?? q.promptEn}</Text>}

              {/* 4. 3D Clay Options */}
              <View style={styles.optionsCol}>
                {currentOptions.map((opt, idx) => {
                  const isSelected = selectedOption === opt;
                  const isCorrectOpt = opt === currentCorrectAnswer;
                  const toneKey = OPTION_TONES[idx % OPTION_TONES.length];
                  const tone = kidTones[toneKey];
                  const clay = ANSWER_TONES[idx % ANSWER_TONES.length];

                  let optCardStyle: StyleProp<ViewStyle> = styles.optClayDefault;
                  let optTextStyle: StyleProp<TextStyle> = styles.optTextDefault;
                  let statusBadge = null;

                  if (isAnswered) {
                    if (isSelected) {
                      if (isCorrectOpt) {
                        optCardStyle = styles.optClayCorrect;
                        optTextStyle = styles.optTextCorrect;
                        statusBadge = <Glyph name="check" size={21} color={clayTones.green.d} strokeWidth={3.4} />;
                      } else {
                        optCardStyle = styles.optClayWrong;
                        optTextStyle = styles.optTextWrong;
                        statusBadge = <Glyph name="close" size={21} color={clayTones.coral.d} strokeWidth={3.4} />;
                      }
                    } else if (isCorrectOpt) {
                      // Reveal correct answer in gentle green
                      optCardStyle = styles.optClayReveal;
                      optTextStyle = styles.optTextReveal;
                      statusBadge = <Glyph name="check" size={21} color={clayTones.green.d} strokeWidth={3.4} />;
                    }
                  }

                  return (
                    <TouchableOpacity
                      key={`opt-${idx}`}
                      style={[styles.optClayBtn, optCardStyle, optCardStyle === styles.optClayDefault && { borderBottomColor: clay.hi }]}
                      onPress={() => handleSelectOption(opt)}
                      activeOpacity={0.8}
                      disabled={isAnswered}
                    >
                      {/* Left Badge: A, B, C, D in colored bubble */}
                      <View style={[styles.optLetterBubble, { backgroundColor: clay.c, borderTopColor: clay.hi, borderBottomColor: clay.d }]}>
                        <Text style={[styles.optLetterText, { color: '#FFFFFF', textShadowColor: clay.d, textShadowOffset: { width: 0, height: 1.5 }, textShadowRadius: 1 }]}>
                          {OPTION_LETTERS[idx]}
                        </Text>
                      </View>

                      {/* Option Text */}
                      <EmojiArt
                        emoji={
                          splitEmojiLabel(opt).emoji ??
                          splitEmojiLabel(currentOptionEntries[idx]?.enFallback ?? '').emoji
                        }
                        size={30}
                      />
                      <Text style={[styles.optLabelText, optTextStyle]} numberOfLines={2}>
                        {splitEmojiLabel(opt).label}
                      </Text>

                      {/* Right Status Indicator */}
                      <View style={styles.optStatusBox}>{statusBadge}</View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* 5. Live Answer Feedback Banner */}
              {feedback && (
                <View
                  style={[
                    styles.feedbackPill,
                    feedback.isCorrect ? styles.feedbackPillCorrect : styles.feedbackPillWrong,
                    shadows.soft,
                  ]}
                >
                  <Text
                    style={[
                      styles.feedbackPillText,
                      feedback.isCorrect ? styles.feedbackTextCorrect : styles.feedbackTextWrong,
                    ]}
                  >
                    {feedback.text}
                  </Text>
                </View>
              )}
            </View>
          </View>
        ) : (
          /* ========================================================= */
          /* CERTIFICATE VIEW - LUXURY GOLDEN HONORS AWARD             */
          /* ========================================================= */
          <View style={styles.contentWrap}>
            {/* Top Celebration Banner */}
            <View style={styles.completionHeader}>
              <View style={{ marginBottom: 4 }}><Art.TrophyArt size={70} /></View>
              <Text style={styles.completionHeading}>
                {!justCompletedSession
                  ? language === 'gu'
                    ? 'આજનો દૈનિક ક્વિઝ પૂર્ણ! કાલે ફરી રમજો!'
                    : language === 'hi'
                    ? 'आज की दैनिक क्विज़ पूरी! कल फिर खेलें!'
                    : "Today's Challenge Complete! See you tomorrow!"
                  : displayScore >= 4
                    ? language === 'gu'
                      ? 'શાનદાર! ઉત્કૃષ્ટ પ્રદર્શન!'
                      : language === 'hi'
                      ? 'शानदार! उत्कृष्ट प्रदर्शन!'
                      : 'Outstanding! Excellent Job!'
                    : language === 'gu'
                      ? 'ખૂબ સરસ પ્રયાસ! શાબાશ!'
                      : language === 'hi'
                        ? 'बहुत बढ़िया प्रयास! शाबाश!'
                        : 'Great Effort! Well Done!'}
              </Text>
              <View style={styles.completionBadgeRow}>
                <View style={styles.completionBadgeItem}>
                  <Text style={styles.completionBadgeVal}>
                    {formatNumberDigits(displayScore, language)} / {formatNumberDigits(displayTotal, language)}
                  </Text>
                  <Text style={styles.completionBadgeLbl}>
                    {language === 'gu' ? 'સાચા જવાબો' : language === 'hi' ? 'सही जवाब' : 'Correct'}
                  </Text>
                </View>
                <View style={styles.completionBadgeItem}>
                  <Text style={styles.completionBadgeVal}>
                    {justCompletedSession ? '🪙 +30' : '✅ ' + formatMathExpression(countdown, language)}
                  </Text>
                  <Text style={styles.completionBadgeLbl}>
                    {justCompletedSession
                      ? language === 'gu'
                        ? 'સિક્કા મળ્યા'
                        : language === 'hi'
                        ? 'सिक्के मिले'
                        : 'Coins Earned'
                      : language === 'gu'
                        ? 'નવો ક્વિઝ કાલે'
                        : language === 'hi'
                        ? 'अगली क्विज़'
                        : 'Next Quiz'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Child Name Edit Row */}
            <View style={[claySurface('white', 1), styles.nameEditCard]}>
              <Text style={styles.nameEditLabel}>
                {language === 'gu' ? 'પ્રમાણપત્ર પર નામ:' : language === 'hi' ? 'प्रमाणपत्र पर नाम:' : 'Certificate Name:'}
              </Text>
              {isEditingName ? (
                <View style={styles.nameInputRow}>
                  <TextInput
                    style={styles.nameTextInput}
                    value={childName}
                    onChangeText={(txt) => {
                      hasCustomNameRef.current = true;
                      setChildName(txt);
                    }}
                    autoFocus
                    placeholder={language === 'gu' ? 'નામ લખો' : language === 'hi' ? 'नाम लिखें' : 'Enter name'}
                  />
                  <TouchableOpacity
                    style={styles.nameDoneBtn}
                    onPress={() => setIsEditingName(false)}
                    activeOpacity={0.8}
                  >
                    <Glyph name="check" size={18} color={'#FFFFFF'} strokeWidth={3} />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.nameDisplayRow}
                  onPress={() => setIsEditingName(true)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.nameDisplayText}>{childName}</Text>
                  <Art.PencilArt size={21} />
                </TouchableOpacity>
              )}
            </View>

            {/* Golden Luxury Certificate Card */}
            <View style={styles.certCard}>
              <View style={styles.certInnerBorder}>
                <View style={{ marginBottom: 4 }}><Art.MedalArt size={62} /></View>

                <Text style={styles.certAcademyName}>
                  {language === 'gu'
                    ? 'ક્લેવો કિડ્સ લર્નિંગ એકેડેમી'
                    : language === 'hi'
                    ? 'क्लेवो किड्स लर्निंग एकेडमी'
                    : 'CLEVO KIDS LEARNING ACADEMY'}
                </Text>

                <Text style={styles.certMainTitle}>
                  {language === 'gu'
                    ? 'પ્રશંસાપત્ર • CERTIFICATE OF MERIT'
                    : language === 'hi'
                    ? 'प्रशंसापत्र • CERTIFICATE OF MERIT'
                    : 'CERTIFICATE OF MERIT'}
                </Text>

                <View style={styles.certGoldLine} />

                <Text style={styles.certPresentedTo}>
                  {language === 'gu'
                    ? 'આ પ્રમાણપત્ર ગર્વ અને સન્માન સાથે એનાયત કરવામાં આવે છે:'
                    : language === 'hi'
                    ? 'यह प्रमाणपत्र गर्व और सम्मान के साथ प्रदान किया जाता है:'
                    : 'This certificate is proudly awarded to:'}
                </Text>

                <Text style={styles.certStudentName}>{childName}</Text>

                <Text style={styles.certDescription}>
                  {language === 'gu'
                    ? `જેમણે દૈનિક ક્વિઝ ચેલેન્જમાં ${formatNumberDigits(displayTotal, language)} માંથી ${formatNumberDigits(displayScore, language)} ગુણ મેળવીને તેમની બુદ્ધિ, મહેનત અને જ્ઞાનનું શ્રેષ્ઠ પ્રદર્શન કર્યું છે.`
                    : language === 'hi'
                    ? `जिन्होंने दैनिक क्विज चुनौती में ${formatNumberDigits(displayTotal, language)} में से ${formatNumberDigits(displayScore, language)} अंक प्राप्त कर अपनी बुद्धि, मेहनत और ज्ञान का उत्कृष्ट प्रदर्शन किया है।`
                    : `For achieving ${displayScore} out of ${displayTotal} in the Daily Challenge Quiz, demonstrating outstanding effort, intelligence, and learning excellence.`}
                </Text>

                {/* Star Badges */}
                <View style={styles.certStarsRow}>
                  {Array.from({ length: Math.max(1, displayScore) }).map((_, idx) => (
                    <Text key={`star-${idx}`} style={styles.certStarEmoji}>
                      ⭐
                    </Text>
                  ))}
                </View>

                {/* Certificate Footer */}
                <View style={styles.certFooterRow}>
                  <View style={styles.certFooterCol}>
                    <Text style={styles.certFooterVal}>
                      {formatMathExpression(
                        new Date().toLocaleDateString(
                          language === 'gu' ? 'gu-IN' : language === 'hi' ? 'hi-IN' : 'en-US'
                        ),
                        language
                      )}
                    </Text>
                    <Text style={styles.certFooterLbl}>
                      {language === 'gu' ? 'તારીખ' : language === 'hi' ? 'दिनांक' : 'Date'}
                    </Text>
                  </View>

                  <View style={styles.certFooterCol}>
                    <Text style={styles.certFooterVal}>
                      {language === 'gu'
                        ? '🎖️ ક્લેવો કિડ્સ પ્રમાણિત'
                        : language === 'hi'
                        ? '🎖️ क्लेवो किड्स प्रमाणित'
                        : '🎖️ Clevo Kids Certified'}
                    </Text>
                    <Text style={styles.certFooterLbl}>
                      {language === 'gu' ? 'સિદ્ધિ' : language === 'hi' ? 'उपलब्धि' : 'Honor'}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Action Buttons: Daily Challenge runs once per day; navigate to Games or Home next */}
            <View style={styles.certActionsRow}>
              <ClayButton
                tone="mint"
                size="lg"
                title={
                  language === 'gu'
                    ? 'રમતો રમો'
                    : language === 'hi'
                    ? 'खेल खेलें'
                    : 'Play Games'
                }
                onPress={() => router.replace('/games')}
                style={styles.actionBtn}
              />
              <ClayButton
                tone="sun"
                size="lg"
                title={`${language === 'gu' ? 'હોમ પેજ' : language === 'hi' ? 'होम पेज' : 'Home'}`}
                onPress={() => router.replace('/home')}
                style={styles.actionBtn}
              />
            </View>
          </View>
        )}
        {showCompletedScreen ? <View style={{ height: 90 }} /> : null}
      </ScrollView>
      <BottomNav activeTab="challenges" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    padding: spacing.md,
    paddingBottom: spacing.xxxl * 2,
    alignItems: 'center',
  },
  containerQuiz: {
    paddingTop: 8,
    paddingHorizontal: 12,
    paddingBottom: 80,
  },
  contentWrap: {
    width: '100%',
    maxWidth: 720,
    alignItems: 'center',
  },

  // 1. Hero Challenge Banner
  heroBanner: {
    width: '100%',
    borderRadius: 28,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 10,
    backgroundColor: '#FFB547',
    borderTopWidth: 2,
    borderTopColor: '#FFCE85',
    borderBottomWidth: 8,
    borderBottomColor: '#D98318',
    shadowColor: '#32235A',
    shadowOffset: { width: 3, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 5,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  heroTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 8,
  },
  heroFlameIcon: {
    fontSize: 24,
  },
  heroTitle: {
    fontSize: 18,
    lineHeight: 25,
    fontWeight: '900',
    color: '#FFFFFF',
    textShadowColor: '#D98318',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 1,
  },
  heroSubtitle: {
    marginTop: 1,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '800',
    color: '#6B3300',
  },
  rewardBadge: {
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginLeft: 8,
    backgroundColor: '#FFD84A',
    borderTopWidth: 2,
    borderTopColor: '#FFE88A',
    borderBottomWidth: 4,
    borderBottomColor: '#D9A000',
  },
  rewardBadgeText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#6B3300',
  },

  // Stepper Progress Indicators
  progressRow: {
    flexDirection: 'row',
    gap: 6,
    width: '100%',
    marginTop: 2,
  },
  progressStep: {
    flex: 1,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 5,
    borderBottomColor: '#E8C08A',
  },
  progressStepDone: {
    backgroundColor: '#7FD86C',
    borderColor: '#A5E496',
    borderBottomColor: '#46A835',
  },
  progressStepCurrent: {
    backgroundColor: '#FFD84A',
    borderColor: '#FFE88A',
    borderBottomColor: '#D9A000',
    transform: [{ scale: 1.08 }],
  },
  progressStepText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#D98318',
  },
  progressStepTextDone: {
    color: '#1F5A14',
  },
  progressStepTextCurrent: {
    color: '#6B3300',
  },

  // 2. Question Card
  questionCard: {
    width: '100%',
    borderRadius: 28,
    padding: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 8,
    borderBottomColor: '#E6DCF2',
    shadowColor: '#32235A',
    shadowOffset: { width: 3, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 5,
  },
  questionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  subjectPill: {
    borderWidth: 1.5,
    borderRadius: radii.full,
    paddingHorizontal: 12,
    paddingVertical: 4,
    backgroundColor: '#5CC6FF',
    borderColor: '#8ED7FF',
    borderBottomWidth: 3,
    borderBottomColor: '#2D93D6',
  },
  subjectPillText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  scoreCounterPill: {
    backgroundColor: '#FFF3C6',
    borderRadius: radii.full,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderBottomWidth: 3,
    borderBottomColor: '#F5DCA8',
  },
  scoreCounterText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#6B3B00',
  },

  qPromptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 2,
  },
  qPromptText: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '900',
    color: '#2B2757',
    flex: 1,
  },
  speakerBtn: {
    width: 40,
    height: 40,
    borderWidth: 2,
    borderColor: '#E2D8F7',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: '#FF7563',
    borderTopWidth: 2,
    borderTopColor: '#FF9F91',
    borderBottomWidth: 4,
    borderBottomColor: '#CF4232',
  },
  qPromptEnSubtitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#5F5A8E',
    marginBottom: 8,
    marginTop: 1,
  },

  // 3. Options
  optionsCol: {
    gap: 10,
    width: '100%',
  },
  optClayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 60,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 24,
    borderWidth: 2,
    borderBottomWidth: 6,
    shadowColor: '#32235A',
    shadowOffset: { width: 1, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  optClayDefault: {
    backgroundColor: '#FBF8FF',
    borderColor: '#FFFFFF',
    borderBottomColor: '#E6DCF2',
  },
  optClayCorrect: {
    backgroundColor: '#E3F7DE',
    borderColor: '#7FD86C',
    borderBottomColor: '#46A835',
  },
  optClayWrong: {
    backgroundColor: '#FFE0DA',
    borderColor: '#FF7563',
    borderBottomColor: '#CF4232',
  },
  optClayReveal: {
    backgroundColor: '#F1FBEE',
    borderColor: '#A5E496',
    borderBottomColor: '#7FD86C',
    borderStyle: 'dashed',
  },
  optLetterBubble: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderTopWidth: 2,
    borderBottomWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  optLetterText: {
    fontSize: 17,
    fontWeight: '900',
  },
  optLabelText: {
    flex: 1,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '900',
  },
  optTextDefault: {
    color: '#2B2757',
  },
  optTextCorrect: {
    color: '#1F5A14',
  },
  optTextWrong: {
    color: '#A0281A',
  },
  optTextReveal: {
    color: '#1F5A14',
  },
  optStatusBox: {
    width: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optStatusIcon: {
    fontSize: 20,
  },

  // Feedback Banner
  feedbackPill: {
    marginTop: 8,
    paddingVertical: 7,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 5,
  },
  feedbackPillCorrect: {
    borderColor: '#FFFFFF',
    backgroundColor: '#A5E496',
    borderBottomColor: '#46A835',
  },
  feedbackPillWrong: {
    borderColor: '#FFFFFF',
    backgroundColor: '#FFDE80',
    borderBottomColor: '#D49F00',
  },
  feedbackPillText: {
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '900',
  },
  feedbackTextCorrect: {
    color: '#1F5A14',
  },
  feedbackTextWrong: {
    color: '#6B3B00',
  },

  // Certificate Screen
  completionHeader: {
    width: '100%',
    borderRadius: 30,
    padding: spacing.lg,
    alignItems: 'center',
    marginBottom: spacing.md,
    backgroundColor: '#FFDE80',
    borderWidth: 2,
    borderColor: '#FFE88A',
    borderBottomWidth: 9,
    borderBottomColor: '#D9A000',
    shadowColor: '#32235A',
    shadowOffset: { width: 3, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 5,
  },
  trophyIcon: {
    fontSize: 54,
    marginBottom: 4,
  },
  completionHeading: {
    textAlign: 'center',
    marginBottom: 10,
    fontSize: 22,
    lineHeight: 30,
    fontWeight: '900',
    color: '#6B3300',
  },
  completionBadgeRow: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completionBadgeItem: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: radii.full,
    borderBottomWidth: 4,
    borderBottomColor: '#F5DCA8',
  },
  completionBadgeVal: {
    fontSize: 17,
    fontWeight: '900',
    color: '#D98318',
  },
  completionBadgeLbl: {
    fontSize: 15,
    fontWeight: '800',
    color: '#6B3300',
  },

  nameEditCard: {
    width: '100%',
    borderRadius: 26,
    padding: spacing.md,
    marginBottom: spacing.md,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 6,
    borderBottomColor: '#E6DCF2',
  },
  nameEditLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#5F5A8E',
    marginBottom: 4,
  },
  nameDisplayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#F4F0FF',
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 4,
    borderBottomColor: '#DCD2F7',
  },
  nameDisplayText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2B2757',
  },
  nameEditIcon: {
    fontSize: 16,
  },
  nameInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  nameTextInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    fontSize: 17,
    fontWeight: '800',
    color: '#2B2757',
    borderWidth: 2.5,
    borderColor: '#5CC6FF',
  },
  nameDoneBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#46A835',
    borderBottomWidth: 4,
    borderBottomColor: '#2F7F22',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameDoneBtnText: {
    fontSize: 18,
    color: '#FFFFFF',
    fontWeight: '800',
  },

  // Gold Luxury Certificate
  certCard: {
    width: '100%',
    padding: 8,
    marginBottom: spacing.lg,
    backgroundColor: '#FFFBEA',
    borderRadius: 28,
    borderWidth: 4,
    borderColor: '#FFCF45',
    borderBottomWidth: 10,
    borderBottomColor: '#D49F00',
    shadowColor: '#32235A',
    shadowOffset: { width: 3, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 5,
  },
  certInnerBorder: {
    padding: spacing.lg,
    alignItems: 'center',
    borderWidth: 2.5,
    borderStyle: 'dashed',
    borderColor: '#F5C236',
    borderRadius: 20,
  },
  certRibbonSeal: {
    fontSize: 48,
    marginBottom: 4,
  },
  certAcademyName: {
    letterSpacing: 0.5,
    fontSize: 15,
    fontWeight: '900',
    color: '#D98318',
  },
  certMainTitle: {
    marginVertical: 4,
    textAlign: 'center',
    fontSize: 21,
    lineHeight: 29,
    fontWeight: '900',
    color: '#6B3300',
  },
  certGoldLine: {
    width: 140,
    height: 2.5,
    marginVertical: 10,
    backgroundColor: '#FFCF45',
    borderRadius: radii.full,
  },
  certPresentedTo: {
    fontSize: 15,
    fontWeight: '800',
    color: '#6B3B00',
  },
  certStudentName: {
    marginVertical: 6,
    textAlign: 'center',
    fontSize: 28,
    fontWeight: '900',
    color: '#2B2757',
  },
  certDescription: {
    fontSize: 15,
    fontWeight: '800',
    color: '#5F5A8E',
    textAlign: 'center',
    lineHeight: 20,
    marginVertical: 6,
  },
  certStarsRow: {
    flexDirection: 'row',
    gap: 6,
    marginVertical: 10,
  },
  certStarEmoji: {
    fontSize: 26,
  },
  certFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    paddingTop: 10,
    marginTop: 8,
    borderTopWidth: 2,
    borderTopColor: '#FFDE80',
  },
  certFooterCol: {
    alignItems: 'center',
  },
  certFooterVal: {
    fontSize: 15,
    fontWeight: '900',
    color: '#6B3300',
  },
  certFooterLbl: {
    marginTop: 2,
    fontSize: 13,
    fontWeight: '800',
    color: '#D98318',
  },

  certActionsRow: {
    width: '100%',
    gap: 12,
  },
  actionBtn: {
    width: '100%',
  },
});
