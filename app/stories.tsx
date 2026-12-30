import { accessibilityText } from '../src/localization/accessibility';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  View, Text, StyleSheet, ScrollView, FlatList, Platform, Animated, Easing, Pressable, useWindowDimensions, Modal,
  TextInput, TouchableOpacity, Image,
  type DimensionValue
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Defs, LinearGradient, Stop, Rect, Path } from 'react-native-svg';
import { Header } from '../src/components/Header';
import { BottomNav } from '../src/components/BottomNav';
import { useApp } from '../src/context/AppContext';
import { soundEffects } from '../src/services/soundEffects';
import { audioService } from '../src/services/audioService';
import { apiService } from '../src/services/apiService';
import { WordGlowReader } from '../src/components/common/WordGlowReader';
import { formatChildName } from '../src/utils/nameTransliterator';
import { GoldCoinIcon, GoldCoinStack } from '../src/components/common/GoldCoinIcon';
import {
  MAGIC_COMPANIONS,
  MAGIC_THEMES,
  MAGIC_TOOLS,
  generatePersonalizedStory,
} from '../src/utils/magicStoryGenerator';
import { ConfettiCelebration } from '../src/components/common/ConfettiCelebration';
import { ClayButton } from '../src/components/clay';
import { FloatingSparkles, SpeechBubble, CornerRibbon, Glyph, useKidDialog } from '../src/components/fun';
import { STORIES_DATA, StoryBook, StoryScene, StoryChoiceOption, type StoryChoice } from '../src/data/storiesData';
import { getStoryReadingMinutes, getStoryDifficulty, getStoryCategoryMeta } from '../src/utils/storyMeta';
import { StoryIllustration } from '../src/components/story/StoryIllustration';
import { composeCover, getSceneComposition, resolveStoryCover, resolveStoryScene } from '../src/utils/storyArt';
import { MagicStoryWizard, MagicStoryChoice } from '../src/components/story/MagicStoryWizard';
import { STORY_IMAGE_MAP, MAGIC_UI_ART } from '../src/utils/imageHelper';
import { HorizontalScrollRow } from '../src/components/common/HorizontalScrollRow';
import { resolveOfflineMediaSource } from '../src/utils/remoteAssets';
import { formatNumberDigits, getTextLanguage } from '../src/utils/languageData';
import { kidPalette as kidPaletteBase, kidBackdrops, kidRadii, toneAt, KidTone, type ToneSpec } from '../src/theme/kidTheme';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { useScreenActive } from '../src/hooks/useScreenActive';
import { useReduceMotion } from '../src/hooks/useReduceMotion';
import { SkeletonGrid } from '../src/components/common/SkeletonCard';
import { spacing, radii, shadows } from '../src/theme/spacing';
import { AppLanguage } from '../src/types';
import * as Art from '../src/components/art3d/Art3D';
import { VolumeIcon } from '../src/components/fun';
import { Remote3DImage } from '../src/components/common/Remote3DImage';
import { getTodayDateKey } from '../src/services/storageService';
import { getScopedStorageKey, loadScopedStringSet } from '../src/utils/dailyLocks';
import { webStyle } from '../src/utils/webStyle';
import { useEyeComfortMode, BEDTIME_THEME } from '../src/utils/eyeComfortMode';
import type { ImageAsset } from '../src/utils/remoteAssets';
import { Text as CloudBaseText, StyleSheet as CloudSheet, type TextProps as CloudTextBaseProps } from 'react-native';
import { scriptOf as cloudScriptOf } from '../src/components/cloud/CloudText';
import { GradientFill } from '../src/components/cloud/primitives';
import { HighlightHeadline } from '../src/components/cloud';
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

/** Cloud Glass versions of the kid tone specs (same shape, calmer P3 palette: indigo, peach, rose, mint, navy). */
const kidTones: Record<KidTone, ToneSpec> = {
  sky: { fill: '#7C79E6', edge: '#6E6AE0', text: '#4F4BC4', onFill: '#FFFFFF', tint: '#F1EFFF', tintBorder: '#E2DEFD' },
  sun: { fill: '#F9A877', edge: '#F79A63', text: '#B4561C', onFill: '#1F2340', tint: '#FFF3EA', tintBorder: '#FFDFCB' },
  coral: { fill: '#FF6B81', edge: '#E5506A', text: '#C2324B', onFill: '#FFFFFF', tint: '#FFF1F4', tintBorder: '#FFDCE4' },
  mint: { fill: '#4CC38A', edge: '#3FB57E', text: '#1E7A50', onFill: '#FFFFFF', tint: '#EEFBF5', tintBorder: '#D3F1E3' },
  lavender: { fill: '#1F2340', edge: '#1F2340', text: '#4F4BC4', onFill: '#FFFFFF', tint: '#F1EFFF', tintBorder: '#E2DEFD' },
  white: { fill: '#FFFFFF', edge: '#FFFFFF', text: '#1F2340', onFill: '#1F2340', tint: '#FFFFFF', tintBorder: '#FFFFFF' },
};

/** Cloud Glass ink and borders on top of the shared kid palette. */
const kidPalette = {
  ...kidPaletteBase,
  ink: '#1F2340',
  inkSoft: '#1F2340',
  inkMuted: '#6B6F8E',
  inkFaint: '#9A9CB8',
  border: '#FFFFFF',
  softBorder: '#FFFFFF',
};


const useNative = Platform.OS !== 'web';

function getStoryTitle(story: StoryBook, lang: string): string {
  if (lang === 'en') return story.titleEn;
  if (lang === 'hi') return story.titleHi || story.titleGu;
  return story.titleGu;
}

function getStoryMoral(story: StoryBook, lang: string): string {
  if (lang === 'en') return story.moralEn;
  if (lang === 'hi') return story.moralHi || story.moralGu;
  return story.moralGu;
}

function getSceneText(scene: StoryScene, lang: string): string {
  if (lang === 'en') return scene.textEn;
  if (lang === 'hi') return scene.textHi || scene.textGu;
  return scene.textGu;
}

function getChoiceQuestion(choice: StoryChoice | undefined, lang: string): string {
  if (!choice) return '';
  if (lang === 'en') return choice.questionEn;
  if (lang === 'hi') return choice.questionHi || choice.questionGu;
  return choice.questionGu;
}

function getChoiceOptionText(opt: StoryChoiceOption, lang: string): string {
  if (lang === 'en') return opt.textEn;
  if (lang === 'hi') return opt.textHi || opt.textGu;
  return opt.textGu;
}

function getChoiceFeedback(opt: StoryChoiceOption, lang: string): string {
  if (lang === 'en') return opt.feedbackEn;
  if (lang === 'hi') return opt.feedbackHi || opt.feedbackGu;
  return opt.feedbackGu;
}

type Tri = { gu: string; hi: string; en: string };
const tr = (lang: string, s: Tri) => (lang === 'gu' ? s.gu : lang === 'hi' ? s.hi : s.en);

/** Two-stop soft gradient backdrop (works on web + native via react-native-svg). */
const GradientStage: React.FC<{ id: string; from: string; to: string; radius?: number }> = ({ id, from, to, radius = 0 }) => (
  <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0.4" y2="1">
          <Stop offset="0%" stopColor={from} stopOpacity="1" />
          <Stop offset="100%" stopColor={to} stopOpacity="1" />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  </View>
);

