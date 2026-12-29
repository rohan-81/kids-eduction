import { accessibilityText } from '../src/localization/accessibility';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TouchableOpacity, Platform, Animated, Easing, useWindowDimensions } from 'react-native';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { CloudTint } from '../src/theme/cloudTheme';
import { useApp } from '../src/context/AppContext';
import { Header } from '../src/components/Header';
import { soundEffects } from '../src/services/soundEffects';
import { audioService } from '../src/services/audioService';
import { rhymeAudioService } from '../src/services/rhymeAudioService';
import { apiService } from '../src/services/apiService';
import {
  RHYMES_DATA,
  RhymeItem,
  RhymeCategoryLang,
  getRhymeDisplayTitleSecondary,
  getRhymeDisplaySubtitle,
} from '../src/data/rhymesData';
import { GradientFill } from '../src/components/cloud/primitives';
import { FloatingSparkles, Glyph, useKidDialog } from '../src/components/fun';
import { formatNumberDigits } from '../src/utils/languageData';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { GoldCoinStack } from '../src/components/common/GoldCoinIcon';
import * as Art from '../src/components/art3d/Art3D';
import { getRhyme3DVisual } from '../src/utils/rhymeRenders';
import { Remote3DImage } from '../src/components/common/Remote3DImage';
import { webStyle } from '../src/utils/webStyle';
import { useEyeComfortMode, BEDTIME_THEME } from '../src/utils/eyeComfortMode';
import { useScreenActive } from '../src/hooks/useScreenActive';
import { useReduceMotion } from '../src/hooks/useReduceMotion';
import { Text as CloudBaseText, StyleSheet as CloudSheet, type TextProps as CloudTextBaseProps } from 'react-native';
import { scriptOf as cloudScriptOf } from '../src/components/cloud/CloudText';
import { cloudFont, cloudColors, cloudShadow, cloudTints, cloudGradients, type CloudWeight } from '../src/theme/cloudTheme';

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

export type { RhymeItem, RhymeCategoryLang, RhymeLine } from '../src/data/rhymesData';

const useNative = Platform.OS !== 'web';

/** Cloud Glass stage colours (indigo stage, lavender highlights, navy ink). */
const CLOUD_STAGE = {
  fill: '#7C79E6',
  edge: '#6E6AE0',
  tint: '#F1EFFF',
  tintBorder: '#CFCBFA',
  onFill: '#FFFFFF',
  text: '#1F2340',
};

/** Tint pads behind each song's art in the list. */
const SONG_TINTS: CloudTint[] = ['lav', 'blue', 'peach', 'mint', 'sun', 'rose'];

const LANG_TABS: { id: RhymeCategoryLang; emoji: string; label: string; tone: string }[] = [
  { id: 'en', emoji: '🌍', label: 'English', tone: 'sky' },
  { id: 'gu', emoji: '🪔', label: 'ગુજરાતી', tone: 'sun' },
  { id: 'hi', emoji: '🌸', label: 'हिंदी', tone: 'coral' },
];

