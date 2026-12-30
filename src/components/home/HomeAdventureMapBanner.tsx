import { accessibilityText } from '../../localization/accessibility';
import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { ScriptText as Text } from './ScriptText';
import { Image } from 'expo-image';
import { soundEffects } from '../../services/soundEffects';
import { AppLanguage } from '../../types';
import { FANTASY_ADVENTURE_HEADER } from '../../utils/imageHelper';
import { resolveOfflineMediaSource } from '../../utils/remoteAssets';
import { formatNumberDigits } from '../../utils/languageData';
import { useApp } from '../../context/AppContext';
import { CloudIcon, CloudPressable, GradientFill } from '../cloud';
import { cloudColors, cloudFont, cloudShadow } from '../../theme/cloudTheme';
import { useSafeRouter } from '../../utils/navigationHelper';

interface HomeAdventureMapBannerProps {
  language: AppLanguage;
}

const CARD_GRADIENT = ['#EAF9F1', '#DCEEFF'] as const;

export const HomeAdventureMapBanner: React.FC<HomeAdventureMapBannerProps> = ({
  language,
}) => {
  const router = useSafeRouter();
  const { progress } = useApp();
  const { width } = useWindowDimensions();
  const isCompact = width < 360;
  const isWide = width >= 768;
  const [isNavigating, setIsNavigating] = useState(false);

  const currentLevel = progress.adventureLevel || 1;
  const artSize = isWide ? 148 : isCompact ? 96 : 114;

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
      <GradientFill colors={CARD_GRADIENT} angle={135} radius={30} />

      <View style={[styles.inner, isWide && styles.innerWide]}>
        <View style={styles.textCol}>
          <View style={styles.metaChip}>
            <CloudIcon name="star" size={14} color={cloudColors.gold} />
            <Text style={styles.metaChipText} numberOfLines={1}>
              {language === 'gu'
                ? `લેવલ ${formatNumberDigits(currentLevel, language)} · ${formatNumberDigits(50, language)} લેવલ`
                : language === 'hi'
                  ? `लेवल ${formatNumberDigits(currentLevel, language)} · ${formatNumberDigits(50, language)} स्तर`
                  : `Level ${currentLevel} · 50 Levels`}
            </Text>
          </View>

          <Text
            style={[styles.title, isWide && styles.titleWide]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.82}
          >
            {language === 'gu'
              ? 'સાહસિક સફર મેપ'
              : language === 'hi'
                ? 'साहसिक सफर नक्शा'
                : 'Adventure Map'}
          </Text>

          <Text style={styles.subtitle} numberOfLines={2}>
            {language === 'gu'
              ? 'ટાપુઓ પર રમો અને ગોલ્ડન મુગટ જીતો!'
              : language === 'hi'
                ? 'द्वीपों पर खेलें और स्वर्ण मुकुट जीतें!'
                : 'Explore islands & win the crown!'}
          </Text>

          <View style={styles.ctaBtn}>
            <Text style={styles.ctaBtnText} numberOfLines={1}>
              {isNavigating
                ? (language === 'gu' ? 'ખૂલી રહ્યું છે...' : language === 'hi' ? 'खुल रहा है...' : 'Opening...')
                : (language === 'gu' ? 'શરૂ કરો' : language === 'hi' ? 'शुरू करें' : 'Play Map')}
            </Text>
            <CloudIcon name="arrowRight" size={16} color={cloudColors.white} />
          </View>
        </View>

        <View style={[styles.artFrame, { width: artSize, height: artSize }]}>
          <Image
            source={resolveOfflineMediaSource(FANTASY_ADVENTURE_HEADER)}
            style={styles.artImage}
            contentFit="cover"
          />
        </View>
      </View>
    </CloudPressable>
  );
};

const styles = StyleSheet.create({
  card: {
    width: '100%',
    borderRadius: 30,
    backgroundColor: '#DCEEFF',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    position: 'relative',
    ...cloudShadow.card,
  },
  cardWide: {
    borderRadius: 32,
  },
  cardBusy: {
    opacity: 0.85,
  },
  inner: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 16,
    paddingLeft: 18,
    paddingRight: 14,
  },
  innerWide: {
    gap: 20,
    paddingVertical: 20,
    paddingLeft: 24,
    paddingRight: 20,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-start',
    gap: 6,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 999,
    paddingHorizontal: 10,
    minHeight: 28,
    maxWidth: '100%',
    ...cloudShadow.chip,
  },
  metaChipText: {
    ...cloudFont('bold'),
    fontSize: 13,
    color: cloudColors.navy,
    flexShrink: 1,
  },
  title: {
    ...cloudFont('extrabold'),
    color: cloudColors.navy,
    fontSize: 21,
    lineHeight: 27,
    marginTop: 2,
  },
  titleWide: {
    fontSize: 26,
    lineHeight: 33,
  },
  subtitle: {
    ...cloudFont('medium'),
    color: cloudColors.grey,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 4,
  },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: cloudColors.navy,
    minHeight: 42,
    paddingHorizontal: 18,
    borderRadius: 21,
    ...cloudShadow.navy,
  },
  ctaBtnText: {
    ...cloudFont('bold'),
    color: cloudColors.white,
    fontSize: 15,
  },
  artFrame: {
    flexShrink: 0,
    borderRadius: 24,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    backgroundColor: '#D6ECFF',
    ...cloudShadow.small,
  },
  artImage: {
    width: '100%',
    height: '100%',
  },
});
