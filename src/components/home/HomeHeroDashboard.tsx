import React, { useEffect, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Platform, Easing } from 'react-native';
import { useSafeRouter } from '../../utils/navigationHelper';
import { useScreenActive } from '../../hooks/useScreenActive';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { AppLanguage, UserProgress } from '../../types';
import { getResumeLesson } from '../../utils/resumeLesson';
import { getLessonDisplayLabels } from '../../data/lessons';
import { Image } from 'expo-image';
import { ClayBlock } from '../clay/ClayBlock';
import { ClayStatPill } from '../clay/ClayStatPill';
import { clayInk, clayLip, clayRadii, clayTones } from '../../theme/clayTheme';
import { Glyph } from '../fun';
import { formatNumberDigits } from '../../utils/languageData';
import { GoldCoinIcon } from '../common/GoldCoinIcon';
import { AppIcon } from '../AppIcon';
import { ICON_3D_STAR } from '../../utils/imageHelper';

const useNative = Platform.OS !== 'web';

type Tri = { gu: string; hi: string; en: string };
const tr = (lang: AppLanguage, s: Tri) => (lang === 'gu' ? s.gu : lang === 'hi' ? s.hi : s.en);

/** Bounces whenever `value` changes (coins / stars). */
function useBounceOnChange(value: number) {
  const scale = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    scale.setValue(1.25);
    Animated.spring(scale, { toValue: 1, friction: 3, tension: 160, useNativeDriver: useNative }).start();
  }, [value, scale]);
  return scale;
}

interface Props {
  language: AppLanguage;
  progress: UserProgress;
}

const CATEGORY_NAMES: Record<string, { en: string; gu: string; hi: string }> = {
  animals: { en: 'Animals', gu: 'પ્રાણીઓ', hi: 'जानवर' },
  fruits: { en: 'Fruits & Veggies', gu: 'ફળો અને શાકભાજી', hi: 'फल और सब्जियां' },
  objects: { en: 'Objects', gu: 'વસ્તુઓ', hi: 'वस्तुएं' },
  numbers: { en: 'Numbers', gu: 'એકડા', hi: 'गिनती' },
  math: { en: 'Math', gu: 'ગણિત', hi: 'गणित' },
  'math-time': { en: 'Math', gu: 'ગણિત', hi: 'गणित' },
  'math-addition': { en: 'Math', gu: 'ગણિત', hi: 'गणित' },
  'math-subtraction': { en: 'Math', gu: 'ગણિત', hi: 'गणित' },
  'math-multiplication': { en: 'Math', gu: 'ગણિત', hi: 'गणित' },
  'math-division': { en: 'Math', gu: 'ગણિત', hi: 'गणित' },
  'math-money': { en: 'Math', gu: 'ગણિત', hi: 'गणित' },
  'math-fractions': { en: 'Math', gu: 'ગણિત', hi: 'गणित' },
  'math-patterns': { en: 'Math', gu: 'ગણિત', hi: 'गणित' },
  'math-geometry': { en: 'Math', gu: 'ગણિત', hi: 'गणित' },
  'math-measurement': { en: 'Math', gu: 'ગણિત', hi: 'गणित' },
  ghadiya: { en: 'Tables', gu: 'ઘડિયા', hi: 'पहाड़े' },
  'gu-varnamala': { en: 'Gujarati Alphabet', gu: 'ગુજરાતી કક્કો', hi: 'गुजराती वर्णमाला' },
  'gu-barakhadi': { en: 'Barakhadi', gu: 'બારાખડી', hi: 'बारहखड़ी' },
  'hi-varnamala': { en: 'Hindi Varnamala', gu: 'હિન્દી કક્કો', hi: 'हिंदी वर्णमाला' },
  'en-alphabet': { en: 'Alphabet', gu: 'અંગ્રેજી એબીસીડી', hi: 'अंग्रेजी वर्णमाला' },
  'en-phonics': { en: 'Phonics', gu: 'ફોનિક્સ', hi: 'ध्वनि' },
  'colors-shapes': { en: 'Colors & Shapes', gu: 'રંગો અને આકારો', hi: 'रंग और आकार' },
  science: { en: 'Science', gu: 'વિજ્ઞાન', hi: 'विज्ञान' },
  english: { en: 'English', gu: 'અંગ્રેજી', hi: 'अंग्रेजी' },
  gk: { en: 'GK', gu: 'સામાન્ય જ્ઞાન', hi: 'सामान्य ज्ञान' },
  logic: { en: 'Logic', gu: 'તર્ક', hi: 'तर्क' },
  braingames: { en: 'Brain Games', gu: 'બ્રેઇન ગેમ્સ', hi: 'दिमागी खेल' },
};

