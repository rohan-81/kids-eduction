import { accessibilityText } from '../../localization/accessibility';
import React from 'react';
import { Animated, StyleSheet, Text, View, useWindowDimensions, type DimensionValue } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { AppLanguage } from '../../types';
import { HOME_CARD_ART, SUBJECT_CARD_ART } from '../../utils/imageHelper';
import type { ImageAsset } from '../../utils/remoteAssets';
import { ClayBlock } from '../clay/ClayBlock';
import { ClayEntrance } from '../clay/ClayEntrance';
import { clayInk, clayLip, clayRadii, type ClayToneName } from '../../theme/clayTheme';
import { ClayPressCard, ClayCardColors } from './ClayPressCard';
import { useSafeRouter, type AppRoute } from '../../utils/navigationHelper';
import { useApp } from '../../context/AppContext';
import { useDailyLock } from '../../utils/dailyLocks';
import { getRemainingTimeToMidnight } from '../../services/storageService';
import { formatMathExpression } from '../../utils/languageData';
import { useScreenActive } from '../../hooks/useScreenActive';

interface HomeSubjectCardsGridProps {
  language: AppLanguage;
}

type Tri = { gu: string; hi: string; en: string };
const tr = (lang: AppLanguage, s: Tri) => (lang === 'gu' ? s.gu : lang === 'hi' ? s.hi : s.en);

/** Toy-box clay tone per subject. */
const SUBJECT_TONES: Record<string, ClayToneName> = {
  math: 'orange',
  science: 'green',
  english: 'sky',
  gk: 'purple',
  logic: 'pink',
  animals: 'yellow',
};

const CHALLENGE_TONE: ClayCardColors = { fill: '#F5F3FF', border: '#C4B5FD', lip: '#A78BFA' };

/**
 * "More subjects" board: chunky clay tiles (3D art + name on a white plate).
 * Brain Games lives on the main board as "Games" (same /games route); Animals moved here from
 * the old feature cards so every Home entry point stays one tap away.
 */