/** Bouncing equaliser bars: the "rhythm indicator". Still when paused, hidden, or Reduce Motion is on. */
const RhythmBars: React.FC<{ playing: boolean; color: string }> = ({ playing, color }) => {
  const bars = useRef([0, 1, 2, 3, 4].map(() => new Animated.Value(0.3))).current;
  const isActive = useScreenActive();
  const reduceMotion = useReduceMotion();
  useEffect(() => {
    if (!playing || !isActive || reduceMotion) {
      bars.forEach((b) => Animated.timing(b, { toValue: playing ? 0.6 : 0.3, duration: 200, useNativeDriver: useNative }).start());
      return;
    }
    const loops = bars.map((b, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(b, { toValue: 1, duration: 260 + i * 60, easing: Easing.out(Easing.quad), useNativeDriver: useNative }),
          Animated.timing(b, { toValue: 0.25, duration: 260 + i * 60, easing: Easing.in(Easing.quad), useNativeDriver: useNative }),
        ])
      )
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [playing, bars, isActive, reduceMotion]);
  return (
    <View style={styles.rhythmRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {bars.map((b, i) => (
        <Animated.View key={i} style={[styles.rhythmBar, { backgroundColor: color, transform: [{ scaleY: b }] }]} />
      ))}
    </View>
  );
};

/** The rhyme's star emoji: dances while playing, gently breathes when paused. */
const StageStar: React.FC<{ rhymeId?: string; emoji: string; playing: boolean }> = ({ rhymeId, emoji, playing }) => {
  const t = useRef(new Animated.Value(0)).current;
  const isActive = useScreenActive();
  const reduceMotion = useReduceMotion();
  useEffect(() => {
    if (!isActive || reduceMotion) {
      t.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: playing ? 380 : 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
        Animated.timing(t, { toValue: 0, duration: playing ? 380 : 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: useNative }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [playing, t, isActive, reduceMotion]);
  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [0, playing ? -18 : -6] });
  const rotate = t.interpolate({ inputRange: [0, 1], outputRange: playing ? ['-10deg', '10deg'] : ['0deg', '0deg'] });
  const scale = t.interpolate({ inputRange: [0, 1], outputRange: [1, playing ? 1.12 : 1.04] });

  const visual3D = rhymeId ? getRhyme3DVisual(rhymeId) : null;
  if (visual3D) {
    return (
      <Animated.View style={{ transform: [{ translateY }, { rotate }, { scale }], alignItems: 'center', justifyContent: 'center' }}>
        <Remote3DImage
          source={visual3D}
          style={{ width: 120, height: 120 }}
          fallback={<CText style={styles.stageStar}>{emoji}</CText>}
        />
      </Animated.View>
    );
  }

  return <Animated.Text style={[styles.stageStar, { transform: [{ translateY }, { rotate }, { scale }] }]}>{emoji}</Animated.Text>;
};

export default function RhymesScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ lang?: string; subjectId?: string }>();
  const { addCoins, speak, language, completeLesson, progress, soundEnabled } = useApp();
  const { width, fontScale } = useWindowDimensions();
  const isCompactPlayBtn = width < 360 || width / Math.max(1, fontScale) < 320;
  const isNarrowLangBar = width < 400 || width / Math.max(1, fontScale) < 360;
  const shouldWrapLangTabs = width < 300 || width / Math.max(1, fontScale) < 280;
  const { dialog, confirm } = useKidDialog();

  const appLang = language || 'en';

  // Selected Rhyme Language Category (Respects explicit route param, otherwise matches current app language)
  const [selectedLang, setSelectedLang] = useState<RhymeCategoryLang>(() => {
    if (params.lang === 'en' || params.lang === 'gu' || params.lang === 'hi') {
      return params.lang as RhymeCategoryLang;
    }
    return appLang === 'gu' || appLang === 'hi' ? appLang : 'en';
  });

  // The saved app language loads after the first render; follow it until the child picks a tab.
  const hasPickedLangRef = useRef(false);
  useEffect(() => {
    if (params.lang || hasPickedLangRef.current) return;
    setSelectedLang(appLang === 'gu' || appLang === 'hi' ? appLang : 'en');
  }, [appLang, params.lang]);

  const [activeRhymeIndex, setActiveRhymeIndex] = useState(0);
  const [currentLineIndex, setCurrentLineIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const isPlayingRef = useRef(false);
  const isPausedRef = useRef(false);
  const recitationRef = useRef(0);
  const isRecitingRef = useRef(false);
  const stopRecitation = useCallback(() => {
    recitationRef.current++;
    isRecitingRef.current = false;
    void audioService.stop();
  }, []);
  useEffect(() => {
    if (!soundEnabled) {
      stopRecitation();
      setIsPlaying(false);
      isPlayingRef.current = false;
      isPausedRef.current = false;
    }
  }, [soundEnabled, stopRecitation]);
  useEffect(() => audioService.addSpeechFailureListener(() => {
    if (!isRecitingRef.current) return;
    stopRecitation();
    isPlayingRef.current = false;
    setIsPlaying(false);
  }), [stopRecitation]);
  const [eyeComfort, toggleEyeComfort] = useEyeComfortMode();

  const handleToggleEyeComfort = useCallback(() => {
    soundEffects.playBubblePop();
    toggleEyeComfort();
  }, [toggleEyeComfort]);

  // Sync selected category if route param changes
  useEffect(() => {
    if (params.lang === 'en' || params.lang === 'gu' || params.lang === 'hi') {
      setSelectedLang(params.lang as RhymeCategoryLang);
      setActiveRhymeIndex(0);
      setCurrentLineIndex(0);
      isPlayingRef.current = false;
      isPausedRef.current = false;
      setIsPlaying(false);
      stopRecitation();
      rhymeAudioService.stop();
    }
  }, [params.lang, stopRecitation]);

  // Rhymes catalogue: bundled data renders instantly, then the Django API (/api/rhymes/) replaces it.
  const [rhymes, setRhymes] = useState<RhymeItem[]>(RHYMES_DATA);
  useEffect(() => {
    let cancelled = false;
    apiService.fetchRhymes().then((fetched) => {
      // Don't swap lyrics out from under a song that is already playing.
      if (!cancelled && fetched.length > 0 && !isPlayingRef.current) setRhymes(fetched);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Filter rhymes for the currently selected language category
  const langRhymes = rhymes.filter((r) => r.categoryLang === selectedLang);
  // Never show an empty language tab: fall back to bundled rhymes for that language.
  const filteredRhymes = langRhymes.length > 0 ? langRhymes : RHYMES_DATA.filter((r) => r.categoryLang === selectedLang);
  const activeRhyme = filteredRhymes[activeRhymeIndex] || filteredRhymes[0] || RHYMES_DATA[0];
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Stop playback when unmounting or switching rhyme/category
  useEffect(() => {
    const t = timerRef.current;
    return () => {
      isPlayingRef.current = false;
      if (t) clearTimeout(t);
      stopRecitation();
      rhymeAudioService.stop();
    };
  }, [stopRecitation]);

  // Silence all audio immediately when this screen loses focus or user navigates to another page
  useFocusEffect(
    useCallback(() => {
      return () => {
        isPlayingRef.current = false;
        isPausedRef.current = false;
        setIsPlaying(false);
        if (timerRef.current) {
          clearTimeout(timerRef.current);
        }
        stopRecitation();
        soundEffects.stopAnimalSound();
        rhymeAudioService.stop();
      };
    }, [stopRecitation])
  );

  const finishRhymeLesson = useCallback(
    async (rhymeId: string) => {
      try {
        const cleanId = rhymeId.replace(/^rhyme-/, '');
        const rhymeLessonId = `rhyme-${cleanId}`;
        const res = await completeLesson(rhymeLessonId);
        if (res?.isFirstTime) {
          void addCoins(10);
        }
      } catch {}
    },
    [addCoins, completeLesson]
  );

  // Synchronize playback status with karaoke lyrics and reward on completion
  useEffect(() => {
    const unsub = rhymeAudioService.addListener((status) => {
      if (isRecitingRef.current) return;
      if (status.rhymeId && status.rhymeId !== activeRhyme.id) {
        return;
      }
      const active = status.isPlaying || status.isLoading;
      setIsPlaying(active);
      isPlayingRef.current = active;
      isPausedRef.current = status.isPaused;
      if (status.error) setPlaybackError(activeRhyme.id);
      if ((status.isPlaying || status.isPaused) && typeof status.currentLineIndex === 'number') {
        setCurrentLineIndex(status.currentLineIndex);
      }
      if (status.didJustFinish) {
        setIsPlaying(false);
        isPlayingRef.current = false;
        isPausedRef.current = false;
        soundEffects.playTadaaa();
        void finishRhymeLesson(activeRhyme.id);
      }
    });
    return unsub;
  }, [activeRhyme.id, finishRhymeLesson]);

  const handleSelectLangCategory = (cat: RhymeCategoryLang) => {
    hasPickedLangRef.current = true;
    soundEffects.playBubblePop();
    isPlayingRef.current = false;
    isPausedRef.current = false;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    stopRecitation();
    rhymeAudioService.stop();
    setIsPlaying(false);
    setSelectedLang(cat);
    setActiveRhymeIndex(0);
    setCurrentLineIndex(0);
  };

  const handleSelectRhyme = (index: number) => {
    soundEffects.playBubblePop();
    isPlayingRef.current = false;
    isPausedRef.current = false;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    stopRecitation();
    rhymeAudioService.stop();
    setIsPlaying(false);
    setActiveRhymeIndex(index);
    setCurrentLineIndex(0);
  };

  const [unavailableRhymeIds, setUnavailableRhymeIds] = useState<string[]>([]);
  const hasStudioAudio = Boolean(activeRhyme.audioUrl) && !unavailableRhymeIds.includes(activeRhyme.id);

  const startRecitation = (startIndex = currentLineIndex) => {
    if (!audioService.isSoundEnabled()) return;
    const run = ++recitationRef.current;
    isPlayingRef.current = true;
    isRecitingRef.current = true;
    setIsPlaying(true);
    const readLine = (index: number) => {
      if (run !== recitationRef.current) return;
      const line = activeRhyme.lines[index];
      if (!line) {
        isPlayingRef.current = false;
        isRecitingRef.current = false;
        setIsPlaying(false);
        setCurrentLineIndex(0);
        soundEffects.playTadaaa();
        void finishRhymeLesson(activeRhyme.id);
        return;
      }
      setCurrentLineIndex(index);
      void audioService.speak(line.main, activeRhyme.categoryLang, () => readLine(index + 1));
    };
    readLine(startIndex);
  };

  const handleTogglePlaySong = async () => {
    if (!soundEnabled) return;
    setPlaybackError(null);
    soundEffects.playBubblePop();
    if (isPlayingRef.current) {
      if (isRecitingRef.current) {
        stopRecitation();
      } else {
        rhymeAudioService.pause();
        isPausedRef.current = rhymeAudioService.isPaused();
      }
      setIsPlaying(false);
      isPlayingRef.current = false;
      return;
    }

    if (!hasStudioAudio) {
      startRecitation();
      return;
    }

    if (isPausedRef.current) {
      isPausedRef.current = false;
      setIsPlaying(true);
      isPlayingRef.current = true;
      rhymeAudioService.resume();
      return;
    }

    setIsPlaying(true);
    isPlayingRef.current = true;
    const outcome = await rhymeAudioService.play(activeRhyme);
    if (outcome === 'started') return;
    // A newer tap (another song, tab switch, leaving the screen) replaced this request:
    // that screen state already owns isPlaying, so don't touch it or show any dialog.
    if (outcome === 'superseded') return;
    setIsPlaying(false);
    isPlayingRef.current = false;
    if (outcome === 'muted') return;
    if (outcome === 'network-error') {
      handlePlaybackNetworkError();
    } else {
      setUnavailableRhymeIds((prev) => (prev.includes(activeRhyme.id) ? prev : [...prev, activeRhyme.id]));
      startRecitation();
    }
  };

  /** Offline / slow network / server down: say so, and offer a retry (never "Coming Soon"). */
  const handlePlaybackNetworkError = () => {
    confirm({
      emblem: '📶',
      tone: 'sky',
      title: tr({
        gu: 'ગીત લોડ ન થયું',
        hi: 'गीत लोड नहीं हुआ',
        en: "Couldn't load the song",
      }),
      message: tr({
        gu: 'ઇન્ટરનેટ કનેક્શન તપાસો અને ફરી પ્રયાસ કરો. ત્યાં સુધી તમે શબ્દો સાથે વાંચી શકો છો! 📖',
        hi: 'इंटरनेट कनेक्शन जांचें और फिर से कोशिश करें। तब तक आप शब्दों के साथ पढ़ सकते हैं! 📖',
        en: 'Please check the internet connection and try again. You can still read along with the words! 📖',
      }),
      confirmText: tr({ gu: 'ફરી પ્રયાસ કરો 🔄', hi: 'फिर से कोशिश करें 🔄', en: 'Try again 🔄' }),
      cancelText: tr({ gu: 'બંધ કરો', hi: 'बंद करें', en: 'Close' }),
      onConfirm: () => {
        void handleTogglePlaySong();
      },
    });
  };

  const jumpToLine = (idx: number) => {
    soundEffects.playBubblePop();
    setCurrentLineIndex(idx);
    if (isRecitingRef.current) {
      stopRecitation();
      startRecitation(idx);
      return;
    }
    if (isPlaying || isPausedRef.current) {
      rhymeAudioService.seekToLine(idx);
    }
  };

  const handlePreviousLine = () => {
    jumpToLine(Math.max(0, currentLineIndex - 1));
  };

  const handleNextLine = () => {
    jumpToLine(Math.min(activeRhyme.lines.length - 1, currentLineIndex + 1));
  };

  const handleBack = () => {
    soundEffects.playBubblePop();
    isPlayingRef.current = false;
    setIsPlaying(false);
    if (timerRef.current) clearTimeout(timerRef.current);
    stopRecitation();
    rhymeAudioService.stop();
    if (Platform.OS === 'web') {
      const currentPath = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '';
      try {
        if (router.canGoBack()) {
          router.back();
          setTimeout(() => {
            if (typeof window !== 'undefined' && window.location.pathname + window.location.search === currentPath) {
              router.replace('/subjects?subjectId=english');
            }
          }, 150);
          return;
        }
      } catch { }
      router.replace('/subjects?subjectId=english');
      return;
    }

    try {
      if (router.canGoBack()) {
        router.back();
        return;
      }
    } catch { }
    router.replace('/subjects?subjectId=english');
  };

  const headerTitle =
    selectedLang === 'en'
      ? 'English Nursery Rhymes'
      : selectedLang === 'gu'
        ? 'ગુજરાતી બાળગીતો'
        : 'हिंदी बालगीत';

  // Pop the karaoke line each time it changes.
  const linePop = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    linePop.setValue(0.88);
    Animated.spring(linePop, { toValue: 1, friction: 4, tension: 130, useNativeDriver: useNative }).start();
  }, [currentLineIndex, activeRhyme.id, linePop]);

  const langTab = LANG_TABS.find((l) => l.id === selectedLang) || LANG_TABS[0];
  const stageSpec = CLOUD_STAGE;
  const currentLine = activeRhyme.lines[currentLineIndex];
  const prevLine = activeRhyme.lines[currentLineIndex - 1];
  const nextLine = activeRhyme.lines[currentLineIndex + 1];
  // Screen UI labels follow the selected rhyme language tab so header, banner, counters,
  // and Play/Pause button always match the active rhyme language (en / gu / hi).
  const tr = (s: { gu: string; hi: string; en: string }) =>
    selectedLang === 'gu' ? s.gu : selectedLang === 'hi' ? s.hi : s.en;
  const readAloudLabel = tr({ gu: 'બાળગીત સાંભળો', hi: 'बालगीत सुनें', en: 'Read Aloud' });
  const playPauseLabel = isPlaying
    ? tr({ gu: 'રોકો', hi: 'रोकें', en: 'Pause' })
    : hasStudioAudio ? tr({ gu: 'ગીત વગાડો', hi: 'गीत बजाएं', en: 'Play Song' }) : readAloudLabel;

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="rhymesBgGrad" />
      {eyeComfort ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: BEDTIME_THEME.screenDimBg }]}
        />
      ) : null}
      {dialog}
      <Header title={headerTitle} showBack={true} onBack={handleBack} />

      <ScrollView
        contentContainerStyle={[styles.container, isNarrowLangBar && styles.containerNarrow]}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled={true}
      >
        {/* Bedtime Eye-Comfort Mode Toggle */}
        <View style={styles.eyeComfortBar}>
          <Pressable
            style={[
              styles.eyeComfortPill,
              eyeComfort && styles.eyeComfortPillActive,
              webStyle({ cursor: 'pointer' }),
            ]}
            onPress={handleToggleEyeComfort}
            accessibilityRole="switch"
            accessibilityState={{ checked: eyeComfort }}
            accessibilityLabel={tr({
              gu: 'રાત્રે વાંચન માટે આંખ-આરામ મોડ',
              hi: 'रात में पढ़ने के लिए आई-कम्फर्ट मोड',
              en: 'Bedtime Eye-Comfort Mode',
            })}
          >
            <CText style={[styles.eyeComfortPillText, eyeComfort && styles.eyeComfortPillTextActive]}>
              {eyeComfort
                ? tr({
                    gu: '🌙 નાઇટ આરામ મોડ: ચાલુ',
                    hi: '🌙 नाइट आई-कम्फर्ट: चालू',
                    en: '🌙 Bedtime Mode: ON',
                  })
                : tr({
                    gu: '☀️ નાઇટ આરામ મોડ',
                    hi: '☀️ नाइट आई-कम्फर्ट',
                    en: '☀️ Bedtime Eye-Comfort',
                  })}
            </CText>
          </Pressable>
        </View>

        {/* Language chips (27_rhymes_list) */}
        <View
          style={[
            styles.langTabBar,
            isNarrowLangBar && styles.langTabBarNarrow,
          ]}
        >
          {LANG_TABS.map((tab) => {
            const active = tab.id === selectedLang;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => handleSelectLangCategory(tab.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={tab.label}
                activeOpacity={0.85}
                style={[styles.langTabBtn, active && styles.langTabBtnActive]}
              >
                <View style={styles.langTabContent}>
                  <CText
                    style={[styles.langTabEmoji, isNarrowLangBar && styles.langTabEmojiNarrow]}
                    maxFontSizeMultiplier={1.25}
                  >
                    {tab.emoji}
                  </CText>
                  <CText
                    style={[styles.langTabText, isNarrowLangBar && styles.langTabTextNarrow, { color: active ? '#FFFFFF' : cloudColors.navy }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.78}
                    maxFontSizeMultiplier={1.25}
                  >
                    {tab.label}
                  </CText>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ===== Now playing (09_rhymes) ===== */}
        <View
          style={[
            styles.stageCard,
            eyeComfort && { backgroundColor: BEDTIME_THEME.cardBg, borderColor: BEDTIME_THEME.cardBorder },
          ]}
        >
          <CText style={[styles.nowPlayingLabel, eyeComfort && { color: BEDTIME_THEME.textMuted }]} numberOfLines={1}>
            {tr({ gu: 'હવે વાગે છે', hi: 'अभी चल रहा है', en: 'Now playing' })}
            {' · '}
            {hasStudioAudio
              ? tr({ gu: 'સ્ટુડિયો રેકોર્ડિંગ', hi: 'स्टूडियो रिकॉर्डिंग', en: 'Studio Recording' })
              : readAloudLabel}
          </CText>

          {/* Album art stage */}
          <View style={styles.stage}>
            <GradientFill colors={cloudGradients.indigo} angle={150} radius={28} />
            <FloatingSparkles emojis={['🎵', '🎶', '✨', '⭐']} count={8} seed={activeRhymeIndex + 7} size={20} opacity={0.9} />
            <View style={styles.spotlight} />
            <StageStar rhymeId={activeRhyme.id} emoji={activeRhyme.themeEmoji} playing={isPlaying} />
          </View>

          {/* Title row */}
          <View style={styles.stageTitleWrap}>
            <View style={styles.stageTitleCol}>
              <CText style={[styles.stageTitle, isNarrowLangBar && styles.stageTitleNarrow, eyeComfort && { color: BEDTIME_THEME.textWarm }]} numberOfLines={3}>
                {activeRhyme.title}
              </CText>
              {Boolean(getRhymeDisplayTitleSecondary(activeRhyme, appLang)) && (
                <CText style={[styles.stageSubtitle, eyeComfort && { color: BEDTIME_THEME.textMuted }]} numberOfLines={2} ellipsizeMode="tail">
                  {getRhymeDisplayTitleSecondary(activeRhyme, appLang)}
                </CText>
              )}
            </View>
            <CText style={[styles.lineCounter, eyeComfort && { color: BEDTIME_THEME.textMuted }]}>
              {formatNumberDigits(currentLineIndex + 1, selectedLang)} / {formatNumberDigits(activeRhyme.lines.length, selectedLang)}
            </CText>
          </View>

          {/* Karaoke line pill */}
          <Animated.View style={[styles.karaokePill, { transform: [{ scale: linePop }] }, eyeComfort && { backgroundColor: BEDTIME_THEME.paperBg }]}>
            <RhythmBars playing={isPlaying} color={cloudColors.peach} />
            <View style={styles.karaokeTextCol}>
              {prevLine ? (
                <CText style={[styles.fadedLine, eyeComfort && { color: BEDTIME_THEME.textMuted }]} numberOfLines={1} ellipsizeMode="tail">
                  {prevLine.main}
                </CText>
              ) : null}
              <CText style={[styles.karaokeLine, eyeComfort && { color: BEDTIME_THEME.textWarm }]}>{currentLine?.main}</CText>
              {Boolean(currentLine && getRhymeDisplaySubtitle(currentLine, activeRhyme.categoryLang, appLang)) && (
                <CText style={[styles.karaokeSub, eyeComfort && { color: BEDTIME_THEME.textMuted }]} numberOfLines={2} ellipsizeMode="tail">
                  {getRhymeDisplaySubtitle(currentLine!, activeRhyme.categoryLang, appLang)}
                </CText>
              )}
              {nextLine ? (
                <CText style={[styles.fadedLine, eyeComfort && { color: BEDTIME_THEME.textMuted }]} numberOfLines={1} ellipsizeMode="tail">
                  {nextLine.main}
                </CText>
              ) : null}
            </View>
          </Animated.View>

          {/* Line progress */}
          <View style={styles.lineProgressTrack}>
            <View
              style={[
                styles.lineProgressFill,
                { width: `${Math.round(((currentLineIndex + 1) / Math.max(1, activeRhyme.lines.length)) * 100)}%` },
              ]}
            />
          </View>

          {/* Player controls */}
          <View style={styles.controlsRow}>
            {currentLineIndex > 0 ? (
              <TouchableOpacity
                onPress={handlePreviousLine}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={accessibilityText(language, "Previous line")}
                style={[styles.sideCtrl, styles.sideCtrlWhite]}
              >
                <Glyph name="back" size={24} color={cloudColors.navy} strokeWidth={2.8} />
              </TouchableOpacity>
            ) : (
              <View style={styles.sideCtrl} />
            )}
            <TouchableOpacity
              onPress={handleTogglePlaySong}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel={playPauseLabel}
              style={[styles.playCtrl, isCompactPlayBtn && styles.playCtrlCompact]}
            >
              <Glyph name={isPlaying ? 'pause' : 'play'} size={isCompactPlayBtn ? 28 : 32} color={cloudColors.navy} strokeWidth={3} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleNextLine}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={accessibilityText(language, "Next line")}
              style={[styles.sideCtrl, styles.sideCtrlNavy]}
            >
              <Glyph name="next" size={24} color="#FFFFFF" strokeWidth={2.8} />
            </TouchableOpacity>
          </View>
        </View>

        {playbackError === activeRhyme.id && soundEnabled && (
          <Pressable onPress={handleTogglePlaySong} accessibilityRole="button" style={styles.playbackBanner}>
            <CText style={styles.playbackBannerTitle}>
              {tr({ gu: 'ગીત અટકી ગયું. ફરી પ્રયાસ કરો.', hi: 'गीत रुक गया। फिर कोशिश करें।', en: 'Playback stopped. Try again.' })}
            </CText>
          </Pressable>
        )}

        {/* ===== Song list (27_rhymes_list) ===== */}
        <CText style={styles.sectionLabel}>
          {tr({ gu: 'બધાં ગીત', hi: 'सभी गीत', en: 'All songs' })}
        </CText>
        <View style={styles.songsList}>
          {filteredRhymes.map((rhyme, idx) => {
            const isSelected = activeRhymeIndex === idx;
            // Strip emoji using explicit script ranges (Hermes-safe; no \p{} escapes) without truncating commas.
            const displayTitle = rhyme.title.replace(/[^A-Za-z0-9\u0900-\u097F\u0A80-\u0AFF\s,'-]/g, '').replace(/\s+/g, ' ').trim();
            const rhymeVisual = getRhyme3DVisual(rhyme.id);
            return (
              <View key={rhyme.id} style={[styles.songTile, isSelected && styles.songTileActive]}>
              <Pressable
                onPress={() => handleSelectRhyme(idx)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={rhyme.title}
                style={[styles.songTileMain, webStyle({ cursor: 'pointer' })]}
              >
                <View style={[styles.songEmojiBubble, { backgroundColor: cloudTints[SONG_TINTS[idx % SONG_TINTS.length]][1] }]}>
                  {rhymeVisual ? (
                    <Remote3DImage
                      source={rhymeVisual}
                      style={{ width: 46, height: 46 }}
                      fallback={<CText style={styles.songEmoji}>{rhyme.themeEmoji}</CText>}
                    />
                  ) : (
                    <CText style={styles.songEmoji}>{rhyme.themeEmoji}</CText>
                  )}
                </View>
                <View style={styles.songTextCol}>
                  <CText style={styles.songTitle} numberOfLines={2}>
                    {displayTitle || rhyme.title}
                  </CText>
                  <CText style={styles.songMeta} numberOfLines={1}>
                    {langTab.label} · {formatNumberDigits(rhyme.lines.length, selectedLang)} {tr({ gu: 'પંક્તિ', hi: 'पंक्तियाँ', en: 'lines' })}
                  </CText>
                </View>
                {isSelected && isPlaying ? <RhythmBars playing color={cloudColors.peach} /> : null}
              </Pressable>
                {isSelected ? (
                  <TouchableOpacity
                    onPress={handleTogglePlaySong}
                    accessibilityRole="button"
                    accessibilityLabel={playPauseLabel}
                    activeOpacity={0.85}
                    style={[styles.songPlayBtn, styles.songPlayBtnActive]}
                  >
                    <Glyph name={isPlaying ? 'pause' : 'play'} size={18} color={cloudColors.navy} strokeWidth={3} />
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    onPress={() => handleSelectRhyme(idx)}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    activeOpacity={0.85}
                    style={styles.songPlayBtn}
                  >
                    <Glyph name="play" size={16} color={cloudColors.navy} strokeWidth={3} />
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </View>

        {/* All lyrics: tap any line to hear it */}
        <View
          style={[
            styles.lyricsCard,
            eyeComfort && { backgroundColor: BEDTIME_THEME.cardBg, borderColor: BEDTIME_THEME.cardBorder },
          ]}
        >
          <CText style={[styles.lyricsHeading, eyeComfort && { color: BEDTIME_THEME.textWarm }]}>
            {tr({ gu: 'આખું ગીત', hi: 'पूरा गीत', en: 'All the words' })}
          </CText>
          {activeRhyme.lines.map((line, idx) => {
            const isCurrent = idx === currentLineIndex;
            return (
              <Pressable
                key={`line-${idx}`}
                style={[
                  styles.lineRow,
                  isCurrent && {
                    backgroundColor: eyeComfort ? BEDTIME_THEME.paperBg : stageSpec.tint,
                    borderColor: stageSpec.tintBorder,
                                      },
                  webStyle({ cursor: 'pointer' }),
                ]}
                accessibilityRole="button"
                onPress={() => {
                  jumpToLine(idx);
                }}
              >
                <View
                  style={[
                    styles.lineNum,
                    { backgroundColor: isCurrent ? stageSpec.fill : (eyeComfort ? BEDTIME_THEME.pillBg : cloudColors.lav) },
                  ]}
                >
                  <CText
                    style={[
                      styles.lineNumText,
                      { color: isCurrent ? stageSpec.onFill : (eyeComfort ? BEDTIME_THEME.textMuted : cloudColors.grey) },
                    ]}
                  >
                    {formatNumberDigits(idx + 1, selectedLang)}
                  </CText>
                </View>
                <View style={styles.lineContent}>
                  <CText
                    style={[
                      styles.linePrimary,
                      eyeComfort && { color: BEDTIME_THEME.textBody },
                      isCurrent && { color: eyeComfort ? BEDTIME_THEME.textWarm : stageSpec.text },
                    ]}
                  >
                    {line.main}
                  </CText>
                  {Boolean(getRhymeDisplaySubtitle(line, activeRhyme.categoryLang, appLang)) && (
                    <CText style={[styles.lineSub, eyeComfort && { color: BEDTIME_THEME.textMuted }]}>
                      {getRhymeDisplaySubtitle(line, activeRhyme.categoryLang, appLang)}
                    </CText>
                  )}
                </View>
                {isCurrent && <Art.MusicArt size={26} />}
              </Pressable>
            );
          })}
        </View>

        {/* Reward */}
        <View style={styles.rewardPill}>
          <GoldCoinStack size={22} />
          <CText style={styles.rewardText}>
            {tr({
              gu: 'આખું ગીત સાંભળીને +૧૦ ગોલ્ડ કોઈન મેળવો! ⭐',
              hi: 'पूरा गीत सुनकर +१० सिक्के अर्जित करें! ⭐',
              en: 'Listen to the full song to earn +10 Gold Coins! ⭐',
            })}
          </CText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  playbackBannerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cloudColors.navy,
  },
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 64,
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
    gap: 16,
  },
  containerNarrow: {
    paddingHorizontal: 14,
  },
  playbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 10,
    backgroundColor: cloudColors.peach,
    borderRadius: 28,
    paddingLeft: 8,
    paddingRight: 22,
    paddingVertical: 8,
    minHeight: 56,
    ...cloudShadow.peach,
  },
  playbackBannerTitle: {
    flexShrink: 1,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '700',
    color: cloudColors.navy,
  },
  langTabBar: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    gap: 8,
  },
  langTabBarNarrow: {
    gap: 6,
  },
  langTabBtn: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    borderRadius: 24,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cloudColors.glassChip,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.chip,
  },
  langTabContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 2,
    maxWidth: '100%',
  },
  langTabText: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  langTabTextNarrow: {
    fontSize: 15,
  },
  langTabEmoji: {
    fontSize: 18,
  },
  langTabEmojiNarrow: {
    fontSize: 14,
  },
  songsRow: {
    gap: 12,
    paddingVertical: 4,
    paddingRight: 8,
  },
  songTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 82,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: cloudColors.glass,
    paddingVertical: 10,
    paddingLeft: 10,
    paddingRight: 12,
    ...cloudShadow.small,
  },
  songTileActive: {
    backgroundColor: cloudTints.peach[0],
    borderColor: cloudColors.peachHighlight,
  },
  songEmojiBubble: {
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  songEmoji: {
    fontSize: 32,
  },
  songTitle: {
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 23,
    color: cloudColors.navy,
  },
  langTabBtnActive: {
    backgroundColor: cloudColors.navy,
    borderColor: cloudColors.navy,
    ...cloudShadow.navy,
  },
  nowPlayingLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: cloudColors.hint,
    textAlign: 'center',
  },
  stageTitleCol: {
    flex: 1,
    minWidth: 0,
  },
  karaokePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingVertical: 12,
    paddingHorizontal: 16,
    ...cloudShadow.small,
  },
  karaokeTextCol: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
  },
  lineProgressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: cloudColors.track,
    overflow: 'hidden',
    marginHorizontal: 4,
  },
  lineProgressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: cloudColors.peach,
  },
  sideCtrlWhite: {
    backgroundColor: cloudColors.glassStrong,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.small,
  },
  sideCtrlNavy: {
    backgroundColor: cloudColors.navy,
    ...cloudShadow.round,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: cloudColors.hint,
    marginTop: 4,
    marginBottom: -4,
  },
  songsList: {
    gap: 12,
  },
  songTileMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
  },
  songTextCol: {
    flex: 1,
    minWidth: 0,
  },
  songMeta: {
    fontSize: 14,
    fontWeight: '500',
    color: cloudColors.grey,
    marginTop: 2,
  },
  songPlayBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    ...cloudShadow.chip,
  },
  songPlayBtnActive: {
    backgroundColor: cloudColors.peach,
    ...cloudShadow.peach,
  },
  stageCard: {
    backgroundColor: cloudColors.glass,
    borderRadius: 34,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    padding: 14,
    gap: 14,
    ...cloudShadow.card,
  },
  stage: {
    height: 250,
    borderRadius: 28,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  curtain: {
    position: 'absolute',
    top: -14,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  curtainScallop: {
    width: 46,
    height: 40,
    borderRadius: 23,
    marginHorizontal: -2,
  },
  spotlight: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  stageStar: {
    fontSize: 96,
  },
  stageFloor: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 76,
    backgroundColor: 'rgba(31,35,64,0.18)',
  },
  stageTitleWrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 4,
  },
  stageTitle: {
    fontSize: 24,
    lineHeight: 31,
    fontWeight: '800',
    color: cloudColors.navy,
  },
  stageTitleNarrow: {
    fontSize: 19,
    lineHeight: 24,
  },
  stageSubtitle: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '500',
    color: cloudColors.grey,
    marginTop: 2,
  },
  karaoke: {
    padding: 16,
    gap: 10,
  },
  karaokeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rhythmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 30,
  },
  rhythmBar: {
    width: 8,
    height: 30,
    borderRadius: 4,
  },
  lineCounter: {
    fontSize: 14,
    fontWeight: '700',
    color: cloudColors.grey,
    marginTop: 6,
  },
  fadedLine: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '500',
    color: cloudColors.hint,
  },
  karaokeLine: {
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 28,
    color: cloudColors.navy,
  },
  karaokeSub: {
    fontSize: 14,
    fontWeight: '500',
    color: cloudColors.grey,
    marginTop: 2,
    lineHeight: 20,
  },
  lineDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 2,
  },
  lineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: cloudColors.track,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
    marginTop: 2,
    marginBottom: 4,
  },
  sideCtrl: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCtrl: {
    backgroundColor: cloudColors.peach,
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    ...cloudShadow.peach,
  },
  playCtrlCompact: {
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  lyricsCard: {
    backgroundColor: cloudColors.glass,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    padding: 14,
    gap: 6,
    ...cloudShadow.card,
  },
  lyricsHeading: {
    fontSize: 19,
    fontWeight: '800',
    color: cloudColors.navy,
    marginBottom: 4,
  },
  lineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'transparent',
    minHeight: 56,
  },
  lineNum: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lineNumText: {
    fontSize: 15,
    fontWeight: '700',
  },
  lineContent: {
    flex: 1,
  },
  linePrimary: {
    fontSize: 17,
    fontWeight: '700',
    color: cloudColors.navy,
    lineHeight: 25,
  },
  lineSub: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '500',
    color: cloudColors.grey,
    marginTop: 2,
  },
  lineNote: {
    fontSize: 20,
  },
  rewardPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: cloudTints.sun[0],
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 12,
    ...cloudShadow.small,
  },
  rewardEmoji: {
    fontSize: 22,
  },
  rewardText: {
    flex: 1,
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '700',
    color: cloudColors.navy,
  },
  eyeComfortBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  eyeComfortPill: {
    backgroundColor: cloudColors.glassStrong,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    borderRadius: 24,
    paddingHorizontal: 16,
    minHeight: 48,
    justifyContent: 'center',
    ...cloudShadow.chip,
  },
  eyeComfortPillActive: {
    backgroundColor: BEDTIME_THEME.barBg,
    borderColor: '#FBBF24',
  },
  eyeComfortPillText: {
    fontSize: 15,
    fontWeight: '700',
    color: cloudColors.navy,
  },
  eyeComfortPillTextActive: {
    color: '#FDE68A',
  },
});
