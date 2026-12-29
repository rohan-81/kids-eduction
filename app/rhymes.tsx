import { accessibilityText } from '../src/localization/accessibility';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Platform, Animated, Easing, useWindowDimensions } from 'react-native';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { kidTones, kidPalette, kidBackdrops, kidRadii, clayShadow, toneAt, KidTone } from '../src/theme/kidTheme';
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
import { ClayButton } from '../src/components/clay';
import { clayTones, clayInk } from '../src/theme/clayTheme';
import { FloatingSparkles, SpeechBubble, Glyph, useKidDialog } from '../src/components/fun';
import { formatNumberDigits } from '../src/utils/languageData';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { HorizontalScrollRow } from '../src/components/common/HorizontalScrollRow';
import { GoldCoinStack } from '../src/components/common/GoldCoinIcon';
import * as Art from '../src/components/art3d/Art3D';
import { getRhyme3DVisual } from '../src/utils/rhymeRenders';
import { Remote3DImage } from '../src/components/common/Remote3DImage';
import { webStyle } from '../src/utils/webStyle';
import { useEyeComfortMode, BEDTIME_THEME } from '../src/utils/eyeComfortMode';
import { useScreenActive } from '../src/hooks/useScreenActive';
import { useReduceMotion } from '../src/hooks/useReduceMotion';

export type { RhymeItem, RhymeCategoryLang, RhymeLine } from '../src/data/rhymesData';

const useNative = Platform.OS !== 'web';

