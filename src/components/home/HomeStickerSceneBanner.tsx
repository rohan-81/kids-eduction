import React, { useMemo, useState } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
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
import { webStyle } from '../../utils/webStyle';
import * as Art from '../art3d/Art3D';
import { Bouncy3DButton } from '../common/Bouncy3DButton';
import { Glyph } from '../fun/KidIcons';
import { Remote3DImage } from '../common/Remote3DImage';

interface HomeStickerSceneBannerProps {
  language: AppLanguage;
  ageGroup: AgeGroup;
}

const PREVIEW_STICKER_IDS = ['stk-lion', 'stk-rocket', 'stk-unicorn'] as const;

const WORLD_CHIP_TONES: Record<string, { bg: string; border: string; text: string }> = {
  park: { bg: '#7FD86C', border: '#46A835', text: '#1F5A14' },
  space: { bg: '#A88BFF', border: '#7457DA', text: '#FFFFFF' },
  ocean: { bg: '#5CC6FF', border: '#2D93D6', text: '#0B4A75' },
  castle: { bg: '#FF8DB0', border: '#D95C86', text: '#FFFFFF' },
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
      style={[
        styles.bannerCard,
        webStyle({
          boxShadow: 'inset 2px 3px 0 rgba(255,255,255,0.6), 4px 14px 16px rgba(50,35,90,0.14)',
        }),
      ]}
    >
      {/* Top illustrated stage header with scenic hills & 3D character showcase */}
      <View style={[styles.stageHero, isWide && styles.stageHeroWide]}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="0 0 400 120" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="homeSceneSky" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor="#B9E6FF" />
                <Stop offset="60%" stopColor="#E8F7FF" />
                <Stop offset="100%" stopColor="#FFF3E4" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="400" height="120" fill="url(#homeSceneSky)" />
            <Circle cx="352" cy="28" r="18" fill="#FDE047" opacity={0.85} />
            <Circle cx="352" cy="28" r="26" fill="#FEF08A" opacity={0.35} />
            <Path d="M0,92 Q110,66 230,90 T400,84 L400,120 L0,120 Z" fill="#A5E496" />
            <Path d="M0,104 Q150,82 280,104 T400,98 L400,120 L0,120 Z" fill="#7FD86C" />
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
                  { backgroundColor: chipTone.bg, borderColor: 'rgba(255,255,255,0.55)', borderBottomColor: chipTone.border },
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
          <Glyph name="next" size={16} color="#6B3300" strokeWidth={3} />
        </View>
      </View>
    </Bouncy3DButton>
  );
};

const styles = StyleSheet.create({
  bannerCard: { width: '100%', borderRadius: 28, borderWidth: 2, borderColor: '#FFFFFF', borderBottomWidth: 8, borderBottomColor: '#EAD6B8', overflow: 'hidden', marginBottom: 18, backgroundColor: '#FFFBF4', ...Platform.select({ ios: { shadowColor: '#32235A', shadowOffset: { width: 4, height: 10 }, shadowOpacity: 0.14, shadowRadius: 12 }, android: { elevation: 4 } }) },
  stageHero: { width: '100%', paddingHorizontal: 14, paddingTop: 12, paddingBottom: 12, gap: 10, position: 'relative' },
  stageHeroWide: {
    paddingHorizontal: 18,
  },
  stageTopBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  standardBadge: { backgroundColor: '#5CC6FF', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, borderTopWidth: 1.5, borderTopColor: '#8ED7FF', borderBottomWidth: 3, borderBottomColor: '#2D93D6' },
  standardBadgeText: { fontSize: 14, fontWeight: '900', color: '#0B4A75' },
  statsCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  statChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#FFFFFF', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, borderBottomWidth: 3, borderBottomColor: '#E2D6F0' },
  statChipText: { fontSize: 15, fontWeight: '900', color: '#2B2757' },
  statChipSaved: { backgroundColor: '#FFD24A', borderBottomColor: '#D99A00' },
  statChipSavedText: { fontSize: 15, fontWeight: '900', color: '#6B3300' },
  trioStageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 14,
    paddingTop: 2,
  },
  previewOrb: { borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 3, borderColor: '#FFFFFF', borderBottomWidth: 6, alignItems: 'center', justifyContent: 'center' },
  previewOrbSide: { width: 58, height: 60, borderBottomColor: '#C9E7F8' },
  previewOrbCenter: { width: 72, height: 74, borderColor: '#FFE68C', backgroundColor: '#FFF6D6', borderBottomColor: '#E3A70C', marginBottom: 4 },
  body: { paddingHorizontal: 16, paddingVertical: 14, gap: 10, backgroundColor: '#FFFBF4' },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  titleText: { flex: 1, fontSize: 21, lineHeight: 26, fontWeight: '900', color: '#2B2757' },
  subtitleText: {
    fontSize: 15,
    lineHeight: 21,
    color: '#5F5A8E',
    fontWeight: '700',
  },
  worldsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
  },
  worldChip: { borderTopWidth: 1.5, borderRadius: 18, paddingHorizontal: 10, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 5 },
  worldChipMobile: {
    width: '48%',
  },
  worldChipWide: {
    width: '23.6%',
  },
  worldChipText: { fontSize: 15, fontWeight: '900', textAlign: 'center' },
  ctaPill: { width: '100%', flexDirection: 'row', gap: 6, marginTop: 4, backgroundColor: '#FFD84A', paddingHorizontal: 18, minHeight: 54, borderRadius: 999, borderTopWidth: 2, borderTopColor: '#FFE88A', borderBottomWidth: 6, borderBottomColor: '#D9A000', alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontSize: 17, fontWeight: '900', color: '#6B3300', textAlign: 'center' },
});
