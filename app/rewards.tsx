import React, { useState, useEffect, useMemo } from 'react';
import { cloudColors, cloudFont, cloudGradients, cloudShadow } from '../src/theme/cloudTheme';
import { View, StyleSheet, ScrollView, Platform, Animated, Easing, useWindowDimensions } from 'react-native';
import { ScriptText as Text } from '../src/components/home/ScriptText';
import { ClaySquash as TouchableOpacity } from '../src/components/stickers/ClaySquash';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../src/context/AppContext';
import { Header } from '../src/components/Header';
import { BottomNav } from '../src/components/BottomNav';
import { soundEffects } from '../src/services/soundEffects';
import { AppIcon } from '../src/components/AppIcon';
import { formatNumberDigits } from '../src/utils/languageData';
import { formatChildName } from '../src/utils/nameTransliterator';
import { BADGE_DEFINITIONS, BadgeItemDef } from '../src/data/badgesData';
import { apiService } from '../src/services/apiService';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { GoldCoinIcon, CoinLabel } from '../src/components/common/GoldCoinIcon';
import { EmojiArt } from '../src/components/art3d/ContentArt';
import { TargetIcon } from '../src/components/fun/KidIcons';
import { REWARD_ART, SUBJECT_CARD_ART } from '../src/utils/imageHelper';
import * as Art from '../src/components/art3d/Art3D';
import { webStyle } from '../src/utils/webStyle';
import { ClaySparkle } from '../src/components/clay';
import { CloudBlock } from '../src/components/home/CloudBlock';
import { GradientFill } from '../src/components/cloud';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';
import { useReduceMotion } from '../src/hooks/useReduceMotion';

/** Deep violet "celebration" clay for the trophy hero. */
const heroTone = 'indigo' as const;

type BadgeFilter = 'all' | 'unlocked' | 'locked';

/** Soft Cloud Glass card surface tints for unlocked badges, keyed by badge ID. */
const BADGE_CARD_TINTS: Record<string, { bg: string; border: string; ring: string; accent: string }> = {
  'badge-welcome': { bg: '#EFF6FF', border: '#BFDBFE', ring: '#DBEAFE', accent: '#2563EB' },
  'badge-first-step': { bg: '#FFFBEB', border: '#FDE68A', ring: '#FEF3C7', accent: '#B45309' },
  'badge-scholar': { bg: '#F5F3FF', border: '#DDD6FE', ring: '#EDE9FE', accent: '#6D28D9' },
  'badge-math-wizard': { bg: '#FFF7ED', border: '#FED7AA', ring: '#FFEDD5', accent: '#C2410C' },
  'badge-animal-lover': { bg: '#FEFCE8', border: '#FEF08A', ring: '#FEF9C3', accent: '#A16207' },
  'badge-master': { bg: '#FFF8DF', border: '#FCD34D', ring: '#FEF3C7', accent: '#B45309' },
  'badge-game-champ': { bg: '#ECFDF5', border: '#A7F3D0', ring: '#D1FAE5', accent: '#047857' },
  'badge-artist': { bg: '#FDF2F8', border: '#FBCFE8', ring: '#FCE7F3', accent: '#BE185D' },
};

const DEFAULT_BADGE_TINT = { bg: '#FFF9E6', border: '#FDE68A', ring: '#FEF3C7', accent: '#B45309' };

/** Golden sunburst behind the trophy: one static SVG, cheap on low-end phones. */
const HeroRays: React.FC = React.memo(() => (
  <Svg width="100%" height="100%" viewBox="0 0 360 150" preserveAspectRatio="xMinYMid slice">
    <Defs>
      <RadialGradient id="heroGlow" cx="62" cy="72" r="95" gradientUnits="userSpaceOnUse">
        <Stop offset="0" stopColor="#FFE58A" stopOpacity="0.95" />
        <Stop offset="0.45" stopColor="#FFC93D" stopOpacity="0.38" />
        <Stop offset="1" stopColor="#FFC93D" stopOpacity="0" />
      </RadialGradient>
    </Defs>
    <G opacity={0.14}>
      {Array.from({ length: 14 }).map((_, i) => {
        const a0 = (i / 14) * Math.PI * 2;
        const a1 = a0 + Math.PI / 22;
        const R = 420;
        return (
          <Path
            key={i}
            d={`M62 72 L${62 + R * Math.cos(a0)} ${72 + R * Math.sin(a0)} L${62 + R * Math.cos(a1)} ${72 + R * Math.sin(a1)} Z`}
            fill="#FFFFFF"
          />
        );
      })}
    </G>
    <Circle cx="62" cy="72" r="95" fill="url(#heroGlow)" />
  </Svg>
));
HeroRays.displayName = 'HeroRays';

