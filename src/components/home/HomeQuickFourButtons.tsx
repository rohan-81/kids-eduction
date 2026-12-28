import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { ClaySquash as TouchableOpacity } from '../stickers/ClaySquash';
import { useSafeRouter, type AppRoute } from '../../utils/navigationHelper';
import { soundEffects } from '../../services/soundEffects';
import { AppLanguage } from '../../types';
import { ClayBadgeToken } from '../SubjectBadgeIcons';
import { Glyph } from '../fun/KidIcons';
import * as Art from '../art3d/Art3D';
import { webStyle } from '../../utils/webStyle';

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
            { width: cardWidth },
            isCompact && styles.cardBtnCompact,
            webStyle({
              boxShadow: '0 2px 10px rgba(120, 72, 32, 0.04)',
            }),
          ]}
          onPress={() => {
            soundEffects.playBubblePop();
            router.push(btn.route);
          }}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={btn.title}
        >
          <View style={[styles.iconBox, isCompact && styles.iconBoxCompact]}>
            <ClayBadgeToken art={btn.art} tone={btn.tone} size={isCompact ? 36 : 42} />
          </View>
          <View style={styles.textBox}>
            <View style={styles.titleRow}>
              <Text style={styles.titleText}>{btn.title}</Text>
              <View style={[styles.badgePill, { backgroundColor: btn.badgeBg }]}>
                <Text style={[styles.badgeText, { color: btn.badgeColor }]}>{btn.badge}</Text>
              </View>
            </View>
            <View style={styles.subRow}>
              <Text style={styles.subText}>{btn.sub}</Text>
              <Glyph name="next" size={12} color="#2563EB" strokeWidth={3} />
            </View>
          </View>
        </TouchableOpacity>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
    marginVertical: 12,
  },
  cardBtn: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    paddingVertical: 12,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    overflow: 'hidden',
    position: 'relative',
    borderBottomWidth: 6,
    borderBottomColor: '#E6DCF2',
  },
  cardBtnCompact: {
    paddingVertical: 8,
    paddingHorizontal: 8,
    gap: 6,
  },
  iconBox: {
    // fits the 42px 3D clay token
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  iconBoxCompact: {
    width: 36,
    height: 36,
  },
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
  titleText: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '900',
    color: '#2B2757',
    letterSpacing: -0.2,
  },
  badgePill: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 6,
    flexShrink: 0,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  subText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
    color: '#2563EB',
    flexShrink: 1,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 3,
  },
});