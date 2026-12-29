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
import { Header } from '../../src/components/Header';
import { AudioSpeakerButton } from '../../src/components/AudioSpeakerButton';
import { LessonActionSection } from '../../src/components/LessonActionSection';
import { AppIcon } from '../../src/components/AppIcon';
import { TracingCanvas } from '../../src/components/TracingCanvas';
import { PastelButton } from '../../src/components/PastelButton';
import { getLessonsByCategory, getLessonCardUpdate, getLessonDisplayLabels } from '../../src/data/lessons';
import { AgeGroup, AppLanguage, LessonItem } from '../../src/types';
import { getLessonImageSource } from '../../src/utils/imageHelper';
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
import { ClayButton, ImageFrame, ClayProgressBar, ClaySparkle } from '../../src/components/clay';
import { clayTones, clayInk, clayWebShadow } from '../../src/theme/clayTheme';
import { useReduceMotion } from '../../src/hooks/useReduceMotion';
import { KidModal, Glyph, TargetIcon } from '../../src/components/fun';
import { ConfettiCelebration } from '../../src/components/common/ConfettiCelebration';
import { AppGlobalBackground } from '../../src/components/common/AppGlobalBackground';
import { GoldCoinIcon } from '../../src/components/common/GoldCoinIcon';
import { kidTones, kidPalette, claySurface, clayShadow } from '../../src/theme/kidTheme';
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
import { getAnimalSoundInfo, getPhonicsPrompt } from '../../src/utils/phonicsData';
import {
  filterLessonsForClass,
  getLessonAgeAdaptation,
  getLessonSpeechPayload,
} from '../../src/utils/ageDetailHelper';
import { webStyle } from '../../src/utils/webStyle';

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
      <Text style={[styles.celebrateStarGlyph, big && { fontSize: 46 }, !earned && { opacity: 0.25 }]}>⭐</Text>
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
      <Text style={styles.celebrateCoinsText}>+{digits}</Text>
    </Animated.View>
  );
};

/**
 * Big 3D clay letter + its picture. The letter pops in whenever it changes and the
 * picture bobs gently (idle loop stops with Reduce Motion).
 */
const ClayLetterHero: React.FC<{
  symbol: string;
  fontSize: number;
  lineHeight: number;
  art?: React.ReactNode;
  artSize: number;
}> = ({ symbol, fontSize, lineHeight, art, artSize }) => {
  const reduceMotion = useReduceMotion();
  const pop = useRef(new Animated.Value(0)).current;
  const bob = useRef(new Animated.Value(0)).current;
  const native = Platform.OS !== 'web';

  useEffect(() => {
    pop.setValue(reduceMotion ? 1 : 0);
    if (!reduceMotion) {
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 120, useNativeDriver: native }).start();
    }
  }, [symbol, pop, reduceMotion, native]);

  useEffect(() => {
    if (reduceMotion || !art) {
      bob.setValue(0);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.timing(bob, { toValue: 0, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bob, reduceMotion, art, native]);

  const scale = pop.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.55, 1.08, 1] });
  const rotate = pop.interpolate({ inputRange: [0, 1], outputRange: ['-8deg', '0deg'] });
  const bobY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -7] });
  const glowSize = Math.round(fontSize * 1.5);

  return (
    <View style={styles.heroRow}>
      <View style={styles.heroLetterCol}>
        <SoftGlow size={glowSize} color={clayTones.coral.c} style={{ top: (lineHeight - glowSize) / 2 }} />
        <Animated.View style={{ opacity: pop, transform: [{ scale }, { rotate }] }}>
          <ClayText3D tone="coral" depth={Math.max(5, Math.round(fontSize / 18))} style={[styles.hugeSymbol, { fontSize, lineHeight }]}>
            {symbol}
          </ClayText3D>
        </Animated.View>
      </View>
      {art ? (
        <Animated.View style={[styles.heroArt, { width: artSize + 28, height: artSize + 28, transform: [{ translateY: bobY }] }]}>
          <SoftGlow size={artSize + 28} color={clayTones.yellow.c} style={{ top: 0 }} />
          {art}
        </Animated.View>
      ) : null}
    </View>
  );
};