/** Gentle idle twinkles over the trophy hero card (stops when Reduce Motion is on). */
const HeroSparkles: React.FC = () => {
  const reduceMotion = useReduceMotion();
  const loop = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    if (reduceMotion) {
      loop.setValue(1);
      return;
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(loop, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(loop, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [reduceMotion, loop]);
  const rev = loop.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  return (
    <>
      <ClaySparkle size={18} color="#FFE066" twinkle={loop} style={{ top: 12, right: 20 }} />
      <ClaySparkle size={12} color="#FFFFFF" twinkle={rev} style={{ top: 38, right: 48 }} />
      <ClaySparkle size={14} color="#FFB547" twinkle={rev} style={{ bottom: 16, right: 28 }} />
    </>
  );
};

export default function RewardsScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 660;
  const { progress, language, speak, syncBadgeRewards } = useApp();

  const [badges, setBadges] = useState<BadgeItemDef[]>(BADGE_DEFINITIONS);
  const [filter, setFilter] = useState<BadgeFilter>('all');

  useEffect(() => {
    void syncBadgeRewards();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let isMounted = true;
    apiService.fetchBadges(language).then((fetched) => {
      if (isMounted && fetched && fetched.length > 0) {
        setBadges(fetched);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [language]);

  const formattedName = formatChildName(progress.childName, language);
  const childGreeting = formattedName || (language === 'gu' ? 'નાના દોસ્ત' : language === 'hi' ? 'छोटे दोस्त' : 'Young Star');

  const completedCount = progress.completedLessons?.length || 0;
  const gamesCount = Object.keys(progress.gameStats || {}).length;
  const starsCount = progress.stars || 0;
  const coinsCount = progress.coins || 0;

  const badgeEntries = useMemo(
    () =>
      badges.map((badge) => {
        const isUnlocked = badge.checkUnlocked(progress);
        const { current, total } = badge.getProgress(progress);
        const pct = Math.min(100, Math.round((current / (total || 1)) * 100));
        return { badge, isUnlocked, current, total, pct };
      }),
    [badges, progress]
  );

  const unlockedBadgesCount = useMemo(
    () => badgeEntries.filter((e) => e.isUnlocked).length,
    [badgeEntries]
  );
  const lockedBadgesCount = badges.length - unlockedBadgesCount;
  const masteryPct = badges.length > 0 ? Math.round((unlockedBadgesCount / badges.length) * 100) : 0;

  const visibleBadges = useMemo(() => {
    if (filter === 'unlocked') return badgeEntries.filter((e) => e.isUnlocked);
    if (filter === 'locked') return badgeEntries.filter((e) => !e.isUnlocked);
    // Keep unlocked badges first only in 'all'? Preserve original progression order so kids see their journey.
    return badgeEntries;
  }, [badgeEntries, filter]);

  const handleHeroTrophyTap = () => {
    soundEffects.playTadaaa();
    const cheer =
      language === 'gu'
        ? `શાબાશ ${childGreeting}! તમે ${formatNumberDigits(starsCount, language)} તારા મેળવ્યા છે! ખૂબ આગળ વધો!`
        : language === 'hi'
        ? `शाबाश ${childGreeting}! आपने ${formatNumberDigits(starsCount, language)} सितारे जीते हैं! बहुत बढ़िया!`
        : `Awesome job ${childGreeting}! You have collected ${starsCount} stars! Keep shining!`;
    speak(cheer, language);
  };

  const handleBadgeTap = (badge: BadgeItemDef, isUnlocked: boolean) => {
    soundEffects.playBubblePop();
    const name =
      language === 'gu' ? badge.nameGu : language === 'hi' ? badge.nameHi : badge.nameEn;
    const desc =
      language === 'gu' ? badge.descGu : language === 'hi' ? badge.descHi : badge.descEn;

    const message = isUnlocked
      ? `${name}! ${desc}`
      : `${name}! ${desc} ${language === 'gu' ? 'આ બેજ મેળવવા વધુ અભ્યાસ કરો!' : language === 'hi' ? 'यह बैज पाने के लिए अभ्यास करें!' : 'Keep learning to unlock this badge!'}`;

    speak(message, language);
  };

  const filterTabs: { id: BadgeFilter; label: string; count: number }[] = [
    {
      id: 'all',
      label: language === 'gu' ? 'બધા' : language === 'hi' ? 'सभी' : 'All',
      count: badges.length,
    },
    {
      id: 'unlocked',
      label: language === 'gu' ? 'મેળવેલા' : language === 'hi' ? 'प्राप्त' : 'Unlocked',
      count: unlockedBadgesCount,
    },
    {
      id: 'locked',
      label: language === 'gu' ? 'બાકી' : language === 'hi' ? 'बाकी' : 'Locked',
      count: lockedBadgesCount,
    },
  ];

  const specialFeatures = [
    {
      id: 'stickers',
      tone: 'purple' as const,
      iconName: 'coloring' as const,
      iconBg: '#7C79E6',
      subColor: '#5B57B8',
      route: '/stickers' as const,
      title:
        language === 'gu'
          ? 'સ્ટીકર બુક અને રમતરંગ'
          : language === 'hi'
          ? 'स्टिकर बुक और प्लेरूम'
          : 'Sticker Album',
      sub:
        language === 'gu'
          ? 'તમારા મેળવેલા સ્ટીકરોથી સુંદર કમરો સજાવો!'
          : language === 'hi'
          ? 'अपने जीते हुए स्टिकर्स से कमरा सजाएं!'
          : 'Decorate your playroom with won stickers!',
      cta: language === 'gu' ? 'ખોલો →' : language === 'hi' ? 'खोलें →' : 'Open →',
    },
    {
      id: 'certificate',
      tone: 'yellow' as const,
      iconName: 'certificate' as const,
      iconBg: '#F0A01C',
      subColor: '#8A5400',
      route: '/certificate' as const,
      title:
        language === 'gu'
          ? 'ગોલ્ડ સિદ્ધિ સર્ટિફિકેટ'
          : language === 'hi'
          ? 'गोल्ड उपलब्धि सर्टिफिकेट'
          : 'Gold Diploma',
      sub:
        language === 'gu'
          ? 'તમારું સર્ટિફિકેટ જુઓ અને PDF પ્રિન્ટ કરો!'
          : language === 'hi'
          ? 'सर्टिफिकेट देखें और PDF प्रिंट करें!'
          : 'View official diploma & print PDF!',
      cta: language === 'gu' ? 'જુઓ →' : language === 'hi' ? 'देखें →' : 'View →',
    },
    {
      id: 'habits',
      tone: 'green' as const,
      iconName: 'habits' as const,
      iconBg: '#2FA871',
      subColor: '#1E6B47',
      route: '/calendar_habits?tab=habits' as const,
      title:
        language === 'gu'
          ? 'દૈનિક સારી ટેવો'
          : language === 'hi'
          ? 'दैनिक अच्छी आदतें'
          : 'Healthy Habits',
      sub:
        language === 'gu'
          ? 'આજની સારી ટેવો ટીક કરો અને સિક્કા જીતો!'
          : language === 'hi'
          ? 'आज की अच्छी आदतें टिक करें और सिक्के जीतें!'
          : 'Tick daily habits & earn bonus coins!',
      cta: language === 'gu' ? 'ખોલો →' : language === 'hi' ? 'खोलें →' : 'Open →',
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="rewardsBgGrad" />
      <Header
        title={
          language === 'gu'
            ? 'મારા તારા અને બેજ'
            : language === 'hi'
            ? 'मेरे सितारे और बैज'
            : 'My Stars & Badges'
        }
        showBack={true}
        showStars={true}
        backHref="/home"
      />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* 1. HERO CELEBRATION TROPHY SHOWCASE CARD */}
        <CloudBlock
          tone={heroTone}
          radius={30}
          lip={8}
          sound="none"
          onPress={handleHeroTrophyTap}
          style={styles.heroOuter}
          faceStyle={[styles.heroCard, isWide && styles.heroCardWide]}
          background={<HeroRays />}
        >
          <HeroSparkles />
          <View style={styles.heroTopRow}>
            <View style={[styles.trophyIconWrap, isWide && styles.trophyIconWrapWide]}>
              <Image
                source={REWARD_ART.trophy}
                contentFit="contain"
                style={{ width: isWide ? 80 : 66, height: isWide ? 80 : 66 }}
              />
              <View style={styles.sparkleBadge}>
                <Art.StarArt size={18} />
              </View>
            </View>

            <View style={styles.heroTextCol}>
              <View style={styles.superStarPill}>
                <Text style={styles.superStarPillText}>
                  {language === 'gu'
                    ? 'સુવર્ણ સિદ્ધિ બોર્ડ'
                    : language === 'hi'
                    ? 'स्वर्ण उपलब्धि बोर्ड'
                    : 'Hall of Fame'}
                </Text>
              </View>
              <Text
                style={[styles.heroTitleText, isWide && styles.heroTitleTextWide]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.82}
              >
                {language === 'gu'
                  ? `શાબાશ, ${childGreeting}!`
                  : language === 'hi'
                  ? `शाबाश, ${childGreeting}!`
                  : `Super, ${childGreeting}!`}
              </Text>
              <Text style={styles.heroSubtitleText}>
                {language === 'gu'
                  ? `તમે ${formatNumberDigits(unlockedBadgesCount, language)} / ${formatNumberDigits(badges.length, language)} બેજ અને ${formatNumberDigits(starsCount, language)} તારા મેળવ્યા છે!`
                  : language === 'hi'
                  ? `आपने ${formatNumberDigits(unlockedBadgesCount, language)} / ${formatNumberDigits(badges.length, language)} बैज और ${formatNumberDigits(starsCount, language)} सितारे जीते हैं!`
                  : `You unlocked ${unlockedBadgesCount} / ${badges.length} badges & ${starsCount} stars!`}
              </Text>

              {/* Overall Badge Mastery Bar */}
              <View style={styles.heroProgressWrap}>
                <View style={styles.heroProgressTrack}>
                  <View
                    style={[
                      styles.heroProgressFill,
                      webStyle({ transformOrigin: 'left center' }),
                      {
                        width: '100%',
                        transform: [{ scaleX: Math.max(0.03, masteryPct / 100) }],
                      },
                    ]}
                  >
                    <GradientFill colors={cloudGradients.barOnBanner} angle={90} radius={6} />
                  </View>
                </View>
                <Text style={styles.heroProgressPct}>
                  {formatNumberDigits(masteryPct, language)}%
                </Text>
              </View>
            </View>
          </View>
        </CloudBlock>

        {/* 2. 4-METRIC TACTILE STATS GRID */}
        <View style={[styles.statsGrid, isWide && styles.statsGridWide]}>
          {/* Stars Card */}
          <CloudBlock tone="yellow" radius={24} lip={6} style={styles.statOuter} faceStyle={[styles.statCard, isWide && styles.statCardWide]}>
            <View style={[styles.statIconCircle, isWide && styles.statIconCircleWide]}>
              <Image source={SUBJECT_CARD_ART.star} contentFit="contain" style={{ width: isWide ? 32 : 28, height: isWide ? 32 : 28 }} />
            </View>
            <Text style={[styles.statNumber, isWide && styles.statNumberWide]}>
              {formatNumberDigits(starsCount, language)}
            </Text>
            <Text style={styles.statLabelText} numberOfLines={1}>
              {language === 'gu' ? 'કુલ તારા' : language === 'hi' ? 'कुल सितारे' : 'Stars Won'}
            </Text>
          </CloudBlock>

          {/* Coins Card */}
          <CloudBlock tone="green" radius={24} lip={6} style={styles.statOuter} faceStyle={[styles.statCard, isWide && styles.statCardWide]}>
            <View style={[styles.statIconCircle, isWide && styles.statIconCircleWide]}>
              <GoldCoinIcon size={isWide ? 30 : 26} />
            </View>
            <Text style={[styles.statNumber, isWide && styles.statNumberWide]}>
              {formatNumberDigits(coinsCount, language)}
            </Text>
            <Text style={styles.statLabelText} numberOfLines={1}>
              {language === 'gu' ? 'સિક્કા' : language === 'hi' ? 'सिक्के' : 'Coins'}
            </Text>
          </CloudBlock>

          {/* Lessons Done Card */}
          <CloudBlock tone="purple" radius={24} lip={6} style={styles.statOuter} faceStyle={[styles.statCard, isWide && styles.statCardWide]}>
            <View style={[styles.statIconCircle, isWide && styles.statIconCircleWide]}>
              <Art.BookArt size={isWide ? 30 : 26} />
            </View>
            <Text style={[styles.statNumber, isWide && styles.statNumberWide]}>
              {formatNumberDigits(completedCount, language)}
            </Text>
            <Text style={styles.statLabelText} numberOfLines={1}>
              {language === 'gu' ? 'પૂર્ણ પાઠ' : language === 'hi' ? 'पूरे पाठ' : 'Lessons'}
            </Text>
          </CloudBlock>

          {/* Games Played Card */}
          <CloudBlock tone="sky" radius={24} lip={6} style={styles.statOuter} faceStyle={[styles.statCard, isWide && styles.statCardWide]}>
            <View style={[styles.statIconCircle, isWide && styles.statIconCircleWide]}>
              <Art.GamepadArt size={isWide ? 30 : 26} />
            </View>
            <Text style={[styles.statNumber, isWide && styles.statNumberWide]}>
              {formatNumberDigits(gamesCount, language)}
            </Text>
            <Text style={styles.statLabelText} numberOfLines={1}>
              {language === 'gu' ? 'કુલ રમતો' : language === 'hi' ? 'कुल खेल' : 'Games'}
            </Text>
          </CloudBlock>
        </View>

        {/* 3. ACHIEVEMENT BADGES SECTION */}
        <View style={[styles.sectionHeaderRow, isWide && styles.sectionHeaderRowWide]}>
          <View style={styles.sectionTitleGroup}>
            <Image source={REWARD_ART.medal} contentFit="contain" style={{ width: 30, height: 30 }} />
            <Text style={styles.sectionHeading}>
              {language === 'gu'
                ? 'મળેલા સિદ્ધિ બેજ'
                : language === 'hi'
                ? 'मिले हुए उपलब्धि बैज'
                : 'Achievement Badges'}
            </Text>
            <View style={styles.unlockedCountPill}>
              <Text style={styles.unlockedCountText}>
                {formatNumberDigits(unlockedBadgesCount, language)} / {formatNumberDigits(badges.length, language)}
              </Text>
            </View>
          </View>

          {/* Interactive Filter Pills */}
          <View style={styles.filterRow}>
            {filterTabs.map((tab) => {
              const active = filter === tab.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  onPress={() => {
                    soundEffects.playBubblePop();
                    setFilter(tab.id);
                  }}
                  style={[styles.filterPill, active && styles.filterPillActive]}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                    {tab.label} ({formatNumberDigits(tab.count, language)})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Collectible Badges Showcase (2-col on tablet/desktop, 1-col on phone) */}
        {visibleBadges.length === 0 ? (
          <View style={styles.emptyFilterCard}>
            <Image source={REWARD_ART.trophy} contentFit="contain" style={{ width: 48, height: 48 }} />
            <Text style={styles.emptyFilterText}>
              {filter === 'locked'
                ? language === 'gu'
                  ? 'વાહ! તમે બધા બેજ મેળવી લીધા છે!'
                  : language === 'hi'
                  ? 'वाह! आपने सभी बैज जीत लिए हैं!'
                  : 'Amazing! You unlocked every badge!'
                : language === 'gu'
                ? 'હજી કોઈ બેજ મળ્યો નથી. ચાલો પહેલો પાઠ શીખીએ!'
                : language === 'hi'
                ? 'अभी कोई बैज नहीं मिला। पहला पाठ शुरू करें!'
                : 'No badges unlocked yet. Complete your first lesson!'}
            </Text>
          </View>
        ) : (
          <View style={[styles.badgeGrid, isWide && styles.badgeGridWide]}>
            {visibleBadges.map(({ badge, isUnlocked, current, total, pct }) => {
              const tint = BADGE_CARD_TINTS[badge.id] || DEFAULT_BADGE_TINT;
              const badgeName =
                language === 'gu' ? badge.nameGu : language === 'hi' ? badge.nameHi : badge.nameEn;
              const badgeDesc =
                language === 'gu' ? badge.descGu : language === 'hi' ? badge.descHi : badge.descEn;
              const badgeReq =
                language === 'gu' ? badge.reqGu : language === 'hi' ? badge.reqHi : badge.reqEn;

              return (
                <TouchableOpacity
                  key={badge.id}
                  style={[
                    styles.badgeCard,
                    isWide && styles.badgeCardWide,
                    isUnlocked
                      ? { backgroundColor: tint.bg, borderColor: tint.border }
                      : styles.badgeCardLocked,
                  ]}
                  onPress={() => handleBadgeTap(badge, isUnlocked)}
                  activeOpacity={0.9}
                >
                  {/* Top Row: Icon + Status */}
                  <View style={styles.badgeTopRow}>
                    <View
                      style={[
                        styles.badgeIconWrapper,
                        {
                          backgroundColor: isUnlocked ? tint.ring : '#ECE9FB',
                          borderColor: isUnlocked ? '#FFFFFF' : 'rgba(255,255,255,0.85)',
                        },
                      ]}
                    >
                      <View style={!isUnlocked && { opacity: 0.48 }}>
                        <EmojiArt emoji={badge.emoji} size={isWide ? 40 : 34} />
                      </View>
                    </View>

                    <View style={styles.badgeHeadingCol}>
                      <Text
                        style={[
                          styles.badgeNameText,
                          !isUnlocked && { color: cloudColors.grey },
                        ]}
                        numberOfLines={2}
                      >
                        {badgeName}
                      </Text>
                      <View style={styles.badgeStatusInline}>
                        {isUnlocked ? (
                          <>
                            <View style={styles.earnedBadgePill}>
                              <Text style={styles.earnedCheck}>✓</Text>
                              <Text style={styles.earnedPillLabel}>
                                {language === 'gu' ? 'મેળવ્યું' : language === 'hi' ? 'प्राप्त' : 'Unlocked'}
                              </Text>
                            </View>
                            <View style={styles.coinsBonusPill}>
                              <CoinLabel size={14} iconAfter textStyle={styles.coinsBonusText}>
                                +{formatNumberDigits(badge.rewardCoins, language)}
                              </CoinLabel>
                            </View>
                          </>
                        ) : (
                          <View style={styles.lockPill}>
                            <Art.KeyArt size={13} />
                            <Text style={styles.lockPillLabel}>
                              {language === 'gu' ? 'બાકી' : language === 'hi' ? 'बाकी' : 'Locked'}
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </View>

                  {/* Description */}
                  <Text
                    style={[styles.badgeDescText, !isUnlocked && { color: cloudColors.hint }]}
                    numberOfLines={2}
                  >
                    {badgeDesc}
                  </Text>

                  {/* Footer: Requirement pill + Progress bar for locked cards */}
                  <View style={styles.badgeFooterRow}>
                    <View
                      style={[
                        styles.reqPill,
                        isUnlocked
                          ? { backgroundColor: 'rgba(255,255,255,0.78)' }
                          : { backgroundColor: 'rgba(124,121,230,0.1)' },
                      ]}
                    >
                      <TargetIcon
                        size={13}
                        color={isUnlocked ? tint.accent : cloudColors.indigoBottom}
                        strokeWidth={2.4}
                      />
                      <Text
                        style={[
                          styles.reqPillText,
                          isUnlocked && { color: tint.accent },
                        ]}
                        numberOfLines={1}
                      >
                        {badgeReq}
                      </Text>
                    </View>

                    {!isUnlocked ? (
                      <View style={styles.progressRight}>
                        {total > 1 ? (
                          <View style={styles.progressTrackSmall}>
                            <View
                              style={[
                                styles.progressFillSmall,
                                { width: `${Math.max(4, pct)}%` },
                              ]}
                            />
                          </View>
                        ) : null}
                        <Text style={styles.pctLabel}>
                          {total > 1
                            ? `${formatNumberDigits(current, language)}/${formatNumberDigits(total, language)}`
                            : `${formatNumberDigits(pct, language)}%`}
                        </Text>
                      </View>
                    ) : (
                      <Text style={[styles.doneTag, { color: tint.accent }]}>
                        {formatNumberDigits(100, language)}%
                      </Text>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* 4. SPECIAL FEATURES DECK */}
        <View style={styles.actionsHeaderRow}>
          <View style={styles.sectionTitleGroup}>
            <Image source={REWARD_ART.gift} contentFit="contain" style={{ width: 28, height: 28 }} />
            <Text style={styles.sectionHeading}>
              {language === 'gu'
                ? 'ઇનામો અને વિશેષ ફીચર્સ'
                : language === 'hi'
                ? 'पुरस्कार और विशेष सुविधाएं'
                : 'Rewards & Special Features'}
            </Text>
          </View>
        </View>

        <View style={[styles.featuresDeck, isWide && styles.featuresDeckWide]}>
          {specialFeatures.map((item) => (
            <CloudBlock
              key={item.id}
              tone={item.tone}
              radius={26}
              lip={7}
              sound="none"
              style={[styles.featureOuter, isWide && styles.featureOuterWide]}
              faceStyle={[styles.featureCard, isWide && styles.featureCardWide]}
              onPress={() => {
                soundEffects.playBubblePop();
                router.push(item.route);
              }}
            >
              <View style={[styles.featureIconRow, isWide && styles.featureIconRowWide]}>
                <View style={[styles.featureIconCircle, { backgroundColor: item.iconBg }]}>
                  <View style={styles.featureIconInnerWhite}>
                    <AppIcon name={item.iconName} size={isWide ? 30 : 28} />
                  </View>
                </View>

                {!isWide ? (
                  <View style={styles.featureTextCol}>
                    <Text style={styles.featureCardTitle}>{item.title}</Text>
                    <Text style={[styles.featureCardSub, { color: item.subColor }]}>
                      {item.sub}
                    </Text>
                  </View>
                ) : null}

                {!isWide ? (
                  <View style={styles.featureOpenBtn}>
                    <Text style={styles.actionBtnLabel}>{item.cta}</Text>
                  </View>
                ) : null}
              </View>

              {isWide ? (
                <View style={styles.featureWideBody}>
                  <Text style={styles.featureCardTitleWide} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={[styles.featureCardSubWide, { color: item.subColor }]} numberOfLines={2}>
                    {item.sub}
                  </Text>
                  <View style={[styles.featureOpenBtn, styles.featureOpenBtnWide]}>
                    <Text style={styles.actionBtnLabel}>{item.cta}</Text>
                  </View>
                </View>
              ) : null}
            </CloudBlock>
          ))}
        </View>

        {/* 5. INTERACTIVE MOTIVATIONAL FOOTER */}
        <TouchableOpacity
          style={styles.encouragingFooter}
          activeOpacity={0.9}
          onPress={() => {
            soundEffects.playBubblePop();
            router.push('/lessons');
          }}
        >
          <View style={styles.footerIconBox}>
            <AppIcon name="star" size={26} />
          </View>
          <Text style={styles.footerText}>
            {language === 'gu'
              ? 'વધુ નવા બેજ મેળવવા માટે રોજ રમતા રહો અને નવું શીખતા રહો!'
              : language === 'hi'
              ? 'अधिक नए बैज पाने के लिए रोज़ खेलते रहें और सीखते रहें!'
              : 'Keep playing and learning every day to unlock all badges!'}
          </Text>
          <View style={styles.footerCtaPill}>
            <Text style={styles.footerCtaText}>
              {language === 'gu' ? 'પાઠ શીખો →' : language === 'hi' ? 'पाठ सीखें →' : 'Learn →'}
            </Text>
          </View>
        </TouchableOpacity>

        {/* Comfortable bottom spacer so floating BottomNav never cuts off content */}
        <View style={{ height: 110 }} />
      </ScrollView>

      {/* Floating Bottom Navigation */}
      <BottomNav activeTab="profile" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 130,
    maxWidth: 920,
    width: '100%',
    alignSelf: 'center',
  },

  // 1. HERO CARD
  heroOuter: { marginBottom: 16 },
  heroCard: { padding: 16, minHeight: 124, justifyContent: 'center' },
  heroCardWide: { padding: 22, minHeight: 142 },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  trophyIconWrap: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  trophyIconWrapWide: {
    width: 104,
    height: 104,
    borderRadius: 52,
  },
  sparkleBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 4,
    ...cloudShadow.chip,
  },
  heroTextCol: {
    flex: 1,
    minWidth: 0,
  },
  superStarPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 14,
    marginBottom: 6,
  },
  superStarPillText: { fontSize: 13, ...cloudFont('bold'), color: '#FFFFFF' },
  heroTitleText: { fontSize: 22, lineHeight: 31, ...cloudFont('extrabold'), color: '#FFFFFF' },
  heroTitleTextWide: { fontSize: 28, lineHeight: 38 },
  heroSubtitleText: {
    fontSize: 14.5,
    color: 'rgba(255,255,255,0.92)',
    lineHeight: 21,
    marginTop: 2,
    ...cloudFont('medium'),
  },
  heroProgressWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    maxWidth: 420,
  },
  heroProgressTrack: {
    flex: 1,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.28)',
    overflow: 'hidden',
  },
  heroProgressFill: {
    height: '100%',
    borderRadius: 5,
    overflow: 'hidden',
  },
  heroProgressPct: {
    fontSize: 13.5,
    ...cloudFont('extrabold'),
    color: '#FFE699',
    minWidth: 38,
    textAlign: 'right',
  },

  // 2. STATS GRID
  statsGrid: { flexDirection: 'row', gap: 8, marginBottom: 22 },
  statsGridWide: { gap: 14, marginBottom: 26 },
  statOuter: { flex: 1, minWidth: 0 },
  statCard: { paddingVertical: 12, paddingHorizontal: 4, alignItems: 'center', gap: 3 },
  statCardWide: { paddingVertical: 16, paddingHorizontal: 10, gap: 5 },
  statIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.86)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  statIconCircleWide: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  statNumber: { fontSize: 21, lineHeight: 28, ...cloudFont('extrabold'), color: cloudColors.navy },
  statNumberWide: { fontSize: 26, lineHeight: 33 },
  statLabelText: { fontSize: 12.5, lineHeight: 18, ...cloudFont('semibold'), color: cloudColors.navy, textAlign: 'center' },

  // 3. SECTION HEADERS & FILTER PILLS
  sectionHeaderRow: {
    flexDirection: 'column',
    gap: 10,
    marginBottom: 14,
  },
  sectionHeaderRowWide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  actionsHeaderRow: {
    marginTop: 26,
    marginBottom: 14,
  },
  sectionHeading: { fontSize: 19, lineHeight: 28, ...cloudFont('extrabold'), color: cloudColors.navy },
  unlockedCountPill: {
    backgroundColor: cloudColors.navy,
    paddingHorizontal: 11,
    paddingVertical: 3,
    borderRadius: 14,
  },
  unlockedCountText: { fontSize: 13, lineHeight: 19, ...cloudFont('bold'), color: '#FFFFFF' },

  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  filterPill: {
    backgroundColor: 'rgba(255,255,255,0.78)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    ...cloudShadow.chip,
  },
  filterPillActive: {
    backgroundColor: cloudColors.navy,
    borderColor: cloudColors.navy,
  },
  filterPillText: {
    fontSize: 13,
    lineHeight: 19,
    ...cloudFont('bold'),
    color: cloudColors.grey,
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },

  // BADGES GRID
  badgeGrid: {
    gap: 12,
  },
  badgeGridWide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    alignItems: 'stretch',
  },
  badgeCard: {
    borderRadius: 26,
    padding: 15,
    borderWidth: 1.5,
    gap: 10,
    ...cloudShadow.small,
  },
  badgeCardWide: {
    width: '48.8%',
    flexGrow: 1,
    minWidth: 280,
    justifyContent: 'space-between',
  },
  badgeCardLocked: {
    backgroundColor: 'rgba(255,255,255,0.68)',
    borderColor: 'rgba(255,255,255,0.95)',
  },
  badgeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  badgeIconWrapper: {
    width: 60,
    height: 60,
    borderRadius: 30,
    flexShrink: 0,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.chip,
  },
  badgeHeadingCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  badgeNameText: {
    fontSize: 16.5,
    lineHeight: 24,
    ...cloudFont('extrabold'),
    color: cloudColors.navy,
  },
  badgeStatusInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  earnedBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E3F7EE',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 12,
    gap: 4,
  },
  earnedCheck: {
    fontSize: 12,
    ...cloudFont('extrabold'),
    color: '#059669',
  },
  earnedPillLabel: {
    fontSize: 12.5,
    lineHeight: 18,
    ...cloudFont('bold'),
    color: '#047857',
  },
  coinsBonusPill: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  coinsBonusText: {
    fontSize: 13.5,
    lineHeight: 19,
    ...cloudFont('extrabold'),
    color: cloudColors.goldInk,
  },
  lockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cloudColors.lav,
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 12,
    gap: 4,
  },
  lockPillLabel: {
    fontSize: 12.5,
    lineHeight: 18,
    ...cloudFont('bold'),
    color: cloudColors.grey,
  },
  badgeDescText: {
    fontSize: 13.5,
    color: cloudColors.grey,
    lineHeight: 20,
    ...cloudFont('medium'),
  },
  badgeFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 2,
  },
  reqPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    flexShrink: 1,
  },
  reqPillText: {
    fontSize: 12.5,
    lineHeight: 18,
    ...cloudFont('bold'),
    color: cloudColors.indigoBottom,
  },
  progressRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  progressTrackSmall: {
    width: 68,
    height: 8,
    borderRadius: 4,
    backgroundColor: cloudColors.track,
    overflow: 'hidden',
  },
  progressFillSmall: {
    height: '100%',
    backgroundColor: cloudColors.indigo,
    borderRadius: 4,
  },
  pctLabel: {
    fontSize: 13,
    lineHeight: 18,
    ...cloudFont('extrabold'),
    color: cloudColors.indigoBottom,
  },
  doneTag: {
    fontSize: 13,
    lineHeight: 18,
    ...cloudFont('extrabold'),
  },
  emptyFilterCard: {
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    padding: 28,
    alignItems: 'center',
    gap: 10,
    ...cloudShadow.small,
  },
  emptyFilterText: {
    fontSize: 15,
    lineHeight: 22,
    ...cloudFont('semibold'),
    color: cloudColors.navy,
    textAlign: 'center',
  },

  // 4. SPECIAL FEATURES DECK
  featuresDeck: {
    gap: 12,
  },
  featuresDeckWide: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 14,
  },
  featureOuter: {},
  featureOuterWide: {
    flex: 1,
    minWidth: 0,
  },
  featureCard: {
    padding: 15,
    justifyContent: 'center',
  },
  featureCardWide: {
    padding: 18,
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  featureIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  featureIconRowWide: {
    justifyContent: 'center',
  },
  featureIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    ...cloudShadow.chip,
  },
  featureIconInnerWhite: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTextCol: {
    flex: 1,
    minWidth: 0,
  },
  featureCardTitle: { fontSize: 16.5, lineHeight: 24, ...cloudFont('extrabold'), color: cloudColors.navy },
  featureCardSub: { fontSize: 13.5, marginTop: 2, lineHeight: 19, ...cloudFont('medium') },
  featureWideBody: {
    alignItems: 'center',
    flex: 1,
    width: '100%',
    justifyContent: 'space-between',
    gap: 6,
  },
  featureCardTitleWide: {
    fontSize: 17,
    lineHeight: 24,
    ...cloudFont('extrabold'),
    color: cloudColors.navy,
    textAlign: 'center',
  },
  featureCardSubWide: {
    fontSize: 13.5,
    lineHeight: 20,
    ...cloudFont('medium'),
    textAlign: 'center',
  },
  featureOpenBtn: {
    backgroundColor: cloudColors.navy,
    paddingHorizontal: 16,
    minHeight: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
    flexShrink: 0,
  },
  featureOpenBtnWide: {
    marginTop: 8,
    width: '100%',
    minHeight: 42,
  },
  actionBtnLabel: { color: '#FFFFFF', ...cloudFont('bold'), fontSize: 14 },

  // 5. FOOTER
  encouragingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cloudColors.peachTint,
    padding: 15,
    borderRadius: 24,
    marginTop: 18,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    gap: 12,
    ...cloudShadow.small,
  },
  footerIconBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  footerText: {
    flex: 1,
    minWidth: 0,
    fontSize: 14.5,
    color: cloudColors.navy,
    ...cloudFont('semibold'),
    lineHeight: 21,
  },
  footerCtaPill: {
    backgroundColor: cloudColors.navy,
    paddingHorizontal: 14,
    minHeight: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  footerCtaText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    ...cloudFont('bold'),
  },
});