export const HomeHeroDashboard: React.FC<Props> = React.memo(({ language, progress }) => {
  const isActive = useScreenActive();
  const reduceMotion = useReduceMotion();
  const streak = Math.max(0, progress.streakDays || 0);
  const coins = progress.coins || 0;
  const stars = progress.stars || 0;

  // Flickering flame: gentle looping scale + wobble while a streak is alive and screen is visible.
  const flame = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (streak === 0 || !isActive || reduceMotion) {
      flame.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(flame, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: useNative }),
        Animated.timing(flame, { toValue: 0, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: useNative }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [streak, flame, isActive, reduceMotion]);
  const flameScale = flame.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] });
  const flameRotate = flame.interpolate({ inputRange: [0, 1], outputRange: ['-5deg', '5deg'] });

  const coinScale = useBounceOnChange(coins);
  const starScale = useBounceOnChange(stars);

  const streakText =
    streak === 0
      ? tr(language, { gu: 'શરૂ કરો!', hi: 'शुरू करें!', en: 'Start!' })
      : `${formatNumberDigits(streak, language)} ${tr(language, { gu: 'દિવસ', hi: 'दिन', en: streak === 1 ? 'day' : 'days' })}`;

  return (
    <View style={styles.statsRow}>
      <ClayStatPill
        style={styles.stat}
        accessibilityLabel={`${stars} ${tr(language, { gu: 'તારા', hi: 'तारे', en: 'stars' })}`}
        icon={
          <Animated.View style={{ transform: [{ scale: starScale }] }}>
            <Image source={ICON_3D_STAR} style={styles.starImg} contentFit="contain" />
          </Animated.View>
        }
        value={formatNumberDigits(stars, language)}
      />
      <ClayStatPill
        style={styles.stat}
        accessibilityLabel={`${coins} ${tr(language, { gu: 'સિક્કા', hi: 'सिक्के', en: 'coins' })}`}
        icon={
          <Animated.View style={{ transform: [{ scale: coinScale }] }}>
            <GoldCoinIcon size={26} />
          </Animated.View>
        }
        value={formatNumberDigits(coins, language)}
      />
      <ClayStatPill
        style={styles.stat}
        accessibilityLabel={streakText}
        icon={
          <Animated.View style={[streak === 0 && styles.dim, { transform: [{ scale: flameScale }, { rotate: flameRotate }] }]}>
            <AppIcon name="fire" size={26} />
          </Animated.View>
        }
        value={streakText}
      />
    </View>
  );
});

