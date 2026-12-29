import React, { useMemo, useState } from 'react';
import {
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { ScriptText as Text } from './ScriptText';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useApp } from '../../context/AppContext';
import {
  STICKER_CATALOG,
  STICKER_SCENES,
} from '../../data/stickersData';
import { soundEffects } from '../../services/soundEffects';
import type { AgeGroup, AppLanguage } from '../../types';
import { getStickerImage } from '../../utils/imageHelper';
import { formatNumberDigits } from '../../utils/languageData';
import { type AppRoute, useSafeRouter } from '../../utils/navigationHelper';
import { getStandardSceneCopy } from '../../utils/stickerSceneStory';
import * as Art from '../art3d/Art3D';
import { Bouncy3DButton } from '../common/Bouncy3DButton';
import { CloudIcon } from '../cloud';
import { cloudColors, cloudFont, cloudShadow, cloudTints } from '../../theme/cloudTheme';
import { Remote3DImage } from '../common/Remote3DImage';

interface HomeStickerSceneBannerProps {
  language: AppLanguage;
  ageGroup: AgeGroup;
}

const PREVIEW_STICKER_IDS = ['stk-lion', 'stk-rocket', 'stk-unicorn'] as const;

const WORLD_CHIP_TONES: Record<string, { bg: string; border: string; text: string }> = {
  park: { bg: cloudTints.mint[1], border: '#FFFFFF', text: cloudColors.navy },
  space: { bg: cloudTints.lav[1], border: '#FFFFFF', text: cloudColors.navy },
  ocean: { bg: cloudTints.blue[1], border: '#FFFFFF', text: cloudColors.navy },
  castle: { bg: cloudTints.rose[1], border: '#FFFFFF', text: cloudColors.navy },
};

/**
 * Interactive 3D Sticker Scene Maker showcase banner rendered on Home for every standard (`2-4`, `4-6`, `6-8`).
 */