/** Magical book cover in the story catalogue. */
const BookCover = React.memo<{
  story: StoryBook;
  index: number;
  lang: AppLanguage;
  isRead: boolean;
  width: DimensionValue;
  /** Wide story-of-the-day banner (08_stories) instead of a shelf card. */
  hero?: boolean;
  onOpen: () => void;
}>(({ story, index, lang, isRead, width, hero = false, onOpen }) => {
  const cat = getStoryCategoryMeta(story.category, lang);
  const mins = getStoryReadingMinutes(story, lang);
  const level = getStoryDifficulty(story, lang);
  const press = useRef(new Animated.Value(0)).current;
  const scale = press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.96] });
  const translateY = press.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });
  const { height: windowH } = useWindowDimensions();
  const heroH = Math.round(Math.min(230, Math.max(170, windowH * 0.24)));
  const meta = `${formatNumberDigits(mins, lang)} ${tr(lang, { gu: 'મિનિટ', hi: 'मिनट', en: 'min' })} · ${formatNumberDigits(story.scenes.length, lang)} ${tr(lang, { gu: 'પાનાં', hi: 'पृष्ठ', en: 'pages' })}`;

  return (
    <Pressable
      onPress={onOpen}
      onPressIn={() => Animated.timing(press, { toValue: 1, duration: 80, useNativeDriver: useNative }).start()}
      onPressOut={() => Animated.spring(press, { toValue: 0, friction: 4, tension: 150, useNativeDriver: useNative }).start()}
      accessibilityRole="button"
      accessibilityLabel={`${getStoryTitle(story, lang)}, ${mins} min`}
      style={[{ width, display: 'flex', flexDirection: 'column' }, webStyle({ cursor: 'pointer' })]}
    >
      <Animated.View style={[styles.book, hero && styles.bookHero, { transform: [{ scale }, { translateY }] }]}>
        {/* Illustrated cover art: real artwork when available, otherwise a drawn storybook scene */}
        <StoryIllustration
          image={resolveStoryCover(story, STORY_IMAGE_MAP)}
          composition={composeCover(story)}
          artId={`cover-${story.id}`}
          height={hero ? heroH : 128}
          radius={hero ? 27 : 18}
          actorSize={hero ? 96 : 66}
          hero={story.coverEmoji}
          accessibilityLabel={getStoryTitle(story, lang)}
        />
        {isRead && !hero && <CornerRibbon label={tr(lang, { gu: 'વાંચી', hi: 'पढ़ी', en: 'Read' })} tone="mint" />}

        {hero ? (
          <>
            <GradientFill colors={['rgba(25,28,58,0)', 'rgba(25,28,58,0.82)']} angle={180} radius={27} />
            <View style={styles.heroTag}>
              <CText style={styles.heroTagText}>{cat.label}</CText>
            </View>
            <View style={styles.heroCopy}>
              <View style={styles.heroCopyText}>
                <CText style={styles.heroTitle} numberOfLines={2}>{getStoryTitle(story, lang)}</CText>
                <CText style={styles.heroMeta} numberOfLines={1}>{meta}</CText>
              </View>
              <View style={styles.readPill}>
                <VolumeIcon size={18} color={cloudColors.navy} strokeWidth={2.6} />
                <CText style={styles.readPillText} numberOfLines={1}>
                  {tr(lang, { gu: 'વાર્તા સાંભળો', hi: 'कहानी सुनें', en: 'Listen to Story' })}
                </CText>
              </View>
            </View>
          </>
        ) : (
          <View style={styles.bookBody}>
            <CText style={styles.bookTitle} numberOfLines={2}>{getStoryTitle(story, lang)}</CText>
            <View style={styles.bookFooter}>
              <View style={styles.bookFooterText}>
                <CText style={styles.pagesText} numberOfLines={1}>{meta}</CText>
                <View style={styles.difficultyStarsRow} accessibilityLabel={`Difficulty ${level} of 3`}>
                  {[1, 2, 3].map((starIdx) => (
                    <Glyph key={starIdx} name="star" size={13} color={starIdx <= level ? '#F5B400' : '#D9D6F2'} strokeWidth={2.4} />
                  ))}
                </View>
              </View>
              <View style={styles.playDot}>
                <Glyph name="play" size={14} color={cloudColors.navy} strokeWidth={2.6} />
              </View>
            </View>
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
});

/** 3D quest badge for a saved magic story (its cover emoji is the quest's emoji). */
function getMagicCoverArt(story: StoryBook): ImageAsset | null {
  return MAGIC_THEMES.find((t) => t.emoji === story.coverEmoji)?.image ?? null;
}

const THEME_TONE_MAP: Record<string, KidTone> = {
  rainbow: 'sky',
  cloud: 'sun',
  space: 'lavender',
  icecream: 'coral',
  dino: 'mint',
  ocean: 'sky',
};

/** Magical 3D book cover for stories created by the child */
const SavedStoryCover = React.memo<{
  story: StoryBook;
  lang: AppLanguage;
  onOpen: () => void;
}>(({ story, lang, onOpen }) => {
  const press = useRef(new Animated.Value(0)).current;
  const scale = press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.96] });
  const translateY = press.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });

  // Resolve theme, companion and colors
  const idParts = story.id ? story.id.split('-') : [];
  const themeId = idParts.length > 1 ? idParts[1] : '';
  const companionId = idParts.length > 2 ? idParts[2] : '';

  const theme =
    MAGIC_THEMES.find((t) => t.id === themeId || t.emoji === story.coverEmoji) ||
    MAGIC_THEMES.find((t) => t.emoji === story.coverEmoji) ||
    MAGIC_THEMES[0];

  const companion = MAGIC_COMPANIONS.find((c) => c.id === companionId);
  const coverArt = theme?.image ?? getMagicCoverArt(story);
  const title = getStoryTitle(story, lang);

  const cardTone: KidTone = THEME_TONE_MAP[theme?.id] || 'lavender';
  const spec = kidTones[cardTone];
  const stageBg = theme?.bgColor || spec.tint;
  const themeBadge =
    lang === 'gu' ? theme?.badgeGu : lang === 'hi' ? theme?.badgeHi : theme?.badgeEn;

  return (
    <Pressable
      onPress={onOpen}
      onPressIn={() => Animated.timing(press, { toValue: 1, duration: 80, useNativeDriver: useNative }).start()}
      onPressOut={() => Animated.spring(press, { toValue: 0, friction: 4, tension: 150, useNativeDriver: useNative }).start()}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={[styles.savedBookWrap, webStyle({ cursor: 'pointer' })]}
    >
      <Animated.View
        style={[
          styles.savedBook,
          {
            borderColor: spec.tintBorder,
            borderBottomColor: spec.edge,
          },
          cloudShadow.small,
          { transform: [{ scale }, { translateY }] },
        ]}
      >
        {/* Cover illustration stage with vibrant pastel backdrop and halo */}
        <View style={[styles.savedStage, { backgroundColor: stageBg, borderBottomColor: spec.tintBorder }]}>
          <GradientStage id={`mgrad-${story.id}`} from={stageBg} to="#FFFFFF" radius={0} />

          {/* Magical sparkle stars */}
          <CText style={styles.savedSparkleTopLeft}>✨</CText>
          <CText style={styles.savedSparkleBottomRight}>✨</CText>

          {/* Luminous circular halo for 3D Quest art */}
          <View style={styles.savedStageHalo}>
            {coverArt ? (
              <Remote3DImage
                source={coverArt}
                style={styles.savedStageArt}
                contentFit="contain"
                fallback={<CText style={styles.savedStageEmoji}>{story.coverEmoji}</CText>}
              />
            ) : (
              <CText style={styles.savedStageEmoji}>{story.coverEmoji}</CText>
            )}
          </View>

          {/* Clean modern floating pill badge for Magic */}
          <View style={styles.savedMagicPill}>
            <Glyph name="sparkle" size={10} color="#7C79E6" strokeWidth={2.8} />
            <CText style={styles.savedMagicPillText}>
              {tr(lang, { gu: 'જાદુઈ', hi: 'जादुई', en: 'AI Magic' })}
            </CText>
          </View>

          {/* Companion friend circular cameo */}
          {companion?.image && (
            <View style={[styles.savedCompanionCameo, { borderColor: spec.edge }]}>
              <Remote3DImage
                source={companion.image}
                style={styles.savedCompanionCameoImg}
                fallback={<CText style={{ fontSize: 20 }}>{companion.emoji}</CText>}
              />
            </View>
          )}
        </View>

        <View style={styles.savedBody}>
          <View style={styles.savedBadgeRow}>
            <View style={[styles.savedBadge, { backgroundColor: spec.tint, borderColor: spec.tintBorder }]}>
              <Glyph name="sparkle" size={10} color={spec.text} strokeWidth={2.8} />
              <CText style={[styles.savedBadgeText, { color: spec.text }]}>
                {themeBadge || tr(lang, { gu: 'મારી વાર્તા', hi: 'मेरी कहानी', en: 'My Story' })}
              </CText>
            </View>
            <View style={styles.savedPagesBadge}>
              <Glyph name="page" size={11} color={kidPalette.inkMuted} strokeWidth={2.6} />
              <CText style={styles.savedPagesText}>
                {formatNumberDigits(story.scenes.length, lang)} {tr(lang, { gu: 'પાનાં', hi: 'पृष्ठ', en: 'pages' })}
              </CText>
            </View>
          </View>

          <View style={styles.savedStoryTitleBox}>
            <CText style={styles.savedTitle} numberOfLines={2}>
              {title}
            </CText>
          </View>

          <View
            style={[
              styles.savedReadPill,
              {
                backgroundColor: spec.fill,
                borderBottomColor: spec.edge,
              },
            ]}
          >
            <VolumeIcon size={15} color={spec.onFill} strokeWidth={2.6} />
            <CText style={[styles.savedReadPillText, { color: spec.onFill }]}>
              {tr(lang, { gu: 'વાર્તા સાંભળો', hi: 'कहानी सुनें', en: 'Listen to Story' })}
            </CText>
          </View>
        </View>
      </Animated.View>
    </Pressable>
  );
});

