import React, { useState, useEffect } from 'react';
import { cloudColors, cloudFont, cloudShadow } from '../src/theme/cloudTheme';
import { View, StyleSheet, ScrollView, Platform, Dimensions, Animated, Easing } from 'react-native';
import { ScriptText as Text } from '../src/components/home/ScriptText';
import { ClaySquash as TouchableOpacity } from '../src/components/stickers/ClaySquash';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../src/theme/colors';
import { spacing, radii, shadows } from '../src/theme/spacing';
import { useApp } from '../src/context/AppContext';
import { Header } from '../src/components/Header';
import { BottomNav } from '../src/components/BottomNav';
import { soundEffects } from '../src/services/soundEffects';
import { AppIcon } from '../src/components/AppIcon';
import { formatNumberDigits } from '../src/utils/languageData';
import { formatChildName } from '../src/utils/nameTransliterator';
import { AppLanguage } from '../src/types';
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
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';
import { clayTones } from '../src/theme/clayTheme';
import { useReduceMotion } from '../src/hooks/useReduceMotion';

/** Deep violet "celebration" clay for the trophy hero (matches the reward mockup). */
const heroTone = 'indigo' as const;

/** Golden sunburst behind the trophy: one static SVG, cheap on low-end phones. */
const HeroRays: React.FC = React.memo(() => (
  <Svg width="100%" height="100%" viewBox="0 0 360 150" preserveAspectRatio="xMinYMid slice">
    <Defs>
      <RadialGradient id="heroGlow" cx="62" cy="72" r="90" gradientUnits="userSpaceOnUse">
        <Stop offset="0" stopColor="#FFE58A" stopOpacity="0.95" />
        <Stop offset="0.45" stopColor="#FFC93D" stopOpacity="0.35" />
        <Stop offset="1" stopColor="#FFC93D" stopOpacity="0" />
      </RadialGradient>
    </Defs>
    <G opacity={0.16}>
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
    <Circle cx="62" cy="72" r="90" fill="url(#heroGlow)" />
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
      <ClaySparkle size={16} color="#FFC83D" twinkle={loop} style={{ top: 10, right: 18 }} />
      <ClaySparkle size={11} color="#FFFFFF" twinkle={rev} style={{ top: 34, right: 44 }} />
      <ClaySparkle size={13} color="#FFB547" twinkle={rev} style={{ bottom: 12, right: 28 }} />
    </>
  );
};



