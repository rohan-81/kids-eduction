import React, { useEffect, useState, useCallback, useRef, useId, type ComponentRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Image,
  Platform,
  Animated,
  Easing,
  useWindowDimensions,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../../src/theme/colors';
import { spacing, radii, shadows } from '../../src/theme/spacing';
import { useApp } from '../../src/context/AppContext';
import { accessibilityText } from '../../src/localization/accessibility';
import { AudioSpeakerButton } from '../../src/components/AudioSpeakerButton';
import { LessonActionSection } from '../../src/components/LessonActionSection';
import { AppIcon } from '../../src/components/AppIcon';
import { TracingCanvas } from '../../src/components/TracingCanvas';
import { PastelButton } from '../../src/components/PastelButton';
import { getLessonsByCategory, getLessonCardUpdate, getLessonDisplayLabels } from '../../src/data/lessons';
import { AgeGroup, AppLanguage, LessonItem } from '../../src/types';
import { GAME_3D_ART, getLessonImageSource, ICONS_3D } from '../../src/utils/imageHelper';
import { Remote3DImage } from '../../src/components/common/Remote3DImage';
import { renderGKCardVisual } from '../../src/components/GKCardVisuals';
import { renderMathCardVisual, getMissingNumberPuzzleOptions } from '../../src/components/MathCardVisuals';
import { renderLesson3DVisual } from '../../src/components/Lesson3DVisuals';
import { soundEffects } from '../../src/services/soundEffects';
import { audioService } from '../../src/services/audioService';
import { apiService, findBundledLesson, mergeLesson } from '../../src/services/apiService';
import { filterLessonSiblings, getMathOperationKey } from '../../src/utils/lessonNavigation';
import { recordDailyMissionEvent } from '../../src/utils/dailyMissionTracker';
import { getTodayDateKey } from '../../src/services/storageService';
import { getScopedStorageKey } from '../../src/utils/dailyLocks';
import { ClayButton, ImageFrame } from '../../src/components/clay';
import { ProgressBar } from '../../src/components/cloud/IndigoBanner';
import { GradientFill } from '../../src/components/cloud/primitives';
import { useReduceMotion } from '../../src/hooks/useReduceMotion';
import { KidModal, Glyph, TargetIcon } from '../../src/components/fun';
import { ConfettiCelebration } from '../../src/components/common/ConfettiCelebration';
import { AppGlobalBackground } from '../../src/components/common/AppGlobalBackground';
import { GoldCoinIcon } from '../../src/components/common/GoldCoinIcon';
import {
  toGujDigits,
  toHiDigits,
  formatNumberDigits,
  formatMathExpression,
  HINDI_NUMBERS,
  GUJARATI_NUMBERS,
  ENGLISH_NUMBERS,
  HINDI_TABLE_RECITATION,
  GUJARATI_TABLE_RECITATION,
} from '../../src/utils/languageData';
import { getAnimalSoundInfo } from '../../src/utils/phonicsData';
import {
  filterLessonsForClass,
  getLessonAgeAdaptation,
  getLessonSpeechPayload,
} from '../../src/utils/ageDetailHelper';
import { webStyle } from '../../src/utils/webStyle';
import { Text as CloudBaseText, StyleSheet as CloudSheet, type TextProps as CloudTextBaseProps } from 'react-native';
import { scriptOf as cloudScriptOf } from '../../src/components/cloud/CloudText';
import { cloudFont, cloudColors, cloudGradients, cloudShadow, cloudTints, type CloudWeight } from '../../src/theme/cloudTheme';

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

/** Shown while a letter's 3D picture is unavailable. Only words with a truly matching emoji are listed. */
const LETTER_EMOJI_FALLBACK: Record<string, string> = {
  'gu-swar-13': '🙏',
  'gu-vyan-jha': '👗',
  'gu-vyan-ta': '🍅',
  'gu-vyan-ana': '🐍',
  'gu-vyan-ta2': '🗡️',
  'gu-vyan-tha2': '🪵',
  'gu-vyan-dha2': '🚩',
  'gu-vyan-pha': '🍎',
  'gu-vyan-ma': '🌶️',
  'gu-vyan-ya': '🔥',
  'gu-vyan-shha': '⬡',
  'hi-swar-oo': '🧶',
  'hi-swar-e': '🦶',
  'hi-swar-au': '👩',
  'hi-swar-ah': '🙏',
  'hi-vyan-ga': '🪴',
  'hi-vyan-cha': '🥄',
  'hi-vyan-ta': '🍅',
  'hi-vyan-na1': '🏹',
  'hi-vyan-dha2': '🏹',
  'hi-vyan-pha': '🍎',
  'hi-vyan-ya': '🔥',
  'hi-vyan-sha2': '⬡',
  'hi-vyan-tra': '🔱',
  'hi-vyan-shra': '👷',
};

const COUNT_ART = require('../../assets/images/daily/lesson-mango.webp');

/** Coins awarded for a lesson result (shared by the reward and the popup so they can't drift). */
const coinsForStars = (stars: number) => (stars >= 3 ? 15 : stars === 2 ? 10 : 5);

/** Giant star bubble: springs in one after another and glows gold when earned. */
const CelebrationStar: React.FC<{ index: number; earned: boolean }> = ({ index, earned }) => {
  const pop = React.useRef(new Animated.Value(0)).current;
  const glow = React.useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, delay: 180 + index * 220, friction: 4, tension: 110, useNativeDriver: Platform.OS !== 'web' }).start();
    if (!earned) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 700, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(glow, { toValue: 0, duration: 700, useNativeDriver: Platform.OS !== 'web' }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [index, earned, pop, glow]);
  const scale = Animated.multiply(
    pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }),
    glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] })
  );
  const big = index === 2;
  return (
    <Animated.View
      style={[
        styles.celebrateStar,
        big && styles.celebrateStarBig,
        earned ? styles.celebrateStarEarned : styles.celebrateStarEmpty,
        { opacity: pop, transform: [{ scale }, { translateY: big ? -10 : 0 }] },
      ]}
    >
      <CText style={[styles.celebrateStarGlyph, big && { fontSize: 46 }, !earned && { opacity: 0.25 }]}>⭐</CText>
    </Animated.View>
  );
};

/** Bouncing coin counter that counts up to the real reward. */
const CoinCounter: React.FC<{ amount: number; active: boolean; language: string }> = ({ amount, active, language }) => {
  const [shown, setShown] = useState(0);
  const bounce = React.useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!active) {
      setShown(0);
      return;
    }
    let n = 0;
    const id = setInterval(() => {
      n += 1;
      setShown(n);
      if (n >= amount) {
        clearInterval(id);
        bounce.setValue(1.3);
        Animated.spring(bounce, { toValue: 1, friction: 3, tension: 160, useNativeDriver: Platform.OS !== 'web' }).start();
      }
    }, 45);
    return () => clearInterval(id);
  }, [active, amount, bounce]);
  const digits = language === 'gu' ? toGujDigits(shown) : language === 'hi' ? toHiDigits(shown) : String(shown);
  return (
    <Animated.View style={[styles.celebrateCoins, { transform: [{ scale: bounce }] }]}>
      <GoldCoinIcon size={24} />
      <CText style={styles.celebrateCoinsText}>+{digits}</CText>
    </Animated.View>
  );
};

/**
 * Big hero letter on a white glow; it pops in whenever it changes (static with Reduce Motion).
 */
