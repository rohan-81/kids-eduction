import React, { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import { useSafeRouter } from '../../utils/navigationHelper';
import { AppLanguage, UserProgress } from '../../types';
import { getResumeLesson } from '../../utils/resumeLesson';
import { getLessonDisplayLabels } from '../../data/lessons';
import { Image } from 'expo-image';
import { formatNumberDigits } from '../../utils/languageData';
import { AppIcon } from '../AppIcon';
import { CloudFloat, CloudIcon, CloudText, GlassCard, IndigoBanner } from '../cloud';
import { cloudColors, cloudShadow } from '../../theme/cloudTheme';

type Tri = { gu: string; hi: string; en: string };
const tr = (lang: AppLanguage, s: Tri) => (lang === 'gu' ? s.gu : lang === 'hi' ? s.hi : s.en);

/** Stars needed for each trophy step on the banner bar (display only). */
const STAR_STEP = 50;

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

/** Indigo level banner: stars + coins + streak with the floating 3D trophy (02_home). */
export const HomeHeroDashboard: React.FC<Props> = React.memo(({ language, progress }) => {
  const streak = Math.max(0, progress.streakDays || 0);
  const coins = progress.coins || 0;
  const stars = progress.stars || 0;
  const stepValue = stars % STAR_STEP;

  const streakText =
    streak === 0
      ? tr(language, { gu: 'શરૂ કરો!', hi: 'शुरू करें!', en: 'Start!' })
      : `${formatNumberDigits(streak, language)} ${tr(language, { gu: 'દિવસ', hi: 'दिन', en: streak === 1 ? 'day' : 'days' })}`;
  const starsText = `${formatNumberDigits(stars, language)} ${tr(language, { gu: 'તારા', hi: 'तारे', en: 'stars' })}`;
  const coinsText = `${formatNumberDigits(coins, language)} ${tr(language, { gu: 'સિક્કા', hi: 'सिक्के', en: 'coins' })}`;

  return (
    <IndigoBanner
      tag={streakText}
      title={`${starsText} · ${coinsText}`}
      style={styles.banner}
      progress={stepValue / STAR_STEP}
      progressLabel={`${formatNumberDigits(stepValue, language)}/${formatNumberDigits(STAR_STEP, language)}`}
      accessibilityLabel={`${starsText}, ${coinsText}, ${streakText}`}
      art={
        <CloudFloat>
          <Image
            source={require('../../../assets/images/rewards/trophy.webp')}
            style={styles.trophy}
            contentFit="contain"
          />
        </CloudFloat>
      }
    />
  );
});

/** One-tap resume of the last lesson (blue glass strip with a navy play button). */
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
    <GlassCard
      tint="blue"
      padding={14}
      onPress={() => router.push((resume ? `/lessons/${resume.id}` : '/subjects'))}
      accessibilityLabel={ctaTitle}
      style={styles.resumeCard}
    >
      <View style={styles.resumeIcon}>
        <AppIcon name="adventure" size={30} />
      </View>
      <View style={styles.resumeTextCol}>
        {/* Without a resume title this line stands alone, so let it wrap instead of cutting off the Gujarati text. */}
        <CloudText variant="title" numberOfLines={resume ? 1 : 2}>
          {resume
            ? tr(language, { gu: 'તમારું સાહસ ચાલુ રાખો', hi: 'अपना सफ़र जारी रखें', en: 'Continue your adventure' })
            : tr(language, { gu: 'ચાલો શીખવાનું શરૂ કરીએ!', hi: 'चलो सीखना शुरू करें!', en: "Let's start learning!" })}
        </CloudText>
        {resume ? (
          <CloudText variant="body" numberOfLines={1} ellipsizeMode="tail">
            {resume.symbol && !resumeTitle.includes(resume.symbol) ? `${resume.symbol}  ` : ''}
            {categoryLabel ? `${categoryLabel}: ` : ''}{resumeTitle}
          </CloudText>
        ) : null}
      </View>
      <View style={styles.ctaCol}>
        <View style={styles.playDot}>
          <CloudIcon name="play" size={20} color={cloudColors.white} />
        </View>
        <CloudText variant="small" color={cloudColors.navy} numberOfLines={1}>
          {ctaTitle}
        </CloudText>
      </View>
    </GlassCard>
  );
});

const styles = StyleSheet.create({
  banner: { marginTop: 10 },
  trophy: {
    width: 128,
    height: 128,
  },
  resumeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 84,
  },
  resumeIcon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resumeTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  playDot: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: cloudColors.navy,
    alignItems: 'center',
    justifyContent: 'center',
    ...cloudShadow.round,
  },
  ctaCol: {
    alignItems: 'center',
    gap: 2,
  },
});
