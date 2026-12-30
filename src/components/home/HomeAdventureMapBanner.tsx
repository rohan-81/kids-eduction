import { accessibilityText } from '../../localization/accessibility';
import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { ScriptText as Text } from './ScriptText';
import { Image } from 'expo-image';
import Svg, { Circle, Path } from 'react-native-svg';
import { soundEffects } from '../../services/soundEffects';
import { AppLanguage } from '../../types';
import { FANTASY_ADVENTURE_HEADER, REWARD_ART } from '../../utils/imageHelper';
import { resolveOfflineMediaSource } from '../../utils/remoteAssets';
import { formatNumberDigits } from '../../utils/languageData';
import { useApp } from '../../context/AppContext';
import { CloudIcon, CloudPressable, GradientFill } from '../cloud';
import { cloudColors, cloudFont, cloudShadow } from '../../theme/cloudTheme';
import { useSafeRouter } from '../../utils/navigationHelper';

interface HomeAdventureMapBannerProps {
  language: AppLanguage;
}

const TOTAL_LEVELS = 50;
const BASE_GRADIENT = ['#0F4C5C', '#1A759F'] as const;
const SCRIM_GRADIENT = [
  'rgba(11, 56, 70, 0.96)',
  'rgba(14, 72, 86, 0.88)',
  'rgba(18, 94, 108, 0.42)',
  'rgba(18, 94, 108, 0.0)',
] as const;
const SCRIM_LOCATIONS = [0, 0.42, 0.72, 1] as const;
const CTA_GRADIENT = ['#FFE066', '#FFA94D'] as const;

