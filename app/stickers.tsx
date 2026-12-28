import { accessibilityText } from '../src/localization/accessibility';
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Platform, Animated, useWindowDimensions } from 'react-native';
import { ClaySquash as TouchableOpacity } from '../src/components/stickers/ClaySquash';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useApp } from '../src/context/AppContext';
import { Header } from '../src/components/Header';
import { soundEffects } from '../src/services/soundEffects';
import { audioService } from '../src/services/audioService';
import { apiService } from '../src/services/apiService';
import { ConfettiCelebration } from '../src/components/common/ConfettiCelebration';
import { ClayButton, ClayCard, ProgressRing } from '../src/components/clay';
import { StickerSceneMaker } from '../src/components/stickers/StickerSceneMaker';
import { formatChildName } from '../src/utils/nameTransliterator';
import {
  STICKER_CATALOG,
  DAILY_STREAK_STICKERS,
  DAILY_LEAGUE_STICKERS,
  StickerItem,
  StickerScene,
  getStickerName,
  getStickerCategories,
  getStickerCategoryMeta,
} from '../src/data/stickersData';
import { getSceneCoinPrice, getStickerCoinPrice } from '../src/utils/stickerSceneStory';
import { GoldCoinIcon } from '../src/components/common/GoldCoinIcon';
import { formatNumberDigits } from '../src/utils/languageData';
import { kidTones, kidPalette, kidRadii, clayShadow, toneAt, CLAY_DEPTH, KidTone } from '../src/theme/kidTheme';
import { Glyph } from '../src/components/fun/KidIcons';
import { AppLanguage } from '../src/types';
import { HOME_CARD_ART, STICKER_IMAGE_MAP, getStickerImage } from '../src/utils/imageHelper';
import * as Art from '../src/components/art3d/Art3D';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { Remote3DImage } from '../src/components/common/Remote3DImage';
import { getScopedStorageKey } from '../src/utils/dailyLocks';
import { webStyle } from '../src/utils/webStyle';
import type { TimerHandle } from '../src/utils/runtime';

const SEEN_KEY = '@kidszone_seen_unlocked_stickers';
const useNative = Platform.OS !== 'web';

type Tri = { gu: string; hi: string; en: string };
const tr = (lang: AppLanguage, s: Tri) => (lang === 'gu' ? s.gu : lang === 'hi' ? s.hi : s.en);

interface StickerCardProps {
  sticker: StickerItem;
  name: string;
  unlocked: boolean;
  selected: boolean;
  isNew: boolean;
  tone: KidTone;
  index: number;
  width: number;
  onSelect: (sticker: StickerItem) => void;
}