const ClayLetterHero: React.FC<{ symbol: string; fontSize: number; lineHeight: number }> = ({ symbol, fontSize, lineHeight }) => {
  const reduceMotion = useReduceMotion();
  const pop = useRef(new Animated.Value(0)).current;
  const native = Platform.OS !== 'web';

  useEffect(() => {
    pop.setValue(reduceMotion ? 1 : 0);
    if (!reduceMotion) {
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 120, useNativeDriver: native }).start();
    }
  }, [symbol, pop, reduceMotion, native]);

  const scale = pop.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.55, 1.08, 1] });
  const glowSize = Math.round(fontSize * 1.6);

  return (
    <View style={styles.heroLetterCol}>
      <SoftGlow size={glowSize} color={LETTER_GLOW} style={{ top: (lineHeight - glowSize) / 2 }} />
      <Animated.View style={{ opacity: pop, transform: [{ scale }] }}>
        <ClayText3D depth={Math.max(5, Math.round(fontSize / 18))} style={[styles.hugeSymbol, { fontSize, lineHeight }]}>
          {symbol}
        </ClayText3D>
      </Animated.View>
    </View>
  );
};

/** Soft radial halo (single SVG circle, no blur) placed behind hero art. */
/** White halo that lifts the hero glyph off the glass card. */
const LETTER_GLOW = '#FFFFFF';