/** One-tap resume of the last lesson (white clay strip with a sky clay button). */
export const HomeResumeCard: React.FC<Props> = React.memo(({ language, progress }) => {
  const router = useSafeRouter();
  const resume = useMemo(() => getResumeLesson(progress.completedLessons || []), [progress.completedLessons]);

  const resumeTitle = useMemo(() => {
    if (!resume) return '';
    try {
      const labels = getLessonDisplayLabels(resume, language);
      let title = labels.primaryLabel || resume.title || resume.symbol || '';
      if (title.includes('•')) {
        const parts = title.split('•').map((p) => p.trim());
        if (language === 'hi' && parts.length >= 3) title = parts[2];
        else if (language === 'gu' && parts.length >= 2) title = parts[1];
        else title = parts[0];
      }
      return title;
    } catch {
      let title = resume.title || resume.symbol || '';
      if (title.includes('•')) {
        const parts = title.split('•').map((p) => p.trim());
        if (language === 'hi' && parts.length >= 3) title = parts[2];
        else if (language === 'gu' && parts.length >= 2) title = parts[1];
        else title = parts[0];
      }
      return title;
    }
  }, [resume, language]);

  const categoryLabel = useMemo(() => {
    if (!resume) return '';
    const cat = CATEGORY_NAMES[resume.categoryId || ''];
    if (!cat) return '';
    return language === 'gu' ? cat.gu : language === 'hi' ? cat.hi : cat.en;
  }, [resume, language]);

  const ctaTitle = resume ? tr(language, { gu: 'આગળ', hi: 'आगे', en: 'Resume' }) : tr(language, { gu: 'શરૂ', hi: 'शुरू', en: 'Start' });

  return (
    <ClayBlock
      tone="teal"
      radius={clayRadii.card}
      lip={clayLip.md}
      onPress={() => router.push((resume ? `/lessons/${resume.id}` : '/subjects'))}
      accessibilityLabel={ctaTitle}
      style={styles.resumeOuter}
      faceStyle={styles.resumeFace}
    >
      {(press) => (
        <>
          <View style={styles.resumeIcon}>
            <AppIcon name="adventure" size={30} />
          </View>
          <View style={styles.resumeTextCol}>
            {/* Without a resume title this line stands alone, so let it wrap instead of cutting off the Gujarati text. */}
            <Text style={styles.resumeKicker} numberOfLines={resume ? 1 : 2}>
              {resume
                ? tr(language, { gu: 'તમારું સાહસ ચાલુ રાખો', hi: 'अपना सफ़र जारी रखें', en: 'Continue your adventure' })
                : tr(language, { gu: 'ચાલો શીખવાનું શરૂ કરીએ!', hi: 'चलो सीखना शुरू करें!', en: "Let's start learning!" })}
            </Text>
            {resume ? (
              <Text style={styles.resumeTitle} numberOfLines={1} ellipsizeMode="tail">
                {resume.symbol && !resumeTitle.includes(resume.symbol) ? `${resume.symbol}  ` : ''}
                {categoryLabel ? `${categoryLabel}: ` : ''}{resumeTitle}
              </Text>
            ) : null}
          </View>
          {/* Sky clay button: sinks onto its own lip together with the card press. */}
          <View style={styles.ctaOuter}>
            <View style={styles.ctaLip} />
            <Animated.View
              style={[
                styles.ctaFace,
                { transform: [{ translateY: press.interpolate({ inputRange: [0, 1], outputRange: [0, 3] }) }] },
              ]}
            >
              <Glyph name="play" size={16} color={clayTones.button.ink} />
              <Text style={styles.ctaText} numberOfLines={1}>{ctaTitle}</Text>
            </Animated.View>
          </View>
        </>
      )}
    </ClayBlock>
  );
});

const styles = StyleSheet.create({
  statsRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
    marginBottom: 6,
  },
  stat: {
    flex: 1,
    minWidth: 0,
  },
  starImg: {
    width: 30,
    height: 30,
  },
  dim: {
    opacity: 0.35,
  },
  resumeOuter: {
    width: '100%',
    marginTop: 4,
    marginBottom: 6,
  },
  resumeFace: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingLeft: 16,
    paddingRight: 12,
    gap: 12,
    minHeight: 72,
  },
  resumeTextCol: {
    flex: 1,
    minWidth: 0,
  },
  resumeIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderBottomWidth: 4,
    borderBottomColor: clayTones.teal.d,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  resumeKicker: {
    fontSize: 17,
    fontWeight: '900',
    color: '#FFFFFF',
    textShadowColor: clayTones.teal.d,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 1,
  },
  resumeTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: clayTones.teal.ink,
    marginTop: 2,
    flexShrink: 1,
  },
  ctaOuter: {
    flexShrink: 0,
    minWidth: 96,
    height: 50,
  },
  ctaLip: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 4,
    height: 46,
    borderRadius: 23,
    backgroundColor: clayTones.button.d,
  },
  ctaFace: {
    height: 46,
    borderRadius: 23,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: clayTones.button.c,
    borderTopWidth: 2,
    borderTopColor: clayTones.button.hi,
  },
  ctaText: {
    fontSize: 17,
    fontWeight: '900',
    color: clayTones.button.ink,
  },
});
