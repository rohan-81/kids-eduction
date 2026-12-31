import { accessibilityText } from '../../localization/accessibility';
import React from 'react';
import { StyleSheet, View, useWindowDimensions, type DimensionValue } from 'react-native';
import { ScriptText as Text } from './ScriptText';
import { Image } from 'expo-image';
import { AppLanguage } from '../../types';
import { HOME_CARD_ART, SUBJECT_CARD_ART } from '../../utils/imageHelper';
import type { ImageAsset } from '../../utils/remoteAssets';
import { CloudEntrance, CloudIcon, CloudText, GlassCard } from '../cloud';
import { cloudColors, cloudFont, cloudShadow, type CloudTint } from '../../theme/cloudTheme';
import { soundEffects } from '../../services/soundEffects';
import { HomeSectionHeader } from './HomeSectionHeader';
import { useSafeRouter, type AppRoute } from '../../utils/navigationHelper';
import { useApp } from '../../context/AppContext';
import { useDailyLock } from '../../utils/dailyLocks';
import { getRemainingTimeToMidnight } from '../../services/storageService';
import { formatMathExpression } from '../../utils/languageData';
import { useScreenActive } from '../../hooks/useScreenActive';
import { SANSKRIT_ART } from '../../data/sanskrit/art';

interface HomeSubjectCardsGridProps {
  language: AppLanguage;
}

type Tri = { gu: string; hi: string; en: string };
const tr = (lang: AppLanguage, s: Tri) => (lang === 'gu' ? s.gu : lang === 'hi' ? s.hi : s.en);

/** Cloud Glass tint per subject card. */
const SUBJECT_TINTS: Record<string, CloudTint> = {
  math: 'peach',
  science: 'mint',
  english: 'blue',
  gk: 'lav',
  logic: 'rose',
  animals: 'sun',
  sanskrit: 'lav',
};

/**
 * "More subjects" board: chunky clay tiles (3D art + name on a white plate).
 * Brain Games lives on the main board as "Games" (same /games route); Animals moved here from
 * the old feature cards so every Home entry point stays one tap away.
 */
export const HomeSubjectCardsGrid: React.FC<HomeSubjectCardsGridProps> = ({ language }) => {
  const router = useSafeRouter();
  const { width } = useWindowDimensions();
  const cardWidth: DimensionValue = width < 310 ? '100%' : width >= 768 ? '31.8%' : '48.2%';
  const artSize = width < 360 ? 88 : width < 768 ? 104 : 116;

  const subjects: { id: string; art: ImageAsset; title: string; route: AppRoute; wide?: boolean }[] = [
    { id: 'sanskrit', art: SANSKRIT_ART.arjun, title: tr(language, { gu: 'સંસ્કૃત', hi: 'संस्कृत', en: 'Sanskrit' }), route: '/sanskrit', wide: true },
    { id: 'math', art: SUBJECT_CARD_ART.math, title: tr(language, { gu: 'ગણિત', hi: 'गणित', en: 'Math' }), route: '/subjects?subjectId=math' },
    { id: 'science', art: SUBJECT_CARD_ART.science, title: tr(language, { gu: 'વિજ્ઞાન', hi: 'विज्ञान', en: 'Science' }), route: '/subjects?subjectId=science' },
    { id: 'english', art: SUBJECT_CARD_ART.english, title: tr(language, { gu: 'અંગ્રેજી', hi: 'अंग्रेजी', en: 'English' }), route: '/subjects?subjectId=english' },
    { id: 'gk', art: SUBJECT_CARD_ART.gk, title: tr(language, { gu: 'સામાન્ય જ્ઞાન', hi: 'सामान्य ज्ञान', en: 'GK' }), route: '/subjects?subjectId=gk' },
    { id: 'logic', art: SUBJECT_CARD_ART.logic, title: tr(language, { gu: 'તર્ક', hi: 'तर्क', en: 'Logic' }), route: '/subjects?subjectId=logic' },
    { id: 'animals', art: HOME_CARD_ART.animals, title: tr(language, { gu: 'પ્રાણીઓ અને પક્ષીઓ', hi: 'जानवर और पक्षी', en: 'Animals & Birds' }), route: '/lessons?categoryId=animals' },
  ];

  return (
    <View style={styles.sectionContainer}>
      <HomeSectionHeader title={tr(language, { gu: 'વધુ વિષયો', hi: 'और विषय', en: 'More subjects' })} />
      <View style={styles.grid}>
        {subjects.map((item, i) => (
          <CloudEntrance key={item.id} index={i} style={{ width: item.wide ? '100%' : cardWidth }}>
            <GlassCard
              tint={SUBJECT_TINTS[item.id]}
              padding={16}
              onPress={() => router.push(item.route)}
              accessibilityLabel={item.title}
              style={styles.card}
            >
              <Text style={styles.cardTitle} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>
                {item.title}
              </Text>
              <View style={styles.cardFoot}>
                <View style={[styles.arrowDot, styles.arrowDotLift]}>
                  <CloudIcon name="arrowRight" size={20} color={cloudColors.white} />
                </View>
              </View>
              <Image source={item.art} contentFit="contain" style={[styles.cardArt, { width: artSize, height: artSize }]} />
            </GlassCard>
          </CloudEntrance>
        ))}
      </View>
    </View>
  );
};