export default function RewardsScreen() {
  const router = useRouter();
  const { progress, language, speak, syncBadgeRewards } = useApp();

  const [badges, setBadges] = useState<BadgeItemDef[]>(BADGE_DEFINITIONS);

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

  // Calculate unlocked badges count
  const unlockedBadgesCount = badges.filter((b) =>
    b.checkUnlocked(progress)
  ).length;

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
          faceStyle={styles.heroCard}
          background={<HeroRays />}
        >
          <HeroSparkles />
          {/* Top Decorative Sparkles */}
          <View style={styles.heroTopRow}>
            <View style={styles.trophyIconWrap}>
              <Image source={REWARD_ART.trophy} contentFit="contain" style={{ width: 70, height: 70 }} />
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
              <Text style={styles.heroTitleText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>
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
            </View>
          </View>
        </CloudBlock>

        {/* 2. 4-METRIC TACTILE STATS GRID */}
        <View style={styles.statsGrid}>
          {/* Stars Card */}
          <CloudBlock tone="yellow" radius={24} lip={6} style={styles.statOuter} faceStyle={styles.statCard}>
            <View style={styles.statIconCircle}>
              <Image source={SUBJECT_CARD_ART.star} contentFit="contain" style={{ width: 30, height: 30 }} />
            </View>
            <Text style={[styles.statNumber, { color: cloudColors.navy }]}>
              {formatNumberDigits(starsCount, language)}
            </Text>
            <Text style={[styles.statLabelText, { color: cloudColors.navy }]}>
              {language === 'gu' ? 'કુલ તારા' : language === 'hi' ? 'कुल सितारे' : 'Stars Won'}
            </Text>
          </CloudBlock>

          {/* Coins Card */}
          <CloudBlock tone="green" radius={24} lip={6} style={styles.statOuter} faceStyle={styles.statCard}>
            <View style={styles.statIconCircle}>
              <GoldCoinIcon size={28} />
            </View>
            <Text style={[styles.statNumber, { color: cloudColors.navy }]}>
              {formatNumberDigits(coinsCount, language)}
            </Text>
            <Text style={[styles.statLabelText, { color: cloudColors.navy }]}>
              {language === 'gu' ? 'સિક્કા' : language === 'hi' ? 'सिक्के' : 'Coins'}
            </Text>
          </CloudBlock>

          {/* Lessons Done Card */}
          <CloudBlock tone="purple" radius={24} lip={6} style={styles.statOuter} faceStyle={styles.statCard}>
            <View style={styles.statIconCircle}>
              <Art.BookArt size={29} />
            </View>
            <Text style={[styles.statNumber, { color: cloudColors.navy }]}>
              {formatNumberDigits(completedCount, language)}
            </Text>
            <Text style={[styles.statLabelText, { color: cloudColors.navy }]}>
              {language === 'gu' ? 'પૂર્ણ પાઠ' : language === 'hi' ? 'पूरे पाठ' : 'Lessons Done'}
            </Text>
          </CloudBlock>

          {/* Games Played Card */}
          <CloudBlock tone="sky" radius={24} lip={6} style={styles.statOuter} faceStyle={styles.statCard}>
            <View style={styles.statIconCircle}>
              <Art.GamepadArt size={29} />
            </View>
            <Text style={[styles.statNumber, { color: cloudColors.navy }]}>
              {formatNumberDigits(gamesCount, language)}
            </Text>
            <Text style={[styles.statLabelText, { color: cloudColors.navy }]}>
              {language === 'gu' ? 'કુલ રમતો' : language === 'hi' ? 'कुल खेल' : 'Games Played'}
            </Text>
          </CloudBlock>
        </View>

        {/* 3. ACHIEVEMENT BADGES SECTION */}
        <View style={styles.sectionHeaderRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Image source={REWARD_ART.medal} contentFit="contain" style={{ width: 30, height: 30 }} />
            <Text style={styles.sectionHeading}>
              {language === 'gu'
                ? 'મળેલા સિદ્ધિ બેજ'
                : language === 'hi'
                ? 'मिले हुए उपलब्धि बैज'
                : 'Achievement Badges'}
            </Text>
          </View>

          <View style={styles.unlockedCountPill}>
            <Text style={styles.unlockedCountText}>
              {formatNumberDigits(unlockedBadgesCount, language)} / {formatNumberDigits(badges.length, language)}
            </Text>
          </View>
        </View>

        {/* Badges List */}
        <View style={styles.badgeListContainer}>
          {badges.map((badge) => {
            const isUnlocked = badge.checkUnlocked(progress);
            const { current, total } = badge.getProgress(progress);
            const pct = Math.min(100, Math.round((current / (total || 1)) * 100));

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
                  styles.badgeCard3D,
                  isUnlocked ? styles.badgeCardUnlocked : styles.badgeCardLocked,
                ]}
                onPress={() => handleBadgeTap(badge, isUnlocked)}
                activeOpacity={0.88}
              >
                {/* Left 3D Embellished Icon */}
                <View
                  style={[
                    styles.badgeIconWrapper,
                    {
                      backgroundColor: isUnlocked ? badge.iconBg : cloudColors.lav,
                      borderColor: '#FFFFFF',
                    },
                  ]}
                >
                  <View style={!isUnlocked && { opacity: 0.55 }}>
                    <EmojiArt emoji={badge.emoji} size={36} />
                  </View>
                </View>

                {/* Middle Info Column */}
                <View style={styles.badgeContentCol}>
                  <View style={styles.badgeTitleRow}>
                    <Text
                      style={[
                        styles.badgeNameText,
                        !isUnlocked && { color: cloudColors.grey },
                      ]}
                      numberOfLines={2}
                    >
                      {badgeName}
                    </Text>
                  </View>

                  <Text style={styles.badgeDescText} numberOfLines={3}>
                    {badgeDesc}
                  </Text>

                  {/* Requirement & Progress Bar */}
                  <View style={styles.badgeReqRow}>
                    <View style={styles.reqPill}>
                      <TargetIcon size={14} color={cloudColors.indigoBottom} strokeWidth={2.4} />
                      <Text style={styles.reqPillText}>{badgeReq}</Text>
                    </View>

                    {!isUnlocked && total > 1 && (
                      <View style={styles.progressTrackSmall}>
                        <View style={[styles.progressFillSmall, { width: `${pct}%` }]} />
                      </View>
                    )}
                  </View>
                </View>

                {/* Right Status Medal */}
                <View style={styles.statusCol}>
                  {isUnlocked ? (
                    <View style={styles.unlockedMedalWrap}>
                      <View style={styles.medalPill}>
                        <Image source={REWARD_ART.medal} contentFit="contain" style={{ width: 18, height: 18 }} />
                        <Text style={styles.medalPillLabel}>
                          {language === 'gu' ? 'મેળવ્યું' : language === 'hi' ? 'प्राप्त' : 'Unlocked'}
                        </Text>
                      </View>
                      <View style={styles.coinsBonusPill}>
                        <CoinLabel size={16} iconAfter textStyle={styles.coinsBonusText}>
                          +{formatNumberDigits(badge.rewardCoins, language)}
                        </CoinLabel>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.lockedMedalWrap}>
                      <View style={styles.lockPill}>
                        <Art.KeyArt size={14} />
                        <Text style={styles.lockPillLabel}>
                          {language === 'gu' ? 'બાકી' : language === 'hi' ? 'बाकी' : 'Locked'}
                        </Text>
                      </View>
                      <Text style={styles.pctLabel}>{pct}%</Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 4. PREMIUM QUICK ACTIONS & REWARD CARDS */}
        <View style={styles.actionsHeaderRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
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

        {/* Sticker Book Action Card */}
        <CloudBlock
          tone="purple"
          radius={26}
          lip={7}
          sound="none"
          style={styles.featureOuter}
          faceStyle={styles.featureActionCard}
          onPress={() => {
            soundEffects.playBubblePop();
            router.push('/stickers');
          }}
        >
          <View style={styles.featureLeftCol}>
            <View style={styles.unifiedIconBox}>
              <AppIcon name="coloring" size={32} />
            </View>
            <View style={styles.featureTextCol}>
              <Text style={styles.featureCardTitle}>
                {language === 'gu'
                  ? 'સ્ટીકર બુક અને રમતરંગ'
                  : language === 'hi'
                  ? 'स्टिकर बुक और प्लेरूम'
                  : 'Sticker Album & Decorator Room'}
              </Text>
              <Text style={styles.featureCardSub}>
                {language === 'gu'
                  ? 'તમારા મેળવેલા સ્ટીકરોથી સુંદર કમરો સજાવો!'
                  : language === 'hi'
                  ? 'अपने जीते हुए स्टिकर्स से कमरा सजाएं!'
                  : 'Decorate your playroom with won stickers!'}
              </Text>
            </View>
          </View>
          <View style={styles.stickerOpenBtn}>
            <Text style={styles.actionBtnLabel}>
              {language === 'gu' ? 'ખોલો' : language === 'hi' ? 'खोलें' : 'Open'}
            </Text>
          </View>
        </CloudBlock>

        {/* Gold Diploma Certificate Action Card */}
        <CloudBlock
          tone="yellow"
          radius={26}
          lip={7}
          sound="none"
          style={styles.featureOuter}
          faceStyle={styles.featureActionCard}
          onPress={() => {
            soundEffects.playBubblePop();
            router.push('/certificate');
          }}
        >
          <View style={styles.featureLeftCol}>
            <View style={styles.unifiedIconBox}>
              <AppIcon name="certificate" size={32} />
            </View>
            <View style={styles.featureTextCol}>
              <Text style={[styles.featureCardTitle, { color: cloudColors.navy }]}>
                {language === 'gu'
                  ? 'ગોલ્ડ સિદ્ધિ સર્ટિફિકેટ'
                  : language === 'hi'
                  ? 'गोल्ड उपलब्धि सर्टिफिकेट'
                  : 'Gold Graduation Diploma'}
              </Text>
              <Text style={[styles.featureCardSub, { color: '#7A4A00' }]}>
                {language === 'gu'
                  ? 'તમારું સર્ટિફિકેટ જુઓ અને PDF ડાઉનલોડ / પ્રિન્ટ કરો!'
                  : language === 'hi'
                  ? 'सर्टिफिकेट देखें और PDF प्रिंट करें!'
                  : 'View official diploma & print PDF certificate!'}
              </Text>
            </View>
          </View>
          <View style={styles.certificateOpenBtn}>
            <Text style={styles.actionBtnLabel}>
              {language === 'gu' ? 'જુઓ' : language === 'hi' ? 'देखें' : 'View'}
            </Text>
          </View>
        </CloudBlock>

        {/* Daily Habits & Calendar Action Card */}
        <CloudBlock
          tone="green"
          radius={26}
          lip={7}
          sound="none"
          style={styles.featureOuter}
          faceStyle={styles.featureActionCard}
          onPress={() => {
            soundEffects.playBubblePop();
            router.push('/calendar_habits?tab=habits');
          }}
        >
          <View style={styles.featureLeftCol}>
            <View style={styles.unifiedIconBox}>
              <AppIcon name="habits" size={32} />
            </View>
            <View style={styles.featureTextCol}>
              <Text style={[styles.featureCardTitle, { color: cloudColors.navy }]}>
                {language === 'gu'
                  ? 'દૈનિક સારી ટેવો'
                  : language === 'hi'
                  ? 'दैनिक अच्छी आदतें'
                  : 'Daily Healthy Habits'}
              </Text>
              <Text style={[styles.featureCardSub, { color: '#2D6A1F' }]}>
                {language === 'gu'
                  ? 'આજે અપનાવેલી સારી ટેવો ટીક કરો અને સિક્કા જીતો!'
                  : language === 'hi'
                  ? 'आज की अच्छी आदतें टिक करें और सिक्के जीतें!'
                  : 'Tick healthy habits practiced today & earn coins!'}
              </Text>
            </View>
          </View>
          <View style={styles.habitsOpenBtn}>
            <Text style={styles.actionBtnLabel}>
              {language === 'gu' ? 'ખોલો' : language === 'hi' ? 'खोलें' : 'Open'}
            </Text>
          </View>
        </CloudBlock>

        {/* Encouraging Footer */}
        <View style={styles.encouragingFooter}>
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
        </View>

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
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 130,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },

  // 1. HERO CARD
  heroCard: { padding: 18, minHeight: 132, justifyContent: 'center' },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  trophyIconWrap: { width: 88, height: 88, borderRadius: 44, backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 3, borderColor: 'rgba(255,255,255,0.55)', alignItems: 'center', justifyContent: 'center' },
  trophyEmoji: {
    fontSize: 40,
  },
  sparkleBadge: { position: 'absolute', top: -6, right: -6, backgroundColor: '#FFFFFF', borderRadius: 14, padding: 3, },
  sparkleEmoji: {
    fontSize: 15,
  },
  heroTextCol: {
    flex: 1,
  },
  superStarPill: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.22)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14, marginBottom: 6, },
  superStarPillText: { fontSize: 13, ...cloudFont('bold'), color: '#FFFFFF' },
  heroTitleText: { fontSize: 24, ...cloudFont('extrabold'), color: '#FFFFFF', marginBottom: 2,},
  heroSubtitleText: { fontSize: 15, color: 'rgba(255,255,255,0.9)', lineHeight: 21, ...cloudFont('medium') },

  // 2. STATS GRID
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 20 },
  statCard: { padding: 14, paddingVertical: 16, alignItems: 'center' },
  statIconCircle: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 6, backgroundColor: 'rgba(255,255,255,0.92)', },
  statNumber: { fontSize: 30, ...cloudFont('extrabold') },
  statLabelText: {
    fontSize: 15,
    ...cloudFont('extrabold'),
    marginTop: 2,
  },

  // 3. SECTION HEADERS
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  actionsHeaderRow: {
    marginTop: 22,
    marginBottom: 14,
  },
  sectionHeading: { fontSize: 21, ...cloudFont('extrabold'), color: cloudColors.navy },
  unlockedCountPill: { backgroundColor: cloudColors.navy, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, },
  unlockedCountText: { fontSize: 15, ...cloudFont('extrabold'), color: '#FFFFFF' },

  // BADGES LIST
  badgeListContainer: {
    gap: 12,
  },
  badgeCard3D: { flexDirection: 'row', alignItems: 'center', borderRadius: 26, padding: 14, borderWidth: 1.5, borderColor: '#FFFFFF', backgroundColor: cloudColors.glassStrong, ...cloudShadow.small },
  badgeCardUnlocked: { backgroundColor: cloudColors.sun, borderColor: '#FFFFFF' },
  badgeCardLocked: { backgroundColor: cloudColors.glass, borderColor: '#FFFFFF' },
  badgeIconWrapper: { width: 58, height: 58, borderRadius: 29, flexShrink: 0, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginRight: 14, },
  badgeIconEmoji: {
    fontSize: 28,
  },
  badgeContentCol: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
  },
  badgeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badgeNameText: {
    fontSize: 17,
    ...cloudFont('extrabold'),
    color: cloudColors.navy,
  },
  badgeDescText: { fontSize: 15, color: cloudColors.grey, marginTop: 2, lineHeight: 21, ...cloudFont('semibold') },
  badgeReqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  reqPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(124,121,230,0.12)', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 12 },
  reqPillText: { fontSize: 13, ...cloudFont('bold'), color: cloudColors.indigoBottom },
  progressTrackSmall: { flex: 1, height: 10, borderRadius: 5, backgroundColor: cloudColors.track, overflow: 'hidden', maxWidth: 90 },
  progressFillSmall: { height: '100%', backgroundColor: cloudColors.indigo, borderRadius: 5 },

  // STATUS COLUMN
  statusCol: {
    alignItems: 'flex-end',
    flexShrink: 0,
    marginLeft: 10,
  },
  unlockedMedalWrap: {
    alignItems: 'center',
    gap: 4,
  },
  medalPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 14, gap: 3, },
  medalPillEmoji: {
    fontSize: 14,
  },
  medalPillLabel: { fontSize: 13, ...cloudFont('extrabold'), color: cloudColors.navy },
  coinsBonusPill: { backgroundColor: '#FFFFFF', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12, },
  coinsBonusText: { fontSize: 15, ...cloudFont('extrabold'), color: cloudColors.goldInk },

  lockedMedalWrap: {
    alignItems: 'center',
    gap: 4,
  },
  lockPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: cloudColors.lav, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 14, gap: 3, },
  lockPillEmoji: {
    fontSize: 14,
  },
  lockPillLabel: { fontSize: 13, ...cloudFont('extrabold'), color: cloudColors.grey },
  pctLabel: { fontSize: 15, ...cloudFont('extrabold'), color: cloudColors.hint },

  // 4. FEATURE ACTION CARDS
  featureActionCard: { padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  featureLeftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 14,
  },
  unifiedIconBox: { width: 58, height: 58, borderRadius: 29, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center', flexShrink: 0, },
  featureTextCol: {
    flex: 1,
    minWidth: 0,
  },
  featureCardTitle: { fontSize: 18, ...cloudFont('bold'), color: cloudColors.navy },
  featureCardSub: { fontSize: 15, marginTop: 3, lineHeight: 21, ...cloudFont('medium'), color: cloudColors.grey },
  stickerCard: {
    backgroundColor: cloudColors.lav,
    borderColor: '#FFFFFF',
  },
  stickerOpenBtn: { backgroundColor: cloudColors.navy, paddingHorizontal: 18, minHeight: 44, justifyContent: 'center', borderRadius: 22, flexShrink: 0, marginLeft: 8 },

  certificateCard: {
    backgroundColor: cloudColors.sun,
    borderColor: '#FFFFFF',
  },
  certificateOpenBtn: { backgroundColor: cloudColors.navy, paddingHorizontal: 18, minHeight: 44, justifyContent: 'center', borderRadius: 22, flexShrink: 0, marginLeft: 8 },

  habitsCard: {
    backgroundColor: cloudColors.mint,
    borderColor: '#FFFFFF',
  },
  habitsOpenBtn: { backgroundColor: cloudColors.navy, paddingHorizontal: 18, minHeight: 44, justifyContent: 'center', borderRadius: 22, flexShrink: 0, marginLeft: 8 },
  actionBtnLabel: { color: '#FFFFFF', ...cloudFont('bold'), fontSize: 15 },

  // FOOTER
  encouragingFooter: { flexDirection: 'row', alignItems: 'center', backgroundColor: cloudColors.peachTint, padding: 16, borderRadius: 24, marginTop: 10, borderWidth: 2, borderColor: '#FFFFFF', gap: 14, },
  footerIconBox: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', flexShrink: 0, },
  footerText: { flex: 1, minWidth: 0, fontSize: 15, color: cloudColors.navy, ...cloudFont('semibold'), lineHeight: 21 },
  heroOuter: { marginBottom: 18 },
  statOuter: { flexGrow: 1, flexShrink: 1, flexBasis: '45%', minWidth: 125 },
  featureOuter: { marginBottom: 12 },
});