export const HomeSubjectCardsGrid: React.FC<HomeSubjectCardsGridProps> = ({ language }) => {
  const router = useSafeRouter();
  const { width } = useWindowDimensions();
  const cardWidth: DimensionValue = width < 310 ? '100%' : width >= 768 ? '31.8%' : '48.2%';
  const artSize = width < 360 ? 50 : width < 768 ? 58 : 70;

  const subjects: { id: string; art: ImageAsset; title: string; route: AppRoute }[] = [
    { id: 'math', art: SUBJECT_CARD_ART.math, title: tr(language, { gu: 'ગણિત', hi: 'गणित', en: 'Math' }), route: '/subjects?subjectId=math' },
    { id: 'science', art: SUBJECT_CARD_ART.science, title: tr(language, { gu: 'વિજ્ઞાન', hi: 'विज्ञान', en: 'Science' }), route: '/subjects?subjectId=science' },
    { id: 'english', art: SUBJECT_CARD_ART.english, title: tr(language, { gu: 'અંગ્રેજી', hi: 'अंग्रेजी', en: 'English' }), route: '/subjects?subjectId=english' },
    { id: 'gk', art: SUBJECT_CARD_ART.gk, title: tr(language, { gu: 'સામાન્ય જ્ઞાન', hi: 'सामान्य ज्ञान', en: 'GK' }), route: '/subjects?subjectId=gk' },
    { id: 'logic', art: SUBJECT_CARD_ART.logic, title: tr(language, { gu: 'તર્ક', hi: 'तर्क', en: 'Logic' }), route: '/subjects?subjectId=logic' },
    { id: 'animals', art: HOME_CARD_ART.animals, title: tr(language, { gu: 'પ્રાણીઓ અને પક્ષીઓ', hi: 'जानवर और पक्षी', en: 'Animals & Birds' }), route: '/lessons?categoryId=animals' },
  ];

  return (
    <View style={styles.sectionContainer}>
      <Text style={styles.heading} numberOfLines={1}>
        {tr(language, { gu: 'વધુ વિષયો', hi: 'और विषय', en: 'More subjects' })}
      </Text>
      <View style={styles.grid}>
        {subjects.map((item, i) => (
          <ClayEntrance key={item.id} index={i} style={{ width: cardWidth }}>
            <ClayBlock
              tone={SUBJECT_TONES[item.id]}
              radius={clayRadii.tile}
              lip={clayLip.md}
              onPress={() => router.push(item.route)}
              accessibilityLabel={item.title}
              faceStyle={styles.cardFace}
            >
              <Image source={item.art} contentFit="contain" style={{ width: artSize, height: artSize }} />
              <View style={styles.plate}>
                <Text style={styles.cardTitle} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>
                  {item.title}
                </Text>
              </View>
            </ClayBlock>
          </ClayEntrance>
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
    <ClayPressCard
      colors={CHALLENGE_TONE}
      sound="levelUp"
      lip={4}
      onPress={() => router.push('/challenge')}
      accessibilityLabel={accessibilityText(language, "Today's Challenge")}
      style={styles.challengeOuter}
      faceStyle={styles.challengeFace}
      background={
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="home-challenge-glow" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#EDE9FE" />
              <Stop offset="55%" stopColor="#F5F3FF" />
              <Stop offset="100%" stopColor="#E0F2FE" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#home-challenge-glow)" />
        </Svg>
      }
    >
      {(press) => (
        <>
          <View style={styles.starBubble}>
            <Image source={SUBJECT_CARD_ART.star} contentFit="contain" style={styles.starArt} />
          </View>
          <View style={styles.challengeTextCol}>
            <Text style={styles.challengeHeading} numberOfLines={2}>
              {isChallengeDoneToday
                ? tr(language, { gu: 'આજનો પડકાર ✓', hi: 'आज की चुनौती ✓', en: "Today's Challenge ✓" })
                : tr(language, { gu: 'આજનો પડકાર', hi: 'आज की चुनौती', en: "Today's Challenge" })}
            </Text>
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
          {/* 3D round arrow button: sinks onto its own lip with the card press */}
          <View style={styles.arrowOuter}>
            <View style={styles.arrowLip} />
            <Animated.View
              style={[
                styles.arrowFace,
                { transform: [{ translateY: press.interpolate({ inputRange: [0, 1], outputRange: [0, 4] }) }] },
              ]}
            >
              <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
                <Path d="M9 5.5L15.5 12L9 18.5" stroke="#FFFFFF" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </Animated.View>
          </View>
        </>
      )}
    </ClayPressCard>
  );
}

const styles = StyleSheet.create({
  sectionContainer: {
    width: '100%',
    marginTop: 12,
    marginBottom: 4,
  },
  heading: {
    fontSize: 22,
    lineHeight: 30,
    fontWeight: '900',
    color: clayInk.ink,
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    marginBottom: 16,
  },
  cardFace: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingLeft: 6,
    paddingRight: 8,
    gap: 6,
  },
  plate: {
    flex: 1,
    minWidth: 0,
    minHeight: 54,
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderBottomWidth: 3,
    borderBottomColor: 'rgba(43,39,87,0.07)',
  },
  cardTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '900',
    color: clayInk.ink,
    textAlign: 'center',
  },
  challengeOuter: {
    width: '100%',
    marginTop: 4,
  },
  challengeFace: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 14,
    gap: 12,
    minHeight: 92,
  },
  starBubble: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(255, 255, 255, 0.75)',
    borderWidth: 2,
    borderColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  starArt: {
    width: 62,
    height: 62,
  },
  challengeTextCol: {
    flex: 1,
    minWidth: 0,
    paddingRight: 4,
  },
  challengeHeading: {
    fontSize: 18,
    lineHeight: 25,
    fontWeight: '700',
    color: '#4C1D95',
    marginBottom: 3,
    letterSpacing: -0.2,
  },
  challengeSub: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
    lineHeight: 19,
  },
  arrowOuter: {
    flexShrink: 0,
    width: 50,
    height: 54,
  },
  arrowLip: {
    position: 'absolute',
    left: 0,
    top: 4,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#6D28D9',
  },
  arrowFace: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#8B5CF6',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
  },
});
