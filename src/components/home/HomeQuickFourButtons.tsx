import React from 'react';
import {
  View,
  StyleSheet,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { ScriptText as Text } from './ScriptText';
import { ClaySquash as TouchableOpacity } from '../stickers/ClaySquash';
import { useSafeRouter, type AppRoute } from '../../utils/navigationHelper';
import { soundEffects } from '../../services/soundEffects';
import { AppLanguage } from '../../types';
import { CloudIcon, GradientFill } from '../cloud';
import { cloudColors, cloudFont, cloudShadow, cloudTints, type CloudTint } from '../../theme/cloudTheme';
import * as Art from '../art3d/Art3D';

/** Card tint per quick tile (keyed by its art tone). */
const QUICK_TINT: Record<'sky' | 'gold' | 'mint' | 'peach', CloudTint> = {
  sky: 'blue',
  gold: 'sun',
  mint: 'mint',
  peach: 'peach',
};

interface HomeQuickFourButtonsProps {
  language: AppLanguage;
}

export const HomeQuickFourButtons: React.FC<HomeQuickFourButtonsProps> = ({
  language,
}) => {
  const router = useSafeRouter();
  const { width } = useWindowDimensions();
  const isCompact = width < 360;
  const cardWidth: `${number}%` = width < 310 ? '100%' : width >= 768 ? '23.8%' : '48.2%';

  const buttons = [
    {
      id: 'worksheets',
      title: language === 'gu' ? 'વર્કશીટ્સ' : language === 'hi' ? 'वर्कशीट्स' : 'Worksheets',
      sub: language === 'gu' ? 'પીડીએફ ડાઉનલોડ' : language === 'hi' ? 'पीडीएफ डाउनलोड' : 'Print PDF',
      badge: 'PDF',
      badgeBg: '#E0F2FE',
      badgeColor: '#0369A1',
      icon: 'worksheets' as const,
      art: Art.ScrollArt,
      tone: 'sky' as const,
      route: '/worksheets',
    },
    {
      id: 'certificate',
      title: language === 'gu' ? 'પ્રમાણપત્ર' : language === 'hi' ? 'प्रमाणपत्र' : 'Certificate',
      sub: language === 'gu' ? 'એવોર્ડ જુઓ' : language === 'hi' ? 'अवार्ड देखें' : 'Print Award',
      badge: language === 'gu' ? 'ગોલ્ડ' : language === 'hi' ? 'गोल्ड' : 'GOLD',
      badgeBg: '#FEF3C7',
      badgeColor: '#B45309',
      icon: 'certificate' as const,
      art: Art.TrophyArt,
      tone: 'gold' as const,
      route: '/certificate',
    },
    {
      id: 'habits',
      title: language === 'gu' ? 'મોસમો' : language === 'hi' ? 'मौसम' : 'Seasons',
      sub: language === 'gu' ? 'ઋતુઓ & આદતો' : language === 'hi' ? 'ऋतुएं और आदतें' : 'Seasons & Habits',
      badge: language === 'gu' ? 'દૈનિક' : language === 'hi' ? 'दैनिक' : 'DAILY',
      badgeBg: '#DCFCE7',
      badgeColor: '#15803D',
      icon: 'habits' as const,
      art: Art.WeatherArt,
      tone: 'mint' as const,
      route: '/calendar_habits',
    },
    {
      id: 'adventure',
      title: language === 'gu' ? 'સાહસ' : language === 'hi' ? 'साहस' : 'Adventure',
      sub: language === 'gu' ? 'નકશો રમો' : language === 'hi' ? 'नक्शा खेलें' : 'Play Quest',
      badge: language === 'gu' ? '૫૦ લેવલ' : language === 'hi' ? '५० स्तर' : '50 LVL',
      badgeBg: '#FFEDD5',
      badgeColor: '#C2410C',
      icon: 'adventure' as const,
      art: Art.TreasureMapArt,
      tone: 'peach' as const,
      route: '/adventure',
    },
  ] satisfies ReadonlyArray<{ route: AppRoute; [key: string]: unknown }>;

  return (
    <View style={styles.gridContainer}>
      {buttons.map((btn) => (
        <TouchableOpacity
          key={btn.id}
          style={[
            styles.cardBtn,
            { width: cardWidth, backgroundColor: cloudTints[QUICK_TINT[btn.tone]][1] },
            isCompact && styles.cardBtnCompact,
          ]}
          onPress={() => {
            soundEffects.playBubblePop();
            router.push(btn.route);
          }}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={btn.title}
        >
          <GradientFill colors={cloudTints[QUICK_TINT[btn.tone]]} angle={160} radius={24} />
          <View style={[styles.iconBox, isCompact && styles.iconBoxCompact]}>
            <btn.art size={isCompact ? 32 : 38} />
          </View>
          <View style={styles.textBox}>
            <View style={styles.titleRow}>
              <Text style={styles.titleText}>{btn.title}</Text>
              <View style={styles.badgePill}>
                <Text style={styles.badgeText}>{btn.badge}</Text>
              </View>
            </View>
            <View style={styles.subRow}>
              <Text style={styles.subText}>{btn.sub}</Text>
              <CloudIcon name="chevronRight" size={14} color={cloudColors.grey} />
            </View>
          </View>
        </TouchableOpacity>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  gridContainer: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12, justifyContent: 'space-between', marginVertical: 4 },
  cardBtn: { width: '48%', minHeight: 78, borderRadius: 24, borderWidth: 1.5, borderColor: '#FFFFFF', paddingVertical: 12, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 8, overflow: 'hidden', position: 'relative', ...cloudShadow.small },
  cardBtnCompact: {
    paddingVertical: 8,
    paddingHorizontal: 8,
    gap: 6,
  },
  iconBox: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  iconBoxCompact: { width: 42, height: 42, borderRadius: 21 },
  textBox: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    // The badge wraps under the title on phones instead of covering it.
    flexWrap: 'wrap',
    width: '100%',
    columnGap: 6,
    rowGap: 2,
  },
  titleText: { ...cloudFont('bold'), fontSize: 16, lineHeight: 21, color: cloudColors.navy },
  badgePill: { paddingHorizontal: 7, paddingVertical: 1.5, borderRadius: 10, flexShrink: 0, backgroundColor: 'rgba(255,255,255,0.85)' },
  badgeText: { ...cloudFont('bold'), fontSize: 13, color: cloudColors.indigoBottom },
  subText: { ...cloudFont('semibold'), fontSize: 14, lineHeight: 19, color: cloudColors.grey, flexShrink: 1 },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 3,
  },
});