export const HomeAdventureMapBanner: React.FC<HomeAdventureMapBannerProps> = ({
  language,
}) => {
  const router = useSafeRouter();
  const { progress } = useApp();
  const { width } = useWindowDimensions();
  const isCompact = width < 360;
  const isWide = width >= 768;
  const [isNavigating, setIsNavigating] = useState(false);

  const currentLevel = Math.min(TOTAL_LEVELS, Math.max(1, progress.adventureLevel || 1));
  const progressRatio = Math.max(0.08, Math.min(1, currentLevel / TOTAL_LEVELS));

  const handleOpenAdventure = () => {
    if (isNavigating) return;
    setIsNavigating(true);
    soundEffects.playBubblePop();
    router.push('/adventure');
    setTimeout(() => {
      setIsNavigating(false);
    }, 1500);
  };

  return (
    <CloudPressable
      disabled={isNavigating}
      onPress={handleOpenAdventure}
      accessibilityRole="button"
      accessibilityLabel={accessibilityText(language, 'Adventure Map')}
      style={[styles.card, isWide && styles.cardWide, isNavigating && styles.cardBusy]}
    >
      {/* Rich ocean-emerald base */}
      <GradientFill colors={BASE_GRADIENT} angle={115} radius={30} />

      {/* Right-anchored full-bleed scenic panorama */}
      <View pointerEvents="none" style={[styles.panoramaWrap, isWide && styles.panoramaWrapWide]}>
        <Image
          source={resolveOfflineMediaSource(FANTASY_ADVENTURE_HEADER)}
          style={styles.panoramaImg}
          contentFit="cover"
          contentPosition="right center"
        />
      </View>

      {/* Silky horizontal blend curtain from emerald portal into castle artwork */}
      <GradientFill
        colors={SCRIM_GRADIENT}
        locations={SCRIM_LOCATIONS}
        angle={90}
        radius={30}
      />

      {/* Subtle compass ring watermark in lower-left corner */}
      <View pointerEvents="none" style={styles.compassDecor}>
        <Svg width={96} height={96} viewBox="0 0 96 96">
          <Circle cx="48" cy="48" r="40" stroke="rgba(255,255,255,0.14)" strokeWidth="2" strokeDasharray="5 5" fill="none" />
          <Circle cx="48" cy="48" r="24" stroke="rgba(255,255,255,0.1)" strokeWidth="1.5" fill="none" />
        </Svg>
      </View>

      {/* Top-right floating golden progress medallion */}
      <View pointerEvents="none" style={styles.progressMedallion}>
        <Image source={REWARD_ART.trophy} contentFit="contain" style={styles.medallionIcon} />
        <Text style={styles.medallionText}>
          {formatNumberDigits(currentLevel, language)}/{formatNumberDigits(TOTAL_LEVELS, language)}
        </Text>
      </View>

      {/* Foreground storytelling content */}
      <View style={[styles.inner, isWide && styles.innerWide]}>
        <View style={[styles.textCol, isWide && styles.textColWide]}>
          <View style={styles.eyebrowPill}>
            <CloudIcon name="star" size={13} color="#FFE066" />
            <Text style={styles.eyebrowText} numberOfLines={1}>
              {language === 'gu'
                ? `લેવલ ${formatNumberDigits(currentLevel, language)} • સાહસ યાત્રા`
                : language === 'hi'
                  ? `लेवल ${formatNumberDigits(currentLevel, language)} • रोमांच सफर`
                  : `Level ${currentLevel} • Island Quest`}
            </Text>
          </View>

          <Text
            style={[styles.title, isWide && styles.titleWide]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            {language === 'gu'
              ? 'સાહસિક સફર મેપ'
              : language === 'hi'
                ? 'साहसिक सफर नक्शा'
                : 'Adventure Map'}
          </Text>

          <Text style={styles.subtitle} numberOfLines={2}>
            {language === 'gu'
              ? 'ટાપુઓ પાર કરો અને ગોલ્ડન મુગટ જીતો!'
              : language === 'hi'
                ? 'द्वीप पार करें और सुनहरा मुकुट जीतें!'
                : 'Cross islands & claim the golden crown!'}
          </Text>

          {/* Mini dotted treasure trail showing live journey progress */}
          <View style={styles.trailWrap}>
            <Svg width={isCompact ? 132 : 168} height={18} viewBox="0 0 168 18">
              <Path
                d="M8 12 Q42 2, 84 11 T156 8"
                stroke="rgba(255,255,255,0.42)"
                strokeWidth="2.5"
                strokeDasharray="4 4"
                strokeLinecap="round"
                fill="none"
              />
              <Circle cx={8 + 148 * progressRatio} cy={10} r={5.5} fill="#FFE066" stroke="#FFFFFF" strokeWidth="2" />
              <Circle cx={158} cy={8} r={5} fill="rgba(255,255,255,0.9)" />
            </Svg>
          </View>

          {/* Warm treasure-gold CTA pill */}
          <View style={styles.ctaBtn}>
            <GradientFill colors={CTA_GRADIENT} angle={135} radius={22} />
            <Text style={styles.ctaBtnText} numberOfLines={1}>
              {isNavigating
                ? (language === 'gu' ? 'ખૂલી રહ્યું છે...' : language === 'hi' ? 'खुल रहा है...' : 'Opening...')
                : (language === 'gu' ? 'સફર શરૂ કરો' : language === 'hi' ? 'सफर शुरू करें' : 'Play Map')}
            </Text>
            <View style={styles.ctaIconWrap}>
              <CloudIcon name="arrowRight" size={16} color={cloudColors.navy} />
            </View>
          </View>
        </View>
      </View>
    </CloudPressable>
  );
};

const styles = StyleSheet.create({
  card: {
    width: '100%',
    minHeight: 168,
    borderRadius: 30,
    backgroundColor: '#0F4C5C',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.92)',
    overflow: 'hidden',
    position: 'relative',
    ...cloudShadow.banner,
  },
  cardWide: {
    minHeight: 190,
    borderRadius: 32,
  },
  cardBusy: {
    opacity: 0.88,
  },
  panoramaWrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: '66%',
  },
  panoramaWrapWide: {
    width: '62%',
  },
  panoramaImg: {
    width: '100%',
    height: '100%',
  },
  compassDecor: {
    position: 'absolute',
    left: -26,
    bottom: -28,
  },
  progressMedallion: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#FFE066',
    transform: [{ rotate: '3deg' }],
    ...cloudShadow.small,
    zIndex: 3,
  },
  medallionIcon: {
    width: 18,
    height: 18,
  },
  medallionText: {
    ...cloudFont('extrabold'),
    fontSize: 12.5,
    color: cloudColors.navy,
  },
  inner: {
    width: '100%',
    paddingVertical: 16,
    paddingHorizontal: 18,
    justifyContent: 'center',
    zIndex: 2,
  },
  innerWide: {
    paddingVertical: 22,
    paddingHorizontal: 26,
  },
  textCol: {
    width: '68%',
    maxWidth: 260,
    alignItems: 'flex-start',
    gap: 5,
  },
  textColWide: {
    maxWidth: 340,
    gap: 6,
  },
  eyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.34)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    maxWidth: '100%',
  },
  eyebrowText: {
    ...cloudFont('bold'),
    fontSize: 12,
    color: '#FFF6D6',
    flexShrink: 1,
  },
  title: {
    ...cloudFont('extrabold'),
    color: '#FFFFFF',
    fontSize: 22,
    lineHeight: 29,
    marginTop: 2,
    textShadowColor: 'rgba(8, 36, 46, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  titleWide: {
    fontSize: 28,
    lineHeight: 35,
  },
  subtitle: {
    ...cloudFont('medium'),
    color: 'rgba(240, 251, 255, 0.92)',
    fontSize: 13.5,
    lineHeight: 19,
    textShadowColor: 'rgba(8, 36, 46, 0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  trailWrap: {
    marginTop: 1,
    marginBottom: 3,
  },
  ctaBtn: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#FFE066',
    minHeight: 40,
    paddingHorizontal: 18,
    borderRadius: 20,
    overflow: 'hidden',
    ...cloudShadow.peach,
  },
  ctaBtnText: {
    ...cloudFont('extrabold'),
    color: cloudColors.navy,
    fontSize: 14.5,
    zIndex: 1,
  },
  ctaIconWrap: {
    zIndex: 1,
  },
});