export const HomeStickerSceneBanner: React.FC<HomeStickerSceneBannerProps> = ({
  language,
  ageGroup,
}) => {
  const router = useSafeRouter();
  const { progress } = useApp();
  const { width } = useWindowDimensions();
  const isWide = width >= 620;
  const [navigating, setNavigating] = useState(false);

  const copy = useMemo(() => getStandardSceneCopy(ageGroup, language), [ageGroup, language]);

  const unlockedCount = new Set(progress.unlockedStickers).size;

  const savedSceneCount = progress.placedStickers?.length || 0;

  const handleOpenSceneMaker = () => {
    if (navigating) return;
    setNavigating(true);
    soundEffects.playBubblePop();
    router.push('/stickers?mode=scene' as AppRoute);
    setTimeout(() => setNavigating(false), 1200);
  };

  return (
    <Bouncy3DButton
      disabled={navigating}
      onPress={handleOpenSceneMaker}
      accessibilityLabel={copy.title}
      style={styles.bannerCard}
    >
      {/* Top illustrated stage header with scenic hills & 3D character showcase */}
      <View style={[styles.stageHero, isWide && styles.stageHeroWide]}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="0 0 400 120" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="homeSceneSky" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor="#DCD8FB" />
                <Stop offset="60%" stopColor="#ECEAFE" />
                <Stop offset="100%" stopColor="#FFEBDD" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="400" height="120" fill="url(#homeSceneSky)" />
            <Circle cx="352" cy="28" r="18" fill="#FFD9A8" opacity={0.9} />
            <Circle cx="352" cy="28" r="26" fill="#FFE8D2" opacity={0.5} />
            <Path d="M0,92 Q110,66 230,90 T400,84 L400,120 L0,120 Z" fill="#FFFFFF" opacity={0.55} />
            <Path d="M0,104 Q150,82 280,104 T400,98 L400,120 L0,120 Z" fill="#FFFFFF" opacity={0.8} />
          </Svg>
        </View>

        <View style={styles.stageTopBar}>
          <View style={styles.standardBadge}>
            <Text style={styles.standardBadgeText}>{copy.badge}</Text>
          </View>
          <View style={styles.statsCluster}>
            <View style={styles.statChip}>
              <Art.StarArt size={14} />
              <Text style={styles.statChipText}>
                {formatNumberDigits(unlockedCount, language)}/{formatNumberDigits(STICKER_CATALOG.length, language)}{' '}
                {language === 'gu' ? 'સ્ટીકરો' : language === 'hi' ? 'स्टिकर' : 'Stickers'}
              </Text>
            </View>
            {savedSceneCount > 0 && (
              <View style={[styles.statChip, styles.statChipSaved]}>
                <Text style={styles.statChipSavedText}>
                  {formatNumberDigits(savedSceneCount, language)}{' '}
                  {language === 'gu' ? 'મૂકેલા' : language === 'hi' ? 'सजे' : 'Placed'}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Centered 3D trio showcase on scenic stage */}
        <View style={styles.trioStageRow}>
          {PREVIEW_STICKER_IDS.map((id, idx) => {
            const img = getStickerImage(id);
            return (
              <View
                key={id}
                style={[
                  styles.previewOrb,
                  idx === 1 ? styles.previewOrbCenter : styles.previewOrbSide,
                ]}
              >
                {img ? (
                  <Remote3DImage
                    source={img}
                    style={{ width: idx === 1 ? 52 : 42, height: idx === 1 ? 52 : 42 }}
                    contentFit="contain"
                  />
                ) : (
                  <Art.StarArt size={36} />
                )}
              </View>
            );
          })}
        </View>
      </View>

      {/* Clean full-width content body below */}
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Art.PaletteArt size={28} />
          <Text
            style={styles.titleText}
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.86}
          >
            {copy.title}
          </Text>
        </View>

        <Text style={styles.subtitleText}>
          {copy.subtitle}
        </Text>

        <View style={styles.worldsGrid}>
          {STICKER_SCENES.map((scene) => {
            const chipTone = WORLD_CHIP_TONES[scene.id] || WORLD_CHIP_TONES.park;
            return (
              <View
                key={scene.id}
                style={[
                  styles.worldChip,
                  isWide ? styles.worldChipWide : styles.worldChipMobile,
                  { backgroundColor: chipTone.bg, borderColor: chipTone.border },
                ]}
              >
                <Text
                  style={[styles.worldChipText, { color: chipTone.text }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}
                >
                  {scene.name[language] || scene.name.en}
                </Text>
              </View>
            );
          })}
        </View>

        <View style={styles.ctaPill}>
          <Text style={styles.ctaText}>{copy.cta}</Text>
          <View style={styles.ctaIcon}>
            <CloudIcon name="arrowRight" size={18} color={cloudColors.white} />
          </View>
        </View>
      </View>
    </Bouncy3DButton>
  );
};

const styles = StyleSheet.create({
  bannerCard: { width: '100%', borderRadius: 32, borderWidth: 1.5, borderColor: '#FFFFFF', overflow: 'hidden', backgroundColor: cloudColors.glassStrong, ...cloudShadow.card },
  stageHero: { width: '100%', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, gap: 10, position: 'relative' },
  stageHeroWide: {
    paddingHorizontal: 20,
  },
  stageTopBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  standardBadge: { backgroundColor: cloudColors.navy, paddingHorizontal: 12, minHeight: 30, justifyContent: 'center', borderRadius: 999 },
  standardBadgeText: { ...cloudFont('bold'), fontSize: 13, color: '#FFFFFF' },
  statsCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  statChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#FFFFFF', paddingHorizontal: 10, minHeight: 30, borderRadius: 999 },
  statChipText: { ...cloudFont('bold'), fontSize: 14, color: cloudColors.navy },
  statChipSaved: { backgroundColor: cloudColors.peachHighlight },
  statChipSavedText: { ...cloudFont('bold'), fontSize: 14, color: cloudColors.navy },
  trioStageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 14,
    paddingTop: 2,
  },
  previewOrb: { borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', ...cloudShadow.small },
  previewOrbSide: { width: 58, height: 58 },
  previewOrbCenter: { width: 74, height: 74, backgroundColor: cloudColors.sun, marginBottom: 4 },
  body: { paddingHorizontal: 18, paddingVertical: 16, gap: 10 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  titleText: { ...cloudFont('extrabold'), flex: 1, fontSize: 20, lineHeight: 26, color: cloudColors.navy },
  subtitleText: {
    ...cloudFont('medium'),
    fontSize: 15,
    lineHeight: 21,
    color: cloudColors.grey,
  },
  worldsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
  },
  worldChip: { borderWidth: 1.5, borderRadius: 22, paddingHorizontal: 10, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  worldChipMobile: {
    width: '48%',
  },
  worldChipWide: {
    width: '23.6%',
  },
  worldChipText: { ...cloudFont('bold'), fontSize: 15, textAlign: 'center' },
  ctaPill: { width: '100%', flexDirection: 'row', gap: 10, marginTop: 4, backgroundColor: cloudColors.peach, paddingLeft: 22, paddingRight: 8, minHeight: 56, borderRadius: 999, alignItems: 'center', justifyContent: 'space-between', ...cloudShadow.peach },
  ctaText: { ...cloudFont('bold'), flexShrink: 1, fontSize: 17, color: cloudColors.navy },
  ctaIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: cloudColors.navy, alignItems: 'center', justifyContent: 'center' },
});