const LANG_TABS: { id: RhymeCategoryLang; emoji: string; label: string; tone: KidTone }[] = [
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
          fallback={<Text style={styles.stageStar}>{emoji}</Text>}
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
  const stageTone: KidTone = toneAt(activeRhymeIndex + (selectedLang === 'gu' ? 1 : selectedLang === 'hi' ? 2 : 0));
  const stageSpec = kidTones[stageTone];
  const currentLine = activeRhyme.lines[currentLineIndex];
  const prevLine = activeRhyme.lines[currentLineIndex - 1];
  const nextLine = activeRhyme.lines[currentLineIndex + 1];
  // Screen UI labels follow the selected rhyme language tab so header, banner, counters,
  // and Play/Pause button always match the active rhyme language (en / gu / hi).
  const tr = (s: { gu: string; hi: string; en: string }) =>
    selectedLang === 'gu' ? s.gu : selectedLang === 'hi' ? s.hi : s.en;
  const readAloudLabel = tr({ gu: 'બાળગીત સાંભળો', hi: 'बालगीत सुनें', en: 'Read Aloud' });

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
            <Text style={[styles.eyeComfortPillText, eyeComfort && styles.eyeComfortPillTextActive]}>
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
            </Text>
          </Pressable>
        </View>

        {/* Language tabs */}
        <View
          style={[
            styles.langTabBar,
            isNarrowLangBar && styles.langTabBarNarrow,
          ]}
        >
          {LANG_TABS.map((tab) => {
            const active = tab.id === selectedLang;
            return (
              <ClayButton
                key={tab.id}
                tone={active ? tab.tone : 'white'}
                size="sm"
                sound={false}
                onPress={() => handleSelectLangCategory(tab.id)}
                accessibilityLabel={tab.label}
                style={styles.langTabBtn}
              >
                <View style={styles.langTabContent}>
                  <Text
                    style={[styles.langTabEmoji, isNarrowLangBar && styles.langTabEmojiNarrow]}
                    maxFontSizeMultiplier={1.25}
                  >
                    {tab.emoji}
                  </Text>
                  <Text
                    style={[styles.langTabText, isNarrowLangBar && styles.langTabTextNarrow, { color: active ? kidTones[tab.tone].onFill : kidTones[tab.tone].text }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.78}
                    maxFontSizeMultiplier={1.25}
                  >
                    {tab.label}
                  </Text>
                </View>
              </ClayButton>
            );
          })}
        </View>

        {/* Song picker */}
        <HorizontalScrollRow
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.songsRow}
          nestedScrollEnabled={true}
          directionalLockEnabled={true}
          keyboardShouldPersistTaps="handled"
        >
          {filteredRhymes.map((rhyme, idx) => {
            const isSelected = activeRhymeIndex === idx;
            const tone = toneAt(idx);
            const spec = kidTones[tone];
            // Strip emoji using explicit script ranges (Hermes-safe; no \p{} escapes) without truncating commas.
            const displayTitle = rhyme.title.replace(/[^A-Za-z0-9\u0900-\u097F\u0A80-\u0AFF\s,'-]/g, '').replace(/\s+/g, ' ').trim();
            const rhymeVisual = getRhyme3DVisual(rhyme.id);
            return (
              <Pressable
                key={rhyme.id}
                onPress={() => handleSelectRhyme(idx)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={rhyme.title}
                style={[
                  styles.songTile,
                  {
                    backgroundColor: isSelected ? spec.fill : '#FFFFFF',
                    borderTopColor: isSelected ? 'rgba(255,255,255,0.55)' : '#FFFFFF',
                    borderBottomColor: isSelected ? spec.edge : '#E6DCF2',
                    transform: [{ translateY: isSelected ? -3 : 0 }],
                  },
                  webStyle({ cursor: 'pointer' }),
                ]}
              >
                <View style={[styles.songEmojiBubble, { backgroundColor: isSelected ? 'rgba(255,255,255,0.3)' : spec.tint }]}>
                  {rhymeVisual ? (
                    <Remote3DImage
                      source={rhymeVisual}
                      style={{ width: 44, height: 44 }}
                      fallback={<Text style={styles.songEmoji}>{rhyme.themeEmoji}</Text>}
                    />
                  ) : (
                    <Text style={styles.songEmoji}>{rhyme.themeEmoji}</Text>
                  )}
                </View>
                <Text style={[styles.songTitle, { color: isSelected ? spec.onFill : kidPalette.inkSoft }]} numberOfLines={3}>
                  {displayTitle || rhyme.title}
                </Text>
              </Pressable>
            );
          })}
        </HorizontalScrollRow>

        <Pressable
          style={[styles.playbackBanner, webStyle({ cursor: 'pointer' })]}
          onPress={handleTogglePlaySong}
          accessibilityRole="button"
          accessibilityLabel={hasStudioAudio ? undefined : readAloudLabel}
        >
          <View style={styles.playbackBannerIcon}>
            <Glyph name={isPlaying ? 'pause' : 'volume'} size={20} color="#FFFFFF" strokeWidth={2.8} />
          </View>
          <Text style={styles.playbackBannerTitle}>
            {hasStudioAudio
              ? tr({ gu: 'સ્ટુડિયો રેકોર્ડિંગ', hi: 'स्टूडियो रिकॉर्डिंग', en: 'Studio Recording' })
              : readAloudLabel}
          </Text>
        </Pressable>

        {playbackError === activeRhyme.id && soundEnabled && (
          <Pressable onPress={handleTogglePlaySong} accessibilityRole="button" style={styles.playbackBanner}>
            <Text style={styles.playbackBannerTitle}>
              {tr({ gu: 'ગીત અટકી ગયું. ફરી પ્રયાસ કરો.', hi: 'गीत रुक गया। फिर कोशिश करें।', en: 'Playback stopped. Try again.' })}
            </Text>
          </Pressable>
        )}

        {/* ===== Performance stage ===== */}
        <View
          style={[
            styles.stageCard,
            { borderBottomColor: stageSpec.edge },
            eyeComfort && { backgroundColor: BEDTIME_THEME.cardBg, borderColor: BEDTIME_THEME.cardBorder },
          ]}
        >
          <View style={styles.stage}>
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Svg width="100%" height="100%">
                <Defs>
                  {/* Clay lighting: bright top-left sheen fading into the base colour */}
                  <LinearGradient id={`rhyme-stage-${activeRhyme.id}`} x1="0" y1="0" x2="0.6" y2="1">
                    <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.38" />
                    <Stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.06" />
                    <Stop offset="100%" stopColor="#000000" stopOpacity="0.06" />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill={stageSpec.fill} />
                <Rect width="100%" height="100%" fill={`url(#rhyme-stage-${activeRhyme.id})`} />
              </Svg>
            </View>
            {/* Scalloped curtain */}
            <View pointerEvents="none" style={styles.curtain}>
              {Array.from({ length: 14 }).map((_, i) => (
                <View key={i} style={[styles.curtainScallop, { backgroundColor: i % 2 === 0 ? clayTones.coral.c : clayTones.coral.d }]} />
              ))}
            </View>
            <FloatingSparkles emojis={['🎵', '🎶', '✨', '⭐']} count={8} seed={activeRhymeIndex + 7} size={20} opacity={0.9} />
            <View style={styles.spotlight} />
            <StageStar rhymeId={activeRhyme.id} emoji={activeRhyme.themeEmoji} playing={isPlaying} />
            <View style={styles.stageFloor} />
            <View style={styles.stageTitleWrap}>
              <Text style={[styles.stageTitle, isNarrowLangBar && styles.stageTitleNarrow]} numberOfLines={3}>
                {activeRhyme.title}
              </Text>
              {Boolean(getRhymeDisplayTitleSecondary(activeRhyme, appLang)) && (
                <Text style={styles.stageSubtitle} numberOfLines={2} ellipsizeMode="tail">
                  {getRhymeDisplayTitleSecondary(activeRhyme, appLang)}
                </Text>
              )}
            </View>
          </View>

          {/* Karaoke */}
          <View style={styles.karaoke}>
            <View style={styles.karaokeTopRow}>
              <RhythmBars playing={isPlaying} color={stageSpec.fill} />
              <Text style={[styles.lineCounter, eyeComfort && { color: BEDTIME_THEME.textMuted }]}>
                {formatNumberDigits(currentLineIndex + 1, selectedLang)} / {formatNumberDigits(activeRhyme.lines.length, selectedLang)}
              </Text>
            </View>

            {prevLine ? (
              <Text
                style={[styles.fadedLine, eyeComfort && { color: BEDTIME_THEME.textMuted }]}
                numberOfLines={2}
                ellipsizeMode="tail"
              >
                {prevLine.main}
              </Text>
            ) : null}

            <Animated.View style={{ transform: [{ scale: linePop }] }}>
              <SpeechBubble tone={stageTone} pointer="none">
                <Text style={[styles.karaokeLine, { color: stageSpec.text }]}>{currentLine?.main}</Text>
                {Boolean(currentLine && getRhymeDisplaySubtitle(currentLine, activeRhyme.categoryLang, appLang)) && (
                  <Text style={styles.karaokeSub} numberOfLines={2} ellipsizeMode="tail">
                    {getRhymeDisplaySubtitle(currentLine!, activeRhyme.categoryLang, appLang)}
                  </Text>
                )}
              </SpeechBubble>
            </Animated.View>

            {nextLine ? (
              <Text
                style={[styles.fadedLine, eyeComfort && { color: BEDTIME_THEME.textMuted }]}
                numberOfLines={2}
                ellipsizeMode="tail"
              >
                {nextLine.main}
              </Text>
            ) : null}

            <View style={styles.lineDots}>
              {activeRhyme.lines.map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.lineDot,
                    i < currentLineIndex && { backgroundColor: stageSpec.tintBorder },
                    i === currentLineIndex && { backgroundColor: stageSpec.fill, width: 20 },
                  ]}
                />
              ))}
            </View>

            {/* Chunky arcade controls */}
            {(() => {
              const playPauseLabel = isPlaying
                ? tr({ gu: 'રોકો', hi: 'रोकें', en: 'Pause' })
                : hasStudioAudio ? tr({ gu: 'ગીત વગાડો', hi: 'गीत बजाएं', en: 'Play Song' }) : readAloudLabel;
              const sideCtrlCompactStyle = isCompactPlayBtn ? { width: 52, minWidth: 52 } : null;
              return (
                <View style={styles.controlsRow}>
                  {currentLineIndex > 0 ? (
                    <ClayButton
                      tone="purple"
                      size="lg"
                      sound={false}
                      onPress={handlePreviousLine}
                      accessibilityLabel={accessibilityText(language, "Previous line")}
                      style={[styles.sideCtrl, sideCtrlCompactStyle]}
                    >
                      <Glyph name="back" size={24} color="#FFFFFF" strokeWidth={3.6} />
                    </ClayButton>
                  ) : (
                    <View style={[styles.sideCtrl, sideCtrlCompactStyle]} />
                  )}
                  <ClayButton
                    tone={isPlaying ? 'orange' : 'coral'}
                    size="lg"
                    sound={false}
                    onPress={handleTogglePlaySong}
                    accessibilityLabel={playPauseLabel}
                    style={[styles.playCtrl, isCompactPlayBtn && styles.playCtrlCompact]}
                    icon={
                      <Glyph
                        name={isPlaying ? 'pause' : 'play'}
                        size={isCompactPlayBtn ? 24 : 22}
                        color={isPlaying ? clayTones.orange.ink : '#FFFFFF'}
                        strokeWidth={3.2}
                      />
                    }
                    title={isCompactPlayBtn ? undefined : playPauseLabel}
                  />
                  <ClayButton
                    tone="green"
                    size="lg"
                    sound={false}
                    onPress={handleNextLine}
                    accessibilityLabel={accessibilityText(language, "Next line")}
                    style={[styles.sideCtrl, sideCtrlCompactStyle]}
                  >
                    <Glyph name="next" size={24} color="#FFFFFF" strokeWidth={3.6} />
                  </ClayButton>
                </View>
              );
            })()}
          </View>
        </View>

        {/* All lyrics: tap any line to hear it */}
        <View
          style={[
            styles.lyricsCard,
            eyeComfort && { backgroundColor: BEDTIME_THEME.cardBg, borderColor: BEDTIME_THEME.cardBorder },
          ]}
        >
          <Text style={[styles.lyricsHeading, eyeComfort && { color: BEDTIME_THEME.textWarm }]}>
            {tr({ gu: 'આખું ગીત', hi: 'पूरा गीत', en: 'All the words' })}
          </Text>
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
                    borderBottomColor: stageSpec.fill,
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
                    { backgroundColor: isCurrent ? stageSpec.fill : (eyeComfort ? BEDTIME_THEME.pillBg : '#F3EEFA'), borderBottomColor: isCurrent ? stageSpec.edge : (eyeComfort ? BEDTIME_THEME.pillBg : '#E3D8F1') },
                  ]}
                >
                  <Text
                    style={[
                      styles.lineNumText,
                      { color: isCurrent ? stageSpec.onFill : (eyeComfort ? BEDTIME_THEME.textMuted : kidPalette.inkMuted) },
                    ]}
                  >
                    {formatNumberDigits(idx + 1, selectedLang)}
                  </Text>
                </View>
                <View style={styles.lineContent}>
                  <Text
                    style={[
                      styles.linePrimary,
                      eyeComfort && { color: BEDTIME_THEME.textBody },
                      isCurrent && { color: eyeComfort ? BEDTIME_THEME.textWarm : stageSpec.text },
                    ]}
                  >
                    {line.main}
                  </Text>
                  {Boolean(getRhymeDisplaySubtitle(line, activeRhyme.categoryLang, appLang)) && (
                    <Text style={[styles.lineSub, eyeComfort && { color: BEDTIME_THEME.textMuted }]}>
                      {getRhymeDisplaySubtitle(line, activeRhyme.categoryLang, appLang)}
                    </Text>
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
          <Text style={styles.rewardText}>
            {tr({
              gu: 'આખું ગીત સાંભળીને +૧૦ ગોલ્ડ કોઈન મેળવો! ⭐',
              hi: 'पूरा गीत सुनकर +१० सिक्के अर्जित करें! ⭐',
              en: 'Listen to the full song to earn +10 Gold Coins! ⭐',
            })}
          </Text>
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
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderBottomWidth: 3,
    borderBottomColor: 'rgba(0,0,0,0.12)',
  },
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    padding: 16,
    paddingBottom: 64,
    maxWidth: 760,
    width: '100%',
    alignSelf: 'center',
    gap: 16,
  },
  containerNarrow: {
    paddingHorizontal: 12,
  },
  playbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 10,
    backgroundColor: clayTones.coral.c,
    borderRadius: 28,
    borderTopWidth: 2,
    borderTopColor: clayTones.coral.hi,
    borderBottomWidth: 6,
    borderBottomColor: clayTones.coral.d,
    paddingLeft: 8,
    paddingRight: 22,
    paddingVertical: 8,
    minHeight: 56,
    shadowColor: '#32235A',
    shadowOffset: { width: 3, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 4,
  },
  playbackBannerTitle: {
    flexShrink: 1,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '900',
    color: '#FFFFFF',
    textShadowColor: clayTones.coral.d,
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 1,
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
    width: 136,
    minHeight: 146,
    borderRadius: 24,
    borderTopWidth: 2,
    borderBottomWidth: 7,
    padding: 10,
    alignItems: 'center',
    gap: 6,
    shadowColor: '#32235A',
    shadowOffset: { width: 3, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 4,
  },
  songEmojiBubble: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
  },
  songEmoji: {
    fontSize: 32,
  },
  songTitle: {
    fontSize: 15,
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 21,
  },
  stageCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 30,
    borderTopWidth: 2,
    borderTopColor: '#FFFFFF',
    borderBottomWidth: 9,
    overflow: 'hidden',
    shadowColor: '#32235A',
    shadowOffset: { width: 4, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 6,
  },
  stage: {
    height: 260,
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
    borderBottomWidth: 4,
    borderBottomColor: 'rgba(0,0,0,0.12)',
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
    backgroundColor: 'rgba(43,39,87,0.12)',
    borderTopWidth: 3,
    borderTopColor: 'rgba(255,255,255,0.28)',
  },
  stageTitleWrap: {
    position: 'absolute',
    bottom: 10,
    left: 14,
    right: 14,
    alignItems: 'center',
  },
  stageTitle: {
    fontSize: 24,
    lineHeight: 32,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
    textShadowColor: 'rgba(43,39,87,0.45)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 0,
  },
  stageTitleNarrow: {
    fontSize: 19,
    lineHeight: 24,
  },
  stageSubtitle: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    textShadowColor: 'rgba(43,39,87,0.35)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 0,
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
    fontSize: 15,
    fontWeight: '900',
    color: clayInk.sub,
  },
  fadedLine: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    color: kidPalette.inkFaint,
    textAlign: 'center',
  },
  karaokeLine: {
    fontSize: 26,
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 38,
  },
  karaokeSub: {
    fontSize: 15,
    fontWeight: '700',
    color: kidPalette.inkMuted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 22,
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
    backgroundColor: '#E6DCF2',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: 6,
  },
  sideCtrl: {
    width: 60,
    minWidth: 60,
  },
  playCtrl: {
    flex: 1,
    minWidth: 0,
  },
  playCtrlCompact: {
    flex: 0,
    width: 72,
    minWidth: 72,
  },
  lyricsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    borderTopWidth: 2,
    borderTopColor: '#FFFFFF',
    borderBottomWidth: 7,
    borderBottomColor: '#E6DCF2',
    padding: 14,
    gap: 8,
    shadowColor: '#32235A',
    shadowOffset: { width: 3, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 4,
  },
  lyricsHeading: {
    fontSize: 19,
    fontWeight: '900',
    color: clayInk.ink,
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
    borderBottomWidth: 4,
    minHeight: 56,
  },
  lineNum: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 3,
  },
  lineNumText: {
    fontSize: 15,
    fontWeight: '900',
  },
  lineContent: {
    flex: 1,
  },
  linePrimary: {
    fontSize: 17,
    fontWeight: '800',
    color: clayInk.ink,
    lineHeight: 25,
  },
  lineSub: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
    color: clayInk.sub,
    marginTop: 2,
  },
  lineNote: {
    fontSize: 20,
  },
  rewardPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: clayTones.yellow.c,
    borderRadius: 26,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 2,
    borderTopColor: clayTones.yellow.hi,
    borderBottomWidth: 6,
    borderBottomColor: clayTones.yellow.d,
    shadowColor: '#32235A',
    shadowOffset: { width: 3, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 4,
  },
  rewardEmoji: {
    fontSize: 22,
  },
  rewardText: {
    flex: 1,
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '900',
    color: clayTones.yellow.ink,
  },
  eyeComfortBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  eyeComfortPill: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1.5,
    borderTopColor: '#FFFFFF',
    borderBottomWidth: 5,
    borderBottomColor: clayTones.yellow.c,
    borderRadius: 22,
    paddingHorizontal: 14,
    minHeight: 42,
    justifyContent: 'center',
  },
  eyeComfortPillActive: {
    backgroundColor: BEDTIME_THEME.barBg,
    borderColor: '#FBBF24',
  },
  eyeComfortPillText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#8A4B00',
  },
  eyeComfortPillTextActive: {
    color: '#FDE68A',
  },
});