/** One collectible: springs in, presses down onto its 3D lip, wiggles when newly unlocked. */
const StickerCard: React.FC<StickerCardProps> = React.memo(({ sticker, name, unlocked, selected, isNew, tone, index, width, onSelect }) => {
  const spec = kidTones[tone];
  const enter = useRef(new Animated.Value(0)).current;
  const press = useRef(new Animated.Value(0)).current;
  const wiggle = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    enter.setValue(0);
    Animated.spring(enter, {
      toValue: 1,
      delay: Math.min(index * 18, 140),
      friction: 7,
      tension: 180,
      useNativeDriver: useNative,
    }).start();
  }, [sticker.id, index, enter]);

  useEffect(() => {
    if (!isNew) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(wiggle, { toValue: 1, duration: 140, useNativeDriver: useNative }),
        Animated.timing(wiggle, { toValue: -1, duration: 140, useNativeDriver: useNative }),
        Animated.timing(wiggle, { toValue: 0, duration: 140, useNativeDriver: useNative }),
        Animated.delay(1400),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isNew, wiggle]);

  const scale = enter.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] });
  const translateY = press.interpolate({ inputRange: [0, 1], outputRange: [0, CLAY_DEPTH - 1] });
  const rotate = wiggle.interpolate({ inputRange: [-1, 1], outputRange: ['-8deg', '8deg'] });
  const stickerImg = getStickerImage(sticker.id) || getStickerImage(sticker.emoji);

  const faceBg = unlocked ? (selected ? spec.tint : kidPalette.surface) : '#F1F5F9';
  const borderColor = selected ? spec.fill : unlocked ? spec.tintBorder : kidPalette.border;
  const lipColor = unlocked ? (selected ? spec.edge : spec.tintBorder) : '#CBD5E1';

  return (
    <Pressable
      onPress={() => onSelect(sticker)}
      onPressIn={() => Animated.timing(press, { toValue: 1, duration: 70, useNativeDriver: useNative }).start()}
      onPressOut={() => Animated.spring(press, { toValue: 0, friction: 4, tension: 160, useNativeDriver: useNative }).start()}
      accessibilityRole="button"
      accessibilityLabel={`${name}${unlocked ? '' : ' (locked)'}`}
      style={[{ width, height: width + CLAY_DEPTH + 26 }, webStyle({ cursor: 'pointer' })]}
    >
      <Animated.View style={{ flex: 1, opacity: enter, transform: [{ scale }] }}>
        <View style={[styles.cardLip, { top: CLAY_DEPTH, backgroundColor: lipColor }]} />
        <Animated.View
          style={[
            styles.cardFace,
            { backgroundColor: faceBg, borderColor, borderWidth: selected ? 2.5 : 1.5, transform: [{ translateY }] },
            !unlocked && styles.cardFaceLocked,
          ]}
        >
          {isNew && (
            <View style={styles.newBadge}>
              <Text style={styles.newBadgeText}>{'NEW'}</Text>
            </View>
          )}
          {!unlocked && !isNew && (
            <View style={styles.coinPriceBadge}>
              <GoldCoinIcon size={11} />
              <Text style={styles.coinPriceBadgeText}>
                {getStickerCoinPrice(sticker.id, sticker.category)}
              </Text>
            </View>
          )}
          <View style={[styles.corner, unlocked ? styles.cornerUnlocked : styles.cornerLocked]}>
            <Glyph name={unlocked ? 'star' : 'lock'} size={12} color={unlocked ? kidTones.sun.onFill : '#FFFFFF'} strokeWidth={2.6} />
          </View>
          {!unlocked && (
            <View pointerEvents="none" style={styles.lockOverlay}>
              <View style={styles.lockOverlayBadge}>
                <Glyph name="lock" size={Math.max(18, Math.round(width * 0.17))} color="#5F5A8E" strokeWidth={2.6} />
              </View>
            </View>
          )}
          {stickerImg ? (
            <Animated.View
              style={[
                styles.cardImageWrap,
                !unlocked && styles.cardEmojiLocked,
                { transform: [{ rotate }] },
              ]}
            >
              <Remote3DImage
                source={stickerImg}
                style={{ width: Math.round(width * 0.42), height: Math.round(width * 0.42) }}
                contentFit="contain"
                fallback={
                  <Text
                    style={[
                      styles.cardEmoji,
                      {
                        fontSize: Math.round(width * (sticker.emoji.length > 2 ? 0.23 : 0.40)),
                        marginBottom: 0,
                      },
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.55}
                  >
                    {sticker.emoji === '🪄' ? '✨' : sticker.emoji}
                  </Text>
                }
              />
            </Animated.View>
          ) : (
            <Animated.View style={[styles.cardEmojiWrap, !unlocked && styles.cardEmojiLocked, { transform: [{ rotate }] }]}>
              <Text
                style={[
                  styles.cardEmoji,
                  { fontSize: Math.round(width * (sticker.emoji.length > 2 ? 0.23 : 0.40)), marginBottom: 0 },
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.55}
              >
                {sticker.emoji === '🪄' ? '✨' : sticker.emoji}
              </Text>
            </Animated.View>
          )}
          <Text
            style={[styles.cardName, !unlocked && styles.cardNameLocked, selected && { color: spec.text }]}
            numberOfLines={2}
          >
            {name}
          </Text>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
});

export default function StickerAlbumScreen() {
  const { progress, language, ageGroup, updateProgress, spendCoins, currentUser, activeProfileId } = useApp();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const { width: screenW } = useWindowDimensions();
  const [activeMode, setActiveMode] = useState<'album' | 'scene'>(mode === 'scene' ? 'scene' : 'album');
  const isPurchasingRef = useRef(false);

  useEffect(() => {
    if (mode === 'scene') {
      setActiveMode('scene');
    } else if (mode === 'album') {
      setActiveMode('album');
    }
  }, [mode]);

  // Catalogue: bundled immediately, replaced by the Django API (/api/rewards/stickers/).
  const [baseCatalog, setCatalog] = useState<StickerItem[]>(STICKER_CATALOG);
  const catalog = useMemo(() => [...baseCatalog, ...[...DAILY_STREAK_STICKERS, ...DAILY_LEAGUE_STICKERS].filter(sticker =>
    progress.unlockedStickers?.includes(sticker.id) && !baseCatalog.some(item => item.id === sticker.id)
  )], [baseCatalog, progress.unlockedStickers]);
  const [activeCategory, setActiveCategory] = useState<string>(STICKER_CATALOG[0]?.category || 'animals');
  const [selectedId, setSelectedId] = useState<string>(STICKER_CATALOG[0]?.id || '');
  const [showConfetti, setShowConfetti] = useState(false);
  const [newIds, setNewIds] = useState<Set<string>>(new Set());
  const previewScale = useRef(new Animated.Value(1)).current;
  const confettiTimerRef = useRef<TimerHandle | null>(null);

  useEffect(() => {
    return () => {
      if (confettiTimerRef.current) clearTimeout(confettiTimerRef.current);
    };
  }, []);

  // Silence all audio immediately when this screen loses focus or user navigates to another page
  useFocusEffect(
    useCallback(() => {
      return () => {
        if (confettiTimerRef.current) clearTimeout(confettiTimerRef.current);
        audioService.stop();
        soundEffects.stopAnimalSound();
      };
    }, [])
  );

  useEffect(() => {
    let cancelled = false;
    apiService.fetchStickers().then((list) => {
      if (cancelled || list.length === 0) return;
      setCatalog(list);
      const cats = getStickerCategories(list);
      setActiveCategory((cur) => (cats.includes(cur) ? cur : cats[0]));
      setSelectedId((cur) => (list.some((s) => s.id === cur) ? cur : list[0].id));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const unlockedIds = useMemo(() => new Set(progress.unlockedStickers), [progress.unlockedStickers]);

  // Celebrate stickers unlocked since the last visit to the album (scoped per user & child profile).
  useEffect(() => {
    let cancelled = false;
    const scopedSeenKey = getScopedStorageKey(SEEN_KEY);
    (async () => {
      let seen: string[] | null = null;
      try {
        const raw = await AsyncStorage.getItem(scopedSeenKey);
        seen = raw ? JSON.parse(raw) : null;
      } catch { }
      const current = catalog.filter((s) => unlockedIds.has(s.id)).map((s) => s.id);
      if (cancelled) return;
      if (seen) {
        const fresh = current.filter((id) => !seen!.includes(id));
        if (fresh.length > 0) {
          setNewIds(new Set(fresh));
          setShowConfetti(true);
          soundEffects.playTadaaa();
          if (confettiTimerRef.current) clearTimeout(confettiTimerRef.current);
          confettiTimerRef.current = setTimeout(() => setShowConfetti(false), 2200);
        }
      }
      try {
        await AsyncStorage.setItem(scopedSeenKey, JSON.stringify(current));
      } catch { }
    })();
    return () => {
      cancelled = true;
    };
  }, [catalog, unlockedIds, activeProfileId, currentUser?.id]);

  const categories = useMemo(() => getStickerCategories(catalog), [catalog]);
  const categoryStickers = catalog.filter((s) => s.category === activeCategory);
  const totalCount = catalog.length;
  const unlockedCount = catalog.filter((s) => unlockedIds.has(s.id)).length;
  const ratio = totalCount > 0 ? unlockedCount / totalCount : 0;
  const selected = catalog.find((s) => s.id === selectedId) || catalog[0];
  const isSelectedUnlocked = selected ? unlockedIds.has(selected.id) : false;
  const selectedTone = toneAt(Math.max(0, categories.indexOf(selected?.category || '')));

  // Responsive grid: 3 columns on phones, scaling smoothly up to 6 columns on PC.
  const maxColW = screenW >= 1024 ? 1040 : screenW >= 768 ? 720 : 560;
  const contentW = Math.min(screenW, maxColW) - 32;
  const cols = contentW >= 880 ? 6 : contentW >= 660 ? 5 : contentW >= 480 ? 4 : 3;
  const gap = 12;
  const cardW = Math.floor((contentW - gap * (cols - 1)) / cols);

  const handleSelect = useCallback((sticker: StickerItem) => {
    soundEffects.playBubblePop();
    setSelectedId(sticker.id);
    previewScale.setValue(0.85);
    Animated.spring(previewScale, { toValue: 1, friction: 6, tension: 180, useNativeDriver: useNative }).start();

    const name = getStickerName(sticker, language);
    if (unlockedIds.has(sticker.id)) {
      audioService.speak(
        tr(language, { gu: `${name}! બહુ સરસ સ્ટીકર!`, hi: `${name}! बहुत सुंदर स्टिकर!`, en: `${name}! Awesome sticker!` }),
        language
      );
    } else {
      audioService.speak(
        tr(language, {
          gu: `આ ${name} અનલૉક કરવા દૈનિક જાદુઈ બોક્સ ખોલો અથવા પાઠ પૂરા કરો!`,
          hi: `यह ${name} अनलॉक करने के लिए दैनिक जादुई बॉक्स खोलें या पाठ पूरे करें!`,
          en: `Open the Daily Mystery Box or complete lessons to unlock ${name}!`,
        }),
        language
      );
    }
  }, [language, unlockedIds, previewScale]);

  const handleCheer = () => {
    soundEffects.playTadaaa();
    setShowConfetti(true);
    audioService.speak(
      tr(language, {
        gu: 'શાબાશ! તમે સરસ સ્ટીકરો એકત્ર કર્યા છે!',
        hi: 'शाबाश! आपने बहुत अच्छे स्टिकर इकट्ठे किए हैं!',
        en: 'Super star! You collected fantastic stickers!',
      }),
      language
    );
    if (confettiTimerRef.current) clearTimeout(confettiTimerRef.current);
    confettiTimerRef.current = setTimeout(() => setShowConfetti(false), 2200);
  };

  const handleBuySticker = async (sticker: StickerItem): Promise<boolean> => {
    if (unlockedIds.has(sticker.id) || isPurchasingRef.current) return false;
    const cost = getStickerCoinPrice(sticker.id, sticker.category);
    const name = getStickerName(sticker, language);
    if ((progress.coins || 0) < cost) {
      soundEffects.playWrongSound();
      audioService.speak(
        tr(language, {
          gu: `આ ${name} અનલૉક કરવા ${formatNumberDigits(cost, 'gu')} સિક્કા જોઈએ છે! રમતો રમીને સિક્કા કમાઓ.`,
          hi: `यह ${name} अनलॉक करने के लिए ${formatNumberDigits(cost, 'hi')} सिक्के चाहिए! खेल खेलकर सिक्के कमाएं।`,
          en: `You need ${cost} coins to unlock ${name}! Play games to earn more coins.`,
        }),
        language
      );
      return false;
    }

    isPurchasingRef.current = true;
    try {
      const ok = await spendCoins(cost, (current) => ({
        unlockedStickers: Array.from(new Set([...(current.unlockedStickers || []), sticker.id])),
      }));
      if (!ok) return false;
      soundEffects.playTadaaa();
      setShowConfetti(true);
      if (confettiTimerRef.current) clearTimeout(confettiTimerRef.current);
      confettiTimerRef.current = setTimeout(() => setShowConfetti(false), 2200);
      audioService.speak(
        tr(language, {
          gu: `અરે વાહ! ${name} સ્ટીકર અનલૉક થઈ ગયું!`,
          hi: `अरे वाह! ${name} स्टिकर अनलॉक हो गया!`,
          en: `Yay! You unlocked the ${name} sticker!`,
        }),
        language
      );
      return true;
    } finally {
      isPurchasingRef.current = false;
    }
  };

  const handleBuySceneBackdrop = async (scene: StickerScene): Promise<boolean> => {
    const owned = progress.unlockedSceneBackdrops || [];
    if (owned.includes(scene.id) || isPurchasingRef.current) return false;
    const cost = getSceneCoinPrice(scene.id);
    const sceneTitle = scene.name[language] || scene.name.en;
    if ((progress.coins || 0) < cost) {
      soundEffects.playWrongSound();
      audioService.speak(
        tr(language, {
          gu: `${sceneTitle} ખોલવા માટે ${formatNumberDigits(cost, 'gu')} સિક્કા જોઈએ છે!`,
          hi: `${sceneTitle} खोलने के लिए ${formatNumberDigits(cost, 'hi')} सिक्के चाहिए!`,
          en: `You need ${cost} coins to unlock ${sceneTitle}!`,
        }),
        language
      );
      return false;
    }

    isPurchasingRef.current = true;
    try {
      const ok = await spendCoins(cost, (current) => ({
        unlockedSceneBackdrops: Array.from(new Set([...(current.unlockedSceneBackdrops || []), scene.id])),
      }));
      if (!ok) return false;
      soundEffects.playTadaaa();
      setShowConfetti(true);
      if (confettiTimerRef.current) clearTimeout(confettiTimerRef.current);
      confettiTimerRef.current = setTimeout(() => setShowConfetti(false), 2200);
      audioService.speak(
        tr(language, {
          gu: `શાબાશ! ${sceneTitle} સીન ખુલી ગયું!`,
          hi: `शाबाश! ${sceneTitle} सीन अनलॉक हो गया!`,
          en: `Awesome! You unlocked ${sceneTitle}!`,
        }),
        language
      );
      return true;
    } finally {
      isPurchasingRef.current = false;
    }
  };

  const headerTitle = tr(language, { gu: 'મેજિકલ સ્ટીકર આલ્બમ', hi: 'मैजिकल स्टिकर एल्बम', en: 'Sticker Album' });

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="stickersBgGrad" />
      <Header title={headerTitle} showBack={true} showStars={true} backHref="/rewards" />
      <ConfettiCelebration visible={showConfetti} language={language} speakPraise={false} />

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.column, { maxWidth: maxColW }]}>
          {/* Hero: collection progress */}
          <ClayCard tone="lavender" elevation={3} style={styles.hero}>
            <ProgressRing value={ratio} size={78} stroke={9} tone="lavender">
              <Image source={HOME_CARD_ART.storybook} contentFit="contain" style={{ width: 46, height: 46 }} />
            </ProgressRing>
            <View style={styles.heroText}>
              <Text style={styles.heroTitle}>
                {tr(language, { gu: 'તમારો સ્ટીકર ખજાનો', hi: 'आपका स्टिकर खजाना', en: 'My Sticker Collection' })}
              </Text>
              <Text style={styles.heroCount}>
                {formatNumberDigits(unlockedCount, language)} / {formatNumberDigits(totalCount, language)}
                <Text style={styles.heroCountSub}>
                  {'  '}
                  {tr(language, { gu: 'મેળવ્યા', hi: 'जीते', en: 'collected' })} ({formatNumberDigits(Math.round(ratio * 100), language)}%)
                </Text>
              </Text>
              <View style={styles.heroCoinRow}>
                <View style={styles.heroCoinPill}>
                  <GoldCoinIcon size={15} />
                  <Text style={styles.heroCoinText}>
                    {formatNumberDigits(progress.coins || 0, language)}{' '}
                    {tr(language, { gu: 'સિક્કા', hi: 'सिक्के', en: 'Coins' })}
                  </Text>
                </View>
                <Text style={styles.heroTip} numberOfLines={2}>
                  {tr(language, {
                    gu: 'સિક્કાથી નવા સ્ટીકર ખોલો!',
                    hi: 'सिक्कों से नए स्टिकर खोलें!',
                    en: 'Unlock stickers with coins!',
                  })}
                </Text>
              </View>
            </View>
            <ClayButton tone="lavender" size="sm" onPress={handleCheer} sound={false} accessibilityLabel={accessibilityText(language, "Cheer")} style={styles.cheerBtn}>
              <Art.StarArt size={29} />
            </ClayButton>
          </ClayCard>

          {/* Mode Switcher: Sticker Album vs Interactive Scene Maker */}
          <View style={styles.modeSwitchBar}>
            <TouchableOpacity
              onPress={() => {
                soundEffects.playBubblePop();
                audioService.stop();
                soundEffects.stopAnimalSound();
                setActiveMode('album');
              }}
              activeOpacity={0.85}
              style={[
                styles.modePill,
                activeMode === 'album' ? styles.modePillActiveAlbum : styles.modePillInactive,
                webStyle({ cursor: 'pointer' }),
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: activeMode === 'album' }}
              testID="stickers-mode-album"
            >
              <Art.GiftArt size={22} />
              <Text
                style={[styles.modePillText, activeMode === 'album' && styles.modePillTextActive]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.82}
              >
                {tr(language, { gu: 'સ્ટીકર આલ્બમ', hi: 'स्टिकर एल्बम', en: 'Sticker Album' })}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                soundEffects.playBubblePop();
                setActiveMode('scene');
              }}
              activeOpacity={0.85}
              style={[
                styles.modePill,
                activeMode === 'scene' ? styles.modePillActiveScene : styles.modePillInactive,
                webStyle({ cursor: 'pointer' }),
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: activeMode === 'scene' }}
              testID="stickers-mode-scene"
            >
              <Art.PaletteArt size={22} />
              <Text
                style={[styles.modePillText, activeMode === 'scene' && styles.modePillTextActiveScene]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.82}
              >
                {tr(language, { gu: 'સીન મેકર 3D', hi: 'सीन मेकर 3D', en: 'Scene Maker' })}
              </Text>
              {(progress.placedStickers?.length || 0) > 0 && (
                <View style={styles.modeCountBadge}>
                  <Text style={styles.modeCountText}>
                    {formatNumberDigits(progress.placedStickers?.length || 0, language)}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {activeMode === 'scene' ? (
            <StickerSceneMaker
              catalog={catalog}
              unlockedIds={unlockedIds}
              coins={progress.coins || 0}
              unlockedSceneBackdrops={progress.unlockedSceneBackdrops || []}
              language={language}
              ageGroup={ageGroup}
              childName={formatChildName(progress.childName || progress.firstName || '', language)}
              savedPlacedStickers={progress.placedStickers}
              onSavePlacedStickers={(next) => {
                updateProgress({ placedStickers: next });
              }}
              onPurchaseSticker={handleBuySticker}
              onPurchaseScene={handleBuySceneBackdrop}
            />
          ) : (
            <>
              {/* Showcase of the selected sticker */}
          {selected && (
            <Animated.View style={{ transform: [{ scale: previewScale }] }}>
              <ClayCard tone={isSelectedUnlocked ? selectedTone : 'plain'} style={styles.showcase}>
                <View
                  style={[
                    styles.showcaseBubble,
                    { backgroundColor: kidPalette.surface, borderColor: kidTones[selectedTone].tintBorder },
                    clayShadow(1),
                  ]}
                >
                  {getStickerImage(selected.id) || getStickerImage(selected.emoji) ? (
                    <Remote3DImage
                      source={getStickerImage(selected.id) || getStickerImage(selected.emoji)}
                      style={[
                        styles.showcaseImage,
                        !isSelectedUnlocked && styles.cardEmojiLocked,
                      ]}
                      contentFit="contain"
                      fallback={
                        <Text
                          style={[
                            styles.showcaseEmoji,
                            selected.emoji.length > 2 && styles.showcaseEmojiCompact,
                            !isSelectedUnlocked && styles.cardEmojiLocked,
                          ]}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.55}
                        >
                          {selected.emoji === '🪄' ? '✨' : selected.emoji}
                        </Text>
                      }
                    />
                  ) : (
                    <Text
                      style={[
                        styles.showcaseEmoji,
                        selected.emoji.length > 2 && styles.showcaseEmojiCompact,
                        !isSelectedUnlocked && styles.cardEmojiLocked,
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.55}
                    >
                      {selected.emoji === '🪄' ? '✨' : selected.emoji}
                    </Text>
                  )}
                </View>
                <View style={styles.showcaseText}>
                  <View style={styles.showcaseTitleRow}>
                    <Text style={styles.showcaseTitle} numberOfLines={2}>
                      {getStickerName(selected, language)}
                    </Text>
                    <View style={[styles.showcaseStateBadge, isSelectedUnlocked ? styles.cornerUnlockedDone : styles.cornerLocked]}>
                      <Glyph name={isSelectedUnlocked ? 'check' : 'lock'} size={14} color="#FFFFFF" strokeWidth={3} />
                    </View>
                  </View>
                  <Text style={styles.showcaseStatus} numberOfLines={2}>
                    {isSelectedUnlocked
                      ? tr(language, {
                        gu: 'તમારા આલ્બમમાં છે! સાંભળવા ટૅપ કરો.',
                        hi: 'आपके एल्बम में है! सुनने के लिए टैप करें।',
                        en: 'In your album! Tap to listen.',
                      })
                      : tr(language, {
                        gu: `${formatNumberDigits(getStickerCoinPrice(selected.id, selected.category), 'gu')} સિક્કા આપીને તરત અનલૉક કરો!`,
                        hi: `${formatNumberDigits(getStickerCoinPrice(selected.id, selected.category), 'hi')} सिक्कों से तुरंत अनलॉक करें!`,
                        en: `Unlock right now for ${getStickerCoinPrice(selected.id, selected.category)} coins!`,
                      })}
                  </Text>
                </View>
                {isSelectedUnlocked ? (
                  <ClayButton
                    tone={selectedTone}
                    size="sm"
                    sound={false}
                    onPress={() => handleSelect(selected)}
                    accessibilityLabel={accessibilityText(language, "Play sound")}
                    style={styles.showcasePlayBtn}
                  >
                    <Art.MegaphoneArt size={29} />
                  </ClayButton>
                ) : (
                  <ClayButton
                    tone="sun"
                    size="sm"
                    sound={false}
                    onPress={() => void handleBuySticker(selected)}
                    accessibilityLabel={accessibilityText(language, "Buy sticker with coins")}
                    style={styles.showcaseBuyBtn}
                    testID="sticker-album-buy-btn"
                  >
                    <View style={styles.showcaseBuyInner}>
                      <GoldCoinIcon size={16} />
                      <Text style={styles.showcaseBuyText}>
                        {formatNumberDigits(getStickerCoinPrice(selected.id, selected.category), language)}
                      </Text>
                    </View>
                  </ClayButton>
                )}
              </ClayCard>
            </Animated.View>
          )}

          {/* Category tabs, built from the catalogue so new backend categories appear automatically */}
          {(() => {
            const tabNodes = categories.map((cat, i) => {
              const meta = getStickerCategoryMeta(cat, language);
              const active = cat === activeCategory;
              const tone = toneAt(i);
              const spec = kidTones[tone];
              return (
                <TouchableOpacity
                  key={cat}
                  activeOpacity={0.8}
                  rejectResponderTermination={false}
                  onPress={() => {
                    soundEffects.playBubblePop();
                    setActiveCategory(cat);
                  }}
                  style={[
                    styles.tab,
                    active
                      ? [styles.tabActive, { backgroundColor: spec.fill, borderBottomColor: spec.edge }]
                      : styles.tabInactive,
                    webStyle({ cursor: 'pointer' }),
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={meta.label}
                  accessibilityState={{ selected: active }}
                >
                  <Text style={styles.tabIcon}>{meta.icon}</Text>
                  <Text
                    style={[
                      styles.tabText,
                      { color: active ? spec.onFill : kidTones[tone].text },
                    ]}
                  >
                    {meta.label}
                  </Text>
                </TouchableOpacity>
              );
            });

            return Platform.OS === 'web' ? (
              <View style={[styles.tabsScroll, styles.tabsRow, webStyle({ overflowX: 'auto', overflowY: 'hidden' })]}>
                {tabNodes}
              </View>
            ) : (
              <ScrollView
                horizontal
                nestedScrollEnabled={true}
                keyboardShouldPersistTaps="handled"
                showsHorizontalScrollIndicator={false}
                scrollEventThrottle={16}
                style={styles.tabsScroll}
                contentContainerStyle={styles.tabsRow}
              >
                {tabNodes}
              </ScrollView>
            );
          })()}

          {/* Sticker grid */}
          <View style={[styles.grid, { gap }]}>
            {categoryStickers.map((stk, i) => (
              <StickerCard
                key={stk.id}
                sticker={stk}
                name={getStickerName(stk, language)}
                unlocked={unlockedIds.has(stk.id)}
                selected={selected?.id === stk.id}
                isNew={newIds.has(stk.id)}
                tone={toneAt(Math.max(0, categories.indexOf(stk.category)))}
                index={i}
                width={cardW}
                onSelect={handleSelect}
              />
            ))}
          </View>
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  modeSwitchBar: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  modePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    minHeight: 52,
    paddingHorizontal: 14,
    borderRadius: kidRadii.pill,
    borderWidth: 2,
    borderBottomWidth: 4,
  },
  modePillInactive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#EFE7F8',
    borderBottomColor: '#E3D8F1',
  },
  modePillActiveAlbum: {
    backgroundColor: kidTones.lavender.fill,
    borderColor: kidTones.lavender.edge,
    borderBottomColor: '#5B21B6',
  },
  modePillActiveScene: {
    backgroundColor: kidTones.sky.fill,
    borderColor: kidTones.sky.edge,
    borderBottomColor: '#0369A1',
  },
  modePillText: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '500',
    color: kidPalette.inkSoft,
  },
  modePillTextActiveScene: {
    color: kidTones.sky.onFill, // 5.0:1 on the sky fill; white is 2.8:1
  },
  modePillTextActive: {
    color: '#FFFFFF',
  },
  modeCountBadge: {
    backgroundColor: '#FEF3C7',
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  modeCountText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#B45309',
  },
  container: {
    padding: 16,
    paddingBottom: 56,
  },
  column: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    gap: 14,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  heroRingEmoji: {
    fontSize: 30,
  },
  heroText: {
    flex: 1,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: kidPalette.ink,
  },
  heroCount: {
    fontSize: 22,
    fontWeight: '900',
    color: kidTones.lavender.text,
    marginTop: 2,
  },
  heroCountSub: {
    fontSize: 15,
    fontWeight: '700',
    color: kidPalette.inkMuted,
  },
  heroTip: {
    flexShrink: 1,
    minWidth: 0,
    lineHeight: 21,
    fontSize: 15,
    fontWeight: '700',
    color: kidPalette.inkMuted,
    marginTop: 4,
  },
  cheerBtn: {
    width: 56,
  },
  showcase: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  showcaseBubble: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  showcaseEmoji: {
    fontSize: 40,
    textAlign: 'center',
  },
  showcaseEmojiCompact: {
    fontSize: 24,
  },
  showcaseText: {
    flex: 1,
    minWidth: 0,
    paddingRight: 6,
  },
  showcasePlayBtn: {
    width: 56,
    flexShrink: 0,
    flexGrow: 0,
  },
  showcaseTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  showcaseTitle: {
    flexShrink: 1,
    minWidth: 0,
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '900',
    color: kidPalette.ink,
  },
  showcaseStateBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  showcaseStatus: {
    fontSize: 15,
    fontWeight: '700',
    color: kidPalette.inkMuted,
    marginTop: 2,
  },
  tabsScroll: {
    width: '100%',
    flexGrow: 0,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: kidRadii.pill,
    minWidth: 116,
    height: 52,
    flexShrink: 0,
  },
  tabActive: {
    borderBottomWidth: 3,
    shadowColor: '#784820',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 3,
  },
  tabInactive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#EFE7F8',
    borderBottomWidth: 3,
    borderBottomColor: '#E3D8F1',
  },
  tabIcon: {
    fontSize: 18,
  },
  tabText: {
    fontSize: 15,
    fontWeight: '500',
    marginLeft: 6,
    textAlign: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cardLip: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: kidRadii.card,
  },
  cardFace: {
    flex: 1,
    marginBottom: CLAY_DEPTH,
    borderRadius: kidRadii.card,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    overflow: 'hidden',
  },
  cardFaceLocked: {
    borderStyle: 'dashed',
  },
  corner: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  cornerUnlocked: {
    backgroundColor: kidTones.sun.fill,
    borderWidth: 1.5,
    borderColor: kidTones.sun.edge,
  },
  cornerUnlockedDone: {
    backgroundColor: kidTones.mint.edge,
  },
  cornerLocked: {
    backgroundColor: '#7C77A8',
  },
  lockOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 22,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  lockOverlayBadge: {
    padding: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1.5,
    borderColor: '#E3D8F1',
  },
  newBadge: {
    position: 'absolute',
    top: 7,
    left: 8,
    backgroundColor: kidTones.coral.fill,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  newBadgeText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#FFFFFF',
  },
  coinPriceBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 1,
    zIndex: 2,
  },
  coinPriceBadgeText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#B45309',
  },
  heroCoinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  heroCoinPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    borderWidth: 2,
    borderColor: '#FCD34D',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderBottomWidth: 4,
    borderBottomColor: '#F7BD00',
  },
  heroCoinText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#92400E',
  },
  showcaseBuyBtn: {
    width: 82,
    flexShrink: 0,
    flexGrow: 0,
    paddingHorizontal: 8,
  },
  showcaseBuyInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  showcaseBuyText: {
    fontSize: 15,
    fontWeight: '800',
    color: kidTones.sun.onFill,
  },
  cardEmoji: {
    marginBottom: 6,
    textAlign: 'center',
  },
  cardEmojiWrap: {
    maxWidth: '100%',
    marginBottom: 6,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  cardImageWrap: {
    maxWidth: '100%',
    marginBottom: 6,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  showcaseImage: {
    width: 44,
    height: 44,
  },
  cardEmojiLocked: {
    opacity: 0.62,
  },
  cardName: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
    color: kidPalette.inkSoft,
    textAlign: 'center',
  },
  cardNameLocked: {
    color: kidPalette.inkFaint,
    fontWeight: '700',
  },
});