const SoftGlow: React.FC<{ size: number; color: string; style?: object }> = ({ size, color, style }) => {
  const id = `glow_${useId().replace(/[^a-zA-Z0-9_]/g, '')}`;
  return (
    <View pointerEvents="none" style={[styles.softGlow, { width: size, height: size, marginLeft: -size / 2 }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={0.95} />
            <Stop offset="0.6" stopColor={color} stopOpacity={0.55} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
};

/**
 * Cloud Glass hero glyph: solid navy face with one soft lavender "depth" copy offset
 * down-right. The back copy is hidden from screen readers so the symbol is announced once.
 */
const ClayText3D: React.FC<{
  children: React.ReactNode;
  depth?: number;
  style?: StyleProp<TextStyle>;
}> = ({ children, depth = 6, style }) => {
  const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };
  return (
    <View>
      <CText
        {...hidden}
        style={[style, styles.clayTextBack, { color: '#D9D5F7', transform: [{ translateX: depth * 0.5 }, { translateY: depth * 0.8 }] }]}
      >
        {children}
      </CText>
      <CText style={[style, { color: cloudColors.navy }]}>
        {children}
      </CText>
    </View>
  );
};

export default function LessonDetailScreen() {
  const router = useRouter();
  const { id, dir, scope } = useLocalSearchParams<{ id: string; dir?: string; scope?: string }>();
  const { width, height: windowHeight } = useWindowDimensions();
  const isNarrow = width < 360;
  // Hero card fills roughly half the screen like the A2 mockup (visual only).
  const cardMinHeight = Math.round(Math.min(468, Math.max(270, windowHeight * 0.47)));
  const heroArtSize = Math.round(Math.min(190, Math.max(130, windowHeight * 0.2)));
  const { speak, completeLesson, claimLocalCoinReward, t, language, ageGroup } = useApp();
  const cardSlideX = useRef(
    new Animated.Value(dir === 'prev' ? -70 : dir === 'next' ? 70 : 0)
  ).current;

  useEffect(() => {
    if (dir === 'prev' || dir === 'next') {
      cardSlideX.setValue(dir === 'prev' ? -70 : 70);
      Animated.spring(cardSlideX, {
        toValue: 0,
        friction: 8,
        tension: 95,
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    } else {
      cardSlideX.setValue(0);
    }
  }, [id, dir, cardSlideX]);

  const [currentLesson, setCurrentLesson] = useState<LessonItem | null>(null);
  const [showTracing, setShowTracing] = useState(false);
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollToTracingPendingRef = useRef(false);
  const tracingSectionYRef = useRef<number | null>(null);

  const scrollToTracingPad = useCallback((y: number) => {
    const targetY = Math.max(0, y - 12);
    requestAnimationFrame(() => {
      scrollViewRef.current?.scrollTo({ y: targetY, animated: true });
    });
  }, []);

  useEffect(() => {
    scrollToTracingPendingRef.current = false;
    tracingSectionYRef.current = null;
  }, [id]);
  const [showCelebration, setShowCelebration] = useState(false);
  /** True when the lesson was completed by tracing (affects popup copy and what "Retry" does). */
  const [finishedViaTracing, setFinishedViaTracing] = useState(false);
  const [traceResult, setTraceResult] = useState<{ pct: number; stars: number } | null>(null);
  const [tracingKey, setTracingKey] = useState<number>(0);
  const [speechFeedback, setSpeechFeedback] = useState<{
    status: 'idle' | 'success';
    msg?: string;
  }>({ status: 'idle' });
  const [revealedStoryId, setRevealedStoryId] = useState<string | null>(null);
  const [missingSolved, setMissingSolved] = useState(false);
  const [wrongMissingChoice, setWrongMissingChoice] = useState<number | null>(null);

  // 'loading' while the backend lookup runs for an id that isn't bundled; 'missing' if unknown everywhere.
  const [lookupState, setLookupState] = useState<'ready' | 'loading' | 'missing'>('ready');
  // Category list for Prev/Next + progress bar: bundled first, replaced by the backend list.
  const [categoryLessons, setCategoryLessons] = useState<LessonItem[]>([]);

  const speakRef = useRef(speak);
  speakRef.current = speak;
  const ageGroupRef = useRef(ageGroup);
  ageGroupRef.current = ageGroup;
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const knowledgePauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishingRef = useRef(false);
  const rewardedLessonBonusRef = useRef<Set<string>>(new Set());
  const isFocusedRef = useRef<boolean>(true);
  const lessonEpochRef = useRef<number>(0);
  const animalPlaybackRef = useRef(0);

  const clearKnowledgePauseTimer = useCallback(() => {
    if (knowledgePauseTimerRef.current) {
      clearTimeout(knowledgePauseTimerRef.current);
      knowledgePauseTimerRef.current = null;
    }
  }, []);

  // Native audio/TTS already incurs ~150-340ms pipeline gap between utterances;
  // preloaded web audio starts near-instantly.
  const knowledgePauseMs = Platform.OS === 'web' ? 120 : 60;

  const speakLessonWithPause = useCallback(
    (item: LessonItem, activeLang: AppLanguage, activeAge: AgeGroup) => {
      clearKnowledgePauseTimer();
      const epoch = lessonEpochRef.current;
      const audio = getLessonSpeechPayload(item, activeLang, activeAge);
      if (audio.labelText && audio.knowledgeText) {
        const knowledgeText = audio.knowledgeText;
        // Start fetching/caching the knowledge audio immediately while the title plays
        audioService.preloadSpeech(knowledgeText, audio.lang);
        speakRef.current(audio.labelText, audio.lang, () => {
          if (!isFocusedRef.current || lessonEpochRef.current !== epoch) return;
          clearKnowledgePauseTimer();
          knowledgePauseTimerRef.current = setTimeout(() => {
            knowledgePauseTimerRef.current = null;
            if (!isFocusedRef.current || lessonEpochRef.current !== epoch) return;
            speakRef.current(knowledgeText, audio.lang);
          }, knowledgePauseMs);
        });
        return;
      }
      speakRef.current(audio.text, audio.lang);
    },
    [clearKnowledgePauseTimer, knowledgePauseMs]
  );

  // Silence all audio immediately when this screen loses focus or user navigates to another page
  useFocusEffect(
    useCallback(() => {
      isFocusedRef.current = true;
      return () => {
        isFocusedRef.current = false;
        lessonEpochRef.current += 1;
        if (feedbackTimerRef.current) {
          clearTimeout(feedbackTimerRef.current);
          feedbackTimerRef.current = null;
        }
        clearKnowledgePauseTimer();
        audioService.stop();
        soundEffects.stopAnimalSound();
      };
    }, [clearKnowledgePauseTimer])
  );

  useEffect(() => {
    if (!showCelebration) finishingRef.current = false;
  }, [showCelebration]);

  useEffect(() => {
    // Immediately stop any leftover audio from previous screen
    audioService.stop();
    soundEffects.stopAnimalSound();

    let cancelled = false;
    const lessonId = String(id || '');
    const bundled = findBundledLesson(lessonId);
    const playName = (item: LessonItem) => {
      speakLessonWithPause(item, language, ageGroupRef.current);
    };

    // 1) Instant render from the offline bundle (never substitute a different lesson).
    setCurrentLesson(bundled || null);
    setLookupState(bundled ? 'ready' : 'loading');
    setShowTracing(false);
    setFinishedViaTracing(false);
    setTraceResult(null);
    setMissingSolved(false);
    setRevealedStoryId(null);
    setWrongMissingChoice(null);

    // Auto-play name audio with instant response time
    if (bundled) {
      playName(bundled);
    }

    // 2) Backend is the source of truth: refresh with the live lesson.
    apiService.fetchLessonById(lessonId).then((fresh) => {
      if (cancelled) return;
      if (fresh) {
        setCurrentLesson(mergeLesson(bundled, fresh));
        setLookupState('ready');
        if (!bundled) playName(fresh);
      } else if (!bundled) {
        setLookupState('missing');
      }
    });

    return () => {
      cancelled = true;
      lessonEpochRef.current += 1;
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = null;
      }
      clearKnowledgePauseTimer();
      audioService.stop();
      soundEffects.stopAnimalSound();
    };
  }, [id, language, clearKnowledgePauseTimer, speakLessonWithPause]);

  const categoryId = currentLesson?.categoryId;
  useEffect(() => {
    if (!categoryId) return;
    let cancelled = false;
    // Same query the Lesson Explorer uses, so Prev/Next follow the list the child just saw.
    setCategoryLessons(
      filterLessonsForClass(getLessonsByCategory(categoryId), ageGroup, categoryId)
    );
    apiService.fetchLessons(language, ageGroup, categoryId).then((list) => {
      if (!cancelled && list.length > 0) setCategoryLessons(list);
    });
    return () => {
      cancelled = true;
    };
  }, [categoryId, language, ageGroup]);

  useEffect(() => {
    if (categoryLessons.length === 0 || !currentLesson) return;
    const idx = categoryLessons.findIndex((item) => item.id === currentLesson.id);
    const upcoming = idx >= 0 ? categoryLessons.slice(idx, idx + 3) : categoryLessons.slice(0, 3);
    for (const item of upcoming) {
      const audio = getLessonSpeechPayload(item, language, ageGroup);
      if (audio.labelText && audio.knowledgeText) {
        audioService.preloadSpeech(audio.labelText, audio.lang);
        audioService.preloadSpeech(audio.knowledgeText, audio.lang);
      } else if (audio.text) {
        audioService.preloadSpeech(audio.text, audio.lang);
      }
    }
  }, [categoryLessons, currentLesson, language, ageGroup]);

  if (!currentLesson) {
    return (
      <SafeAreaView style={styles.lookupContainer}>
        <AppGlobalBackground id="lessonLookupBg" />
        <Image source={lookupState === 'missing' ? GAME_3D_ART.findObject : ICONS_3D.book} resizeMode="contain" style={styles.lookupArt} />
        <CText style={styles.lookupText}>
          {lookupState === 'missing'
            ? language === 'gu'
              ? 'આ પાઠ મળ્યો નથી'
              : language === 'hi'
                ? 'यह पाठ नहीं मिला'
                : "We couldn't find this lesson"
            : language === 'gu'
              ? 'પાઠ લોડ થઈ રહ્યો છે...'
              : language === 'hi'
                ? 'पाठ लोड हो रहा है...'
                : 'Loading lesson...'}
        </CText>
        {lookupState === 'missing' && (
          <ClayButton
            tone="sky"
            size="lg"
            style={styles.lookupButton}
            icon={<Glyph name="back" size={20} color="#FFFFFF" strokeWidth={3} />}
            title={language === 'gu' ? 'પાઠ પર પાછા જાઓ' : language === 'hi' ? 'पाठों पर वापस जाएं' : 'Back to lessons'}
            onPress={() => router.replace('/lessons')}
          />
        )}
      </SafeAreaView>
    );
  }

  // Find index in scoped sibling list for Previous/Next matching ageGroup & active tab/sub-group
  const scopedLessons = filterLessonSiblings(categoryLessons, currentLesson, scope);
  const currentIndex = scopedLessons.findIndex((l) => l.id === currentLesson.id);
  const prevLesson = currentIndex > 0 ? scopedLessons[currentIndex - 1] : null;
  const nextLesson =
    currentIndex >= 0 && currentIndex < scopedLessons.length - 1
      ? scopedLessons[currentIndex + 1]
      : null;

  const handleSpeak = () => {
    if (!currentLesson) return;
    animalPlaybackRef.current++;
    soundEffects.stopAnimalSound();
    clearKnowledgePauseTimer();
    audioService.stop();
    soundEffects.playBubblePop();
    speakLessonWithPause(currentLesson, language, ageGroup);
  };

  const handlePlayRealAnimalVoice = async () => {
    if (!animalSoundInfo) return;
    const epoch = lessonEpochRef.current;
    const playback = ++animalPlaybackRef.current;
    const isCurrent = () => isFocusedRef.current
      && lessonEpochRef.current === epoch
      && animalPlaybackRef.current === playback;
    try {
      audioService.stop();
      soundEffects.playBubblePop();
      const onom =
        language === 'gu'
          ? animalSoundInfo.onomatopoeiaGu
          : language === 'hi'
            ? animalSoundInfo.onomatopoeiaHi
            : animalSoundInfo.onomatopoeiaEn;

      setSpeechFeedback({
        status: 'success',
        msg: `${animalSoundInfo.emoji} ${onom}`,
      });

      const played = await soundEffects.playAnimalSound(
        animalSoundInfo.soundKey,
        2800,
        currentLesson?.audioUrl || currentLesson?.lessonData?.audioUrl
      );

      if (!isCurrent()) return;

      // Robust fallback: if native audio playback is silenced or unavailable, speak onomatopoeia
      if (!played) {
        speak(onom, language);
      }

      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = setTimeout(() => {
        if (!isCurrent()) return;
        setSpeechFeedback((prev) => (prev.status === 'success' ? { status: 'idle', msg: '' } : prev));
      }, 2800);
    } catch {
      if (!isCurrent()) return;
      // Graceful fallback
      if (animalSoundInfo) {
        const onom =
          language === 'gu'
            ? animalSoundInfo.onomatopoeiaGu
            : language === 'hi'
              ? animalSoundInfo.onomatopoeiaHi
              : animalSoundInfo.onomatopoeiaEn;
        speak(onom, language);
      }
    }
  };

  const handleFinish = async (customResult?: { pct: number; stars: number }) => {
    if (finishingRef.current) return;
    animalPlaybackRef.current++;
    finishingRef.current = true;
    audioService.stop();
    soundEffects.stopAnimalSound();
    soundEffects.playTadaaa();

    const result = customResult || { pct: 100, stars: 3 };
    setTraceResult(result);

    setFinishedViaTracing(!!customResult);
    const bonusKey = currentLesson ? `${currentLesson.id}:${customResult ? 'trace' : 'lesson'}` : 'unknown';
    const lessonBonusScopeKey = getScopedStorageKey('@kidszone_lesson_bonus', getTodayDateKey());
    if (!rewardedLessonBonusRef.current.has(bonusKey)) {
      rewardedLessonBonusRef.current.add(bonusKey);
      await claimLocalCoinReward(lessonBonusScopeKey, bonusKey, coinsForStars(result.stars));
    }

    const praise =
      result.stars === 3
        ? language === 'gu'
          ? 'અદ્ભુત! તમને ૩ સ્ટાર મળ્યા!'
          : language === 'hi'
            ? 'शानदार! आपको ३ स्टार मिले!'
            : 'Superb! You got 3 stars!'
        : result.stars === 2
          ? language === 'gu'
            ? 'ખૂબ સરસ! તમને ૨ સ્ટાર મળ્યા!'
            : language === 'hi'
              ? 'बहुत बढ़िया! आपको २ स्टार मिले!'
              : 'Great job! You got 2 stars!'
          : language === 'gu'
            ? 'સરસ પ્રયાસ! તમને ૧ સ્ટાર મળ્યો!'
            : language === 'hi'
              ? 'अच्छा प्रयास! आपको १ स्टार मिला!'
              : 'Good effort! You got 1 star!';
    speak(praise, language);

    if (currentLesson) {
      // completeLesson already reports to the backend (signed-in parents only); a second,
      // uncaught syncLessonProgress call here double-counted plays on the server.
      await completeLesson(currentLesson.id).catch(() => undefined);
      if (customResult && result.stars > 0) {
        void recordDailyMissionEvent('tracing', getTodayDateKey());
      }
    }
    setShowCelebration(true);
  };

  const navigateToLesson = (targetId: string, direction: 'prev' | 'next') => {
    soundEffects.stopAnimalSound();
    router.replace({
      pathname: '/lessons/[id]',
      params: {
        id: targetId,
        dir: direction,
        ...(scope ? { scope } : {}),
      },
    });
  };

  const handleNext = async () => {
    if (nextLesson) {
      if (currentLesson) {
        // Pressing Next completes the current lesson before moving to the next sibling.
        await completeLesson(currentLesson.id).catch(() => undefined);
      }
      navigateToLesson(nextLesson.id, 'next');
    } else {
      await handleFinish();
    }
  };

  const goToNext = () => {
    audioService.stop();
    soundEffects.stopAnimalSound();
    if (nextLesson) {
      navigateToLesson(nextLesson.id, 'next');
    } else if (router.canGoBack()) {
      router.back();
    } else {
      // Deep link / web refresh on the last lesson: no history to pop
      router.replace(`/lessons?categoryId=${currentLesson.categoryId}`);
    }
  };

  let primaryWord = currentLesson.exampleWord;
  let secondaryTranslation = '';

  if (currentLesson.categoryId === 'ghadiya') {
    const parts = currentLesson.id.split('-');
    const tNum = parseInt(parts[1], 10) || 1;
    const rNum = parseInt(parts[2], 10) || 1;
    if (language === 'hi') {
      primaryWord = HINDI_TABLE_RECITATION[tNum]?.[rNum]?.text || currentLesson.title;
      secondaryTranslation = `${toHiDigits(tNum)} × ${toHiDigits(rNum)} = ${toHiDigits(tNum * rNum)}`;
    } else if (language === 'gu') {
      primaryWord = GUJARATI_TABLE_RECITATION[tNum]?.[rNum]?.text || currentLesson.title;
      secondaryTranslation = `${toGujDigits(tNum)} × ${toGujDigits(rNum)} = ${toGujDigits(tNum * rNum)}`;
    } else {
      primaryWord = `${tNum} times ${rNum} is ${tNum * rNum}`;
      secondaryTranslation = `${tNum} × ${rNum} = ${tNum * rNum}`;
    }
  } else {
    const labels = getLessonDisplayLabels(currentLesson, language);
    if (currentLesson.categoryId === 'math-missing' && missingSolved) {
      primaryWord =
        language === 'gu'
          ? currentLesson.exampleMeaningGu || currentLesson.audioPromptGu || labels.primaryLabel
          : language === 'hi'
          ? currentLesson.exampleMeaningHi || currentLesson.audioPromptHi || labels.primaryLabel
          : currentLesson.audioPromptEn || currentLesson.exampleMeaning || labels.primaryLabel;
      secondaryTranslation = '';
    } else {
      primaryWord = labels.primaryLabel;
      secondaryTranslation = labels.secondaryBracket;
    }
  }

  const storyPrompt = getLessonCardUpdate(currentLesson.id)?.prompt?.[language] || currentLesson.lessonData?.cardPrompt?.[language];
  const adaptation = getLessonAgeAdaptation(currentLesson, ageGroup, language);
  const knowledge = adaptation.funFact;
  const listenToKnowledgeLabel = language === 'gu' ? 'માહિતી સાંભળો' : language === 'hi' ? 'जानकारी सुनें' : 'Listen to the fact';

  const isLetterCategory =
    currentLesson.categoryId === 'en-alphabet' ||
    currentLesson.categoryId === 'en-phonics' ||
    currentLesson.categoryId === 'gu-varnamala' ||
    currentLesson.categoryId === 'gu-barakhadi' ||
    currentLesson.categoryId === 'hi-varnamala';

  const isNumberCategory = currentLesson.categoryId === 'numbers';

  const isAnimalOrBird =
    currentLesson.categoryId === 'animals' ||
    currentLesson.illustrationType === 'animal' ||
    currentLesson.id.startsWith('an-') ||
    Boolean(
      currentLesson.categoryId !== 'en-alphabet' &&
      currentLesson.categoryId !== 'en-phonics' &&
      currentLesson.categoryId !== 'gu-varnamala' &&
      currentLesson.categoryId !== 'gu-barakhadi' &&
      currentLesson.categoryId !== 'hi-varnamala' &&
      currentLesson.categoryId !== 'numbers' &&
      getAnimalSoundInfo(
        `${currentLesson.id} ${currentLesson.soundKey || ''} ${currentLesson.exampleWord || ''} ${currentLesson.title || ''} ${currentLesson.exampleMeaning || ''}`
      )
    );

  // Tracing is strictly kept only for English Alphabet (ABCD) and Numbers (1-100),
  // and removed from English Phonics (Aa, Bb...), Gujarati Kakko (ક ખ ગ), and Hindi Vyanjan (क ख ग)
  const isEnglishAlphabetCategory = currentLesson.categoryId === 'en-alphabet';

  const countedItems = Number(currentLesson.id.match(/^num-(\d+)$/)?.[1] ?? 0);

  const canShowTracing =
    (isEnglishAlphabetCategory || isNumberCategory) &&
    currentLesson.categoryId !== 'animals' &&
    Boolean(currentLesson.symbol) &&
    currentLesson.symbol.trim().length > 0 &&
    currentLesson.symbol.trim().length <= 3;

  const animalSoundInfo = isAnimalOrBird
    ? getAnimalSoundInfo(
      `${currentLesson.id} ${currentLesson.soundKey || ''} ${currentLesson.exampleWord || ''} ${currentLesson.title || ''} ${currentLesson.exampleMeaning || ''}`
    )
    : null;

  const displayedSymbol = (() => {
    if (currentLesson.categoryId === 'numbers') {
      const match = currentLesson.id.match(/^num-(\d+)$/);
      const n = match ? parseInt(match[1], 10) : currentLesson.countItems || 1;
      return formatNumberDigits(n, language);
    }
    if (currentLesson.categoryId === 'ghadiya') {
      const parts = currentLesson.id.split('-');
      const tNum = parseInt(parts[1], 10) || 1;
      const rNum = parseInt(parts[2], 10) || 1;
      if (language === 'hi') {
        return `${toHiDigits(tNum)} × ${toHiDigits(rNum)} = ${toHiDigits(tNum * rNum)}`;
      }
      if (language === 'gu') {
        return `${toGujDigits(tNum)} × ${toGujDigits(rNum)} = ${toGujDigits(tNum * rNum)}`;
      }
      return `${tNum} × ${rNum} = ${tNum * rNum}`;
    }
    if (currentLesson.categoryId === 'math') {
      return formatMathExpression(currentLesson.symbol, language);
    }
    return currentLesson.symbol;
  })();

  const headerTitle = (() => {
    if (currentLesson.categoryId === 'numbers') {
      const match = currentLesson.id.match(/^num-(\d+)$/);
      const n = match ? parseInt(match[1], 10) : currentLesson.countItems || 1;
      if (language === 'hi') {
        return `${toHiDigits(n)} • ${HINDI_NUMBERS[n] || toHiDigits(n)}`;
      }
      if (language === 'en') {
        return `${n} • ${ENGLISH_NUMBERS[n] || n}`;
      }
      return `${toGujDigits(n)} • ${GUJARATI_NUMBERS[n] || toGujDigits(n)}`;
    }
    if (currentLesson.categoryId === 'ghadiya') {
      const parts = currentLesson.id.split('-');
      const tNum = parseInt(parts[1], 10) || 1;
      const rNum = parseInt(parts[2], 10) || 1;
      if (language === 'hi') {
        return `पहाड़े • ${toHiDigits(tNum)} × ${toHiDigits(rNum)}`;
      }
      if (language === 'gu') {
        return `ઘડિયા • ${toGujDigits(tNum)} × ${toGujDigits(rNum)}`;
      }
      return `Tables • ${tNum} × ${rNum}`;
    }
    if (currentLesson.categoryId === 'math') {
      const formatted = formatMathExpression(currentLesson.exampleWord || currentLesson.symbol, language);
      const opKey = getMathOperationKey(currentLesson.id);
      const opTitles: Record<string, { gu: string; hi: string; en: string }> = {
        add: { gu: 'સરવાળો', hi: 'जोड़', en: 'Addition' },
        sub: { gu: 'બાદબાકી', hi: 'घटाव', en: 'Subtraction' },
        mul: { gu: 'ગુણાકાર', hi: 'गुणा', en: 'Multiplication' },
        div: { gu: 'ભાગાકાર', hi: 'भाग', en: 'Division' },
        frac: { gu: 'અપૂર્ણાંક', hi: 'भिन्न', en: 'Fractions' },
        meas: { gu: 'માપન', hi: 'मापन', en: 'Measurement' },
        dec: { gu: 'દશાંશ', hi: 'दशमलव', en: 'Decimals' },
      };
      const opInfo = (opKey && opTitles[opKey]) || opTitles.add;
      const opLabel = language === 'gu' ? opInfo.gu : language === 'hi' ? opInfo.hi : opInfo.en;
      return `${opLabel} • ${formatted}`;
    }
    if (
      currentLesson.categoryId === 'math-missing' ||
      currentLesson.categoryId === 'math-word-problems' ||
      currentLesson.id.startsWith('cs-pattern')
    ) {
      return primaryWord;
    }
    if (secondaryTranslation) {
      return `${primaryWord} ${secondaryTranslation}`;
    }
    return primaryWord || currentLesson.title;
  })();

  const handleBack = () => {
    audioService.stop();
    soundEffects.stopAnimalSound();
    soundEffects.playBubblePop();
    if (Platform.OS === 'web') {
      const currentPath = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '';
      try {
        if (router.canGoBack()) {
          router.back();
          setTimeout(() => {
            if (typeof window !== 'undefined' && window.location.pathname + window.location.search === currentPath) {
              router.replace(`/lessons?categoryId=${currentLesson.categoryId}`);
            }
          }, 150);
          return;
        }
      } catch { }
      router.replace(`/lessons?categoryId=${currentLesson.categoryId}`);
      return;
    }

    try {
      if (router.canGoBack()) {
        router.back();
        return;
      }
    } catch { }
    router.replace(`/lessons?categoryId=${currentLesson.categoryId}`);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="lessonDetailBgGrad" />
      {/* 04_letter top bar: close + progress + counter */}
      <View style={[styles.topBar, isNarrow && styles.topBarNarrow]}>
        <TouchableOpacity
          onPress={handleBack}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={accessibilityText(language, "Back")}
          style={styles.topCloseBtn}
        >
          <Glyph name="close" size={22} color={cloudColors.navy} strokeWidth={2.8} />
        </TouchableOpacity>
        <View style={styles.progressRow}>
          <ProgressBar
            tone="light"
            height={12}
            value={
              scopedLessons.length > 0 && currentIndex >= 0
                ? (currentIndex + 1) / scopedLessons.length
                : 1
            }
            style={styles.progressBarBg}
          />
          {scopedLessons.length > 0 && currentIndex >= 0 ? (
            <CText style={styles.progressCount}>
              {formatNumberDigits(currentIndex + 1, language)}/{formatNumberDigits(scopedLessons.length, language)}
            </CText>
          ) : null}
        </View>
      </View>
      <ScrollView
        ref={scrollViewRef}
        style={styles.scroll}
        contentContainerStyle={[styles.container, isNarrow && styles.containerNarrow]}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled={true}
      >
        {/* Letter chips: quick jump to nearby letters in this set */}
        {isLetterCategory && currentIndex >= 0 && scopedLessons.length > 1 ? (
          <View style={styles.letterChipRow}>
            {scopedLessons
              .slice(Math.max(0, Math.min(currentIndex - 2, scopedLessons.length - 5)), Math.max(0, Math.min(currentIndex - 2, scopedLessons.length - 5)) + 5)
              .map((l) => {
                const active = l.id === currentLesson.id;
                const idx = scopedLessons.indexOf(l);
                return (
                  <TouchableOpacity
                    key={l.id}
                    accessibilityRole="button"
                    accessibilityLabel={l.title}
                    accessibilityState={{ selected: active }}
                    activeOpacity={0.85}
                    disabled={active}
                    onPress={() => navigateToLesson(l.id, idx < currentIndex ? 'prev' : 'next')}
                    style={[styles.letterChip, active && styles.letterChipActive]}
                  >
                    <CText style={[styles.letterChipText, active && styles.letterChipTextActive]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
                      {l.symbol}
                    </CText>
                  </TouchableOpacity>
                );
              })}
          </View>
        ) : null}

        {/* Main Card with Big Symbol & Illustration (Unified Screenshot 1 Style) */}
        <Animated.View
          style={[
            styles.card,
            isNarrow && styles.cardNarrow,
            { minHeight: cardMinHeight },
            { transform: [{ translateX: cardSlideX }] },
          ]}
        >
          <GradientFill colors={cloudTints[isLetterCategory ? 'lav' : 'sun']} angle={160} radius={isNarrow ? 28 : 32} />
          {/* Real Photo Image or Large Readable Symbol */}
          <TouchableOpacity style={styles.imageTouchable} onPress={handleSpeak} activeOpacity={0.85}>
            {(() => {
              // For Alphabet / Varnamala / Phonics lessons: show BIG letter + 3D example visual when available.
              if (isLetterCategory) {
                // ~1.36x keeps tall matras (કી, कि) and descenders (કુ, कृ) inside the line box.
                const letterSize = Math.min(168, Math.round(width * 0.4), Math.round(windowHeight * 0.19));
                return (
                  <ClayLetterHero symbol={displayedSymbol} fontSize={letterSize} lineHeight={Math.round(letterSize * 1.36)} />
                );
              }

              const visual3D = renderLesson3DVisual(currentLesson, heroArtSize, language);
              if (visual3D) {
                return (
                  <View style={styles.mathDetailVisualBox}>
                    <SoftGlow size={isNarrow ? 210 : 250} color={LETTER_GLOW} style={{ top: '50%', marginTop: isNarrow ? -105 : -125 }} />
                    {visual3D}
                  </View>
                );
              }

              const isGKCategory =
                currentLesson.categoryId.startsWith('gk-') ||
                currentLesson.categoryId === 'gk' ||
                currentLesson.id.startsWith('country-');
              if (isGKCategory) {
                return (
                  <View style={styles.gkDetailVisualBox}>
                    <SoftGlow size={isNarrow ? 200 : 230} color={LETTER_GLOW} style={{ top: '50%', marginTop: isNarrow ? -100 : -115 }} />
                    {renderGKCardVisual(currentLesson, isNarrow ? 130 : 150)}
                  </View>
                );
              }

              if (currentLesson.categoryId === 'math-money' || currentLesson.categoryId === 'math-missing') {
                return (
                  <View style={styles.mathDetailVisualBox}>
                    {renderMathCardVisual(currentLesson, 110, language, missingSolved)}
                  </View>
                );
              }
              const imgSource = getLessonImageSource(currentLesson);
              if (imgSource) {
                // Fixed 280x230 rounded frame, resizeMode="contain": entire animal or bird is always 100% visible without cropping.
                return (
                  <ImageFrame
                    source={imgSource}
                    emoji={displayedSymbol}
                    width={Math.min(340, width - 76)}
                    height={Math.max(180, cardMinHeight - 130)}
                    tone="sky"
                    resizeMode="contain"
                    accessibilityLabel={currentLesson.title}
                    style={styles.detailFrame}
                  />
                );
              }
              return (
                <View style={styles.visualStage}>
                  <SoftGlow size={isNarrow ? 200 : 240} color={LETTER_GLOW} style={{ top: '50%', marginTop: isNarrow ? -100 : -120 }} />
                  <ClayText3D
                    depth={isNarrow ? 5 : 7}
                    style={[
                      styles.hugeSymbol,
                      displayedSymbol.length <= 3 && {
                        fontSize: Math.min(150, Math.round(width * 0.36), Math.round(windowHeight * 0.17)),
                        lineHeight: Math.round(Math.min(150, Math.round(width * 0.36), Math.round(windowHeight * 0.17)) * 1.36),
                      },
                      displayedSymbol.length > 8 && { fontSize: Math.round(width * 0.12), lineHeight: Math.round(width * 0.18) },
                    ]}
                  >
                    {displayedSymbol}
                  </ClayText3D>
                  {isNumberCategory && countedItems > 0 && countedItems <= 10 ? (
                    <View style={styles.countRow}>
                      {Array.from({ length: countedItems }, (_, i) => (
                        <Image key={i} source={COUNT_ART} resizeMode="contain" style={styles.countArt} />
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })()}
          </TouchableOpacity>

          {/* Example Word & Meaning Bubble */}
          {primaryWord ? (
            <View style={[styles.wordBox, isNarrow && styles.wordBoxNarrow]}>
              <View style={styles.wordRow}>
                {isLetterCategory && getLessonImageSource(currentLesson) ? (
                  <View style={styles.wordArtTile}>
                    <Remote3DImage
                      source={getLessonImageSource(currentLesson)}
                      style={styles.wordArt}
                      fallback={
                        LETTER_EMOJI_FALLBACK[currentLesson.id] ? (
                          <CText style={{ fontSize: 44, lineHeight: 60 }}>{LETTER_EMOJI_FALLBACK[currentLesson.id]}</CText>
                        ) : null
                      }
                    />
                  </View>
                ) : null}
                <View style={styles.wordTextCol}>
                  <CText style={[styles.exampleWord, isNarrow && styles.exampleWordNarrow]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
                    {primaryWord}
                  </CText>
                  {secondaryTranslation ? (
                    <CText style={styles.exampleMeaning}>{secondaryTranslation}</CText>
                  ) : null}
                </View>
                <TouchableOpacity
                  onPress={handleSpeak}
                  activeOpacity={0.85}
                  style={styles.wordSpeaker}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                >
                  <GradientFill colors={cloudGradients.peach} angle={180} radius={26} style={styles.wordSpeakerBg} />
                  <View pointerEvents="none" style={styles.wordSpeakerIcon}>
                    <Glyph name="volume" size={22} color={cloudColors.navy} strokeWidth={2.6} />
                  </View>
                </TouchableOpacity>
              </View>
              {currentLesson.categoryId === 'math-word-problems' ? (() => {
                const prompt = storyPrompt || (
                  language === 'gu'
                    ? currentLesson.exampleMeaningGu
                    : language === 'hi'
                      ? currentLesson.exampleMeaningHi
                      : currentLesson.subtitle);
                if (!prompt) return null;
                return (
                  <View style={styles.sentenceBox}>
                    <CText style={styles.sentenceLabel}>
                      {language === 'gu' ? 'કોયડો:' : language === 'hi' ? 'सवाल:' : 'Story Problem:'}
                    </CText>
                    <CText style={styles.sentenceText}>{prompt}</CText>
                    {storyPrompt && revealedStoryId !== currentLesson.id ? (
                      <TouchableOpacity accessibilityRole="button" onPress={() => setRevealedStoryId(currentLesson.id)}>
                        <CText style={styles.sentenceLabel}>
                          {language === 'gu' ? 'જવાબ જુઓ' : language === 'hi' ? 'उत्तर देखें' : 'Show answer'}
                        </CText>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                );
              })() : null}
            </View>
          ) : null}

          {/* Interactive Number Picker for Missing Numbers */}
          {currentLesson.categoryId === 'math-missing' ? (() => {
            const { answer, options } = getMissingNumberPuzzleOptions(currentLesson);
            return (
              <View style={styles.missingChoiceWrap}>
                <CText style={styles.missingChoicePrompt}>
                  {missingSolved
                    ? language === 'gu'
                      ? `શાબાશ! સાચો જવાબ ${toGujDigits(answer)} છે!`
                      : language === 'hi'
                      ? `शाबाश! सही उत्तर ${toHiDigits(answer)} है!`
                      : `Awesome! The missing number is ${answer}!`
                    : language === 'gu'
                    ? 'સાચો ખૂટતો અંક પસંદ કરો:'
                    : language === 'hi'
                    ? 'सही छूटी संख्या चुनें:'
                    : 'Tap the missing number:'}
                </CText>
                <View style={styles.missingChoiceRow}>
                  {options.map((opt) => {
                    const isCorrectSelected = missingSolved && opt === answer;
                    const isWrongSelected = wrongMissingChoice === opt;
                    const label =
                      language === 'gu' ? toGujDigits(opt) : language === 'hi' ? toHiDigits(opt) : String(opt);
                    return (
                      <TouchableOpacity
                        key={opt}
                        style={[
                          styles.missingChoiceBtn,
                          isCorrectSelected && styles.missingChoiceBtnCorrect,
                          isWrongSelected && styles.missingChoiceBtnWrong,
                        ]}
                        disabled={missingSolved}
                        activeOpacity={0.85}
                        onPress={() => {
                          if (opt === answer) {
                            setWrongMissingChoice(null);
                            setMissingSolved(true);
                            soundEffects.playTadaaa();
                            const ansSpeech =
                              language === 'gu'
                                ? currentLesson.audioPromptGu || `${toGujDigits(answer)}`
                                : language === 'hi'
                                ? currentLesson.audioPromptHi || `${toHiDigits(answer)}`
                                : currentLesson.audioPromptEn || `The missing number is ${answer}`;
                            speak(ansSpeech, language);
                          } else {
                            setWrongMissingChoice(opt);
                            soundEffects.playBuzzer();
                          }
                        }}
                      >
                        <CText
                          style={[
                            styles.missingChoiceText,
                            isCorrectSelected && styles.missingChoiceTextCorrect,
                            isWrongSelected && styles.missingChoiceTextWrong,
                          ]}
                        >
                          {label}
                        </CText>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            );
          })() : null}

        </Animated.View>

          {/* Class 3-5: In-Depth Educational Fun Fact Card (hidden for interactive missing-number puzzles) */}
          {knowledge && currentLesson.categoryId !== 'math-missing' && (!storyPrompt || revealedStoryId === currentLesson.id) ? (
            <View style={[styles.funFactCard, isNarrow && styles.funFactCardNarrow]}>
              <View style={styles.funFactHeaderRow}>
                <CText style={styles.funFactTitle}>
                  {language === 'gu'
                    ? 'શું તમે જાણો છો?'
                    : language === 'hi'
                      ? 'क्या आप जानते हैं?'
                      : 'Did You Know?'}
                </CText>
                <View style={styles.funFactBadge}>
                  <CText style={styles.funFactBadgeText}>
                    {language === 'gu'
                      ? 'ઊંડાણપૂર્વક જ્ઞાન'
                      : language === 'hi'
                        ? 'विस्तृत ज्ञान'
                        : 'Fact'}
                  </CText>
                </View>
              </View>
              <CText style={styles.funFactBody}>{knowledge}</CText>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={listenToKnowledgeLabel}
                onPress={() => {
                  animalPlaybackRef.current++;
                  soundEffects.stopAnimalSound();
                  clearKnowledgePauseTimer();
                  audioService.stop();
                  speak(knowledge, language);
                }}
                testID="lesson-knowledge-audio"
                style={styles.knowledgeAudioButton}
              >
                <Glyph name="volume" size={18} color={cloudColors.navy} strokeWidth={2.6} />
                <CText style={styles.knowledgeAudioText}>{listenToKnowledgeLabel}</CText>
              </TouchableOpacity>
            </View>
          ) : null}

        {/* Finger Tracing Canvas (Opened on demand beneath main card) */}
        {canShowTracing && showTracing && (
          <View
            style={styles.tracingSection}
            onLayout={(e) => {
              const y = e.nativeEvent.layout.y;
              tracingSectionYRef.current = y;
              if (scrollToTracingPendingRef.current) {
                scrollToTracingPendingRef.current = false;
                scrollToTracingPad(y);
              }
            }}
          >
            <TracingCanvas
              key={tracingKey}
              symbol={displayedSymbol}
              language={language}
              onTraceComplete={async (result) => {
                await handleFinish(result);
              }}
            />
          </View>
        )}
      </ScrollView>

      {/* Pinned dock (04_letter): always visible, never below the fold */}
      <View style={[styles.dock, isNarrow && styles.dockNarrow]}>
        {/* Unified Action Controls Section: Audio, Phonics, Finger Tracing & Bottom Nav */}
        <LessonActionSection
          language={language}
          onSpeak={handleSpeak}
          onPlayRealVoice={animalSoundInfo ? handlePlayRealAnimalVoice : undefined}
          hasRealVoice={Boolean(animalSoundInfo)}
          realVoiceInfo={animalSoundInfo ? { emoji: animalSoundInfo.emoji, soundKey: animalSoundInfo.soundKey } : null}
          characterImage={getLessonImageSource(currentLesson) ?? undefined}
          canTrace={canShowTracing}
          isTracingOpen={showTracing}
          onToggleTracing={() => {
            const next = !showTracing;
            scrollToTracingPendingRef.current = next;
            setShowTracing(next);
            if (next && tracingSectionYRef.current !== null) {
              scrollToTracingPendingRef.current = false;
              scrollToTracingPad(tracingSectionYRef.current);
            }
          }}
          isNumberLesson={isNumberCategory}
          speechFeedback={speechFeedback}
          hasPrevious={Boolean(prevLesson)}
          hasNext={Boolean(nextLesson)}
          onPrevious={() => {
            if (prevLesson) {
              navigateToLesson(prevLesson.id, 'prev');
            }
          }}
          onComplete={() => handleFinish()}
          onNext={handleNext}
        />
      </View>

      {/* Celebration popup when the lesson is completed */}
      <ConfettiCelebration visible={showCelebration && (traceResult?.stars ?? 3) >= 2} language={language} speakPraise={false} />
      {(() => {
        const stars = traceResult?.stars ?? 3;
        const coins = coinsForStars(stars);
        return (
          <KidModal
            visible={showCelebration}
            emblem={stars === 3 ? '🏆' : stars === 2 ? '🌟' : '👍'}
            tone="sun"
            sparkles
            onClose={() => setShowCelebration(false)}
            title={
              stars === 3
                ? language === 'gu' ? 'શાનદાર! ઉત્તમ કામ!' : language === 'hi' ? 'शानदार! उत्तम काम!' : 'Superb! Excellent!'
                : stars === 2
                  ? language === 'gu' ? 'ખૂબ સરસ પ્રયાસ!' : language === 'hi' ? 'बहुत बढ़िया प्रयास!' : 'Great Effort!'
                  : language === 'gu' ? 'સરસ શરૂઆત!' : language === 'hi' ? 'अच्छी शुरुआत!' : 'Good Start!'
            }
            subtitle={
              finishedViaTracing
                ? stars === 3
                  ? language === 'gu' ? 'તમે અક્ષર એકદમ સાચો ઘૂંટ્યો છે!' : language === 'hi' ? 'आपने बिल्कुल सही ट्रेस किया है!' : 'You traced it wonderfully!'
                  : language === 'gu' ? 'ફરીથી ઘૂંટો અને બધા ૩ સ્ટાર મેળવો!' : language === 'hi' ? 'फिर से ट्रेस करें और ३ स्टार पाएं!' : 'Trace again to earn all 3 stars!'
                : language === 'gu' ? 'તમે આ પાઠ પૂરો કર્યો!' : language === 'hi' ? 'आपने यह पाठ पूरा किया!' : 'You finished this lesson!'
            }
          >
            <View style={styles.celebrateStars}>
              {[1, 2, 3].map((i) => (
                <CelebrationStar key={`${showCelebration}-${i}`} index={i} earned={stars >= i} />
              ))}
            </View>

            <View style={styles.celebrateStatsRow}>
              {finishedViaTracing && traceResult ? (
                <View style={[styles.celebratePct, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                  <TargetIcon size={20} color={cloudColors.indigoBottom} strokeWidth={2.4} />
                  <CText style={styles.celebratePctText}>
                    {language === 'gu'
                      ? `${toGujDigits(traceResult.pct)}%`
                      : language === 'hi'
                        ? `${toHiDigits(traceResult.pct)}%`
                        : `${traceResult.pct}%`}
                  </CText>
                </View>
              ) : null}
              <CoinCounter amount={coins} active={showCelebration} language={language} />
            </View>

            <View style={styles.celebrateActions}>
              <ClayButton
                tone="white"
                size="md"
                style={styles.celebrateBtn}
                icon={<Glyph name="replay" size={20} color={cloudColors.navy} />}
                title={language === 'gu' ? 'ફરીથી' : language === 'hi' ? 'फिर से' : 'Retry'}
                textStyle={{ color: cloudColors.navy }}
                onPress={() => {
                  // Retry THIS lesson (previously this jumped to the first lesson of the category).
                  setShowCelebration(false);
                  setTraceResult(null);
                  setSpeechFeedback({ status: 'idle', msg: '' });
                  audioService.stop();
                  soundEffects.stopAnimalSound();
                  if (finishedViaTracing) {
                    setTracingKey((prev) => prev + 1);
                    setShowTracing(true);
                  }
                  speakLessonWithPause(currentLesson, language, ageGroup);
                }}
              />
              <ClayButton
                tone="sun"
                size="md"
                style={[styles.celebrateBtn, { flexGrow: 1.4 }]}
                title={
                  nextLesson
                    ? language === 'gu' ? 'આગળનો પાઠ' : language === 'hi' ? 'अगला पाठ' : 'Next Lesson'
                    : language === 'gu' ? 'પૂર્ણ' : language === 'hi' ? 'समाप्त' : 'All Done'
                }
                icon={<Glyph name={nextLesson ? 'next' : 'check'} size={20} color={cloudColors.navy} />}
                textStyle={{ color: cloudColors.navy }}
                onPress={() => {
                  setShowCelebration(false);
                  goToNext();
                }}
              />
            </View>
          </KidModal>
        );
      })()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 4,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  topBarNarrow: {
    paddingHorizontal: 14,
  },
  topCloseBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cloudColors.glassStrong,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.round,
  },
  progressRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
  },
  progressCount: {
    fontSize: 16,
    fontWeight: '800',
    color: cloudColors.navy,
    minWidth: 44,
    textAlign: 'right',
  },
  heroLetterCol: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clayTextBack: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    textShadowRadius: 0,
  },
  softGlow: {
    position: 'absolute',
    left: '50%',
  },
  visualStage: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  knowledgeAudioText: {
    fontSize: 15,
    fontWeight: '700',
    color: cloudColors.navy,
  },
  letterChipRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
    width: '100%',
  },
  letterChip: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.55)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  letterChipActive: {
    backgroundColor: cloudColors.navy,
    borderColor: cloudColors.navy,
    ...cloudShadow.navy,
  },
  letterChipText: {
    fontSize: 24,
    lineHeight: 34,
    fontWeight: '800',
    color: cloudColors.hint,
    paddingHorizontal: 4,
  },
  letterChipTextActive: {
    color: '#FFFFFF',
  },
  celebrateStars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 10,
    marginTop: 8,
  },
  celebrateStar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  celebrateStarBig: {
    width: 88,
    height: 88,
    borderRadius: 44,
  },
  celebrateStarEarned: {
    backgroundColor: cloudColors.sun,
    borderColor: '#FFFFFF',
    ...cloudShadow.small,
  },
  celebrateStarEmpty: {
    backgroundColor: cloudColors.lav,
    borderColor: '#FFFFFF',
  },
  celebrateStarGlyph: {
    fontSize: 34,
  },
  celebrateStatsRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  celebratePct: {
    backgroundColor: cloudColors.lav,
    borderRadius: 22,
    paddingHorizontal: 16,
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  celebratePctText: {
    fontSize: 18,
    fontWeight: '800',
    color: cloudColors.navy,
  },
  celebrateCoins: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingLeft: 8,
    paddingRight: 18,
    minHeight: 44,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    ...cloudShadow.chip,
  },
  celebrateCoinsText: {
    fontSize: 20,
    fontWeight: '800',
    color: cloudColors.navy,
  },
  celebrateActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    width: '100%',
    marginTop: 4,
  },
  celebrateBtn: {
    flexGrow: 1,
    flexBasis: 130,
  },
  missingChoiceWrap: {
    width: '100%',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 14,
  },
  missingChoicePrompt: {
    fontSize: 17,
    fontWeight: '800',
    color: cloudColors.navy,
    marginBottom: 12,
    textAlign: 'center',
  },
  missingChoiceRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  missingChoiceBtn: {
    minWidth: 76,
    height: 76,
    paddingHorizontal: 18,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.small,
  },
  missingChoiceBtnCorrect: {
    backgroundColor: cloudColors.mint,
    borderColor: cloudColors.success,
  },
  missingChoiceBtnWrong: {
    backgroundColor: cloudColors.rose,
    borderColor: cloudColors.heart,
  },
  missingChoiceText: {
    fontSize: 28,
    fontWeight: '800',
    color: cloudColors.navy,
  },
  missingChoiceTextCorrect: {
    color: '#1E7A50',
  },
  missingChoiceTextWrong: {
    color: '#C2324B',
  },
  lookupContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    padding: 24,
  },
  lookupArt: { width: 132, height: 132 },
  lookupText: {
    fontSize: 20,
    fontWeight: '800',
    color: cloudColors.navy,
    textAlign: 'center',
  },
  lookupButton: {
    marginTop: 24,
    minWidth: 220,
  },
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    paddingHorizontal: 14,
    paddingTop: spacing.sm,
    paddingBottom: 16,
    alignItems: 'center',
    maxWidth: 540,
    width: '100%',
    alignSelf: 'center',
  },
  containerNarrow: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    paddingBottom: 14,
  },
  progressBarBg: {
    flex: 1,
  },
  card: {
    width: '100%',
    borderRadius: 32,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.62)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.card,
  },
  cardNarrow: {
    borderRadius: 28,
    padding: 14,
  },
  imageTouchable: {
    flexGrow: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gkDetailVisualBox: {
    minHeight: 180,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing.md,
  },
  mathDetailVisualBox: {
    width: '100%',
    minHeight: 180,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing.md,
  },
  hugeSymbol: {
    fontSize: 106,
    fontWeight: '800',
    color: cloudColors.navy,
    marginVertical: 4,
    textAlign: 'center',
    lineHeight: 138,
    paddingVertical: 4,
    paddingHorizontal: 6,
    includeFontPadding: true,
  },
  scroll: { flex: 1 },
  dock: { width: '100%', maxWidth: 540, alignSelf: 'center', paddingHorizontal: 14, paddingBottom: 14 },
  dockNarrow: { paddingHorizontal: 14, paddingBottom: 8 },
  countRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, maxWidth: 270 },
  countArt: { width: 44, height: 44 },
  wordRow: { flexDirection: 'row', alignItems: 'center', gap: 14, width: '100%' },
  wordArtTile: {
    width: 84,
    height: 84,
    borderRadius: 22,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cloudColors.sun,
  },
  wordArt: { width: 84, height: 84 },
  wordTextCol: { flex: 1, minWidth: 0 },
  wordSpeaker: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: cloudColors.peach,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
    ...cloudShadow.peach,
  },
  wordSpeakerBg: { zIndex: 0 },
  wordSpeakerIcon: { position: 'relative', zIndex: 2, alignItems: 'center', justifyContent: 'center' },
  wordBox: {
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 10,
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 24,
    ...cloudShadow.small,
  },
  wordBoxNarrow: {
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  exampleWord: {
    fontSize: 28,
    fontWeight: '800',
    color: cloudColors.navy,
    lineHeight: 40,
    paddingVertical: 2,
    includeFontPadding: true,
  },
  exampleWordNarrow: {
    fontSize: 24,
    lineHeight: 35,
  },
  exampleMeaning: {
    fontSize: 15,
    fontWeight: '600',
    color: cloudColors.grey,
    lineHeight: 22,
    includeFontPadding: true,
  },
  sentenceBox: {
    marginTop: 12,
    backgroundColor: cloudTints.blue[0],
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: cloudColors.blue,
    width: '100%',
  },
  sentenceLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: cloudColors.indigoBottom,
    marginBottom: 4,
  },
  sentenceText: {
    fontSize: 16,
    fontWeight: '600',
    color: cloudColors.navy,
    lineHeight: 24,
  },
  funFactCard: {
    width: '100%',
    backgroundColor: cloudColors.glass,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginTop: 12,
    marginBottom: 4,
  },
  funFactCardNarrow: {
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  funFactHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 8,
  },
  funFactTitle: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '800',
    color: cloudColors.navy,
    flexShrink: 1,
  },
  funFactBadge: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  funFactBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: cloudColors.goldInk,
  },
  knowledgeAudioButton: {
    alignSelf: 'flex-start',
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs + 4,
    minHeight: 48,
    marginTop: 10,
    paddingHorizontal: 18,
    borderRadius: 24,
    backgroundColor: cloudColors.peach,
    ...cloudShadow.peach,
  },
  funFactBody: {
    fontSize: 16,
    fontWeight: '500',
    color: cloudColors.grey,
    lineHeight: 24,
  },
  tracingSection: {
    width: '100%',
    marginVertical: spacing.md,
    alignItems: 'center',
  },
  detailFrame: {
    maxWidth: '100%',
    alignSelf: 'center',
    borderRadius: 28,
  },
});
