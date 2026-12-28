import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Platform, Dimensions, Animated, Easing } from 'react-native';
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
import { clayTones, type ClayToneName } from '../src/theme/clayTheme';
import { useReduceMotion } from '../src/hooks/useReduceMotion';

/** Clay tile colours (face, rim light, darker bottom lip) for a stat tile. */
const clayTile = (tone: ClayToneName) => ({
  backgroundColor: clayTones[tone].c,
  borderColor: clayTones[tone].hi,
  borderBottomColor: clayTones[tone].d,
});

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
        <TouchableOpacity
          style={[styles.heroCard, shadows.card]}
          onPress={handleHeroTrophyTap}
          activeOpacity={0.9}
        >
          <HeroSparkles />
          {/* Top Decorative Sparkles */}
          <View style={styles.heroTopRow}>
            <View style={styles.trophyIconWrap}>
              <Image source={REWARD_ART.trophy} contentFit="contain" style={{ width: 64, height: 64 }} />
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
        </TouchableOpacity>

        {/* 2. 4-METRIC TACTILE STATS GRID */}
        <View style={styles.statsGrid}>
          {/* Stars Card */}
          <View style={[styles.statCard, clayTile('yellow')]}>
            <View style={styles.statIconCircle}>
              <Image source={SUBJECT_CARD_ART.star} contentFit="contain" style={{ width: 30, height: 30 }} />
            </View>
            <Text style={[styles.statNumber, { color: clayTones.yellow.ink }]}>
              {formatNumberDigits(starsCount, language)}
            </Text>
            <Text style={[styles.statLabelText, { color: clayTones.yellow.ink }]}>
              {language === 'gu' ? 'કુલ તારા' : language === 'hi' ? 'कुल सितारे' : 'Stars Won'}
            </Text>
          </View>

          {/* Coins Card */}
          <View style={[styles.statCard, clayTile('green')]}>
            <View style={styles.statIconCircle}>
              <GoldCoinIcon size={28} />
            </View>
            <Text style={[styles.statNumber, { color: clayTones.green.ink }]}>
              {formatNumberDigits(coinsCount, language)}
            </Text>
            <Text style={[styles.statLabelText, { color: clayTones.green.ink }]}>
              {language === 'gu' ? 'સિક્કા' : language === 'hi' ? 'सिक्के' : 'Coins'}
            </Text>
          </View>

          {/* Lessons Done Card */}
          <View style={[styles.statCard, clayTile('purple')]}>
            <View style={styles.statIconCircle}>
              <Art.BookArt size={29} />
            </View>
            <Text style={[styles.statNumber, { color: clayTones.purple.ink }]}>
              {formatNumberDigits(completedCount, language)}
            </Text>
            <Text style={[styles.statLabelText, { color: clayTones.purple.ink }]}>
              {language === 'gu' ? 'પૂર્ણ પાઠ' : language === 'hi' ? 'पूरे पाठ' : 'Lessons Done'}
            </Text>
          </View>

          {/* Games Played Card */}
          <View style={[styles.statCard, clayTile('sky')]}>
            <View style={styles.statIconCircle}>
              <Art.GamepadArt size={29} />
            </View>
            <Text style={[styles.statNumber, { color: clayTones.sky.ink }]}>
              {formatNumberDigits(gamesCount, language)}
            </Text>
            <Text style={[styles.statLabelText, { color: clayTones.sky.ink }]}>
              {language === 'gu' ? 'કુલ રમતો' : language === 'hi' ? 'कुल खेल' : 'Games Played'}
            </Text>
          </View>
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
                  shadows.soft,
                ]}
                onPress={() => handleBadgeTap(badge, isUnlocked)}
                activeOpacity={0.88}
              >
                {/* Left 3D Embellished Icon */}
                <View
                  style={[
                    styles.badgeIconWrapper,
                    {
                      backgroundColor: isUnlocked ? badge.iconBg : '#F1F5F9',
                      borderColor: isUnlocked ? badge.iconBorder : '#CBD5E1',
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
                        !isUnlocked && { color: '#5F5A8E' },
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
                      <TargetIcon size={13} color="#B45309" strokeWidth={2.2} />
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
        <TouchableOpacity
          style={[styles.featureActionCard, styles.stickerCard, shadows.card]}
          onPress={() => {
            soundEffects.playBubblePop();
            router.push('/stickers');
          }}
          activeOpacity={0.88}
        >
          <View style={styles.featureLeftCol}>
            <View style={[styles.unifiedIconBox, { backgroundColor: '#F3E8FF', borderColor: '#D8B4FE' }]}>
              <AppIcon name="coloring" size={32} />
            </View>
            <View style={styles.featureTextCol}>
              <Text style={[styles.featureCardTitle, { color: '#6B21A8' }]}>
                {language === 'gu'
                  ? 'સ્ટીકર બુક અને રમતરંગ'
                  : language === 'hi'
                  ? 'स्टिकर बुक और प्लेरूम'
                  : 'Sticker Album & Decorator Room'}
              </Text>
              <Text style={[styles.featureCardSub, { color: '#7E22CE' }]}>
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
        </TouchableOpacity>

        {/* Gold Diploma Certificate Action Card */}
        <TouchableOpacity
          style={[styles.featureActionCard, styles.certificateCard, shadows.card]}
          onPress={() => {
            soundEffects.playBubblePop();
            router.push('/certificate');
          }}
          activeOpacity={0.88}
        >
          <View style={styles.featureLeftCol}>
            <View style={[styles.unifiedIconBox, { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' }]}>
              <AppIcon name="certificate" size={32} />
            </View>
            <View style={styles.featureTextCol}>
              <Text style={[styles.featureCardTitle, { color: '#92400E' }]}>
                {language === 'gu'
                  ? 'ગોલ્ડ સિદ્ધિ સર્ટિફિકેટ'
                  : language === 'hi'
                  ? 'गोल्ड उपलब्धि सर्टिफिकेट'
                  : 'Gold Graduation Diploma'}
              </Text>
              <Text style={[styles.featureCardSub, { color: '#B45309' }]}>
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
        </TouchableOpacity>

        {/* Daily Habits & Calendar Action Card */}
        <TouchableOpacity
          style={[styles.featureActionCard, styles.habitsCard, shadows.card]}
          onPress={() => {
            soundEffects.playBubblePop();
            router.push('/calendar_habits?tab=habits');
          }}
          activeOpacity={0.88}
        >
          <View style={styles.featureLeftCol}>
            <View style={[styles.unifiedIconBox, { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' }]}>
              <AppIcon name="habits" size={32} />
            </View>
            <View style={styles.featureTextCol}>
              <Text style={[styles.featureCardTitle, { color: '#166534' }]}>
                {language === 'gu'
                  ? 'દૈનિક સારી ટેવો'
                  : language === 'hi'
                  ? 'दैनिक अच्छी आदतें'
                  : 'Daily Healthy Habits'}
              </Text>
              <Text style={[styles.featureCardSub, { color: '#15803D' }]}>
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
        </TouchableOpacity>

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
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 40,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },

  // 1. HERO CARD
  heroCard: {
    backgroundColor: '#FFF4CF',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#FFE28A',
    padding: 18,
    marginBottom: 16,
    ...webStyle({
          boxShadow: '0 8px 24px rgba(245, 158, 11, 0.12), 0 2px 6px rgba(120, 72, 32,0.04)',
        }),
    borderBottomWidth: 7,
    borderBottomColor: '#E8B130',
    overflow: 'hidden',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  trophyIconWrap: {
    width: 74,
    height: 74,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 6,
    borderBottomColor: '#F1CF73',
  },
  trophyEmoji: {
    fontSize: 40,
  },
  sparkleBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 2,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  sparkleEmoji: {
    fontSize: 14,
  },
  heroTextCol: {
    flex: 1,
  },
  superStarPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    marginBottom: 4,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 3,
    borderBottomColor: '#F1CF73',
  },
  superStarPillText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#9A5A00',
  },
  heroTitleText: {
    fontSize: 20,
    fontWeight: '900',
    color: '#2B2757',
    marginBottom: 2,
  },
  heroSubtitleText: {
    fontSize: 15,
    color: '#7A5A1E',
    lineHeight: 21,
    fontWeight: '700',
  },

  // 2. STATS GRID
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 22,
  },
  statCard: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: '45%',
    minWidth: 125,
    borderRadius: 24,
    borderWidth: 2,
    padding: 14,
    alignItems: 'center',
    ...webStyle({
          boxShadow: '0 4px 14px rgba(120, 72, 32,0.03)',
        }),
    borderBottomWidth: 7,
    paddingVertical: 16,
  },
  statIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderBottomWidth: 3,
    borderBottomColor: 'rgba(0,0,0,0.08)',
  },
  statNumber: {
    fontSize: 28,
    fontWeight: '900',
  },
  statLabelText: {
    fontSize: 15,
    fontWeight: '900',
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
  sectionHeading: {
    fontSize: 21,
    fontWeight: '900',
    color: '#2B2757',
  },
  unlockedCountPill: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 4,
    borderBottomColor: '#E6DCF2',
  },
  unlockedCountText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#2B2757',
  },

  // BADGES LIST
  badgeListContainer: {
    gap: 12,
  },
  badgeCard3D: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 2,
    padding: 14,
    backgroundColor: '#FFFFFF',
    ...webStyle({
          boxShadow: '0 4px 14px rgba(120, 72, 32,0.04)',
        }),
    borderColor: '#FFFFFF',
    borderBottomWidth: 6,
    borderBottomColor: '#E6DCF2',
  },
  badgeCardUnlocked: {
    borderColor: '#FFE28A',
    backgroundColor: '#FFFBEA',
    borderBottomColor: '#EDBE45',
  },
  badgeCardLocked: {
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
  },
  badgeIconWrapper: {
    width: 54,
    height: 54,
    borderRadius: 18,
    flexShrink: 0,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    borderBottomWidth: 4,
  },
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
    fontWeight: '900',
    color: '#2B2757',
  },
  badgeDescText: {
    fontSize: 15,
    color: '#5F5A8E',
    marginTop: 2,
    lineHeight: 21,
    fontWeight: '500',
  },
  badgeReqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  reqPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 10,
  },
  reqPillText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#5F5A8E',
  },
  progressTrackSmall: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
    maxWidth: 90,
  },
  progressFillSmall: {
    height: '100%',
    backgroundColor: '#8B5CF6',
    borderRadius: 3,
  },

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
  medalPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#FDE68A',
    gap: 3,
    borderBottomWidth: 4,
    borderBottomColor: '#FED636',
  },
  medalPillEmoji: {
    fontSize: 12,
  },
  medalPillLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#B45309',
  },
  coinsBonusPill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  coinsBonusText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#059669',
  },

  lockedMedalWrap: {
    alignItems: 'center',
    gap: 4,
  },
  lockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#EFE7F8',
    gap: 3,
    borderBottomWidth: 4,
    borderBottomColor: '#ABBDD5',
  },
  lockPillEmoji: {
    fontSize: 11,
  },
  lockPillLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#5F5A8E',
  },
  pctLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#7C77A8',
  },

  // 4. FEATURE ACTION CARDS
  featureActionCard: {
    borderRadius: 24,
    borderWidth: 2,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    borderBottomWidth: 7,
  },
  featureLeftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 14,
  },
  unifiedIconBox: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    borderBottomWidth: 4,
  },
  featureTextCol: {
    flex: 1,
    minWidth: 0,
  },
  featureCardTitle: {
    fontSize: 17,
    fontWeight: '900',
  },
  featureCardSub: {
    fontSize: 15,
    marginTop: 3,
    lineHeight: 21,
    fontWeight: '700',
  },
  stickerCard: {
    backgroundColor: '#F4EEFF',
    borderColor: '#FFFFFF',
    borderBottomColor: '#C9B7F5',
  },
  stickerOpenBtn: {
    backgroundColor: '#A88BFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 18,
    flexShrink: 0,
    marginLeft: 8,
    borderBottomWidth: 5,
    borderBottomColor: '#7457DA',
  },

  certificateCard: {
    backgroundColor: '#FFF7E0',
    borderColor: '#FFFFFF',

    borderBottomColor: '#F0CD7A',
  },
  certificateOpenBtn: {
    backgroundColor: '#FFB547',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 18,
    flexShrink: 0,
    marginLeft: 8,
    borderBottomWidth: 5,
    borderBottomColor: '#D98318',
  },

  habitsCard: {
    backgroundColor: '#EDFBE8',
    borderColor: '#FFFFFF',

    borderBottomColor: '#B5E3A7',
  },
  habitsOpenBtn: {
    backgroundColor: '#7FD86C',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 18,
    flexShrink: 0,
    marginLeft: 8,
    borderBottomWidth: 5,
    borderBottomColor: '#46A835',
  },
  actionBtnLabel: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 16,
    textShadowColor: 'rgba(0,0,0,0.18)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
  },

  // FOOTER
  encouragingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 22,
    marginTop: 10,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    gap: 14,
    borderBottomWidth: 6,
    borderBottomColor: '#E6DCF2',
  },
  footerIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FEF9C3',
    borderWidth: 2,
    borderColor: '#FDE047',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    borderBottomWidth: 4,
    borderBottomColor: '#F2CB00',
  },
  footerText: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    color: '#5F5A8E',
    fontWeight: '700',
    lineHeight: 21,
  },
});
