import { accessibilityText } from '../../localization/accessibility';
import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { ScriptText as Text } from './ScriptText';
import { ClaySquash as TouchableOpacity } from '../stickers/ClaySquash';
import { Image } from 'expo-image';
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { soundEffects } from '../../services/soundEffects';
import { Bouncy3DButton } from '../common/Bouncy3DButton';
import { AppLanguage } from '../../types';
import { FANTASY_ADVENTURE_HEADER } from '../../utils/imageHelper';
import { resolveOfflineMediaSource } from '../../utils/remoteAssets';
import { formatNumberDigits } from '../../utils/languageData';
import { useApp } from '../../context/AppContext';
import { CloudIcon } from '../cloud';
import { cloudColors, cloudFont, cloudShadow } from '../../theme/cloudTheme';
import { TreasureMapArt } from '../art3d/Art3D';
import { useSafeRouter } from '../../utils/navigationHelper';

interface HomeAdventureMapBannerProps {
  language: AppLanguage;
}

export const HomeAdventureMapBanner: React.FC<HomeAdventureMapBannerProps> = ({
  language,
}) => {
  const router = useSafeRouter();
  const { progress } = useApp();
  const { width } = useWindowDimensions();
  const isCompact = width < 360;
  const [isNavigating, setIsNavigating] = useState(false);

  const currentLevel = progress.adventureLevel || 1;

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
    <Bouncy3DButton
      disabled={isNavigating}
      style={styles.bannerCard}
      onPress={handleOpenAdventure}
      accessibilityLabel={accessibilityText(language, "Adventure Map")}
    >
      {/* Background 3D Fantasy Island Adventure Poster */}
      <Image
        source={resolveOfflineMediaSource(FANTASY_ADVENTURE_HEADER)}
        style={styles.bannerImage}
        contentFit="cover"
      />

      {/* Dark/Vibrant Gradient Overlay for readability */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="advOverlayGrad" x1="0" y1="0" x2="1" y2="0.4">
              <Stop offset="0%" stopColor="#171A36" stopOpacity="0.92" />
              <Stop offset="52%" stopColor="#2E2A70" stopOpacity="0.64" />
              <Stop offset="100%" stopColor="#5B57CC" stopOpacity="0.08" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#advOverlayGrad)" />
        </Svg>
      </View>

      {/* Content Area */}
      <View style={styles.contentContainer}>
        {/* Top Badges */}
        <View style={styles.badgesRow}>
          <View style={[styles.badgePill, { flexDirection: 'row', alignItems: 'center', gap: 5 }]}>
            <TreasureMapArt size={18} />
            <Text style={styles.badgePillText}>
              {language === 'gu' ? '૫૦ સાહસિક લેવલ' : language === 'hi' ? '५० साहसिक स्तर' : '50 Island Levels'}
            </Text>
          </View>
          <View style={[styles.levelPill, { flexDirection: 'row', alignItems: 'center', gap: 5 }]}>
            <CloudIcon name="star" size={14} color={cloudColors.gold} />
            <Text style={styles.levelPillText}>
              {language === 'gu' ? `લેવલ ${formatNumberDigits(currentLevel, language)}` : language === 'hi' ? `लेवल ${formatNumberDigits(currentLevel, language)}` : `Level ${currentLevel}`}
            </Text>
          </View>
        </View>

        {/* Title & Description */}
        <Text style={styles.bannerTitle} numberOfLines={1}>
          {language === 'gu' ? 'સાહસિક સફર મેપ' : language === 'hi' ? 'साहसिक सफर नक्शा' : 'Learning Adventure Map'}
        </Text>
        <Text style={styles.bannerSubtitle} numberOfLines={2}>
          {language === 'gu'
            ? 'ટાપુઓ પર સફર કરો, પ્રશ્નો ઉકેલો અને ગોલ્ડન મુગટ જીતો!'
            : language === 'hi'
            ? 'द्वीपों पर यात्रा करें, प्रश्न हल करें और स्वर्ण मुकुट जीतें!'
            : 'Conquer islands, solve quests & win the Royal Crown!'}
        </Text>

        {/* Action Button */}
        <View style={[styles.actionBtn, { flexDirection: 'row', alignItems: 'center', gap: 6 }, isNavigating && { opacity: 0.85 }]}>
          <Text style={styles.actionBtnText}>
            {isNavigating
              ? (language === 'gu' ? 'શરૂ થઈ રહ્યું છે...' : language === 'hi' ? 'शुरू हो रहा है...' : 'Opening...')
              : (language === 'gu' ? 'સાહસ શરૂ કરો' : language === 'hi' ? 'साहस शुरू करें' : 'Play Adventure')}
          </Text>
          <CloudIcon name={isNavigating ? 'star' : 'arrowRight'} size={16} color={cloudColors.navy} />
        </View>
      </View>
    </Bouncy3DButton>
  );
};

const styles = StyleSheet.create({
  bannerCard: {
    width: '100%',
    height: 184,
    borderRadius: 32,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: cloudColors.indigo,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    ...cloudShadow.card,
  },
  bannerImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  contentContainer: {
    flex: 1,
    padding: 18,
    justifyContent: 'space-between',
    zIndex: 2,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  badgePill: {
    backgroundColor: 'rgba(23, 26, 54, 0.56)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    paddingHorizontal: 12,
    minHeight: 30,
    borderRadius: 15,
  },
  badgePillText: {
    ...cloudFont('bold'),
    color: '#FFFFFF',
    fontSize: 13,
  },
  levelPill: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    minHeight: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#FFE08A',
    ...cloudShadow.chip,
  },
  levelPillText: {
    ...cloudFont('extrabold'),
    color: cloudColors.navy,
    fontSize: 13,
  },
  bannerTitle: {
    ...cloudFont('extrabold'),
    color: '#FFFFFF',
    fontSize: 23,
    letterSpacing: -0.3,
    textShadowColor: 'rgba(0,0,0,0.28)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  bannerSubtitle: {
    ...cloudFont('medium'),
    color: 'rgba(255,255,255,0.95)',
    fontSize: 15,
    lineHeight: 21,
    textShadowColor: 'rgba(0,0,0,0.24)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  actionBtn: {
    alignSelf: 'flex-start',
    backgroundColor: cloudColors.peach,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.75)',
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 22,
    ...cloudShadow.peach,
  },
  actionBtnText: {
    ...cloudFont('bold'),
    color: cloudColors.navy,
    fontSize: 16,
  },
});