const ChallengeCountdownSub = React.memo(({ language }: { language: AppLanguage }) => {
  const isActive = useScreenActive();
  const [countdown, setCountdown] = React.useState<string>(() => getRemainingTimeToMidnight());

  React.useEffect(() => {
    if (!isActive) return;
    setCountdown(getRemainingTimeToMidnight());
    const timer = setInterval(() => setCountdown(getRemainingTimeToMidnight()), 1000);
    return () => clearInterval(timer);
  }, [isActive]);

  return (
    <Text style={styles.challengeSub} numberOfLines={2}>
      {tr(language, {
        gu: `આજનો ક્વિઝ પૂર્ણ! નવો ક્વિઝ: ${formatMathExpression(countdown, language)}`,
        hi: `आज की क्विज़ पूरी! नई क्विज़: ${formatMathExpression(countdown, language)}`,
        en: `Completed today! Next quiz in: ${countdown}`,
      })}
    </Text>
  );
});

export function DailyChallengeCard({ language }: HomeSubjectCardsGridProps) {
  const router = useSafeRouter();
  const { progress, currentUser, activeProfileId } = useApp();
  const scopeToken = `${currentUser?.id ?? 'guest'}:${activeProfileId}`;
  const { isClaimedToday: isChallengeDoneToday } = useDailyLock('challenge', progress.lastChallengeDate, scopeToken);

  return (
    <GlassCard
      tint="lav"
      padding={14}
      onPress={() => {
        soundEffects.playLevelUp();
        router.push('/challenge');
      }}
      accessibilityLabel={accessibilityText(language, "Today's Challenge")}
      style={styles.challengeCard}
    >
      <View style={styles.starBubble}>
        <Image source={SUBJECT_CARD_ART.star} contentFit="contain" style={styles.starArt} />
      </View>
      <View style={styles.challengeTextCol}>
        <CloudText variant="title" numberOfLines={2}>
          {isChallengeDoneToday
            ? tr(language, { gu: 'આજનો પડકાર ✓', hi: 'आज की चुनौती ✓', en: "Today's Challenge ✓" })
            : tr(language, { gu: 'આજનો પડકાર', hi: 'आज की चुनौती', en: "Today's Challenge" })}
        </CloudText>
        {isChallengeDoneToday ? (
          <ChallengeCountdownSub language={language} />
        ) : (
          <Text style={styles.challengeSub} numberOfLines={2}>
            {tr(language, {
              gu: '૫ પ્રશ્નો પૂર્ણ કરો અને સ્ટાર મેળવો!',
              hi: '५ सवाल पूरे करें और सितारा पाएं!',
              en: 'Complete 5 questions and earn a star!',
            })}
          </Text>
        )}
      </View>
      <View style={styles.arrowDot}>
        <CloudIcon name="arrowRight" size={20} color={cloudColors.white} />
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  sectionContainer: {
    width: '100%',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 14,
  },
  card: {
    minHeight: 146,
    justifyContent: 'space-between',
  },
  cardTitle: {
    ...cloudFont('bold'),
    fontSize: 18,
    lineHeight: 23,
    color: cloudColors.navy,
  },
  cardFoot: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  cardArt: { position: 'absolute', right: 6, bottom: 6 },
  arrowDot: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: cloudColors.navy,
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.round,
  },
  arrowDotLift: {
    marginBottom: -2,
  },
  challengeCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 92,
  },
  starBubble: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  starArt: {
    width: 56,
    height: 56,
  },
  challengeTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  challengeSub: {
    ...cloudFont('medium'),
    fontSize: 15,
    color: cloudColors.grey,
    lineHeight: 20,
  },
});
