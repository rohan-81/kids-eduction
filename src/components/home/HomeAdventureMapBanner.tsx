import { accessibilityText } from '../../localization/accessibility';
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  useWindowDimensions,
  Platform,
} from 'react-native';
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
import { Glyph } from '../fun';
import { TreasureMapArt } from '../art3d/Art3D';
import { useSafeRouter } from '../../utils/navigationHelper';
import { webStyle } from '../../utils/webStyle';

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
      style={[
        styles.bannerCard,
        webStyle({
          boxShadow: 'inset 2px 3px 0 rgba(255,255,255,0.35), 4px 14px 16px rgba(50,35,90,0.16)',
        }),
      ]}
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
            <LinearGradient id="advOverlayGrad" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#1C82C9" stopOpacity="0.94" />
              <Stop offset="55%" stopColor="#2D93D6" stopOpacity="0.62" />
              <Stop offset="100%" stopColor="#5CC6FF" stopOpacity="0.05" />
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
            <Glyph name="star" size={13} color="#D98318" strokeWidth={1.5} />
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
        <View style={[styles.actionBtn, { flexDirection: 'row', alignItems: 'center', gap: 5 }, isNavigating && { opacity: 0.9, backgroundColor: '#FFE88A' }]}>
          <Text style={styles.actionBtnText}>
            {isNavigating
              ? (language === 'gu' ? 'શરૂ થઈ રહ્યું છે...' : language === 'hi' ? 'शुरू हो रहा है...' : 'Opening...')
              : (language === 'gu' ? 'સાહસ શરૂ કરો' : language === 'hi' ? 'साहस शुरू करें' : 'Play Adventure')}
          </Text>
          <Glyph name={isNavigating ? 'star' : 'next'} size={14} color="#6B3300" strokeWidth={3} />
        </View>
      </View>
    </Bouncy3DButton>
  );
};

const styles = StyleSheet.create({
  bannerCard: {
    width: '100%',
    height: 172,
    borderRadius: 26,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 14,
    backgroundColor: '#2D93D6',
    borderWidth: 2,
    borderColor: '#8ED7FF',
    borderBottomWidth: 8,
    borderBottomColor: '#1E6FA8',
  },
  bannerImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  contentContainer: {
    flex: 1,
    padding: 16,
    justifyContent: 'space-between',
    zIndex: 2,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badgePill: {
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  badgePillText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  levelPill: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    borderBottomWidth: 3,
    borderBottomColor: '#2D93D6',
  },
  levelPillText: {
    color: '#2B2757',
    fontSize: 14,
    fontWeight: '900',
  },
  bannerTitle: {
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: '900',
    letterSpacing: 0.2,
    textShadowColor: 'rgba(14, 74, 120, 0.7)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 2,
  },
  bannerSubtitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 21,
    textShadowColor: 'rgba(14, 74, 120, 0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  actionBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFD84A',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
    shadowColor: '#784820',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
    elevation: 2,
    borderWidth: 2,
    borderColor: '#FFE88A',
    borderBottomWidth: 5,
    borderBottomColor: '#D9A000',
  },
  actionBtnText: {
    color: '#6B3300',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
});
