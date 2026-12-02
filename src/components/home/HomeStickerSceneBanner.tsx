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
  STARTER_UNLOCKED_STICKER_IDS,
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
  park: { bg: '#ECFDF5', border: '#6EE7B7', text: '#047857' },
  space: { bg: '#EEF2FF', border: '#A5B4FC', text: '#3730A3' },
  ocean: { bg: '#ECFEFF', border: '#67E8F9', text: '#0E7490' },
  castle: { bg: '#FDF4FF', border: '#F0ABFC', text: '#86198F' },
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

  const unlockedCount = useMemo(() => {
    const ids = new Set<string>([...STARTER_UNLOCKED_STICKER_IDS, ...(progress.unlockedStickers || [])]);
    STICKER_CATALOG.forEach((s) => s.defaultUnlocked && ids.add(s.id));
    return ids.size;
  }, [progress.unlockedStickers]);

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
          boxShadow: '0 8px 24px rgba(109, 40, 217, 0.14), 0 2px 8px rgba(120, 72, 32, 0.05)',
        }),
      ]}
    >
      {/* Top illustrated stage header with scenic hills & 3D character showcase */}
      <View style={[styles.stageHero, isWide && styles.stageHeroWide]}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="0 0 400 120" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="homeSceneSky" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor="#E0F2FE" />
                <Stop offset="55%" stopColor="#EDE9FE" />
                <Stop offset="100%" stopColor="#FCE7F3" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="400" height="120" fill="url(#homeSceneSky)" />
            <Circle cx="352" cy="28" r="18" fill="#FDE047" opacity={0.85} />
            <Circle cx="352" cy="28" r="26" fill="#FEF08A" opacity={0.35} />
            <Path d="M0,92 Q110,66 230,90 T400,84 L400,120 L0,120 Z" fill="#A7F3D0" opacity={0.75} />
            <Path d="M0,104 Q150,82 280,104 T400,98 L400,120 L0,120 Z" fill="#6EE7B7" opacity={0.85} />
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
          <Glyph name="next" size={16} color="#FFFFFF" strokeWidth={3} />
        </View>
      </View>
    </Bouncy3DButton>
  );
};

const styles = StyleSheet.create({
  bannerCard: {
    width: '100%',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#C4B5FD',
    borderBottomWidth: 6,
    borderBottomColor: '#8B5CF6',
    overflow: 'hidden',
    marginBottom: 18,
    backgroundColor: '#FFFFFF',
    ...Platform.select({
      ios: { shadowColor: '#7C3AED', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.14, shadowRadius: 12 },
      android: { elevation: 4 },
    }),
  },
  stageHero: {
    width: '100%',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 10,
    gap: 10,
    borderBottomWidth: 1.5,
    borderBottomColor: '#E2E8F0',
    position: 'relative',
  },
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
  standardBadge: {
    backgroundColor: '#0EA5E9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  standardBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  statsCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  statChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statChipText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#334155',
  },
  statChipSaved: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  statChipSavedText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#B45309',
  },
  trioStageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 14,
    paddingTop: 2,
  },
  previewOrb: {
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: { shadowColor: '#0F172A', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.12, shadowRadius: 6 },
      android: { elevation: 3 },
    }),
  },
  previewOrbSide: {
    width: 54,
    height: 54,
    borderColor: '#BAE6FD',
  },
  previewOrbCenter: {
    width: 66,
    height: 66,
    borderColor: '#FACC15',
    backgroundColor: '#FFFBEB',
    marginBottom: 4,
  },
  body: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
    backgroundColor: '#FFFFFF',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  titleText: {
    flex: 1,
    fontSize: 19,
    lineHeight: 25,
    fontWeight: '800',
    color: '#0F172A',
  },
  subtitleText: {
    fontSize: 13.5,
    lineHeight: 19.5,
    color: '#475569',
    fontWeight: '600',
  },
  worldsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
    columnGap: 8,
  },
  worldChip: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  worldChipMobile: {
    width: '48.6%',
  },
  worldChipWide: {
    width: '23.6%',
  },
  worldChipText: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  ctaPill: {
    width: '100%',
    flexDirection: 'row',
    gap: 6,
    marginTop: 2,
    backgroundColor: '#7C3AED', // white CTA text 5.7:1 (WCAG AA); #8B5CF6 was 4.23:1
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
    borderBottomWidth: 4,
    borderBottomColor: '#5B21B6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    fontSize: 14.5,
    fontWeight: '500',
    color: '#FFFFFF',
    textAlign: 'center',
  },
});
