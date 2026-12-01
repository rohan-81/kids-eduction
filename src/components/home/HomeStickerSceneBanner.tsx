import React, { useMemo, useState } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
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
import { Remote3DImage } from '../common/Remote3DImage';

interface HomeStickerSceneBannerProps {
  language: AppLanguage;
  ageGroup: AgeGroup;
}

const PREVIEW_STICKER_IDS = ['stk-lion', 'stk-rocket', 'stk-unicorn'] as const;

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
  const isCompact = width < 380;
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
          boxShadow: '0 8px 24px rgba(14, 165, 233, 0.16), 0 2px 8px rgba(120, 72, 32, 0.05)',
        }),
      ]}
    >
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="homeSceneGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor="#EFF6FF" />
              <Stop offset="52%" stopColor="#FDF4FF" />
              <Stop offset="100%" stopColor="#FFFBEB" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#homeSceneGrad)" />
        </Svg>
      </View>

      <View style={[styles.innerRow, isCompact && styles.innerRowCompact]}>
        <View style={styles.leftCol}>
          <View style={styles.badgeRow}>
            <View style={styles.standardBadge}>
              <Text style={styles.standardBadgeText}>{copy.badge}</Text>
            </View>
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

          <View style={styles.titleRow}>
            <Art.PaletteArt size={28} />
            <Text style={styles.titleText} numberOfLines={1}>
              {copy.title}
            </Text>
          </View>

          <Text style={styles.subtitleText} numberOfLines={2}>
            {copy.subtitle}
          </Text>

          <View style={styles.scenesChipsRow}>
            {STICKER_SCENES.map((scene) => (
              <View key={scene.id} style={styles.worldChip}>
                <Text style={styles.worldChipText} numberOfLines={1}>
                  {scene.name[language] || scene.name.en}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.ctaPill}>
            <Text style={styles.ctaText}>{copy.cta}</Text>
          </View>
        </View>

        <View style={[styles.rightPreviewCluster, isCompact && styles.rightPreviewCompact]}>
          {PREVIEW_STICKER_IDS.map((id, idx) => {
            const img = getStickerImage(id);
            return (
              <View
                key={id}
                style={[
                  styles.previewOrb,
                  idx === 1 && styles.previewOrbCenter,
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
    </Bouncy3DButton>
  );
};

const styles = StyleSheet.create({
  bannerCard: {
    width: '100%',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#BAE6FD',
    borderBottomWidth: 5,
    borderBottomColor: '#7DD3FC',
    overflow: 'hidden',
    marginBottom: 18,
    backgroundColor: '#EFF6FF',
    ...Platform.select({
      ios: { shadowColor: '#0284C7', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.14, shadowRadius: 12 },
      android: { elevation: 4 },
    }),
  },
  innerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 12,
  },
  innerRowCompact: {
    flexDirection: 'column',
    alignItems: 'stretch',
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  leftCol: {
    flex: 1,
    minWidth: 0,
    gap: 8,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  standardBadge: {
    backgroundColor: '#0EA5E9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  standardBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  statChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  statChipSaved: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  statChipSavedText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#B45309',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  titleText: {
    flex: 1,
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
  },
  subtitleText: {
    fontSize: 13,
    lineHeight: 19,
    color: '#475569',
    fontWeight: '600',
  },
  scenesChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  worldChip: {
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: '#DDD6FE',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  worldChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6D28D9',
  },
  ctaPill: {
    alignSelf: 'flex-start',
    marginTop: 2,
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    borderBottomWidth: 3,
    borderBottomColor: '#6D28D9',
  },
  ctaText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  rightPreviewCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: -8,
    paddingRight: 4,
  },
  rightPreviewCompact: {
    justifyContent: 'flex-start',
    gap: 8,
    marginTop: 4,
  },
  previewOrb: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#BAE6FD',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: { shadowColor: '#0F172A', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.1, shadowRadius: 5 },
      android: { elevation: 3 },
    }),
  },
  previewOrbCenter: {
    width: 66,
    height: 66,
    borderRadius: 33,
    borderColor: '#FDE047',
    backgroundColor: '#FFFBEB',
    zIndex: 2,
  },
});