/** Soft radial halo (single SVG circle, no blur) placed behind hero art. */
const SoftGlow: React.FC<{ size: number; color: string; style?: object }> = ({ size, color, style }) => {
  const id = `glow_${useId().replace(/[^a-zA-Z0-9_]/g, '')}`;
  return (
    <View pointerEvents="none" style={[styles.softGlow, { width: size, height: size, marginLeft: -size / 2 }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={0.26} />
            <Stop offset="0.6" stopColor={color} stopOpacity={0.08} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
};

/**
 * Chunky extruded clay text: two darker copies stacked down-right make the
 * side wall, the front face sits on top with a bright rim. Back copies are
 * hidden from screen readers so the symbol is announced once.
 */
const ClayText3D: React.FC<{
  children: React.ReactNode;
  tone?: keyof typeof clayTones;
  depth?: number;
  style?: StyleProp<TextStyle>;
}> = ({ children, tone = 'coral', depth = 6, style }) => {
  const t = clayTones[tone];
  const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };
  return (
    <View>
      <Text
        {...hidden}
        style={[style, styles.clayTextBack, { color: t.d, transform: [{ translateX: depth * 0.45 }, { translateY: depth }] }]}
      >
        {children}
      </Text>
      <Text
        {...hidden}
        style={[style, styles.clayTextBack, { color: t.lo, transform: [{ translateX: depth * 0.22 }, { translateY: depth * 0.5 }] }]}
      >
        {children}
      </Text>
      <Text style={[style, { color: t.c, textShadowColor: t.hi, textShadowOffset: { width: -1.5, height: -1.5 }, textShadowRadius: 0 }]}>
        {children}
      </Text>
    </View>
  );
};

export default function LessonDetailScreen() {
  const router = useRouter();
  const { id, dir, scope } = useLocalSearchParams<{ id: string; dir?: string; scope?: string }>();
  const { width, height: windowHeight } = useWindowDimensions();
  const isNarrow = width < 360;
  // Hero card fills roughly half the screen like the A2 mockup (visual only).
  const cardMinHeight = isNarrow ? 0 : Math.round(Math.min(500, Math.max(340, windowHeight * 0.46)));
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
        <Text style={styles.lookupEmoji}>{lookupState === 'missing' ? '🔍' : '📚'}</Text>
        <Text style={styles.lookupText}>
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
        </Text>
        {lookupState === 'missing' && (
          <ClayButton
            tone="sky"
            size="lg"
            style={styles.lookupButton}
            icon={<Glyph name="back" size={20} color={kidTones.sky.onFill} strokeWidth={3} />}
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

  const phonicsPrompt = isLetterCategory
    ? getPhonicsPrompt(currentLesson.symbol, language)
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

  const handlePlayPhonicsSound = () => {
    clearKnowledgePauseTimer();
    soundEffects.playBubblePop();
    if (phonicsPrompt) {
      setSpeechFeedback({
        status: 'success',
        msg: `${phonicsPrompt.emoji} ${phonicsPrompt.text}`,
      });
      speak(phonicsPrompt.text, language);
    }
  };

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
      <Header
        title={headerTitle}
        showBack={true}
        onBack={handleBack}
      />

      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={[styles.container, isNarrow && styles.containerNarrow]}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled={true}
      >
        {/* Progress indicator: clay bar + "1 / 36" counter */}
        <View style={styles.progressRow}>
          <ClayProgressBar
            tone="sky"
            height={14}
            progress={
              scopedLessons.length > 0 && currentIndex >= 0
                ? (currentIndex + 1) / scopedLessons.length
                : 1
            }
            style={styles.progressBarBg}
          />
          {scopedLessons.length > 0 && currentIndex >= 0 ? (
            <Text style={styles.progressCount}>
              {formatNumberDigits(currentIndex + 1, language)} / {formatNumberDigits(scopedLessons.length, language)}
            </Text>
          ) : null}
        </View>

        {/* Main Card with Big Symbol & Illustration (Unified Screenshot 1 Style) */}
        <Animated.View
          style={[
            styles.card,
            isNarrow && styles.cardNarrow,
            { minHeight: cardMinHeight },
            { transform: [{ translateX: cardSlideX }] },
            webStyle({
              boxShadow: clayWebShadow(8, '#E6DCF2'),
            }),
          ]}
        >
          <View pointerEvents="none" style={styles.cardSparkleTop}>
            <ClaySparkle size={22} color={clayTones.yellow.c} />
          </View>
          <View pointerEvents="none" style={styles.cardSparkleBottom}>
            <ClaySparkle size={14} color={clayTones.sky.c} />
          </View>
          {/* Real Photo Image or Large Readable Symbol */}
          <TouchableOpacity style={styles.imageTouchable} onPress={handleSpeak} activeOpacity={0.85}>
            {(() => {
              // For Alphabet / Varnamala / Phonics lessons: show BIG letter + 3D example visual when available.
              if (isLetterCategory) {
                const letterImgSrc = getLessonImageSource(currentLesson);
                const artSize = isNarrow ? 100 : Math.min(140, Math.round(width * 0.32));
                // ~1.36x keeps tall matras (કી, कि) and descenders (કુ, कृ) inside the line box.
                const letterSize = isNarrow ? Math.max(96, Math.round(width * 0.36)) : Math.min(196, Math.round(width * 0.44));
                return (
                  <ClayLetterHero
                    symbol={displayedSymbol}
                    fontSize={letterSize}
                    lineHeight={Math.round(letterSize * 1.36)}
                    artSize={artSize}
                    art={
                      letterImgSrc ? (
                        <Remote3DImage
                          source={letterImgSrc}
                          style={{ width: artSize, height: artSize, borderRadius: 20 }}
                          fallback={
                            LETTER_EMOJI_FALLBACK[currentLesson.id] ? (
                              <Text style={{ fontSize: isNarrow ? 64 : 80, lineHeight: isNarrow ? 84 : 104 }}>
                                {LETTER_EMOJI_FALLBACK[currentLesson.id]}
                              </Text>
                            ) : null
                          }
                        />
                      ) : undefined
                    }
                  />
                );
              }

              const visual3D = renderLesson3DVisual(currentLesson, isNarrow ? 140 : 176, language);
              if (visual3D) {
                return (
                  <View style={styles.mathDetailVisualBox}>
                    <SoftGlow size={isNarrow ? 210 : 250} color={clayTones.yellow.c} style={{ top: '50%', marginTop: isNarrow ? -105 : -125 }} />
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
                    <SoftGlow size={isNarrow ? 200 : 230} color={clayTones.sky.c} style={{ top: '50%', marginTop: isNarrow ? -100 : -115 }} />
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
                    variant="detail"
                    tone="sky"
                    resizeMode="contain"
                    accessibilityLabel={currentLesson.title}
                    style={[clayShadow(2), styles.detailFrame]}
                  />
                );
              }
              return (
                <View style={styles.visualStage}>
                  <SoftGlow size={isNarrow ? 200 : 240} color={clayTones.purple.c} style={{ top: '50%', marginTop: isNarrow ? -100 : -120 }} />
                  <ClayText3D
                    tone="purple"
                    depth={isNarrow ? 5 : 7}
                    style={[
                      styles.hugeSymbol,
                      isNarrow && {
                        fontSize: Math.max(76, Math.round(width * 0.28)),
                        lineHeight: Math.max(104, Math.round(width * 0.38)),
                      },
                    ]}
                  >
                    {displayedSymbol}
                  </ClayText3D>
                </View>
              );
            })()}
          </TouchableOpacity>

          {/* Example Word & Meaning Bubble */}
          {primaryWord ? (
            <View style={[styles.wordBox, isNarrow && styles.wordBoxNarrow]}>
              <Text style={[styles.exampleWord, isNarrow && styles.exampleWordNarrow]}>{primaryWord}</Text>
              {secondaryTranslation ? (
                <Text style={styles.exampleMeaning}>{secondaryTranslation}</Text>
              ) : null}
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
                    <Text style={styles.sentenceLabel}>
                      {language === 'gu' ? 'કોયડો:' : language === 'hi' ? 'सवाल:' : 'Story Problem:'}
                    </Text>
                    <Text style={styles.sentenceText}>{prompt}</Text>
                    {storyPrompt && revealedStoryId !== currentLesson.id ? (
                      <TouchableOpacity accessibilityRole="button" onPress={() => setRevealedStoryId(currentLesson.id)}>
                        <Text style={styles.sentenceLabel}>
                          {language === 'gu' ? 'જવાબ જુઓ' : language === 'hi' ? 'उत्तर देखें' : 'Show answer'}
                        </Text>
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
                <Text style={styles.missingChoicePrompt}>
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
                </Text>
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
                        <Text
                          style={[
                            styles.missingChoiceText,
                            isCorrectSelected && styles.missingChoiceTextCorrect,
                            isWrongSelected && styles.missingChoiceTextWrong,
                          ]}
                        >
                          {label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            );
          })() : null}

          {/* Class 3-5: In-Depth Educational Fun Fact Card (hidden for interactive missing-number puzzles) */}
          {knowledge && currentLesson.categoryId !== 'math-missing' && (!storyPrompt || revealedStoryId === currentLesson.id) ? (
            <View style={[styles.funFactCard, isNarrow && styles.funFactCardNarrow]}>
              <View style={styles.funFactHeaderRow}>
                <Text style={styles.funFactTitle}>
                  {language === 'gu'
                    ? 'શું તમે જાણો છો?'
                    : language === 'hi'
                      ? 'क्या आप जानते हैं?'
                      : 'Did You Know?'}
                </Text>
                <View style={styles.funFactBadge}>
                  <Text style={styles.funFactBadgeText}>
                    {language === 'gu'
                      ? 'ઊંડાણપૂર્વક જ્ઞાન'
                      : language === 'hi'
                        ? 'विस्तृत ज्ञान'
                        : 'Fact'}
                  </Text>
                </View>
              </View>
              <Text style={styles.funFactBody}>{knowledge}</Text>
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
                <Glyph name="volume" size={18} color="#FFFFFF" strokeWidth={2.6} />
                <Text style={styles.knowledgeAudioText}>{listenToKnowledgeLabel}</Text>
              </TouchableOpacity>
            </View>
          ) : null}

        </Animated.View>

        {/* Unified Action Controls Section: Audio, Phonics, Finger Tracing & Bottom Nav */}
        <LessonActionSection
          language={language}
          onSpeak={handleSpeak}
          onPlayRealVoice={animalSoundInfo ? handlePlayRealAnimalVoice : undefined}
          hasRealVoice={Boolean(animalSoundInfo)}
          realVoiceInfo={animalSoundInfo ? { emoji: animalSoundInfo.emoji, soundKey: animalSoundInfo.soundKey } : null}
          characterImage={getLessonImageSource(currentLesson) ?? undefined}
          phonicsPrompt={phonicsPrompt}
          onPlayPhonics={handlePlayPhonicsSound}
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
                    <Text style={[styles.letterChipText, active && styles.letterChipTextActive]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
                      {l.symbol}
                    </Text>
                  </TouchableOpacity>
                );
              })}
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
                  <TargetIcon size={20} color={clayTones.sky.ink} strokeWidth={2.4} />
                  <Text style={styles.celebratePctText}>
                    {language === 'gu'
                      ? `${toGujDigits(traceResult.pct)}%`
                      : language === 'hi'
                        ? `${toHiDigits(traceResult.pct)}%`
                        : `${traceResult.pct}%`}
                  </Text>
                </View>
              ) : null}
              <CoinCounter amount={coins} active={showCelebration} language={language} />
            </View>

            <View style={styles.celebrateActions}>
              <ClayButton
                tone="white"
                size="md"
                style={styles.celebrateBtn}
                icon={<Glyph name="replay" size={20} color={kidPalette.inkSoft} />}
                title={language === 'gu' ? 'ફરીથી' : language === 'hi' ? 'फिर से' : 'Retry'}
                textStyle={{ color: kidPalette.inkSoft }}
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
                tone="mint"
                size="md"
                style={[styles.celebrateBtn, { flexGrow: 1.4 }]}
                title={
                  nextLesson
                    ? language === 'gu' ? 'આગળનો પાઠ' : language === 'hi' ? 'अगला पाठ' : 'Next Lesson'
                    : language === 'gu' ? 'પૂર્ણ' : language === 'hi' ? 'समाप्त' : 'All Done'
                }
                icon={<Glyph name={nextLesson ? 'next' : 'check'} size={20} color={kidTones.mint.onFill} />}
                textStyle={{ color: kidTones.mint.onFill }}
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
  progressRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  progressCount: {
    fontSize: 17,
    fontWeight: '900',
    color: clayInk.sub,
    minWidth: 54,
    textAlign: 'right',
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    flexWrap: 'wrap',
    width: '100%',
    minHeight: 220,
  },
  heroLetterCol: {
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
  heroArt: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  visualStage: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardSparkleTop: {
    position: 'absolute',
    top: 18,
    right: 20,
  },
  cardSparkleBottom: {
    position: 'absolute',
    top: '46%',
    left: '52%',
  },
  knowledgeAudioText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  letterChipRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 14,
    width: '100%',
  },
  letterChip: {
    width: 56,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 2,
    borderTopColor: '#FFFFFF',
    borderBottomWidth: 6,
    borderBottomColor: '#DCEFE3',
    shadowColor: '#32235A',
    shadowOffset: { width: 2, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  letterChipActive: {
    backgroundColor: clayTones.coral.c,
    borderTopColor: clayTones.coral.hi,
    borderBottomColor: clayTones.coral.d,
  },
  letterChipText: {
    fontSize: 26,
    lineHeight: 36,
    fontWeight: '900',
    color: '#6C8F7C',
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
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    borderBottomWidth: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  celebrateStarBig: {
    width: 92,
    height: 92,
    borderRadius: 46,
  },
  celebrateStarEarned: {
    backgroundColor: clayTones.yellow.c,
    borderColor: clayTones.yellow.hi,
    borderBottomColor: clayTones.yellow.d,
    shadowColor: '#32235A',
    shadowOffset: { width: 3, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 4,
  },
  celebrateStarEmpty: {
    backgroundColor: '#F4EFFA',
    borderColor: '#FFFFFF',
    borderBottomColor: '#E6DCF2',
  },
  celebrateStarGlyph: {
    fontSize: 36,
  },
  celebrateStatsRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  celebratePct: {
    backgroundColor: clayTones.sky.c,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderTopWidth: 2,
    borderTopColor: clayTones.sky.hi,
    borderBottomWidth: 5,
    borderBottomColor: clayTones.sky.d,
  },
  celebratePctText: {
    fontSize: 18,
    fontWeight: '900',
    color: clayTones.sky.ink,
  },
  celebrateCoins: {
    backgroundColor: clayTones.orange.c,
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 7,
    borderTopWidth: 2,
    borderTopColor: clayTones.orange.hi,
    borderBottomWidth: 5,
    borderBottomColor: clayTones.orange.d,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  celebrateCoinsText: {
    fontSize: 20,
    fontWeight: '900',
    color: clayTones.orange.ink,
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
    fontWeight: '900',
    color: clayInk.ink,
    marginBottom: 10,
    textAlign: 'center',
  },
  missingChoiceRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  missingChoiceBtn: {
    minWidth: 66,
    height: 60,
    paddingHorizontal: 18,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 2,
    borderTopColor: '#FFFFFF',
    borderBottomWidth: 6,
    borderBottomColor: '#E0D6F0',
    shadowColor: '#32235A',
    shadowOffset: { width: 2, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missingChoiceBtnCorrect: {
    backgroundColor: clayTones.green.c,
    borderTopColor: clayTones.green.hi,
    borderBottomColor: clayTones.green.d,
  },
  missingChoiceBtnWrong: {
    backgroundColor: clayTones.coral.c,
    borderTopColor: clayTones.coral.hi,
    borderBottomColor: clayTones.coral.d,
  },
  missingChoiceText: {
    fontSize: 24,
    fontWeight: '900',
    color: clayInk.ink,
  },
  missingChoiceTextCorrect: {
    color: '#FFFFFF',
  },
  missingChoiceTextWrong: {
    color: '#FFFFFF',
  },
  lookupContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    padding: 24,
  },
  lookupEmoji: {
    fontSize: 64,
    marginBottom: 12,
  },
  lookupText: {
    fontSize: 20,
    fontWeight: '800',
    color: clayInk.ink,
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
    padding: spacing.lg,
    paddingBottom: spacing.xxxl + 32,
    alignItems: 'center',
    maxWidth: 540,
    width: '100%',
    alignSelf: 'center',
  },
  containerNarrow: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    paddingBottom: 14,
  },
  progressBarBg: {
    flex: 1,
  },
  progressBarFill: {
    height: '100%',
  },
  card: {
    width: '100%',
    borderRadius: 30,
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 2,
    borderTopColor: '#FFFFFF',
    borderBottomWidth: 8,
    borderBottomColor: '#E6DCF2',
    minHeight: 340,
    shadowColor: '#32235A',
    shadowOffset: { width: 4, height: 12 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 6,
  },
  cardNarrow: {
    borderRadius: 24,
    paddingHorizontal: 14,
    paddingVertical: 16,
    minHeight: 0,
  },
  imageTouchable: {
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
  imageContainer: {
    width: 260,
    height: 175,
    maxWidth: '100%',
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    marginVertical: 6,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    shadowColor: '#2B2757',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
    borderBottomWidth: 6,
    borderBottomColor: '#E6DCF2',
  },
  realPhotoImage: {
    width: '100%',
    height: '100%',
    borderRadius: 18,
  },
  hugeSymbol: {
    fontSize: 106,
    fontWeight: '900',
    color: clayInk.ink,
    marginVertical: 4,
    textAlign: 'center',
    lineHeight: 138,
    paddingVertical: 4,
    paddingHorizontal: 6,
    includeFontPadding: true,
  },
  wordBox: {
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: 16,
    paddingBottom: 4,
    marginTop: 10,
    marginBottom: 4,
    width: '100%',
    borderTopWidth: 2.5,
    borderTopColor: '#E9E2F4',
    borderStyle: 'dashed',
  },
  wordBoxNarrow: {
    paddingHorizontal: 8,
    paddingTop: 10,
  },
  exampleWord: {
    fontSize: 40,
    fontWeight: '900',
    color: clayInk.ink,
    textAlign: 'center',
    lineHeight: 52,
    paddingVertical: 4,
    includeFontPadding: true,
  },
  exampleWordNarrow: {
    fontSize: 30,
    lineHeight: 42,
  },
  exampleMeaning: {
    fontSize: 18,
    fontWeight: '800',
    color: '#4E7A62',
    marginTop: 2,
    textAlign: 'center',
    lineHeight: 28,
    paddingVertical: 2,
    includeFontPadding: true,
  },
  sentenceBox: {
    marginTop: 10,
    backgroundColor: '#F3FAFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    borderTopWidth: 2,
    borderTopColor: '#FFFFFF',
    borderBottomWidth: 4,
    borderBottomColor: '#CFE9FA',
    width: '100%',
  },
  sentenceLabel: {
    fontSize: 15,
    fontWeight: '900',
    color: clayTones.sky.ink,
    marginBottom: 2,
  },
  sentenceText: {
    fontSize: 16,
    fontWeight: '700',
    color: clayInk.ink,
    lineHeight: 24,
  },
  phonicsTipPill: {
    marginTop: 8,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  phonicsTipText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  funFactCard: {
    width: '100%',
    backgroundColor: '#FFF4D6',
    borderRadius: 22,
    borderTopWidth: 2,
    borderTopColor: '#FFFFFF',
    borderBottomWidth: 6,
    borderBottomColor: clayTones.yellow.c,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 6,
    marginBottom: 8,
  },
  funFactCardNarrow: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  funFactHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 6,
  },
  funFactTitle: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '900',
    color: '#8A4B00',
    flexShrink: 1,
  },
  funFactBadge: {
    backgroundColor: clayTones.yellow.c,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    borderBottomWidth: 3,
    borderBottomColor: clayTones.yellow.d,
  },
  funFactBadgeText: {
    fontSize: 15,
    fontWeight: '900',
    color: clayTones.yellow.ink,
  },
  knowledgeAudioButton: {
    alignSelf: 'flex-start',
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs + 2,
    minHeight: 44,
    marginTop: 8,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: clayTones.coral.c,
    borderTopWidth: 2,
    borderTopColor: clayTones.coral.hi,
    borderBottomWidth: 4,
    borderBottomColor: clayTones.coral.d,
  },
  funFactBody: {
    fontSize: 16,
    fontWeight: '700',
    color: '#6B3B00',
    lineHeight: 24,
  },
  tracingSection: {
    width: '100%',
    marginVertical: spacing.md,
    alignItems: 'center',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    marginTop: spacing.md,
    gap: 12,
  },

  dualAudioButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginVertical: spacing.sm,
    width: '100%',
  },
  audioClayBtn: {
    flexGrow: 1,
    flexBasis: 150,
    maxWidth: 240,
  },
  audioClayTextCol: {
    marginLeft: 10,
    alignItems: 'flex-start',
    flexShrink: 1,
  },
  audioClayText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  audioClaySub: {
    fontSize: 15,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.9)',
  },
  detailFrame: {
    maxWidth: '100%',
    marginVertical: spacing.md,
    alignSelf: 'center',
  },
  audioActionCol: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioActionCircle: {
    width: 64,
    height: 64,
    borderRadius: radii.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  audioActionLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#4B5563',
    textAlign: 'center',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: spacing.md,
    flexWrap: 'wrap',
  },
  animalSoundBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderWidth: 2,
    borderColor: '#F59E0B',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
    borderBottomWidth: 6,
    borderBottomColor: '#AB6C02',
  },
  animalSoundEmoji: {
    fontSize: 20,
  },
  animalSoundText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#B45309',
  },
  onomatopoeiaBadge: {
    backgroundColor: '#FEF08A',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#EAB308',
  },
  onomatopoeiaText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#854D0E',
  },
  phonicsSoundBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3E8FF',
    borderWidth: 2,
    borderColor: '#A855F7',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
    borderBottomWidth: 6,
    borderBottomColor: '#8005F4',
  },
  phonicsSoundEmoji: {
    fontSize: 18,
  },
  phonicsPhonemeBadge: {
    backgroundColor: '#E9D5FF',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#C084FC',
  },
  phonicsPhonemeText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#7E22CE',
  },
  phonicsSoundText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#6B21A8',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: spacing.xl,
    alignItems: 'center',
    maxWidth: 400,
    width: '100%',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 6,
    borderBottomColor: '#E6DCF2',
  },
  modalStarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginBottom: spacing.md,
  },
  modalStarBubble: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalStarBubbleEarned: {
    backgroundColor: '#FEF3C7',
    borderWidth: 2.5,
    borderColor: '#F59E0B',
    transform: [{ scale: 1.05 }],
  },
  modalStarBubbleEmpty: {
    backgroundColor: '#F1F5F9',
    borderWidth: 2,
    borderColor: '#E3D8F1',
  },
  modalStarGlyph: {
    fontSize: 34,
  },
  modalStarGlyphEmpty: {
    fontSize: 34,
    opacity: 0.35,
  },
  modalScorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: '#EFE7F8',
    marginBottom: spacing.md,
  },
  modalScorePct: {
    fontSize: 15,
    fontWeight: '700',
    color: '#3D3870',
  },
  modalCoinBadge: {
    backgroundColor: '#FEF9C3',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#FDE047',
    borderBottomWidth: 4,
    borderBottomColor: '#F2CB00',
  },
  modalCoinBadgeText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#854D0E',
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#2B2757',
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  modalDesc: {
    fontSize: 15,
    fontWeight: '700',
    color: '#5F5A8E',
    textAlign: 'center',
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.xs,
    lineHeight: 20,
  },
  modalActionRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    marginTop: spacing.xs,
  },
  modalRetryBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    paddingVertical: 14,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 6,
    borderBottomColor: '#E6DCF2',
  },
  modalRetryBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#5F5A8E',
  },
  modalNextBtn: {
    flex: 1.25,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#059669',
    paddingVertical: 14,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 6,
    borderBottomColor: '#017E57',
  },
  modalNextBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