/**
 * Selectable 3D chip for the Magic Story Maker: [3D PNG] + bold name.
 * Selected -> 2.5px tone border, tint background, tone lip, springs to 1.05.
 * Idle     -> white card, #FFFFFF border, neutral lip.
 */
const MagicChip: React.FC<{
  image: ImageAsset;
  label: string;
  selected: boolean;
  tone: KidTone;
  onPress: () => void;
  imageSize?: number;
  width?: DimensionValue;
}> = ({ image, label, selected, tone, onPress, imageSize = 64, width }) => {
  const spec = kidTones[tone];
  const scale = useRef(new Animated.Value(selected ? 1.05 : 1)).current;
  useEffect(() => {
    Animated.spring(scale, { toValue: selected ? 1.05 : 1, friction: 4, tension: 170, useNativeDriver: useNative }).start();
  }, [selected, scale]);
  return (
    <Animated.View style={[{ transform: [{ scale }] }, width ? { width } : null]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={label}
        style={[
          styles.magicChip,
          selected
            ? { backgroundColor: spec.tint, borderColor: spec.fill, borderBottomColor: spec.edge, borderWidth: 2.5 }
            : null,
          webStyle({ cursor: 'pointer' }),
        ]}
      >
        <Remote3DImage
          source={image}
          style={{ width: imageSize, height: imageSize }}
          fallback={<Glyph name="sparkle" size={Math.round(imageSize * 0.6)} color="#A78BFA" />}
        />
        <CText style={styles.magicChipLabel} numberOfLines={2}>
          {label}
        </CText>
      </Pressable>
    </Animated.View>
  );
};

export default function StoryModeScreen() {
  const router = useRouter();
  const { language, speak, claimLocalCoinReward, completeLesson, progress, voiceRate } = useApp();
  const { width: screenW } = useWindowDimensions();
  // Alert.alert is a no-op on react-native-web; KidDialog works on every platform.
  const { dialog: kidDialog, notify } = useKidDialog();

  const [stories, setStories] = useState<StoryBook[]>(STORIES_DATA);
  const [isLoadingStories, setIsLoadingStories] = useState<boolean>(STORIES_DATA.length === 0);
  const [selectedStory, setSelectedStory] = useState<StoryBook | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [choiceFeedback, setChoiceFeedback] = useState<{ text: string; good: boolean } | null>(null);
  const [isStoryFinished, setIsStoryFinished] = useState<boolean>(false);
  const [isNarrating, setIsNarrating] = useState<boolean>(false);

  // Personalized AI Magic Storyteller State
  const [showMagicModal, setShowMagicModal] = useState<boolean>(false);
  const [magicChildName, setMagicChildName] = useState<string>('');
  const [selectedCompanionId, setSelectedCompanionId] = useState<string>('lion');
  const [selectedThemeId, setSelectedThemeId] = useState<string>('rainbow');
  const [selectedToolId, setSelectedToolId] = useState<string>('wand');
  const [savedMagicStories, setSavedMagicStories] = useState<StoryBook[]>([]);

  useEffect(() => {
    if (progress?.childName && !magicChildName) {
      setMagicChildName(progress.childName);
    }
  }, [progress?.childName, magicChildName]);

  useEffect(() => {
    const magicKey = getScopedStorageKey('@kidszone_magic_stories');
    let active = true;
    setSavedMagicStories([]);
    AsyncStorage.getItem(magicKey).catch(() => null).then((val) => {
      if (!active || !val) return;
      try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) {
          setSavedMagicStories(parsed);
        }
      } catch { }
    });
    return () => {
      active = false;
    };
  }, [progress?.childName]);

  const handleCreateMagicStory = async (choice?: MagicStoryChoice) => {
    stopAllAudio();
    soundEffects.playLevelUp();
    const heroName = (choice?.childName || magicChildName || '').trim() || progress?.childName || '';
    const newStory = generatePersonalizedStory({
      childName: heroName,
      companionId: choice?.companionId || selectedCompanionId,
      themeId: choice?.themeId || selectedThemeId,
      toolId: choice?.toolId || selectedToolId,
    });

    const updated = [newStory, ...savedMagicStories.filter((s) => s.id !== newStory.id)].slice(0, 10);
    setSavedMagicStories(updated);
    try {
      await AsyncStorage.setItem(getScopedStorageKey('@kidszone_magic_stories'), JSON.stringify(updated));
    } catch { }

    setShowMagicModal(false);
    startStory(newStory);
  };

  const handleClearMagicStories = async () => {
    soundEffects.playBubblePop();
    setSavedMagicStories([]);
    try {
      await AsyncStorage.removeItem(getScopedStorageKey('@kidszone_magic_stories'));
    } catch { }
  };
  const pageAnim = useRef(new Animated.Value(1)).current;
  const pillAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const finishingStoryRef = useRef(false);
  const [storyCoinsEarned, setStoryCoinsEarned] = useState(false);
  const [eyeComfort, toggleEyeComfort] = useEyeComfortMode();

  const handleToggleEyeComfort = useCallback(() => {
    soundEffects.playBubblePop();
    toggleEyeComfort();
  }, [toggleEyeComfort]);

  // Page pill bounces in whenever the page (or finish state) changes.
  useEffect(() => {
    pillAnim.setValue(0);
    Animated.spring(pillAnim, { toValue: 1, friction: 4, tension: 160, useNativeDriver: useNative }).start();
  }, [currentPage, isStoryFinished, pillAnim]);

  const isStoryScreenActive = useScreenActive();
  const storyReduceMotion = useReduceMotion();
  // Speaker pulses (with a glowing halo) while the story is being narrated.
  useEffect(() => {
    if (!isNarrating || !isStoryScreenActive || storyReduceMotion) {
      pulseAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 650, easing: Easing.out(Easing.quad), useNativeDriver: useNative }),
        Animated.timing(pulseAnim, { toValue: 0, duration: 650, easing: Easing.in(Easing.quad), useNativeDriver: useNative }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isNarrating, pulseAnim, isStoryScreenActive, storyReduceMotion]);

  useEffect(() => {
    let isMounted = true;
    apiService
      .fetchStories(language)
      .then((fetched) => {
        if (isMounted && fetched && fetched.length > 0) {
          setStories(fetched);
        }
      })
      .finally(() => {
        if (isMounted) setIsLoadingStories(false);
      });
    return () => {
      isMounted = false;
    };
  }, [language]);

  const narrationEpochRef = useRef<number>(0);
  const choiceQuestionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFocusedRef = useRef<boolean>(true);

  const clearChoiceQuestionTimer = useCallback(() => {
    if (choiceQuestionTimerRef.current) {
      clearTimeout(choiceQuestionTimerRef.current);
      choiceQuestionTimerRef.current = null;
    }
  }, []);

  const stopAllAudio = useCallback(() => {
    narrationEpochRef.current += 1;
    clearChoiceQuestionTimer();
    try {
      audioService.stop();
      soundEffects.stopAnimalSound();
    } catch { }
    setIsNarrating(false);
  }, [clearChoiceQuestionTimer]);

  const handleBack = () => {
    if (selectedStory) {
      backToShelf();
      return;
    }
    stopAllAudio();
    soundEffects.playBubblePop();
    try {
      if (router.canGoBack()) {
        router.back();
        return;
      }
    } catch { }
    router.replace('/home');
  };

  // Automatically silence audio any time a story is closed or left
  useEffect(() => {
    if (!selectedStory) {
      stopAllAudio();
    }
  }, [selectedStory, stopAllAudio]);

  // Silence audio when screen unmounts or browser back button is used
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handlePop = () => {
        stopAllAudio();
      };
      window.addEventListener('popstate', handlePop);
      return () => {
        window.removeEventListener('popstate', handlePop);
        stopAllAudio();
      };
    }
    return () => {
      stopAllAudio();
    };
  }, [stopAllAudio]);

  // Silence audio when screen loses focus in navigation stack
  useFocusEffect(
    React.useCallback(() => {
      isFocusedRef.current = true;
      return () => {
        isFocusedRef.current = false;
        stopAllAudio();
      };
    }, [stopAllAudio])
  );

  const activeLang = (language || 'gu') as AppLanguage;
  const textLang = activeLang === 'hi' ? 'hi' : activeLang === 'en' ? 'en' : 'gu';

  /** Page-turn flourish: the book page swings in. */
  const flipIn = () => {
    pageAnim.setValue(0);
    Animated.spring(pageAnim, { toValue: 1, friction: 6, tension: 70, useNativeDriver: useNative }).start();
  };

  const narrate = (scene: StoryScene, storyOverride?: StoryBook) => {
    const storyObj = storyOverride || selectedStory;
    const epoch = ++narrationEpochRef.current;
    clearChoiceQuestionTimer();
    setIsNarrating(true);
    const sceneText = getSceneText(scene, textLang);
    const choiceQuestion =
      scene.choice && Array.isArray(scene.choice.options) && scene.choice.options.length > 0
        ? getChoiceQuestion(scene.choice, textLang)
        : '';
    audioService.narrateStory(
      sceneText,
      getTextLanguage(sceneText, textLang),
      (failed) => {
        if (narrationEpochRef.current !== epoch) return;
        setIsNarrating(false);
        if (failed) return;
        if (!isFocusedRef.current) return;
        if (!choiceQuestion) return;
        clearChoiceQuestionTimer();
        choiceQuestionTimerRef.current = setTimeout(() => {
          choiceQuestionTimerRef.current = null;
          if (!isFocusedRef.current || narrationEpochRef.current !== epoch) return;
          speakStoryLine(choiceQuestion, `choice_${scene.page}_question`, textLang, storyObj?.id);
        }, 240);
      },
      {
        storyId: storyObj?.id,
        page: scene.page,
      }
    );
  };

  const startStory = (story: StoryBook) => {
    soundEffects.playBubblePop();
    finishingStoryRef.current = false;
    setStoryCoinsEarned(false);
    setSelectedStory(story);
    setCurrentPage(1);
    setIsStoryFinished(false);
    setChoiceFeedback(null);
    flipIn();
    narrate(story.scenes[0], story);
  };

  const handleToggleReadScene = (scene: StoryScene) => {
    if (isNarrating) {
      stopAllAudio();
      return;
    }
    soundEffects.playBubblePop();
    narrate(scene);
  };

  const rewardedChoicesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const choiceScopeKey = getScopedStorageKey('@kidszone_story_choices', getTodayDateKey());
    void loadScopedStringSet(choiceScopeKey).then((loaded) => {
      rewardedChoicesRef.current = loaded;
    });
  }, [selectedStory?.id]);

  /** Story lines are spoken in the story narrator's recorded voice when a clip exists, else by the normal voice. */
  const speakStoryLine = (text: string, clip: string, lang: AppLanguage, storyIdOverride?: string) => {
    setIsNarrating(false);
    const speechLang = getTextLanguage(text, lang);
    if (storyIdOverride && storyIdOverride !== selectedStory?.id) {
      void audioService.playStoryClip(text, speechLang, storyIdOverride, clip, () => speak(text, speechLang));
      return;
    }
    void audioService.playStoryClip(text, speechLang, selectedStory?.id, clip, () => speak(text, speechLang));
  };

  const handleChoice = async (opt: StoryChoiceOption) => {
    narrationEpochRef.current += 1;
    clearChoiceQuestionTimer();
    const fbText = getChoiceFeedback(opt, textLang);
    const scenePage = selectedStory?.scenes[currentPage - 1]?.page ?? currentPage;
    const fbClip = `choice_${scenePage}_${opt.isBest ? 'best' : 'try'}`;
    if (opt.isBest) {
      soundEffects.playTadaaa();
      setChoiceFeedback({ text: fbText, good: true });
      speakStoryLine(fbText, fbClip, textLang);
      // Persist once-per-day reward per choice scene so re-entering /stories cannot farm +10 coins.
      const choiceKey = `${selectedStory?.id ?? ''}:${currentPage}`;
      const choiceScopeKey = getScopedStorageKey('@kidszone_story_choices', getTodayDateKey());
      if (!rewardedChoicesRef.current.has(choiceKey)) {
        rewardedChoicesRef.current.add(choiceKey);
        await claimLocalCoinReward(choiceScopeKey, choiceKey, 10);
      }
    } else {
      soundEffects.playBuzzer();
      setChoiceFeedback({ text: fbText, good: false });
      speakStoryLine(fbText, fbClip, textLang);
    }
  };

  const handleFinishStory = async () => {
    if (!selectedStory || finishingStoryRef.current || isStoryFinished) return;
    finishingStoryRef.current = true;
    narrationEpochRef.current += 1;
    clearChoiceQuestionTimer();
    soundEffects.playTadaaa();
    setIsStoryFinished(true);
    flipIn();

    const title = getStoryTitle(selectedStory, activeLang);
    const moral = getStoryMoral(selectedStory, activeLang);

    // Pay completion bonus once per story (persisted across re-entries & profiles).
    let earnedNow = false;
    const storyBonusScopeKey = getScopedStorageKey('@kidszone_story_finish_bonus');
    try {
      const lessonRes = await completeLesson(selectedStory.id);
      if (lessonRes?.isFirstTime && storyBonusScopeKey === getScopedStorageKey('@kidszone_story_finish_bonus')) {
        earnedNow = await claimLocalCoinReward(storyBonusScopeKey, selectedStory.id, 10);
      }
    } catch { }
    setStoryCoinsEarned(earnedNow);

    const coinText = earnedNow
      ? activeLang === 'en'
        ? ' You earned 20 coins!'
        : activeLang === 'hi'
          ? ' आपने २० सिक्के जीते!'
          : ' તમને ૨૦ સિક્કા મળ્યા!'
      : '';

    const celebrationMsg =
      activeLang === 'en'
        ? `Congratulations! You finished ${title}!${coinText} ${moral}`
        : activeLang === 'hi'
          ? `बधाई हो! आपने ${title} पूरी कर ली!${coinText} ${moral}`
          : `અભિનંદન! તમે ${title} સફળતાપૂર્વક પૂર્ણ કરી લીધી!${coinText} ${moral}`;

    speakStoryLine(celebrationMsg, earnedNow ? 'finish_coins' : 'finish', activeLang);
  };

  const nextPage = () => {
    if (!selectedStory) return;
    stopAllAudio();
    soundEffects.playBubblePop();
    if (currentPage < selectedStory.scenes.length) {
      const nextIdx = currentPage;
      setCurrentPage(currentPage + 1);
      setChoiceFeedback(null);
      flipIn();
      narrate(selectedStory.scenes[nextIdx]);
    } else {
      handleFinishStory();
    }
  };

  const prevPage = () => {
    if (!selectedStory || currentPage <= 1) return;
    stopAllAudio();
    soundEffects.playBubblePop();
    const prevIdx = currentPage - 2;
    setCurrentPage(currentPage - 1);
    setChoiceFeedback(null);
    flipIn();
    if (prevIdx >= 0) narrate(selectedStory.scenes[prevIdx]);
  };

  const backToShelf = () => {
    stopAllAudio();
    soundEffects.playBubblePop();
    finishingStoryRef.current = false;
    setIsStoryFinished(false);
    setSelectedStory(null);
    setCurrentPage(1);
    setChoiceFeedback(null);
  };

  const storyIndex = selectedStory ? Math.max(0, stories.findIndex((s) => s.id === selectedStory.id)) : 0;
  const readerTone: KidTone = toneAt(storyIndex);
  const readerSpec = kidTones[readerTone];
  const completed = new Set(progress.completedLessons || []);

  // Catalogue grid: 1 column on phones, 2 on tablets, 3 on wide desktop.
  const shelfCols = screenW >= 1000 ? 3 : 2;
  const coverWidth: DimensionValue = shelfCols === 2 ? '48%' : '31.8%';

  const pillScale = pillAnim.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] });
  const speakerScale = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const haloScale = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] });
  const haloOpacity = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] });
  const pageScale = pageAnim.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] });
  const pageRotate = pageAnim.interpolate({ inputRange: [0, 1], outputRange: ['-4deg', '0deg'] });

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="storiesBgGrad" />
      {eyeComfort ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: BEDTIME_THEME.screenDimBg }]}
        />
      ) : null}
      {/* The one header: the story title while reading (its back button returns to the shelf). */}
      <Header
        title={selectedStory ? getStoryTitle(selectedStory, activeLang) : tr(activeLang, { gu: 'વાર્તાઓ', hi: 'कहानियां', en: 'Stories' })}
        showBack={true}
        onBack={handleBack}
        backHref="/home"
      />
      <ConfettiCelebration visible={isStoryFinished} language={activeLang} speakPraise={false} />

      {!selectedStory ? (
        <FlatList
          key={Platform.OS === 'web' ? `story-shelf-${shelfCols}-${stories.length}` : `story-shelf-${shelfCols}`}
          style={{ flex: 1, width: '100%' }}
          data={isLoadingStories && stories.length === 0 ? [] : stories.slice(1)}
          keyExtractor={(item) => item.id}
          numColumns={shelfCols}
          columnWrapperStyle={shelfCols > 1 ? { justifyContent: 'space-between' } : undefined}
          contentContainerStyle={[styles.container, { maxWidth: 1040, paddingHorizontal: 14, paddingTop: 4, paddingBottom: 130, gap: 14 }]}
          showsVerticalScrollIndicator={false}
          initialNumToRender={Platform.OS === 'web' ? Math.max(4, stories.length) : 4}
          maxToRenderPerBatch={Platform.OS === 'web' ? Math.max(4, stories.length) : 4}
          windowSize={Platform.OS === 'web' ? 21 : 5}
          removeClippedSubviews={Platform.OS === 'android'}
          ListHeaderComponent={
            <View style={styles.shelfContainer}>
              {/* Bedtime Eye-Comfort Mode Toggle */}
              <View style={styles.eyeComfortBar}>
                <HighlightHeadline
                  before={tr(activeLang, { gu: 'આજે કઈ ', hi: 'आज कौन सी ', en: 'Which ' })}
                  highlight={tr(activeLang, { gu: 'વાર્તા?', hi: 'कहानी?', en: 'story?' })}
                  style={styles.headline}
                />
                <TouchableOpacity
                  style={[
                    styles.eyeComfortPill,
                    eyeComfort && styles.eyeComfortPillActive,
                    webStyle({ cursor: 'pointer' }),
                  ]}
                  onPress={handleToggleEyeComfort}
                  activeOpacity={0.82}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: eyeComfort }}
                  accessibilityLabel={tr(activeLang, {
                    gu: 'રાત્રે વાંચન માટે આંખ-આરામ મોડ',
                    hi: 'रात में पढ़ने के लिए आई-कम्फर्ट मोड',
                    en: 'Bedtime Eye-Comfort Mode',
                  })}
                >
                  {eyeComfort ? <Art.MoonArt size={28} /> : <Art.SunArt size={28} />}
                </TouchableOpacity>
              </View>

              {/* 2. My Created Stories (if any) */}
              {savedMagicStories.length > 0 && (
                <View style={styles.savedMagicSection}>
                  <View style={styles.savedMagicHeaderRow}>
                    <View style={styles.savedMagicHeaderLeft}>
                      <Glyph name="star" size={18} color="#FFC23D" />
                      <CText style={styles.savedMagicHeading}>
                        {activeLang === 'gu'
                          ? 'મારી જાદુઈ વાર્તાઓ'
                          : activeLang === 'hi'
                            ? 'मेरी जादुई कहानियां'
                            : 'My Created Magic Stories'}
                      </CText>
                      <View style={styles.savedCountPill}>
                        <CText style={styles.savedCountPillText}>{formatNumberDigits(savedMagicStories.length, activeLang)}</CText>
                      </View>
                    </View>
                    {savedMagicStories.length > 0 && (
                      <TouchableOpacity
                        onPress={handleClearMagicStories}
                        style={styles.savedClearBtn}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        accessibilityRole="button"
                        accessibilityLabel={accessibilityText(language, "Clear magic stories")}
                      >
                        <CText style={styles.savedClearBtnText}>
                          {activeLang === 'gu' ? 'સાફ કરો' : activeLang === 'hi' ? 'साफ़ करें' : 'Clear All'}
                        </CText>
                      </TouchableOpacity>
                    )}
                  </View>

                  <HorizontalScrollRow nestedScrollEnabled={true} contentContainerStyle={styles.savedScrollRow}>
                    {savedMagicStories.map((s) => (
                      <SavedStoryCover
                        key={s.id}
                        story={s}
                        lang={activeLang}
                        onOpen={() => startStory(s)}
                      />
                    ))}
                  </HorizontalScrollRow>
                </View>
              )}

              {stories.length > 0 && !(isLoadingStories && stories.length === 0) ? (
                <BookCover
                  hero
                  story={stories[0]}
                  index={0}
                  lang={activeLang}
                  isRead={completed.has(stories[0].id) || completed.has('story-' + stories[0].id)}
                  width="100%"
                  onOpen={() => startStory(stories[0])}
                />
              ) : null}

              {/* 3. Standard Library Stories */}
              <CText style={[styles.shelfHeading, eyeComfort && { color: BEDTIME_THEME.textWarm }]}>
                {activeLang === 'en'
                  ? 'Classic Story Library:'
                  : activeLang === 'hi'
                    ? 'प्रसिद्ध कहानियां:'
                    : 'પ્રસિદ્ધ વાર્તાઓ:'}
              </CText>
            </View>
          }
          ListEmptyComponent={
            isLoadingStories && stories.length === 0 ? (
              <SkeletonGrid count={4} columns={2} cardHeight={170} />
            ) : undefined
          }
          renderItem={({ item: s, index: i }) => (
            <BookCover
              story={s}
              index={i + 1}
              lang={activeLang}
              isRead={completed.has(s.id) || completed.has('story-' + s.id)}
              width={coverWidth}
              onOpen={() => startStory(s)}
            />
          )}
        />
      ) : (
      <ScrollView
        contentContainerStyle={[styles.container, { maxWidth: 680, paddingBottom: 56 }]}
        showsVerticalScrollIndicator={false}
      >
        {(
          /* ============ READER: open fairy-tale book ============ */
          <View>
            {/* Reader controls: bedtime toggle and bouncy page pill (title and back live in the Header). */}
            <View
              style={[
                styles.readerBar,
                cloudShadow.small,
                eyeComfort && { backgroundColor: BEDTIME_THEME.barBg, borderColor: BEDTIME_THEME.barBorder },
              ]}
            >
              <TouchableOpacity
                style={[
                  styles.readerNightBtn,
                  eyeComfort && styles.readerNightBtnActive,
                  webStyle({ cursor: 'pointer' }),
                ]}
                onPress={handleToggleEyeComfort}
                activeOpacity={0.82}
                accessibilityRole="switch"
                accessibilityState={{ checked: eyeComfort }}
                accessibilityLabel={tr(activeLang, {
                  gu: 'આંખ-આરામ મોડ બદલો',
                  hi: 'आई-कम्फर्ट मोड बदलें',
                  en: 'Toggle Bedtime Eye-Comfort Mode',
                })}
              >
                <CText style={styles.readerNightIcon}>{eyeComfort ? '🌙' : '☀️'}</CText>
              </TouchableOpacity>
              <Animated.View
                style={[
                  styles.pagePill,
                  { backgroundColor: readerSpec.fill, borderBottomColor: readerSpec.edge, transform: [{ scale: pillScale }] },
                ]}
                accessibilityLabel={
                  isStoryFinished ? 'Story complete' : `Page ${currentPage} of ${selectedStory.scenes.length}`
                }
              >
                {isStoryFinished ? (
                  <Art.TrophyArt size={26} />
                ) : (
                  <CText style={[styles.pagePillText, { color: readerSpec.onFill }]}>
                    {`${tr(activeLang, { gu: 'પાનું', hi: 'पृष्ठ', en: 'Page' })} ${formatNumberDigits(currentPage, activeLang)} / ${formatNumberDigits(selectedStory.scenes.length, activeLang)}`}
                  </CText>
                )}
              </Animated.View>
            </View>

            <Animated.View style={{ transform: [{ scale: pageScale }, { rotate: pageRotate }] }}>
              {isStoryFinished ? (
                /* ---------- Golden parchment moral scroll ---------- */
                <View style={styles.finishWrap}>
                  <View style={[styles.trophyBubble, cloudShadow.small]}>
                    <Art.TrophyArt size={84} />
                  </View>
                  <CText style={[styles.finishTitle, eyeComfort && { color: BEDTIME_THEME.textWarm }]}>
                    {tr(activeLang, { gu: 'વાર્તા પૂર્ણ!', hi: 'कहानी पूरी हो गई!', en: 'Story Complete!' })}
                  </CText>
                  <CText style={[styles.finishSub, eyeComfort && { color: BEDTIME_THEME.textMuted }]}>
                    {tr(activeLang, {
                      gu: `શાબાશ! તમે "${getStoryTitle(selectedStory, activeLang)}" વાંચી લીધી!`,
                      hi: `शाबाश! आपने "${getStoryTitle(selectedStory, activeLang)}" पढ़ ली!`,
                      en: `Great reading! You finished "${getStoryTitle(selectedStory, activeLang)}"`,
                    })}
                  </CText>

                  {storyCoinsEarned && (
                    <View style={styles.coinPile}>
                      <GoldCoinStack size={36} />
                      <CText style={styles.coinPileText}>
                        +{formatNumberDigits(20, activeLang)} {tr(activeLang, { gu: 'સિક્કા', hi: 'सिक्के', en: 'coins' })}
                      </CText>
                    </View>
                  )}

                  {/* Golden royal scroll with ribbon header and star burst */}
                  <View
                    style={[
                      styles.scroll,
                      cloudShadow.small,
                      eyeComfort && { backgroundColor: BEDTIME_THEME.paperBg, borderColor: BEDTIME_THEME.cardBorder },
                    ]}
                  >
                    <FloatingSparkles emojis={['⭐', '✨', '🌟']} count={7} seed={storyIndex + 21} size={16} opacity={0.75} />
                    <View style={[styles.scrollRoll, styles.scrollRollTop]} />
                    <View style={styles.scrollRibbon}>
                      <View style={[styles.ribbonTail, styles.ribbonTailLeft]} />
                      <View style={[styles.ribbonTail, styles.ribbonTailRight]} />
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Art.StarArt size={22} />
                        <CText style={styles.scrollRibbonText}>
                          {tr(activeLang, { gu: 'વાર્તાનો બોધ', hi: 'कहानी की सीख', en: 'Moral of the Story' })}
                        </CText>
                      </View>
                    </View>
                    <CText style={[styles.scrollText, eyeComfort && { color: BEDTIME_THEME.textBody }]}>
                      {getStoryMoral(selectedStory, activeLang)}
                    </CText>
                    <View style={styles.scrollStars}>
                      <Art.StarArt size={28} />
                      <Art.StarArt size={34} />
                      <Art.StarArt size={28} />
                    </View>
                    <View style={[styles.scrollRoll, styles.scrollRollBottom]} />
                  </View>

                  <View style={styles.finishActions}>
                    <ClayButton
                      tone="sun"
                      size="lg"
                      sound={false}
                      style={styles.finishBtn}
                      title={tr(activeLang, { gu: 'ફરી સાંભળો', hi: 'फिर से सुनें', en: 'Listen Again' })}
                      onPress={() => {
                        soundEffects.playBubblePop();
                        setIsStoryFinished(false);
                        setCurrentPage(1);
                        setChoiceFeedback(null);
                        flipIn();
                        narrate(selectedStory.scenes[0]);
                      }}
                    />
                    <ClayButton
                      tone="lavender"
                      size="lg"
                      sound={false}
                      style={styles.finishBtn}
                      title={tr(activeLang, { gu: 'બીજી વાર્તાઓ', hi: 'और कहानियां', en: 'Explore More Stories' })}
                      onPress={backToShelf}
                    />
                  </View>
                </View>
              ) : (
                (() => {
                  const currentScene = selectedStory.scenes[currentPage - 1];
                  const sceneText = getSceneText(currentScene, textLang);
                  const isLastPage = currentPage === selectedStory.scenes.length;
                  const hasChoice =
                    currentScene.choice && Array.isArray(currentScene.choice.options) && currentScene.choice.options.length > 0;

                  return (
                    <View
                      style={[
                        styles.bookOpen,
                        eyeComfort && {
                          backgroundColor: BEDTIME_THEME.cardBg,
                          borderColor: BEDTIME_THEME.cardBorder,
                          borderBottomColor: BEDTIME_THEME.barBorder,
                        },
                      ]}
                    >
                      {/* Illustrated picture-book stage (fixed 240px, radius 24, cover) */}
                      <View style={styles.stage}>
                        <StoryIllustration
                          image={resolveStoryScene(selectedStory, currentPage, STORY_IMAGE_MAP)}
                          composition={getSceneComposition(currentScene, selectedStory)}
                          artId={`stage-${selectedStory.id}-${currentPage}`}
                          height={240}
                          radius={24}
                          hero={selectedStory.coverEmoji}
                          accessibilityLabel={`${getStoryTitle(selectedStory, activeLang)} ${currentPage}`}
                        />
                      </View>

                      {/* Scene Text with Synchronized Word Glow Reader */}
                      <WordGlowReader
                        text={sceneText}
                        language={getTextLanguage(sceneText, textLang)}
                        isNarrating={isNarrating}
                        speechRate={voiceRate}
                        onNarrationEnd={() => setIsNarrating(false)}
                        onWordTap={() => {
                          narrationEpochRef.current += 1;
                          clearChoiceQuestionTimer();
                        }}
                        eyeComfort={eyeComfort}
                      />

                      {/* Audio Speaker & Narration Controller */}
                      <TouchableOpacity
                        style={[
                          styles.speakerBtn,
                          isNarrating ? styles.speakerBtnActive : styles.speakerBtnIdle,
                          webStyle({ cursor: 'pointer' }),
                        ]}
                        onPress={() => handleToggleReadScene(currentScene)}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityLabel={isNarrating ? 'Stop reading' : 'Read aloud'}
                      >
                        <View style={styles.speakerBtnInner}>
                          <View style={styles.speakerIcon}>
                            {isNarrating ? (
                              <View style={styles.stopSquare} />
                            ) : (
                              <VolumeIcon size={24} color="#FFFFFF" strokeWidth={2.8} />
                            )}
                          </View>
                          <CText
                            style={[
                              styles.speakerBtnText,
                              isNarrating ? styles.speakerBtnTextActive : styles.speakerBtnTextIdle,
                            ]}
                          >
                            {isNarrating
                              ? activeLang === 'en'
                                ? 'Stop Reading'
                                : activeLang === 'hi'
                                  ? 'पढ़ना रोकें'
                                  : 'વાર્તા અટકાવો'
                              : tr(activeLang, { gu: 'વાર્તા સાંભળો', hi: 'कहानी सुनें', en: 'Listen to Story' })}
                          </CText>
                        </View>
                        {isNarrating && (
                          <View style={styles.narratingIndicator}>
                            <CText style={styles.narratingIndicatorText}>
                              {activeLang === 'en'
                                ? 'Speaking with Karaoke Word Glow...'
                                : activeLang === 'hi'
                                  ? 'शब्द-दर-शब्द वाचन शुरू है...'
                                  : 'શબ્દે-શબ્દ વાર્તા વંચાઈ રહી છે...'}
                            </CText>
                          </View>
                        )}
                      </TouchableOpacity>

                      {/* Interactive Choice (if any) */}
                      {currentScene.choice && Array.isArray(currentScene.choice.options) && currentScene.choice.options.length > 0 ? (
                        <View
                          style={[
                            styles.choiceBox,
                            eyeComfort && { backgroundColor: BEDTIME_THEME.paperBg, borderColor: BEDTIME_THEME.cardBorder },
                          ]}
                        >
                          <TouchableOpacity
                            activeOpacity={0.75}
                            onPress={() => {
                              if (!currentScene.choice) return;
                              const qText = getChoiceQuestion(currentScene.choice, textLang);
                              if (!qText) return;
                              narrationEpochRef.current += 1;
                              clearChoiceQuestionTimer();
                              soundEffects.playBubblePop();
                              speakStoryLine(qText, `choice_${currentScene.page}_question`, textLang, selectedStory?.id);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={getChoiceQuestion(currentScene.choice, activeLang)}
                            style={[
                              { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: spacing.md },
                              webStyle({ cursor: 'pointer' }),
                            ]}
                          >
                            <Art.QuestionBubbleArt size={30} />
                            <CText style={[styles.choicePrompt, { marginBottom: 0, flexShrink: 1 }, eyeComfort && { color: BEDTIME_THEME.textBody }]}>
                              {getChoiceQuestion(currentScene.choice, activeLang)}
                            </CText>
                          </TouchableOpacity>
                          <View style={styles.optionsList}>
                            {currentScene.choice.options.map((opt: StoryChoiceOption, oIdx: number) => (
                              <ClayButton
                                key={`c-opt-${oIdx}`}
                                tone={oIdx % 2 === 0 ? 'sky' : 'coral'}
                                size="lg"
                                sound={false}
                                onPress={() => handleChoice(opt)}
                                style={styles.choiceBtn}
                              >
                                <View style={styles.choicePointer}>
                                  <Glyph name="next" size={20} color="#FFFFFF" strokeWidth={3.4} />
                                </View>
                                <CText style={styles.choiceText} numberOfLines={2}>
                                  {getChoiceOptionText(opt, activeLang)}
                                </CText>
                              </ClayButton>
                            ))}
                            {choiceFeedback && (
                              <SpeechBubble tone={choiceFeedback.good ? 'mint' : 'sun'} pointer="top" pointerAt={0.5}>
                                <View style={styles.feedbackRow}>
                                  {choiceFeedback.good ? <Art.StarArt size={26} /> : <Art.ChatBubbleArt size={26} />}
                                  <CText style={styles.feedbackText}>{choiceFeedback.text}</CText>
                                  {choiceFeedback.good && (
                                    <View style={styles.feedbackCoinBadge}>
                                      <GoldCoinIcon size={16} />
                                      <CText style={styles.feedbackCoinText}>+{formatNumberDigits(10, activeLang)}</CText>
                                    </View>
                                  )}
                                </View>
                              </SpeechBubble>
                            )}
                          </View>
                        </View>
                      ) : null}

                      {/* Page navigation */}
                      <View style={styles.pageNavRow}>
                        {currentPage > 1 ? (
                          <ClayButton
                            tone="white"
                            size="md"
                            sound={false}
                            onPress={prevPage}
                            style={styles.navBtn}
                            icon={<Glyph name="back" size={20} color={kidPalette.ink} strokeWidth={3} />}
                            title={tr(activeLang, { gu: 'પાછળ', hi: 'पिछला', en: 'Back' })}
                          />
                        ) : null}
                        <ClayButton
                          tone={isLastPage ? 'sun' : readerTone}
                          size="md"
                          sound={false}
                          onPress={isLastPage ? handleFinishStory : nextPage}
                          style={[styles.navBtn, { flex: 1.4 }]}
                          icon={isLastPage ? undefined : <Glyph name="next" size={20} color={kidTones[readerTone].onFill} strokeWidth={3} />}
                          title={
                            isLastPage
                              ? tr(activeLang, { gu: 'વાર્તા પૂર્ણ!', hi: 'कहानी पूरी!', en: 'The End!' })
                              : tr(activeLang, { gu: 'પાનું ફેરવો', hi: 'पन्ना पलटें', en: 'Turn Page' })
                          }
                        />
                      </View>
                    </View>
                  );
                })()
              )}
            </Animated.View>
          </View>
        )}
      </ScrollView>
      )}
      {/* 5. AI MAGIC STORY MAKER: 3-step, zero-typing, audio-first wizard */}
      <MagicStoryWizard
        visible={showMagicModal}
        language={activeLang}
        defaultHeroName={progress?.childName || ''}
        speak={(text, lang) => speak(text, lang)}
        onClose={() => setShowMagicModal(false)}
        onCreate={handleCreateMagicStory}
      />
      {!selectedStory && <BottomNav activeTab="stories" />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  headline: { flex: 1 },
  bookHero: { padding: 0, borderWidth: 3, borderRadius: 30 },
  heroTag: { position: 'absolute', left: 14, top: 14, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.92)' },
  heroTagText: { fontSize: 13, lineHeight: 19, fontWeight: '700', color: cloudColors.navy },
  heroCopy: { position: 'absolute', left: 16, right: 14, bottom: 14, flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  heroCopyText: { flex: 1, minWidth: 0 },
  heroTitle: { fontSize: 23, lineHeight: 33, fontWeight: '800', color: '#FFFFFF' },
  heroMeta: { fontSize: 13, lineHeight: 19, fontWeight: '600', color: 'rgba(255,255,255,0.9)' },
  bookFooterText: { flex: 1, minWidth: 0, gap: 2 },
  playDot: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: cloudColors.peach, ...cloudShadow.peach },
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    padding: 16,
    paddingBottom: 56,
    width: '100%',
    alignSelf: 'center',
  },

  // ---------- Catalogue ----------
  shelfHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 18,
    marginBottom: 18,
    borderRadius: kidRadii.card,
    backgroundColor: kidTones.lavender.tint,
    borderWidth: 2,
    borderColor: kidPalette.softBorder,
    overflow: 'hidden',
    ...cloudShadow.small,
  },
  shelfHeroEmoji: {
    fontSize: 54,
  },
  shelfHeroTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: kidTones.lavender.text,
  },
  shelfHeroSub: {
    fontSize: 15,
    fontWeight: '700',
    color: kidPalette.inkMuted,
    marginTop: 2,
  },
  shelfGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 18,
    alignItems: 'stretch',
  },
  book: { backgroundColor: cloudColors.glassStrong, borderRadius: 26, borderWidth: 1.5, borderColor: '#FFFFFF', padding: 7, flex: 1, ...cloudShadow.card },
  bookSpine: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 0,
    zIndex: 2,
  },
  bookHeader: {
    borderWidth: 0,
    borderBottomWidth: 2,
  },
  bookBody: { paddingHorizontal: 6, paddingTop: 8, paddingBottom: 5, gap: 6, flex: 1, justifyContent: 'space-between' },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 16,
    borderWidth: 0,
    borderBottomColor: 'rgba(43,39,87,0.12)',
    paddingHorizontal: 11,
    paddingVertical: 4,
  },
  badgeNeutral: {
    backgroundColor: '#FFF0C7',
    borderBottomColor: '#FFC23D',
  },
  badgeText: {
    fontSize: 15,
    fontWeight: '700',
  },
  badgeTextNeutral: {
    fontSize: 15,
    fontWeight: '900',
    color: '#B86E00',
  },
  bookTitle: { fontSize: 16, lineHeight: 23, fontWeight: '800', color: cloudColors.navy },
  bookFooter: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  difficultyStarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  pagesBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pagesText: {
    fontSize: 13,
    fontWeight: '700',
    color: kidPalette.inkMuted,
  },
  readPill: { flexDirection: 'row', gap: 6, minHeight: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: cloudColors.peach, paddingHorizontal: 16, ...cloudShadow.peach },
  readPillContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  readPillText: {
    fontSize: 15,
    fontWeight: '700',
    color: cloudColors.navy,
  },

  // ---------- Reader ----------
  readerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    borderBottomColor: 'rgba(255,255,255,0.95)',
  },
  pagePill: {
    borderRadius: 22,
    paddingHorizontal: 16,
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  pagePillText: {
    fontSize: 16,
    fontWeight: '900',
  },
  bookOpen: {
    backgroundColor: cloudColors.glassStrong,
    borderRadius: 32,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    padding: 14,
    gap: 14,
    ...cloudShadow.card,
  },
  stage: {
    height: 240,
    borderRadius: 24,
  },
  speakerBtn: {
    alignSelf: 'center',
    minWidth: 240,
    maxWidth: '100%',
    minHeight: 60,
    paddingLeft: 10,
    paddingRight: spacing.lg + 6,
    paddingVertical: 10,
    borderRadius: 30,
    marginBottom: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speakerBtnIdle: {
    backgroundColor: cloudColors.peach,
    ...cloudShadow.peach,
  },
  speakerBtnActive: {
    backgroundColor: cloudColors.navy,
    ...cloudShadow.navy,
  },
  speakerBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  speakerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cloudColors.navy,
  },
  stopSquare: {
    width: 16,
    height: 16,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  speakerBtnText: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
    color: cloudColors.navy,
  },
  speakerBtnTextIdle: {
    color: cloudColors.navy,
  },
  speakerBtnTextActive: {
    color: '#FFFFFF',
  },
  narratingIndicator: {
    marginTop: 4,
    alignItems: 'center',
  },
  narratingIndicatorText: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.85)',
  },
  choiceBox: {
    width: '100%',
    backgroundColor: '#FFF0C7',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    borderRadius: 26,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...cloudShadow.card,
  },
  choicePrompt: {
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '900',
    color: '#B86E00',
    marginBottom: spacing.md,
    textAlign: 'center',
  },
  textBubbleInner: {
    paddingRight: 52, // room for the floating Listen button
    minHeight: 64,
  },
  listenBtn: {
    position: 'absolute',
    right: 14,
    top: 30,
    width: 60,
  },
  listenHalo: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: kidTones.sky.fill,
  },
  listenBtnFace: {
    borderRadius: 30,
    paddingHorizontal: 0,
  },
  listenIcon: {
    fontSize: 26,
  },
  listenLabel: {
    position: 'absolute',
    right: 14,
    top: 98,
    width: 60,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
    color: kidTones.sky.text,
  },
  bubbleSpacing: {
    marginTop: 18,
  },
  choiceArea: {
    marginTop: 16,
    gap: 12,
  },
  optionsList: {
    gap: 12,
  },
  choiceBtn: {
    width: '100%',
  },
  choicePointer: {
    marginRight: 10,
  },
  choiceText: {
    flexShrink: 1,
    fontSize: 16.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  feedbackText: {
    fontSize: 16,
    fontWeight: '700',
    color: kidPalette.ink,
    lineHeight: 24,
  },
  pageNavRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  navBtn: {
    flex: 1,
  },

  // ---------- Finish ----------
  finishWrap: {
    alignItems: 'center',
    gap: 12,
    paddingTop: 6,
  },
  trophyBubble: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: kidTones.sun.tint,
    borderWidth: 3,
    borderColor: kidTones.sun.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: kidPalette.ink,
    textAlign: 'center',
  },
  finishSub: {
    fontSize: 16,
    fontWeight: '700',
    color: kidPalette.inkMuted,
    textAlign: 'center',
    lineHeight: 23,
  },
  coinPile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: kidTones.sun.fill,
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  coinPileEmoji: {
    fontSize: 22,
  },
  coinPileText: {
    fontSize: 18,
    fontWeight: '900',
    color: kidTones.sun.onFill,
  },
  scroll: {
    width: '100%',
    backgroundColor: '#FFF6DE',
    borderRadius: 26,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    paddingVertical: 28,
    paddingHorizontal: 22,
    alignItems: 'center',
    marginVertical: 8,
  },
  scrollRoll: {
    position: 'absolute',
    left: -6,
    right: -6,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FFC23D',
    borderTopWidth: 2,
    borderTopColor: '#FFC23D',
  },
  scrollRollTop: {
    top: -8,
  },
  scrollRollBottom: {
    bottom: -8,
  },
  scrollRibbon: {
    alignSelf: 'center',
    backgroundColor: '#FF6B81',
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingVertical: 7,
    marginBottom: 12,
    borderTopWidth: 2,
    borderTopColor: '#FF6B81',
  },
  ribbonTail: {
    position: 'absolute',
    top: 8,
    width: 18,
    height: 22,
    backgroundColor: '#FF6B81',
    zIndex: -1,
  },
  ribbonTailLeft: {
    left: -12,
    transform: [{ skewY: '18deg' }],
  },
  ribbonTailRight: {
    right: -12,
    transform: [{ skewY: '-18deg' }],
  },
  scrollRibbonText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  scrollText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#B86E00',
    textAlign: 'center',
    lineHeight: 27,
  },
  scrollStars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  finishActions: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 6,
  },
  finishBtn: {
    flexGrow: 1,
    flexBasis: 200,
  },
  shelfContainer: {
    gap: 18,
  },
  shelfHeading: { fontSize: 19, lineHeight: 28, fontWeight: '800', color: cloudColors.navy },
  /* AI Magic Story Banner */
  magicBannerCard: {
    backgroundColor: '#7C79E6',
    borderRadius: radii.card,
    padding: spacing.md + 4,
    marginBottom: spacing.lg,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#A78BFA',
  },
  magicBannerTopStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: spacing.md,
  },
  magicAiTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#E6E2FD',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.full,
  },
  magicAiTagText: {
    color: '#6D28D9',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  comingSoonBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF0C7',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: '#FFC23D',
  },
  comingSoonBadgeText: {
    color: '#B86E00',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  magicRewardTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFF0C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: '#FFC23D',
  },
  magicRewardTagText: {
    color: '#B86E00',
    fontSize: 15,
    fontWeight: '700',
  },
  magicBannerMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  magicBannerIconBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  magicBannerArt: {
    width: 56,
    height: 56,
  },
  magicBannerArtDecor: {
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.95,
  },
  magicDecorWand: {
    width: 54,
    height: 54,
    transform: [{ rotate: '15deg' }],
  },
  magicBannerTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '900',
    marginBottom: 4,
  },
  magicBannerSub: {
    color: '#E6E2FD',
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 21,
  },
  magicBannerCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#7C79E6',
    borderRadius: kidRadii.pill,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginTop: spacing.md,
    borderWidth: 1.5,
    borderColor: '#C4B5FD',
    alignSelf: 'stretch',
  },
  magicBannerCtaText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.3,
  },

  /* My Saved Magic Stories */
  savedMagicSection: {
    marginBottom: spacing.lg,
  },
  savedMagicHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: spacing.sm,
  },
  savedMagicHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  savedMagicHeading: {
    fontSize: 18,
    fontWeight: '900',
    color: kidPalette.ink,
  },
  savedCountPill: {
    backgroundColor: '#DCEBFF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  savedCountPillText: {
    color: '#0369A1',
    fontSize: 15,
    fontWeight: '800',
    fontFamily: Platform.OS === 'web' ? '"Baloo 2", "Noto Sans Gujarati", "Noto Sans Devanagari", "Shruti", sans-serif' : undefined,
  },
  savedClearBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#F4F2FF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  savedClearBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#6B6F8E',
  },
  savedScrollRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  savedBookWrap: {
    width: 255,
  },
  savedBook: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 2,
    overflow: 'hidden',
  },
  savedStage: {
    height: 145,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderBottomWidth: 2,
    overflow: 'hidden',
  },
  savedStageHalo: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.card,
  },
  savedStageArt: {
    width: 76,
    height: 76,
  },
  savedStageEmoji: {
    fontSize: 50,
  },
  savedSparkleTopLeft: {
    position: 'absolute',
    top: 8,
    left: 12,
    fontSize: 15,
    opacity: 0.65,
  },
  savedSparkleBottomRight: {
    position: 'absolute',
    bottom: 8,
    right: 12,
    fontSize: 15,
    opacity: 0.6,
  },
  savedMagicPill: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DDD6FE',
    ...cloudShadow.card,
  },
  savedMagicPillText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#6D28D9',
  },
  savedCompanionCameo: {
    position: 'absolute',
    bottom: 8,
    left: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.card,
  },
  savedCompanionCameoImg: {
    width: 26,
    height: 26,
  },
  savedBody: {
    padding: 13,
    paddingTop: 10,
    gap: 7,
    minHeight: 148,
    justifyContent: 'space-between',
  },
  savedStoryTitleBox: {
    minHeight: 44,
    justifyContent: 'center',
    marginVertical: 2,
  },
  savedBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  savedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  savedBadgeText: {
    fontSize: 15,
    fontWeight: '700',
  },
  savedPagesBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  savedPagesText: {
    fontSize: 15,
    fontWeight: '700',
    color: kidPalette.inkMuted,
  },
  savedTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: kidPalette.ink,
    lineHeight: 21,
  },
  savedReadPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 16,
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginTop: 2,
  },
  savedReadPillText: {
    fontSize: 15,
    fontWeight: '800',
  },
  feedbackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  feedbackCoinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF0C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#FDE68A',
    alignSelf: 'center',
  },
  feedbackCoinText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#B86E00',
  },
  magicChip: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 6,
    minHeight: 120,
    justifyContent: 'center',
  },
  magicChipLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1F2340',
    textAlign: 'center',
    lineHeight: 21,
  },
  savedCoverArt: {
    width: 64,
    height: 64,
    marginBottom: 6,
  },
  eyeComfortBar: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  eyeComfortPill: { width: 48, height: 48, borderRadius: 24, backgroundColor: cloudColors.glassStrong, borderWidth: 1.5, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', ...cloudShadow.chip },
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
  readerNightBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  readerNightBtnActive: {
    backgroundColor: BEDTIME_THEME.pillBg,
    borderColor: '#FBBF24',
  },
  readerNightIcon: {
    fontSize: 17,
  },
});
