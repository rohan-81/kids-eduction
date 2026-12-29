import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  useWindowDimensions,
  Platform,
  Animated,
  Easing,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import Svg, { Defs, LinearGradient, Stop, Path, Circle, Rect, Ellipse, Polygon } from 'react-native-svg';
import { useSafeRouter } from '../src/utils/navigationHelper';
import { spacing, radii, shadows } from '../src/theme/spacing';
import { Header } from '../src/components/Header';
import { useApp } from '../src/context/AppContext';
import { soundEffects } from '../src/services/soundEffects';
import { audioService } from '../src/services/audioService';
import { storageService } from '../src/services/storageService';
import { formatNumberDigits } from '../src/utils/languageData';
import { BottomNav } from '../src/components/BottomNav';
import { FANTASY_ADVENTURE_HEADER } from '../src/utils/imageHelper';
import { ADVENTURE_LEVELS, AdventureLevel } from '../src/data/adventureLevels';
import { apiService } from '../src/services/apiService';
import { AgeGroup, AppLanguage, type UserProgress } from '../src/types';
import { is3DAvatar, normalizeAvatarEmoji, getAvatarImageSource, get3DAvatarSource, getAvatarAccessory3DSource, AVATAR_3D_BOY } from '../src/utils/avatarHelper';
import { formatChildName } from '../src/utils/nameTransliterator';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { GoldCoinIcon, CoinLabel } from '../src/components/common/GoldCoinIcon';
import { AdventureMapSkeleton } from '../src/components/common/SkeletonCard';
import * as Art from '../src/components/art3d/Art3D';
import { EmojiArt } from '../src/components/art3d/ContentArt';
import { Glyph } from '../src/components/fun/KidIcons';
import { ClayButton } from '../src/components/clay/ClayButton';
import { kidTones } from '../src/theme/kidTheme';
import { useScreenActive } from '../src/hooks/useScreenActive';
import { useReduceMotion } from '../src/hooks/useReduceMotion';
import { Remote3DImage } from '../src/components/common/Remote3DImage';
import { characterAsset, resolveOfflineMediaSource } from '../src/utils/remoteAssets';

/** Practice reward for replaying a level that is already cleared. */
const REPLAY_REWARD = { coins: 5, stars: 1 };

const WORLD_GATES_CONFIG: Record<
  number,
  {
    emoji: string;
    titleGu: string;
    titleHi: string;
    titleEn: string;
    subGu: string;
    subHi: string;
    subEn: string;
    bg: string;
    border: string;
    borderBottom: string;
    isClassGate?: boolean;
    classBadgeGu?: string;
    classBadgeHi?: string;
    classBadgeEn?: string;
    reqClass?: AgeGroup;
  }
> = {
  1: {
    emoji: '🏝️',
    titleGu: 'વિશ્વ ૧: અક્ષર ટાપુ',
    titleHi: 'विश्व १: अक्षर द्वीप',
    titleEn: 'World 1: Alphabet Island',
    subGu: 'મૂળાક્ષરો શીખો અને સાહસ શરૂ કરો! (લેવલ ૧ - ૫)',
    subHi: 'वर्णमाला सीखें और साहसिक सफर शुरू करें! (लेवल १ - ५)',
    subEn: 'Master first letters & start the adventure! (Levels 1 - 5)',
    bg: '#E0F2FE',
    border: '#38BDF8',
    borderBottom: '#0284C7',
  },
  6: {
    emoji: '🍎',
    titleGu: 'વિશ્વ ૨: ફળ અને રંગોનું જંગલ',
    titleHi: 'विश्व २: फल और रंगों का जंगल',
    titleEn: 'World 2: Fruits & Colors Jungle',
    subGu: 'ફળો ગણો, રંગો અને આકારો ઓળખો! (લેવલ ૬ - ૧૦)',
    subHi: 'फल गिनें, रंग और आकृतियां पहचानें! (लेवल ६ - १०)',
    subEn: 'Count fruits, identify colors and shapes! (Levels 6 - 10)',
    bg: '#DCFCE7',
    border: '#34D399',
    borderBottom: '#059669',
  },
  11: {
    emoji: '🔢',
    titleGu: 'વિશ્વ ૩: સંખ્યા નગરી',
    titleHi: 'विश्व ३: संख्या नगरी',
    titleEn: 'World 3: Number Kingdom (1-10)',
    subGu: '૧ થી ૧૦ અંકો અને ગણતરી નો ખજાનો! (લેવલ ૧૧ - ૧૫)',
    subHi: '१ से १० संख्याएं और गिनती का खजाना! (लेवल ११ - १५)',
    subEn: 'Numbers 1 to 10 and playful counting! (Levels 11 - 15)',
    bg: '#FEF3C7',
    border: '#FACC15',
    borderBottom: '#CA8A04',
  },
  16: {
    emoji: '🦁',
    titleGu: 'વિશ્વ ૪: પ્રાણીઓનું રાજ્ય',
    titleHi: 'विश्व ४: जानवरों का राज्य',
    titleEn: 'World 4: Animals Oasis',
    subGu: 'પ્રાણીઓ, પક્ષીઓ અને પ્રી-સ્કૂલ ગ્રેજ્યુએશન! (લેવલ ૧૬ - ૨૦)',
    subHi: 'पशु-पक्षी और प्री-स्कूल ग्रेजुएशन! (लेवल १६ - २०)',
    subEn: 'Animals, birds and Pre-School graduation! (Levels 16 - 20)',
    bg: '#FCE7F3',
    border: '#F472B6',
    borderBottom: '#DB2777',
  },
  21: {
    emoji: '🎓',
    isClassGate: true,
    classBadgeGu: 'વર્ગ ૧ - ૨ પ્રવેશદ્વાર',
    classBadgeHi: 'कक्षा १ - २ प्रवेशद्वार',
    classBadgeEn: 'Class 1 - 2 Gate',
    reqClass: '4-6',
    titleGu: 'વર્ગ ૧-૨ પ્રવેશદ્વાર: વિશ્વ ૫ (શબ્દ ખીણ)',
    titleHi: 'कक्षा १-२ प्रवेशद्वार: विश्व ५ (शब्द घाटी)',
    titleEn: 'Class 1-2 Gate: World 5 (Word Valley)',
    subGu: 'શબ્દ રચના, સ્પેલિંગ અને બારાખડી! (લેવલ ૨૧ - ૨૫)',
    subHi: 'शब्द निर्माण, वर्तनी और बारहखड़ी! (लेवल २१ - २५)',
    subEn: 'Word builder, spelling and phonics! (Levels 21 - 25)',
    bg: '#EFF6FF',
    border: '#3B82F6',
    borderBottom: '#1D4ED8',
  },
  26: {
    emoji: '➕',
    titleGu: 'વિશ્વ ૬: ગણિત પર્વત',
    titleHi: 'विश्व ६: गणित पर्वत',
    titleEn: 'World 6: Math Peak (1-5)',
    subGu: 'સરવાળા, બાદબાકી અને ૧ થી ૫ ના ઘડિયા! (લેવલ ૨૬ - ૩૦)',
    subHi: 'जोड़, घटाव और १ से ५ के पहाड़े! (लेवल २६ - ३०)',
    subEn: 'Addition, subtraction & tables 1 to 5! (Levels 26 - 30)',
    bg: '#FEF9C3',
    border: '#FACC15',
    borderBottom: '#CA8A04',
  },
  31: {
    emoji: '🌿',
    titleGu: 'વિશ્વ ૭: પ્રકૃતિ અને વિજ્ઞાન સરોવર',
    titleHi: 'विश्व ७: प्रकृति और विज्ञान झील',
    titleEn: 'World 7: Science & Nature Lake',
    subGu: 'વિજ્ઞાન, દિશાઓ અને પ્રાથમિક ચેમ્પિયન ટ્રોફી! (લેવલ ૩૧ - ૩૫)',
    subHi: 'विज्ञान, दिशाएं और प्राथमिक चैंपियन ट्रॉफी! (लेवल ३१ - ३५)',
    subEn: 'Science, nature and Primary Champion trophy! (Levels 31 - 35)',
    bg: '#CCFBF1',
    border: '#2DD4BF',
    borderBottom: '#0D9488',
  },
  36: {
    emoji: '🏆',
    isClassGate: true,
    classBadgeGu: 'વર્ગ ૩ - ૫ પ્રવેશદ્વાર',
    classBadgeHi: 'कक्षा ३ - ५ प्रवेशद्वार',
    classBadgeEn: 'Class 3 - 5 Gate',
    reqClass: '6-8',
    titleGu: 'વર્ગ ૩-૫ પ્રવેશદ્વાર: વિશ્વ ૮ (ગુણાકાર કિલ્લો)',
    titleHi: 'कक्षा ३-५ प्रवेशद्वार: विश्व ८ (गुणा किला)',
    titleEn: 'Class 3-5 Gate: World 8 (Math Fortress)',
    subGu: 'ગુણાકાર, ભાગાકાર અને ૬-૧૦ ના ઘડિયા! (લેવલ ૩૬ - ૪૦)',
    subHi: 'गुणा, भाग और ६-१० के पहाड़े! (लेवल ३६ - ४०)',
    subEn: 'Multiplication, division & tables 6-10! (Levels 36 - 40)',
    bg: '#FAF5FF',
    border: '#A855F7',
    borderBottom: '#7E22CE',
  },
  41: {
    emoji: '🌍',
    titleGu: 'વિશ્વ ૯: સામાન્ય જ્ઞાન અને અવકાશ',
    titleHi: 'विश्व ९: सामान्य ज्ञान व अंतरिक्ष',
    titleEn: 'World 9: GK & Solar System',
    subGu: 'સૂર્યમંડળ, ભારત અને રોચક તથ્યો! (લેવલ ૪૧ - ૪૫)',
    subHi: 'सौरमंडल, भारत और रोचक तथ्य! (लेवल ४१ - ४५)',
    subEn: 'Solar system, geography & India facts! (Levels 41 - 45)',
    bg: '#FFE4E6',
    border: '#FB7185',
    borderBottom: '#E11D48',
  },
  46: {
    emoji: '👑',
    titleGu: 'વિશ્વ ૧૦: સુવર્ણ ચેમ્પિયન મહેલ',
    titleHi: 'विश्व १०: स्वर्ण चैंपियन महल',
    titleEn: 'World 10: Grand Champion Palace',
    subGu: 'ગ્રાન્ડ ફિનાલે અને સુવર્ણ શાહી મુગટ! (લેવલ ૪૬ - ૫૦)',
    subHi: 'ग्रैंड फिनाले और स्वर्ण शाही मुकुट! (लेवल ४६ - ५०)',
    subEn: 'Grand Finale & Royal Golden Crown! (Levels 46 - 50)',
    bg: '#FEF08A',
    border: '#EAB308',
    borderBottom: '#A16207',
  },
};

const AMBIENT_SCENERY_PRESETS = [
  { emoji1: '🌳', emoji2: '🌸', bg: 'rgba(34, 197, 94, 0.22)' },
  { emoji1: '🐟', emoji2: '🦆', bg: 'rgba(56, 189, 248, 0.25)' },
  { emoji1: '💎', emoji2: '✨', bg: 'rgba(148, 163, 184, 0.25)' },
  { emoji1: '🌲', emoji2: '🍄', bg: 'rgba(34, 197, 94, 0.22)' },
  { emoji1: '🌻', emoji2: '🌼', bg: 'rgba(250, 204, 21, 0.25)' },
  { emoji1: '🐰', emoji2: '🍀', bg: 'rgba(74, 222, 128, 0.22)' },
  { emoji1: '🌺', emoji2: '🐝', bg: 'rgba(244, 114, 182, 0.25)' },
  { emoji1: '🍄', emoji2: '🌿', bg: 'rgba(239, 68, 68, 0.2)' },
  { emoji1: '🌳', emoji2: '🍎', bg: 'rgba(34, 197, 94, 0.22)' },
  { emoji1: '⭐', emoji2: '🚩', bg: 'rgba(217, 119, 6, 0.22)' },
];

interface LevelNodeItemProps {
  lvl: AdventureLevel;
  index: number;
  currentLevelUnlocked: number;
  ageGroup?: AgeGroup;
  language: AppLanguage;
  isMobile: boolean;
  progress: UserProgress;
  onLevelPress: (lvl: AdventureLevel) => void;
}

const getBiomePalette = (level: number) => {
  if (level <= 10) {
    return {
      oceanTop: '#38BDF8',
      oceanBot: '#0EA5E9',
      wave: '#BAE6FD',
      islandGrass: '#22C55E',
      islandRim: '#16A34A',
      islandSand: '#FDE68A',
      islandCliff: '#D97706',
      border: '#0284C7',
      accent: '#FEF08A',
    };
  }
  if (level <= 20) {
    return {
      oceanTop: '#2DD4BF',
      oceanBot: '#0D9488',
      wave: '#99F6E4',
      islandGrass: '#4ADE80',
      islandRim: '#15803D',
      islandSand: '#FEF08A',
      islandCliff: '#B45309',
      border: '#0F766E',
      accent: '#FDE047',
    };
  }
  if (level <= 35) {
    return {
      oceanTop: '#22D3EE',
      oceanBot: '#0284C7',
      wave: '#A5F3FC',
      islandGrass: '#34D399',
      islandRim: '#059669',
      islandSand: '#FFEDD5',
      islandCliff: '#C2410C',
      border: '#0369A1',
      accent: '#E0F2FE',
    };
  }
  return {
    oceanTop: '#818CF8',
    oceanBot: '#4F46E5',
    wave: '#C7D2FE',
    islandGrass: '#A78BFA',
    islandRim: '#6D28D9',
    islandSand: '#FEF3C7',
    islandCliff: '#4338CA',
    border: '#3730A3',
    accent: '#FDE68A',
  };
};

const useNativeAnim = Platform.OS !== 'web';

const FloatingActiveBeacon: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const bob = useRef(new Animated.Value(0)).current;
  const isActive = useScreenActive();
  const reduceMotion = useReduceMotion();
  useEffect(() => {
    if (!isActive || reduceMotion) {
      bob.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: -6, duration: 950, easing: Easing.inOut(Easing.sin), useNativeDriver: useNativeAnim }),
        Animated.timing(bob, { toValue: 0, duration: 950, easing: Easing.inOut(Easing.sin), useNativeDriver: useNativeAnim }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [bob, isActive, reduceMotion]);
  return <Animated.View style={{ alignItems: 'center', transform: [{ translateY: bob }] }}>{children}</Animated.View>;
};

const LevelNodeItem: React.FC<LevelNodeItemProps> = React.memo(({
  lvl,
  index,
  currentLevelUnlocked,
  ageGroup,
  language,
  isMobile,
  progress,
  onLevelPress,
}) => {
  const isUnlocked = lvl.level <= currentLevelUnlocked;
  const isCurrent = lvl.level === currentLevelUnlocked;
  const isCompleted = lvl.level < currentLevelUnlocked;
  const biome = getBiomePalette(lvl.level);

  // Check if level is locked by Class Tier
  const isClassLocked =
    (ageGroup === '2-4' && lvl.level > 20) ||
    (ageGroup === '4-6' && lvl.level > 35);

  // S-Curve sine wave translation for wide archipelago zig-zag across ocean
  const prevCurveOffset =
    index === 0 ? 0 : Math.sin(((index - 1) / 2) * Math.PI) * (isMobile ? 64 : 114);
  const curveOffset = Math.sin((index / 2) * Math.PI) * (isMobile ? 64 : 114);

  const gateConfig = WORLD_GATES_CONFIG[lvl.level];
  const openSide = curveOffset >= 0 ? 'left' : 'right';
  const scenery = AMBIENT_SCENERY_PRESETS[index % AMBIENT_SCENERY_PRESETS.length];

  const levelTitle =
    language === 'gu' ? lvl.titleGu : language === 'hi' ? lvl.titleHi : lvl.titleEn;

  return (
    <View
      style={[
        styles.nodeColumnWrapper,
        styles.mapTrackRow,
        isMobile && styles.mapTrackMobile,
        { backgroundColor: biome.oceanBot },
        index === 0 && styles.mapTrackRowFirst,
        index === 49 && styles.mapTrackRowLast,
      ]}
    >
      {/* Sparkling Ocean Lagoon / Cloud Sea Backdrop with gentle wave crests & clouds */}
      <View style={styles.terrainHillBand} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 400 190" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={`oceanGrad-${lvl.level}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={biome.oceanTop} stopOpacity="1" />
              <Stop offset="100%" stopColor={biome.oceanBot} stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect width="400" height="190" fill={`url(#oceanGrad-${lvl.level})`} />
          {/* Gentle white sea-foam wave ribbons */}
          <Path
            d="M 18 46 Q 55 34 92 46 T 166 46"
            stroke="#FFFFFF"
            strokeWidth={3}
            strokeLinecap="round"
            fill="none"
            opacity={0.32}
          />
          <Path
            d="M 244 134 Q 284 122 324 134 T 388 134"
            stroke="#FFFFFF"
            strokeWidth={3}
            strokeLinecap="round"
            fill="none"
            opacity={0.32}
          />
          <Path
            d={
              index % 2 === 0
                ? 'M 250 38 Q 290 26 330 38'
                : 'M 32 144 Q 72 132 112 144'
            }
            stroke={biome.wave}
            strokeWidth={2.5}
            strokeLinecap="round"
            fill="none"
            opacity={0.5}
          />
          {/* Drifting soft clouds on margins */}
          <Circle cx={index % 2 === 0 ? 36 : 364} cy={28} r={14} fill="#FFFFFF" opacity={0.22} />
          <Circle cx={index % 2 === 0 ? 52 : 348} cy={26} r={10} fill="#FFFFFF" opacity={0.18} />
          {/* Starlight / water glints */}
          <Circle cx={index % 2 === 0 ? 320 : 80} cy={78} r={4} fill={biome.accent} opacity={0.7} />
          <Circle cx={index % 2 === 0 ? 96 : 308} cy={164} r={3.5} fill="#FFFFFF" opacity={0.55} />
        </Svg>
        <View style={[styles.terrainFleckRow, { top: 18 }]}>
          <Text style={styles.terrainFleckEmoji}>✨</Text>
          <Text style={styles.terrainFleckEmoji}>🌊</Text>
        </View>
      </View>

      {/* Festive Bunting Treasure World Gateway Card */}
      {gateConfig && (
        <View
          style={[
            styles.worldGateCard,
            {
              borderColor: gateConfig.border,
              borderBottomColor: gateConfig.borderBottom,
            },
            gateConfig.isClassGate && styles.classGateSpecial,
            shadows.card,
          ]}
        >
          {/* Decorative Festive Pennant Bunting Strip */}
          <View style={[styles.worldGateTopBar, { backgroundColor: gateConfig.bg, borderBottomColor: gateConfig.border }]}>
            <View style={styles.worldBuntingSvgWrap} pointerEvents="none">
              <Svg width="100%" height="12" viewBox="0 0 360 12" preserveAspectRatio="none">
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((idx) => (
                  <Polygon
                    key={idx}
                    points={`${idx * 30},0 ${idx * 30 + 15},11 ${(idx + 1) * 30},0`}
                    fill={['#F43F5E', '#F59E0B', '#10B981', '#3B82F6'][idx % 4]}
                    opacity={0.78}
                  />
                ))}
              </Svg>
            </View>
            <View
              style={[
                styles.worldPillTag,
                {
                  backgroundColor: '#FFFFFF',
                  borderColor: gateConfig.border,
                },
              ]}
            >
              <Text style={[styles.worldPillTagText, { color: gateConfig.borderBottom }]}>
                {language === 'gu'
                  ? `વિશ્વ ${lvl.level <= 5 ? '૧' : lvl.level <= 10 ? '૨' : lvl.level <= 15 ? '૩' : lvl.level <= 20 ? '૪' : lvl.level <= 25 ? '૫' : lvl.level <= 30 ? '૬' : lvl.level <= 35 ? '૭' : lvl.level <= 40 ? '૮' : lvl.level <= 45 ? '૯' : '૧૦'}`
                  : language === 'hi'
                    ? `विश्व ${formatNumberDigits(Math.floor((lvl.level - 1) / 5) + 1, language)}`
                    : `World ${Math.floor((lvl.level - 1) / 5) + 1}`}
              </Text>
            </View>
            <View style={styles.rewardPillTag}>
              <GoldCoinIcon size={15} />
              <Text style={styles.rewardPillTagText}>
                {language === 'gu'
                  ? '+૫૦ સિક્કા'
                  : language === 'hi'
                    ? '+५० सिक्के'
                    : '+50 Coins'}
              </Text>
            </View>
          </View>

          {/* Main Landmark Content Row */}
          <View style={styles.worldGateMainRow}>
            <View
              style={[
                styles.worldGateIcon3DBadge,
                {
                  backgroundColor: gateConfig.bg,
                  borderColor: gateConfig.border,
                  borderBottomColor: gateConfig.borderBottom,
                },
              ]}
            >
              <EmojiArt emoji={gateConfig.emoji} size={46} />
            </View>

            <View style={styles.worldGateTextCol}>
              {gateConfig.isClassGate && (
                <View style={styles.classGateBadgePill}>
                  <Text style={styles.classGateBadgeText}>
                    {language === 'gu'
                      ? gateConfig.classBadgeGu
                      : language === 'hi'
                        ? gateConfig.classBadgeHi
                        : gateConfig.classBadgeEn}
                  </Text>
                </View>
              )}
              <Text style={styles.worldGateTitle}>
                {language === 'gu'
                  ? gateConfig.titleGu
                  : language === 'hi'
                    ? gateConfig.titleHi
                    : gateConfig.titleEn}
              </Text>
              <Text style={styles.worldGateSub}>
                {language === 'gu'
                  ? gateConfig.subGu
                  : language === 'hi'
                    ? gateConfig.subHi
                    : gateConfig.subEn}
              </Text>
            </View>
          </View>

          {/* Bottom Status / Range Strip */}
          <View style={styles.worldGateBottomStrip}>
            <Text style={styles.worldGateLevelRange}>
              {language === 'gu'
                ? `લેવલ ${formatNumberDigits(lvl.level, language)} - ${formatNumberDigits(lvl.level + 4, language)}`
                : language === 'hi'
                  ? `स्तर ${formatNumberDigits(lvl.level, language)} - ${formatNumberDigits(lvl.level + 4, language)}`
                  : `Levels ${lvl.level} - ${lvl.level + 4}`}
            </Text>
            <Text
              style={[
                styles.worldGateStatusBadge,
                currentLevelUnlocked >= lvl.level + 5
                  ? styles.statusCompleted
                  : currentLevelUnlocked >= lvl.level
                    ? styles.statusActive
                    : styles.statusLocked,
              ]}
            >
              {currentLevelUnlocked >= lvl.level + 5
                ? (language === 'gu' ? 'પૂર્ણ થયેલ' : language === 'hi' ? 'पूर्ण' : 'Completed')
                : currentLevelUnlocked >= lvl.level
                  ? (language === 'gu' ? 'ચાલુ સાહસ' : language === 'hi' ? 'सक्रिय' : 'In Progress')
                  : (language === 'gu' ? 'લૉક' : language === 'hi' ? 'लॉक' : 'Locked')}
            </Text>
          </View>
        </View>
      )}

      {/* Companion Reef Mini-Island floating on the ocean flank */}
      {!gateConfig && (
        <View
          style={[
            styles.ambientSceneryWrap,
            openSide === 'left' ? styles.sceneryLeft : styles.sceneryRight,
          ]}
          pointerEvents="none"
        >
          <View style={styles.miniReefBase} pointerEvents="none">
            <Svg width="94" height="42" viewBox="0 0 94 42">
              <Ellipse cx="47" cy="27" rx="44" ry="12" fill="#FFFFFF" opacity={0.35} />
              <Ellipse cx="47" cy="24" rx="36" ry="11" fill={biome.islandSand} />
              <Ellipse cx="47" cy="20" rx="31" ry="9" fill={biome.islandGrass} />
            </Svg>
          </View>
          <View style={[styles.sceneryShadowPatch, { backgroundColor: scenery.bg }]} />
          <View style={styles.sceneryEmojiPrimary}>
            <EmojiArt emoji={scenery.emoji1} size={40} />
          </View>
          <View style={styles.sceneryEmojiSecondary}>
            <EmojiArt emoji={scenery.emoji2} size={26} />
          </View>
        </View>
      )}

      {/* Arched Wooden Rope Bridge & 3D Lantern Stepping Stones spanning the sea */}
      {index > 0 && !gateConfig && (
        <View style={styles.steppingDotsRow}>
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width="100%" height="100%" viewBox="-180 0 360 72">
              {/* Water shadow under wooden bridge */}
              <Path
                d={`M ${prevCurveOffset} -6 Q ${(prevCurveOffset + curveOffset) / 2} 36 ${curveOffset} 78`}
                stroke="#0F172A"
                strokeWidth={28}
                strokeLinecap="round"
                fill="none"
                opacity={0.16}
              />
              {/* Rope rails */}
              <Path
                d={`M ${prevCurveOffset} -6 Q ${(prevCurveOffset + curveOffset) / 2} 36 ${curveOffset} 78`}
                stroke="#78350F"
                strokeWidth={24}
                strokeLinecap="round"
                fill="none"
              />
              {/* Warm timber deck */}
              <Path
                d={`M ${prevCurveOffset} -6 Q ${(prevCurveOffset + curveOffset) / 2} 36 ${curveOffset} 78`}
                stroke="#D97706"
                strokeWidth={18}
                strokeLinecap="round"
                fill="none"
              />
              {/* Wooden plank slats */}
              <Path
                d={`M ${prevCurveOffset} -6 Q ${(prevCurveOffset + curveOffset) / 2} 36 ${curveOffset} 78`}
                stroke="#FDE68A"
                strokeWidth={13}
                strokeDasharray="7 5"
                fill="none"
              />
            </Svg>
          </View>
          {[0, 1, 2].map((d) => {
            const dotOffset =
              prevCurveOffset + (curveOffset - prevCurveOffset) * ((d + 1) / 4);
            return (
              <View
                key={`step-dot-${lvl.level}-${d}`}
                style={[
                  styles.stepDot,
                  isCompleted && styles.stepDotCompleted,
                  isCurrent && !isClassLocked && styles.stepDotCurrent,
                  { transform: [{ translateX: dotOffset }] },
                ]}
              >
                {isCompleted ? (
                  <View style={[styles.stepDotCheck, { marginTop: -1 }]}><Glyph name="check" size={12} color={'#FFFFFF'} strokeWidth={3} /></View>
                ) : (
                  <View style={styles.stepDotCore} />
                )}
              </View>
            );
          })}
        </View>
      )}

      {/* Floating 3D Mini-Island Node */}
      <View style={[styles.nodeContentWrap, { transform: [{ translateX: curveOffset }] }]}>
        {/* Current Player Character Pin with Gentle Floating Bob */}
        {isCurrent && !isClassLocked && (
          <FloatingActiveBeacon>
            <View style={styles.playerAvatarBadge}>
              <View style={styles.playerSpeechBubble}>
                <Text style={styles.playerSpeechText}>
                  {language === 'gu' ? 'તમે અહીં છો!' : language === 'hi' ? 'आप यहाँ हैं!' : 'YOU ARE HERE!'}
                </Text>
                <View style={styles.playerSpeechTail} />
              </View>
              <View style={[styles.playerAvatarPill, shadows.card]}>
                {(() => {
                  const charId = progress.currentAvatar?.character;
                  const playerSrc = is3DAvatar(progress.currentAvatar?.character)
                    ? getAvatarImageSource(charId) || AVATAR_3D_BOY
                    : get3DAvatarSource(charId);
                  return playerSrc ? (
                    <Remote3DImage
                      source={playerSrc}
                      style={styles.playerAvatar3DImage}
                      contentFit="cover"
                      fallback={
                        <Text style={styles.playerAvatarEmoji}>
                          {normalizeAvatarEmoji(charId)}
                        </Text>
                      }
                    />
                  ) : (
                    <Text style={styles.playerAvatarEmoji}>
                      {normalizeAvatarEmoji(charId)}
                    </Text>
                  );
                })()}
                {progress.currentAvatar?.hat && progress.currentAvatar.hat !== '❌' ? (() => {
                  const hatSrc = getAvatarAccessory3DSource(progress.currentAvatar.hat);
                  return hatSrc ? (
                    <View style={styles.playerAvatarHatWrap} pointerEvents="none">
                      <Remote3DImage
                        source={hatSrc}
                        style={{ width: 24, height: 20 }}
                        contentFit="contain"
                        fallback={<Text style={{ fontSize: 15 }}>{progress.currentAvatar.hat}</Text>}
                      />
                    </View>
                  ) : (
                    <Text style={styles.playerAvatarHat}>{progress.currentAvatar.hat}</Text>
                  );
                })() : null}
              </View>
              {progress.childName ? (
                <View style={styles.playerNamePill}>
                  <Text style={styles.playerNameText} numberOfLines={1}>
                    {formatChildName(progress.childName, language)}
                  </Text>
                </View>
              ) : null}
            </View>
          </FloatingActiveBeacon>
        )}

        {/* Special Landmark Banner if landmark level */}
        {lvl.isLandmark && (
          <View style={[styles.landmarkBadge, shadows.soft]}>
            <Text style={styles.landmarkBadgeText}>
              {language === 'gu' ? lvl.landmarkLabelGu : language === 'hi' ? lvl.landmarkLabelHi : lvl.landmarkLabelEn}
            </Text>
          </View>
        )}

        {/* 3D Floating Island Pedestal sitting right beneath the Gem Node */}
        <View style={styles.islandPedestalWrap}>
          <View style={styles.islandPedestalSvg} pointerEvents="none">
            <Svg width="154" height="84" viewBox="0 0 154 84">
              {/* Sparkling ocean foam ring */}
              <Ellipse cx="77" cy="54" rx="72" ry="22" fill="#FFFFFF" opacity={0.34} />
              {/* Tapered rocky cliff base */}
              <Path
                d="M 18 40 Q 28 74 77 78 Q 126 74 136 40 Z"
                fill={biome.islandCliff}
              />
              {/* Sandy beach ledge */}
              <Ellipse cx="77" cy="40" rx="62" ry="20" fill={biome.islandSand} />
              {/* Lush biome grass top */}
              <Ellipse cx="77" cy="34" rx="54" ry="17" fill={biome.islandRim} />
              <Ellipse cx="77" cy="31" rx="50" ry="14" fill={biome.islandGrass} />
            </Svg>
          </View>

          {/* 3D Gem Node Button standing on the island */}
          <TouchableOpacity
            style={[
              styles.nodeButton,
              isCompleted
                ? styles.nodeButtonCompleted
                : isCurrent && !isClassLocked
                  ? styles.nodeButtonCurrent
                  : isClassLocked
                    ? styles.nodeButtonClassLocked
                    : styles.nodeButtonLocked,
              shadows.card,
            ]}
            onPress={() => onLevelPress(lvl)}
            activeOpacity={0.82}
          >
            {/* Glowing Sunburst Aura for Active Island */}
            {isCurrent && !isClassLocked && (
              <View style={styles.nodeCurrentGlowRing} pointerEvents="none" />
            )}
            {/* Glossy Top Specular Shine */}
            <View style={styles.nodeGlossHighlight} pointerEvents="none" />

            {/* 3 Stars on top of completed island */}
            {isCompleted && (
              <View style={styles.completedStarsRow}>
                <Art.StarArt size={14} />
                <View style={{ marginTop: -4 }}><Art.StarArt size={18} /></View>
                <Art.StarArt size={14} />
              </View>
            )}

            {/* Small Lock Corner Badge */}
            {!isUnlocked && !isClassLocked && (
              <View style={styles.nodeLockCornerBadge} pointerEvents="none">
                <Glyph name="lock" size={12} color="#FFFFFF" strokeWidth={2.8} />
              </View>
            )}

            <View style={[styles.nodeIcon, isCurrent && !isClassLocked && styles.nodeIconCurrentDisc]}>
              {isClassLocked ? (
                lvl.level > 35 ? <Art.TrophyArt size={28} /> : <Art.MedalArt size={28} />
              ) : isCompleted ? (
                <View style={styles.completedCheckCircle}>
                  <Glyph name="check" size={20} color="#059669" strokeWidth={3.8} />
                </View>
              ) : (
                <View style={{ opacity: isUnlocked ? 1 : 0.78 }}>
                  <EmojiArt emoji={lvl.icon} size={32} />
                </View>
              )}
            </View>

            <Text style={[styles.nodeNum, (!isUnlocked || isClassLocked) && styles.nodeNumLocked, isCompleted && styles.nodeNumCompleted]}>
              {formatNumberDigits(lvl.level, language)}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Node Subtitle Pill */}
        <View style={[styles.nodeTitlePill, isCurrent && !isClassLocked && styles.nodeTitlePillCurrent, isCompleted && styles.nodeTitlePillCompleted]}>
          <Text style={[styles.nodeTitleText, isCurrent && !isClassLocked && styles.nodeTitleTextCurrent, isCompleted && styles.nodeTitleTextCompleted]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>
            {isClassLocked
              ? (language === 'gu' ? 'વર્ગ અપગ્રેડ કરો' : language === 'hi' ? 'कक्षा अपग्रेड करें' : 'Upgrade Class')
              : levelTitle}
          </Text>
        </View>
      </View>
    </View>
  );
});

export default function AdventureMapScreen() {
  const router = useSafeRouter();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  const { progress, updateProgress, language, speak, stopSpeaking, ageGroup, setAgeGroup, isAuthenticated, isGuest } = useApp();

  const currentLevelUnlocked = progress.adventureLevel || 1;
  const [awardedReward, setAwardedReward] = useState<{ coins: number; stars: number } | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<AdventureLevel | null>(null);
  const [shuffledOptions, setShuffledOptions] = useState<AdventureLevel['question']['options']>([]);
  const [showQuizModal, setShowQuizModal] = useState(false);
  const [quizSuccess, setQuizSuccess] = useState<boolean | null>(null);
  // Upgrade Class Celebration Modal (declared before the guest early-return: hooks must run in the same order every render)
  const [upgradeModalInfo, setUpgradeModalInfo] = useState<{
    targetClass: AgeGroup;
    completedLevel: number;
  } | null>(null);
  const nextTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isMountedRef = useRef(true);
  const quizSessionGenRef = useRef(0);
  // Progressive level rendering: show lightweight skeleton during navigation transition,
  // then render initial batch and expand remaining levels smoothly.
  const [isMapReady, setIsMapReady] = useState(false);
  const initialBatch = Math.min(ADVENTURE_LEVELS.length, Math.max(8, currentLevelUnlocked + 4));
  const [renderedLevelCount, setRenderedLevelCount] = useState<number>(initialBatch);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const raf = requestAnimationFrame(() => {
      timer = setTimeout(() => {
        setIsMapReady(true);
      }, 90);
    });
    return () => {
      cancelAnimationFrame(raf);
      if (timer) clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (isMapReady && renderedLevelCount < ADVENTURE_LEVELS.length) {
      let timer: ReturnType<typeof setTimeout> | null = null;
      const raf = requestAnimationFrame(() => {
        timer = setTimeout(() => {
          setRenderedLevelCount(ADVENTURE_LEVELS.length);
        }, 60);
      });
      return () => {
        cancelAnimationFrame(raf);
        if (timer) clearTimeout(timer);
      };
    }
  }, [isMapReady, renderedLevelCount]);

  const [adventureLevels, setAdventureLevels] = useState<AdventureLevel[]>(ADVENTURE_LEVELS);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      apiService.fetchAdventureLevels().then((fetched) => {
        if (!cancelled && fetched && fetched.length > 0 && fetched.length !== ADVENTURE_LEVELS.length) {
          setAdventureLevels(fetched);
        }
      });
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  const randomizeOptions = (options: AdventureLevel['question']['options']) => {
    const list = [...options];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };

  const stopSpeakingRef = useRef(stopSpeaking);
  stopSpeakingRef.current = stopSpeaking;
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      quizSessionGenRef.current += 1;
      if (nextTimeoutRef.current) {
        clearTimeout(nextTimeoutRef.current);
        nextTimeoutRef.current = null;
      }
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = null;
      }
      audioService.stop();
      stopSpeakingRef.current();
      soundEffects.stopAll();
    };
  }, []);

  // Silence all audio immediately when this screen loses focus or user navigates to another page
  useFocusEffect(
    useCallback(() => {
      return () => {
        quizSessionGenRef.current += 1;
        if (nextTimeoutRef.current) {
          clearTimeout(nextTimeoutRef.current);
          nextTimeoutRef.current = null;
        }
        if (feedbackTimerRef.current) {
          clearTimeout(feedbackTimerRef.current);
          feedbackTimerRef.current = null;
        }
        audioService.stop();
        stopSpeakingRef.current();
        soundEffects.stopAll();
      };
    }, [])
  );

  const levelPressRef = useRef<(lvl: AdventureLevel) => void>(() => {});
  const stableLevelPress = useCallback((lvl: AdventureLevel) => {
    levelPressRef.current(lvl);
  }, []);

  const visibleLevels = React.useMemo(
    () =>
      adventureLevels !== ADVENTURE_LEVELS
        ? adventureLevels.slice(0, renderedLevelCount)
        : ADVENTURE_LEVELS.slice(0, renderedLevelCount),
    [adventureLevels, renderedLevelCount]
  );

  const renderLevelItem = useCallback(
    ({ item, index }: { item: AdventureLevel; index: number }) => (
      <LevelNodeItem
        lvl={item}
        index={index}
        currentLevelUnlocked={currentLevelUnlocked}
        ageGroup={ageGroup}
        language={language}
        isMobile={isMobile}
        progress={progress}
        onLevelPress={stableLevelPress}
      />
    ),
    [currentLevelUnlocked, ageGroup, language, isMobile, progress, stableLevelPress]
  );

  const handleCloseQuizModal = () => {
    quizSessionGenRef.current += 1;
    if (nextTimeoutRef.current) {
      clearTimeout(nextTimeoutRef.current);
      nextTimeoutRef.current = null;
    }
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
    stopSpeaking();
    soundEffects.stopAll();
    setShowQuizModal(false);
    setSelectedLevel(null);
    setShuffledOptions([]);
    setQuizSuccess(null);
  };

  if (!isAuthenticated && !isGuest) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Header
          title={language === 'gu' ? 'સાહસિક નકશો' : language === 'hi' ? 'साहसिक मानचित्र' : 'Adventure Map'}
          showBack={true}
          backHref="/home"
        />
        <View style={styles.authLockContainer}>
          <View style={[styles.authLockCard, shadows.card]}>
            <View style={styles.authLockIconWrap}>
              <Remote3DImage
                source={characterAsset('3d_red_fort')}
                style={{ width: 68, height: 68 }}
                fallback={<Text style={{ fontSize: 44 }}>🏰</Text>}
              />
            </View>
            <Text style={styles.authLockTitle}>
              {language === 'gu'
                ? 'સાહસિક ગેમ માટે લૉગ ઇન જરૂરી છે'
                : language === 'hi'
                  ? 'साहसिक खेल के लिए लॉगिन आवश्यक है'
                  : 'Login Required for Adventure'}
            </Text>
            <Text style={styles.authLockDesc}>
              {language === 'gu'
                ? '૫૦ રોમાંચક લેવલ્સ, સ્ટાર્સ અને મેળવેલ ઇનામો ક્લાઉડ પર સુરક્ષિત સાચવવા માટે કૃપા કરીને વાલી ખાતામાં લૉગ ઇન કરો.'
                : language === 'hi'
                  ? '५० रोमांचक स्तर, सितारे और पुरस्कार सुरक्षित रखने के लिए कृपया लॉगिन करें।'
                  : 'Sign in to save your 50 adventure levels and rewards safely on the cloud.'}
            </Text>
            <TouchableOpacity
              style={styles.authLockLoginBtn}
              onPress={() => {
                soundEffects.playBubblePop();
                router.push('/login');
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.authLockLoginBtnText}>
                {language === 'gu' ? 'લૉગ ઇન કરો' : language === 'hi' ? 'लॉग इन करें' : 'Sign In / Login'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.authLockRegisterBtn}
              onPress={() => {
                soundEffects.playBubblePop();
                router.push('/register');
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.authLockRegisterBtnText}>
                {language === 'gu' ? 'નવું ખાતું બનાવો' : language === 'hi' ? 'नया खाता बनाएं' : 'Create Free Account'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
        <BottomNav activeTab="games" />
      </SafeAreaView>
    );
  }

  const totalLevels = adventureLevels.length; // 50
  const progressPercent = Math.min(100, Math.round(((currentLevelUnlocked - 1) / totalLevels) * 100));

  const getPromptText = (lvl: AdventureLevel) => {
    if (language === 'gu') return lvl.question.promptGu;
    if (language === 'hi') return lvl.question.promptHi;
    return lvl.question.promptEn;
  };

  const getLevelTitle = (lvl: AdventureLevel) => {
    if (language === 'gu') return lvl.titleGu;
    if (language === 'hi') return lvl.titleHi;
    return lvl.titleEn;
  };

  const getOptionText = (opt: AdventureLevel['question']['options'][0]) => {
    if (language === 'gu') return opt.textGu;
    if (language === 'hi') return opt.textHi;
    return opt.textEn;
  };

  const goToNextLevel = (finishedLevel: number) => {
    if (nextTimeoutRef.current) {
      clearTimeout(nextTimeoutRef.current);
      nextTimeoutRef.current = null;
    }

    // 1. Check if finished level triggers Class Upgrade prompt
    if (finishedLevel === 20 && ageGroup === '2-4') {
      handleCloseQuizModal();
      setUpgradeModalInfo({ targetClass: '4-6', completedLevel: 20 });
      return;
    }
    if (finishedLevel === 35 && ageGroup === '4-6') {
      handleCloseQuizModal();
      setUpgradeModalInfo({ targetClass: '6-8', completedLevel: 35 });
      return;
    }

    // 2. Check if all levels completed
    if (finishedLevel >= adventureLevels.length) {
      handleCloseQuizModal();
      soundEffects.playTadaaa();
      if (language === 'gu') {
        speak('અદ્ભુત! તમે સાહસિક મેપના તમામ ૫૦ લેવલ જીતી લીધા છે!', 'gu');
      } else if (language === 'hi') {
        speak('अद्भुत! आपने साहसिक मानचित्र के सभी ५० स्तर जीत लिए हैं!', 'hi');
      } else {
        speak('Incredible! You have conquered all 50 adventure levels!', 'en');
      }
      return;
    }

    // 3. Automatically advance to the next level
    const nextLvl = adventureLevels.find((l) => l.level === finishedLevel + 1);
    if (nextLvl) {
      quizSessionGenRef.current += 1;
      const gen = quizSessionGenRef.current;
      setSelectedLevel(nextLvl);
      setShuffledOptions(randomizeOptions(nextLvl.question.options));
      setQuizSuccess(null);
      const prompt = getPromptText(nextLvl);
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = setTimeout(() => {
        if (!isMountedRef.current || gen !== quizSessionGenRef.current) return;
        speak(prompt, language);
      }, 250);
    } else {
      handleCloseQuizModal();
    }
  };

  // Plain function (not useCallback): it is declared after the guest early-return, and hooks there
  // would change the hook order between renders ("Rendered more hooks" crash). Callers use inline
  // arrows, so memoization gave no benefit anyway.
  const handleLevelPress = (lvl: AdventureLevel) => {
    soundEffects.playBubblePop();

    // 1. Check Class Boundary Restrictions:
    // Class 1 (2-4 yrs): Levels 1 to 20
    if (ageGroup === '2-4' && lvl.level > 20) {
      setUpgradeModalInfo({ targetClass: '4-6', completedLevel: 20 });
      if (language === 'gu') {
        speak('આ લેવલ ૨૧ થી ૩૫ વર્ગ ૧-૨ માટે છે! આગળ રમવા માટે વર્ગ ૧-૨ માં અપગ્રેડ કરો!', 'gu');
      } else if (language === 'hi') {
        speak('यह स्तर २१ से ३५ कक्षा १-२ के लिए है! आगे खेलने के लिए कक्षा १-२ में अपग्रेड करें!', 'hi');
      } else {
        speak('Levels 21 to 35 are for Class 1-2! Upgrade your class to unlock!', 'en');
      }
      return;
    }

    // Class 2 (4-6 yrs): Levels 21 to 35
    if (ageGroup === '4-6' && lvl.level > 35) {
      setUpgradeModalInfo({ targetClass: '6-8', completedLevel: 35 });
      if (language === 'gu') {
        speak('આ લેવલ ૩૬ થી ૫૦ વર્ગ ૩-૫ માટે છે! આગળ રમવા માટે વર્ગ ૩-૫ માં અપગ્રેડ કરો!', 'gu');
      } else if (language === 'hi') {
        speak('यह स्तर ३६ से ५० कक्षा ३-५ के लिए है! आगे खेलने के लिए कक्षा ३-५ में अपग्रेड करें!', 'hi');
      } else {
        speak('Levels 36 to 50 are for Class 3-5! Upgrade your class to unlock!', 'en');
      }
      return;
    }

    // 2. Check sequential progression lock:
    if (lvl.level > currentLevelUnlocked) {
      if (language === 'gu') {
        speak('આ લેવલ હજી લોક છે! આગળ વધવા પહેલાંનું લેવલ પૂર્ણ કરો!', 'gu');
      } else if (language === 'hi') {
        speak('यह स्तर अभी लॉक है! आगे बढ़ने के लिए पिछला स्तर पूरा करें!', 'hi');
      } else {
        speak('This level is locked! Complete earlier levels to unlock!', 'en');
      }
      return;
    }

    setSelectedLevel(lvl);
    setShuffledOptions(randomizeOptions(lvl.question.options));
    setQuizSuccess(null);
    setShowQuizModal(true);

    const prompt = getPromptText(lvl);
    speak(prompt, language);
  };

  const handleAnswer = async (isCorrect: boolean) => {
    if (quizSuccess !== null) return;
    const gen = quizSessionGenRef.current;

    if (isCorrect) {
      soundEffects.playTadaaa();
      setQuizSuccess(true);

      const finishedLevel = selectedLevel?.level || 0;
      const isFirstClear = finishedLevel >= currentLevelUnlocked;
      const bonusCoins = !isFirstClear
        ? REPLAY_REWARD.coins
        : selectedLevel?.isLandmark
        ? (selectedLevel.level === 50 ? 500 : 100)
        : 20;
      const bonusStars = isFirstClear ? 3 : REPLAY_REWARD.stars;
      setAwardedReward({ coins: bonusCoins, stars: bonusStars });

      // Gentle 180ms delay allows the sparkling chime to start cleanly without drowning out speech
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = setTimeout(() => {
        if (!isMountedRef.current || gen !== quizSessionGenRef.current) return;
        if (language === 'gu') {
          speak('શાબાશ! સાચો જવાબ!', 'gu');
        } else if (language === 'hi') {
          speak('शाबाश! सही जवाब!', 'hi');
        } else {
          speak('Awesome! Correct answer!', 'en');
        }
      }, 180);

      const { progress: latestProg } = await storageService.mutateProgress((cur) => ({
        patch: {
          adventureLevel: Math.max(cur.adventureLevel || 1, finishedLevel + 1),
          stars: (cur.stars || 0) + bonusStars,
          coins: (cur.coins || 0) + bonusCoins,
        },
        result: null,
      }));
      await updateProgress({
        adventureLevel: latestProg.adventureLevel,
        stars: latestProg.stars,
        coins: latestProg.coins,
      });

      // Automatically advance to the next level after 3.5 seconds so speech is never cut off!
      if (nextTimeoutRef.current) clearTimeout(nextTimeoutRef.current);
      nextTimeoutRef.current = setTimeout(() => {
        if (!isMountedRef.current || gen !== quizSessionGenRef.current) return;
        goToNextLevel(finishedLevel);
      }, 3500);
    } else {
      soundEffects.playWrongSound();
      setQuizSuccess(false);

      if (language === 'gu') {
        speak('ફરીથી પ્રયત્ન કરો!', 'gu');
      } else if (language === 'hi') {
        speak('फिर से कोशिश करें!', 'hi');
      } else {
        speak('Try again!', 'en');
      }

      // Re-enable options after full speech completes (3.2 seconds) so voice is never cut off
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = setTimeout(() => {
        if (!isMountedRef.current || gen !== quizSessionGenRef.current) return;
        setQuizSuccess(null);
      }, 3200);
    }
  };

  const handleUpgradeClass = (targetClass: AgeGroup) => {
    soundEffects.playTadaaa();
    setAgeGroup(targetClass);
    setUpgradeModalInfo(null);

    if (language === 'gu') {
      speak(
        targetClass === '4-6'
          ? 'અભિનંદન! તમે વર્ગ ૧-૨ માં અપગ્રેડ થયા છો! લેવલ ૨૧ થી ૩૫ અનલૉક થયા!'
          : 'અભિનંદન! તમે વર્ગ ૩-૫ માં અપગ્રેડ થયા છો! એડવાન્સ લેવલ ૩૬ થી ૫૦ અનલૉક થયા!',
        'gu'
      );
    } else if (language === 'hi') {
      speak(
        targetClass === '4-6'
          ? 'बधाई! आप कक्षा १-२ में अपग्रेड हुए! स्तर २१ से ३५ अनलॉक हुए!'
          : 'बधाई! आप कक्षा ३-५ में अपग्रेड हुए! उन्नत स्तर ३६ से ५० अनलॉक हुए!',
        'hi'
      );
    } else {
      speak(
        targetClass === '4-6'
          ? 'Congratulations! Upgraded to Class 1-2! Levels 21 to 35 unlocked!'
          : 'Congratulations! Upgraded to Class 3-5! Levels 36 to 50 unlocked!',
        'en'
      );
    }
  };

  const headerTitle =
    language === 'gu'
      ? 'સાહસિક મેપ'
      : language === 'hi'
        ? 'साहसिक नक्शा'
        : 'Adventure Map';

  const activeClassLabel =
    ageGroup === '2-4'
      ? language === 'gu'
        ? 'પ્રી-સ્કૂલ (લેવલ ૧ - ૨૦)'
        : language === 'hi'
          ? 'प्री-स्कूल (स्तर १ - २०)'
          : 'Pre-School (Levels 1 - 20)'
      : ageGroup === '4-6'
        ? language === 'gu'
          ? 'વર્ગ ૧ - ૨ (લેવલ ૨૧ - ૩૫)'
          : language === 'hi'
            ? 'कक्षा १ - २ (स्तर २१ - ३५)'
            : 'Class 1 - 2 (Levels 21 - 35)'
        : language === 'gu'
          ? 'વર્ગ ૩ - ૫ (લેવલ ૩૬ - ૫૦)'
          : language === 'hi'
            ? 'कक्षा ३ - ५ (स्तर ३६ - ५०)'
            : 'Class 3 - 5 (Levels 36 - 50)';

  levelPressRef.current = handleLevelPress;

  const listHeader = (
    <View style={styles.listHeaderWrap}>
        {/* 1. 3D CARTOON HERO BANNER */}
        <View style={styles.heroPosterCard}>
          <Image
            source={resolveOfflineMediaSource(FANTASY_ADVENTURE_HEADER)}
            style={styles.heroPosterImage}
            contentFit="cover"
          />
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width="100%" height="100%" preserveAspectRatio="none">
              <Defs>
                <LinearGradient id="advHeroGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor="#2D93D6" stopOpacity="0" />
                  <Stop offset="45%" stopColor="#2D93D6" stopOpacity="0.25" />
                  <Stop offset="100%" stopColor="#1F6FA8" stopOpacity="0.78" />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#advHeroGrad)" />
            </Svg>
          </View>
          <View style={styles.heroPosterOverlay}>
            <View style={styles.heroBadgeRow}>
              <View style={styles.heroBadgePill}>
                <Text style={styles.heroBadgePillText}>
                  {language === 'gu' ? '૫૦ સાહસિક લેવલ' : language === 'hi' ? '५० साहसिक स्तर' : '50 Epic Island Levels'}
                </Text>
              </View>
              <View style={styles.worldPill}>
                <Text style={styles.worldPillText}>
                  {activeClassLabel}
                </Text>
              </View>
            </View>

            <Text style={styles.heroTitle}>
              {language === 'gu' ? 'સાહસિક સફર મેપ' : language === 'hi' ? 'साहसिक सफर नक्शा' : 'Learning Adventure Map'}
            </Text>
            <Text style={styles.heroSub}>
              {language === 'gu'
                ? (ageGroup === '2-4'
                  ? 'પ્રી-સ્કૂલ: ૧ થી ૨૦ લેવલ જીતી વર્ગ ૧-૨ અનલૉક કરો!'
                  : ageGroup === '4-6'
                    ? 'વર્ગ ૧-૨: ૨૧ થી ૩૫ લેવલ જીતી વર્ગ ૩-૫ અનલૉક કરો!'
                    : 'વર્ગ ૩-૫: ૩૬ થી ૫૦ લેવલ જીતી સુવર્ણ મુગટ મેળવો!')
                : language === 'hi'
                  ? (ageGroup === '2-4'
                    ? 'प्री-स्कूल: १ से २० स्तर जीतकर कक्षा १-२ अनलॉक करें!'
                    : ageGroup === '4-6'
                      ? 'कक्षा १-२: २१ से ३५ स्तर जीतकर कक्षा ३-५ अनलॉक करें!'
                      : 'कक्षा ३-५: ३६ से ५० स्तर जीतकर स्वर्ण मुकुट पाएं!')
                  : (ageGroup === '2-4'
                    ? 'Pre-School: Beat levels 1 to 20 to unlock Class 1-2!'
                    : ageGroup === '4-6'
                      ? 'Class 1-2: Beat levels 21 to 35 to unlock Class 3-5!'
                      : 'Class 3-5: Conquer levels 36 to 50 for the Royal Crown!')}
            </Text>

            <View style={styles.heroActionRow}>
              {currentLevelUnlocked <= totalLevels && (
                <ClayButton
                  tone="mint"
                  size="sm"
                  icon={<Glyph name="play" size={18} color={kidTones.mint.onFill} />}
                  title={
                    language === 'gu'
                      ? `લેવલ ${formatNumberDigits(currentLevelUnlocked, language)} રમો`
                      : language === 'hi'
                        ? `लेवल ${formatNumberDigits(currentLevelUnlocked, language)} खेलें`
                        : `Play Level ${currentLevelUnlocked}`
                  }
                  onPress={() => {
                    const targetLvl =
                      adventureLevels.find((l) => l.level === currentLevelUnlocked) ||
                      adventureLevels[0];
                    handleLevelPress(targetLvl);
                  }}
                  style={styles.heroActionBtn}
                />
              )}
              <ClayButton
                tone="sky"
                size="sm"
                icon={<Glyph name="star" size={18} color={kidTones.sky.onFill} />}
                title={language === 'gu' ? 'ચેલેન્જ ટેસ્ટ' : language === 'hi' ? 'चुनौती टेस्ट' : 'Challenge Quiz'}
                onPress={() => {
                  soundEffects.playBubblePop();
                  router.push('/challenge');
                }}
                style={styles.heroActionBtn}
              />
            </View>
          </View>
        </View>

        {/* 2. 3D CANDY HUD STATUS BAR */}
        <View style={[styles.hudContainer, shadows.card]}>
          <View style={styles.hudTopRow}>
            {/* Level Badge */}
            <View style={[styles.hudCard, { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF', borderBottomColor: '#5CC6FF' }]}>
              <Art.FlagArt size={28} />
              <View>
                <Text style={styles.hudLabel}>{language === 'gu' ? 'લેવલ' : language === 'hi' ? 'लेवल' : 'Level'}</Text>
                <Text style={[styles.hudVal, { color: '#0B4A75' }]}>
                  {formatNumberDigits(currentLevelUnlocked, language)} <Text style={styles.hudMaxVal}>/{formatNumberDigits(totalLevels, language)}</Text>
                </Text>
              </View>
            </View>

            {/* Coins Badge */}
            <View style={[styles.hudCard, { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF', borderBottomColor: '#FFCF45' }]}>
              <GoldCoinIcon size={28} />
              <View>
                <Text style={styles.hudLabel}>{language === 'gu' ? 'સિક્કા' : language === 'hi' ? 'सिक्के' : 'Coins'}</Text>
                <Text style={[styles.hudVal, { color: '#6B3B00' }]}>
                  {formatNumberDigits(progress.coins || 0, language)}
                </Text>
              </View>
            </View>

            {/* Stars Badge */}
            <View style={[styles.hudCard, { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF', borderBottomColor: '#FFB547' }]}>
              <Art.StarArt size={29} />
              <View>
                <Text style={styles.hudLabel}>{language === 'gu' ? 'સ્ટાર્સ' : language === 'hi' ? 'सितारे' : 'Stars'}</Text>
                <Text style={[styles.hudVal, { color: '#6B3300' }]}>
                  {formatNumberDigits(progress.stars || 0, language)}
                </Text>
              </View>
            </View>
          </View>

          {/* Rainbow Progress Bar */}
          <View style={styles.progressBarSection}>
            <View style={styles.progressLabelRow}>
              <Text style={styles.progressTitle}>
                {language === 'gu' ? 'ટાપુ પર પ્રગતિ' : language === 'hi' ? 'द्वीप पर प्रगति' : 'Island Quest Progress'}
              </Text>
              <View style={styles.progressPercentPill}>
                <Text style={styles.progressPercentText}>
                  {formatNumberDigits(progressPercent, language || 'gu')}%
                </Text>
              </View>
            </View>
            <View style={styles.progressBarTrack}>
              <View
                style={[
                  styles.progressBarFill,
                  {
                    width: progressPercent > 0 ? `${Math.min(100, progressPercent)}%` : '0%',
                    opacity: progressPercent > 0 ? 1 : 0,
                  },
                ]}
              />
              {[25, 50, 75].map((tick) => (
                <View key={tick} style={[styles.progressTickDot, { left: `${tick}%` }]} pointerEvents="none" />
              ))}
              <View style={{ position: 'absolute', right: -6 }}><Art.StarArt size={22} /></View>
            </View>
          </View>
        </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="adventureBgGrad" />
      <Header title={headerTitle} showBack={true} backHref="/home" />

      {!isMapReady ? (
        <AdventureMapSkeleton />
      ) : (
        <FlatList
          style={{ flex: 1, width: '100%' }}
          data={visibleLevels}
          keyExtractor={(lvl) => `level-node-${lvl.level}`}
          renderItem={renderLevelItem}
          ListHeaderComponent={listHeader}
          ListHeaderComponentStyle={{ width: '100%', alignItems: 'center' }}
          ListFooterComponent={<View style={{ height: 90 }} />}
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={5}
          removeClippedSubviews={Platform.OS !== 'web'}
        />
      )}

      {/* 4. CARTOON LEVEL CHALLENGE MODAL */}
      <Modal visible={showQuizModal} transparent animationType="fade" onRequestClose={handleCloseQuizModal}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, shadows.card]}>
            {selectedLevel && (
              <>
                {/* Gold Ribbon Header */}
                <View style={styles.modalRibbonHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                    <Text style={styles.modalRibbonText}>
                      {language === 'gu' ? 'લેવલ' : language === 'hi' ? 'लेवल' : 'LEVEL'} {formatNumberDigits(selectedLevel.level, language)} {language === 'gu' ? 'ચેલેન્જ' : language === 'hi' ? 'चुनौती' : 'QUEST'}
                    </Text>
                    <Glyph name="star" size={18} color="#F59E0B" />
                  </View>
                </View>

                {/* Prompt Card with Audio Replay */}
                <View style={styles.modalPromptCard}>
                  <Text style={styles.modalPromptText}>{getPromptText(selectedLevel)}</Text>
                  <TouchableOpacity hitSlop={{ top: 7, bottom: 7, left: 7, right: 7 }}
                    style={styles.speakerBtn}
                    disabled={quizSuccess !== null}
                    onPress={() => speak(getPromptText(selectedLevel), language)}
                    activeOpacity={0.8}
                  >
                    <Art.MegaphoneArt size={23} />
                  </TouchableOpacity>
                </View>

                {/* 3 Bouncy 3D Option Cards */}
                <View style={styles.optionsCol}>
                  {(shuffledOptions.length > 0 ? shuffledOptions : selectedLevel.question.options).map((opt, oIdx) => {
                    const isCorrectAnswer = opt.isCorrect;
                    const letterBadge = oIdx === 0 ? 'A' : oIdx === 1 ? 'B' : 'C';

                    return (
                      <TouchableOpacity
                        key={`opt-${oIdx}`}
                        disabled={quizSuccess !== null}
                        style={[
                          styles.optBtn,
                          quizSuccess === true && isCorrectAnswer && styles.optBtnCorrect,
                          quizSuccess === false && styles.optBtnErrorShake,
                        ]}
                        onPress={() => handleAnswer(opt.isCorrect)}
                        activeOpacity={0.82}
                      >
                        <View style={styles.optLetterBadge}>
                          <Text style={styles.optLetterText}>{letterBadge}</Text>
                        </View>
                        <Text style={styles.optBtnText}>{getOptionText(opt)}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Success Feedback Card */}
                {quizSuccess === true && (
                  <View style={styles.feedbackSuccessCard}>
                    <Text style={styles.feedbackSuccessTitle}>
                      {language === 'gu' ? 'ખૂબ સરસ! સાચો જવાબ!' : language === 'hi' ? 'बहुत बढ़िया! सही उत्तर!' : 'Awesome! Correct Answer!'}
                    </Text>
                    <CoinLabel align="center" size={20} textStyle={styles.feedbackSuccessCoins}>
                      +{formatNumberDigits(awardedReward?.coins ?? 0, language)} {language === 'gu' ? 'સિક્કા' : language === 'hi' ? 'सिक्के' : 'Coins'} & +{formatNumberDigits(awardedReward?.stars ?? 0, language)} ⭐
                    </CoinLabel>
                    <TouchableOpacity
                      style={styles.nextLevelBtn}
                      onPress={() => goToNextLevel(selectedLevel.level)}
                      activeOpacity={0.8}
                    >
                      <View style={styles.nextLevelBtnRow}>
                        <Text style={styles.nextLevelBtnText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
                          {language === 'gu' ? 'આગળનું લેવલ' : language === 'hi' ? 'अगला स्तर' : 'Next Level'}
                        </Text>
                        <Glyph name="next" size={18} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Error Feedback Card */}
                {quizSuccess === false && (
                  <View style={styles.feedbackErrorCard}>
                    <Text style={styles.feedbackErrorTitle}>
                      {language === 'gu' ? 'ખોટો જવાબ, ફરીથી કોશિશ કરો!' : language === 'hi' ? 'गलत उत्तर, पुनः प्रयास करें!' : 'Incorrect answer! Try again!'}
                    </Text>
                  </View>
                )}

                {/* Close Button */}
                <TouchableOpacity
                  style={styles.closeBtn}
                  onPress={handleCloseQuizModal}
                  activeOpacity={0.8}
                >
                  <Text style={styles.closeBtnText}>
                    {language === 'gu' ? 'પાછા જાઓ' : language === 'hi' ? 'वापस जाएं' : 'Back to Map'}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* 5. CLASS UPGRADE CELEBRATION MODAL */}
      <Modal visible={!!upgradeModalInfo} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.upgradeModalBox, shadows.card]}>
            <View style={styles.upgradeIconCircle}>
              {upgradeModalInfo?.targetClass === '4-6' ? (
                <Art.MedalArt size={54} />
              ) : (
                <Art.TrophyArt size={54} />
              )}
            </View>

            <Text style={styles.upgradeModalTitle}>
              {upgradeModalInfo?.targetClass === '4-6'
                ? (language === 'gu' ? 'વર્ગ ૧ - ૨ માં અપગ્રેડ કરો!' : language === 'hi' ? 'कक्षा १ - २ में अपग्रेड करें!' : 'Upgrade to Class 1-2!')
                : (language === 'gu' ? 'વર્ગ ૩ - ૫ માં અપગ્રેડ કરો!' : language === 'hi' ? 'कक्षा ३ - ५ में अपग्रेड करें!' : 'Upgrade to Class 3-5!')}
            </Text>

            <Text style={styles.upgradeModalDesc}>
              {upgradeModalInfo?.targetClass === '4-6'
                ? (language === 'gu'
                  ? `અભિનંદન! તમે પ્રી-સ્કૂલના તમામ ૨૦ લેવલ પાર કર્યા છે! 🎉 આગળના ૨૧ થી ૩૫ લેવલ રમવા માટે તમારો વર્ગ ૧-૨ (૪-૬ વર્ષ) માં અપગ્રેડ કરો!`
                  : language === 'hi'
                    ? `बधाई! आपने प्री-स्कूल के सभी २० स्तर पूरे कर लिए हैं! 🎉 आगे के २१ से ३५ स्तर खेलने के लिए कक्षा १-२ (४-६ वर्ष) में अपग्रेड करें!`
                    : `Congratulations! You completed all 20 Pre-School levels! 🎉 Upgrade to Class 1-2 (4-6 yrs) to unlock levels 21 to 35!`)
                : (language === 'gu'
                  ? `શાબાશ! તમે વર્ગ ૧-૨ ના તમામ ૩૫ લેવલ પૂર્ણ કર્યા છે! 🌟 હવે ગુણાકાર, ભાગાકાર અને એડવાન્સ લેવલ ૩૬ થી ૫૦ રમવા માટે વર્ગ ૩-૫ (૬-૮ વર્ષ) માં અપગ્રેડ કરો!`
                  : language === 'hi'
                    ? `शाबाश! आपने कक्षा १-२ के सभी ३५ स्तर पूरे कर लिए हैं! 🌟 अब गुणा, भाग और उन्नत स्तर ३६ से ५० के लिए कक्षा ३-५ (६-८ वर्ष) में अपग्रेड करें!`
                    : `Awesome! You completed all 35 levels of Class 1-2! 🌟 Unlock multiplication, division and levels 36 to 50 by upgrading to Class 3-5 (6-8 yrs)!`)}
            </Text>

            <View style={styles.upgradeBenefitsCard}>
              <Text style={styles.upgradeBenefitsTitle}>
                {language === 'gu' ? 'તમને શું નવું મળશે:' : language === 'hi' ? 'आपको क्या नया मिलेगा:' : 'What You Unlock:'}
              </Text>
              {upgradeModalInfo?.targetClass === '4-6' ? (
                <>
                  <View style={styles.upgradeBenefitRow}><Glyph name="sparkle" size={15} color="#D97706" /><Text style={styles.upgradeBenefitItem}>{language === 'gu' ? 'નવા ૧૫ લેવલ (લેવલ ૨૧ થી ૩૫)' : language === 'hi' ? 'नए १५ स्तर (लेवल २१ से ३५)' : 'New 15 levels (Levels 21 to 35)'}</Text></View>
                  <View style={styles.upgradeBenefitRow}><Glyph name="book" size={15} color="#4F46E5" /><Text style={styles.upgradeBenefitItem}>{language === 'gu' ? 'શબ્દ રચના, સ્પેલિંગ અને બારાખડી' : language === 'hi' ? 'शब्द निर्माण और बारहखड़ी' : 'Word builder & barakhadi'}</Text></View>
                  <View style={styles.upgradeBenefitRow}><Glyph name="check" size={15} color="#059669" strokeWidth={3.5} /><Text style={styles.upgradeBenefitItem}>{language === 'gu' ? 'સરવાળા, બાદબાકી અને ૧ થી ૫ ના ઘડિયા' : language === 'hi' ? 'जोड़, घटाव और १ से ५ के पहाड़े' : 'Addition, subtraction & tables 1-5'}</Text></View>
                </>
              ) : (
                <>
                  <View style={styles.upgradeBenefitRow}><Glyph name="sparkle" size={15} color="#D97706" /><Text style={styles.upgradeBenefitItem}>{language === 'gu' ? 'નવા ૧૫ એડવાન્સ લેવલ (લેવલ ૩૬ થી ૫૦)' : language === 'hi' ? 'नए १५ उन्नत स्तर (लेवल ३६ से ५०)' : 'New 15 levels (Levels 36 to 50)'}</Text></View>
                  <View style={styles.upgradeBenefitRow}><Glyph name="target" size={15} color="#DC2626" /><Text style={styles.upgradeBenefitItem}>{language === 'gu' ? 'ગુણાકાર, ભાગાકાર અને ૬ થી ૧૦ ના ઘડિયા' : language === 'hi' ? 'गुणा, भाग और ६ से १० के पहाड़े' : 'Multiplication, division & tables 6-10'}</Text></View>
                  <View style={styles.upgradeBenefitRow}><Glyph name="star" size={15} color="#F59E0B" /><Text style={styles.upgradeBenefitItem}>{language === 'gu' ? 'વિજ્ઞાન, ભૂગોળ અને ગ્રાન્ડ શાહી મુગટ ૫૦' : language === 'hi' ? 'विज्ञान, भूगोल और स्वर्ण शाही मुकुट ५०' : 'Science, geography & Royal Crown 50'}</Text></View>
                </>
              )}
            </View>

            <TouchableOpacity
              style={[styles.upgradeConfirmBtn, shadows.card]}
              onPress={() => upgradeModalInfo && handleUpgradeClass(upgradeModalInfo.targetClass)}
              activeOpacity={0.85}
            >
              <Text style={styles.upgradeConfirmBtnText}>
                {upgradeModalInfo?.targetClass === '4-6'
                  ? (language === 'gu' ? 'વર્ગ ૧ - ૨ માં અપગ્રેડ કરો' : language === 'hi' ? 'कक्षा १ - २ में अपग्रेड करें' : 'Upgrade to Class 1-2')
                  : (language === 'gu' ? 'વર્ગ ૩ - ૫ માં અપગ્રેડ કરો' : language === 'hi' ? 'कक्षा ३ - ५ में अपग्रेड करें' : 'Upgrade to Class 3-5')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.upgradeLaterBtn}
              onPress={() => {
                stopSpeaking();
                soundEffects.stopAll();
                setUpgradeModalInfo(null);
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.upgradeLaterBtnText}>
                {language === 'gu' ? 'હમણાં નહીં (પછી કરીશ)' : language === 'hi' ? 'अभी नहीं (बाद में)' : 'Maybe Later'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <BottomNav activeTab="challenges" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: 110,
  },
  listHeaderWrap: {
    width: '100%',
    maxWidth: 880,
    alignSelf: 'center',
  },
  mapTrackRow: {
    width: '100%',
    maxWidth: 880,
    alignSelf: 'center',
    paddingVertical: 14,
    overflow: 'hidden',
    position: 'relative',
    borderLeftWidth: 3,
    borderRightWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.55)',
  },
  mapTrackRowFirst: {
    paddingTop: 26,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    borderTopWidth: 3,
  },
  mapTrackRowLast: {
    paddingBottom: 34,
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 34,
    borderBottomWidth: 6,
    borderBottomColor: '#1F6FA8',
  },

  /* 1. HERO POSTER BANNER */
  heroPosterCard: {
    width: '100%',
    maxWidth: 880,
    height: 252,
    overflow: 'hidden',
    marginBottom: spacing.md,
    position: 'relative',
    borderRadius: 30,
    backgroundColor: '#5CC6FF',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    borderBottomWidth: 9,
    borderBottomColor: '#2D93D6',
    shadowColor: '#32235A',
    shadowOffset: { width: 3, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 6,
  },
  heroPosterImage: {
    width: '100%',
    height: '100%',
  },
  heroPosterOverlay: {
    ...StyleSheet.absoluteFill,
    padding: 16,
    justifyContent: 'space-between',
  },
  heroBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroBadgePill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderColor: '#FACC15',
    backgroundColor: '#FFD84A',
    borderWidth: 0,
    borderTopWidth: 2,
    borderTopColor: '#FFE88A',
    borderBottomWidth: 3,
    borderBottomColor: '#D9A000',
    borderRadius: radii.full,
  },
  heroBadgePillText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#6B3300',
  },
  worldPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.full,
    borderBottomWidth: 3,
    borderBottomColor: '#E6DCF2',
  },
  worldPillText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#2B2757',
  },
  heroTitle: {
    textShadowColor: '#1F6FA8',
    textShadowOffset: { width: 0, height: 2.5 },
    textShadowRadius: 1,
    marginTop: 4,
    fontSize: 26,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  heroSub: {
    textShadowColor: '#1F6FA8',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 1,
    marginBottom: 4,
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 4,
  },
  heroActionBtn: {
    flexGrow: 1,
    minWidth: 150,
  },

  /* 2. 3D CANDY HUD */
  hudContainer: {
    width: '100%',
    maxWidth: 880,
    padding: 16,
    marginBottom: spacing.lg,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    borderWidth: 2,
    borderBottomWidth: 8,
    borderColor: '#FFFFFF',
    borderBottomColor: '#E6DCF2',
  },
  hudTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  hudCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 22,
    borderWidth: 2,
    borderBottomWidth: 6,
  },
  hudIcon: {
    fontSize: 22,
  },
  hudLabel: {
    textTransform: 'uppercase',
    fontSize: 13,
    fontWeight: '800',
    color: '#5F5A8E',
  },
  hudVal: {
    fontSize: 18,
    fontWeight: '900',
  },
  hudMaxVal: {
    fontSize: 14,
    fontWeight: '800',
    color: '#5F5A8E',
  },
  progressBarSection: {
    padding: 12,
    backgroundColor: '#E3F7DE',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 5,
    borderBottomColor: '#A5E496',
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#1F5A14',
  },
  progressPercentPill: {
    borderColor: '#8ED7FF',
    paddingHorizontal: 10,
    paddingVertical: 2,
    backgroundColor: '#5CC6FF',
    borderWidth: 0,
    borderTopWidth: 2,
    borderTopColor: '#8ED7FF',
    borderBottomWidth: 3,
    borderBottomColor: '#2D93D6',
    borderRadius: radii.full,
  },
  progressPercentText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0B4A75',
  },
  progressBarTrack: {
    height: 16,
    position: 'relative',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#7FD86C',
    borderRadius: 10,
    borderBottomWidth: 3,
    borderBottomColor: '#46A835',
  },
  progressTickDot: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    marginLeft: -3,
  },
  progressMarkerEmoji: {
    position: 'absolute',
    right: -4,
    fontSize: 15,
  },

  /* 3. WINDING MAP TRACK WITH AMBIENT SCENERY */
  mapTrack: {
    width: '100%',
    maxWidth: 780,
    alignItems: 'center',
    paddingVertical: 24,
    overflow: 'hidden',
    position: 'relative',
    borderRadius: 36,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    borderBottomWidth: 8,
    borderBottomColor: '#2F7F22',
    backgroundColor: '#5BBF48',
  },
  mapTrackMobile: {
    borderRadius: 0,
    borderWidth: 0,
    borderBottomWidth: 0,
  },
  mapBackgroundLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
    backgroundColor: '#5BBF48',
  },
  terrainHillBand: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  terrainFleckRow: {
    position: 'absolute',
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
  },
  terrainFleckEmoji: {
    fontSize: 15,
    opacity: 0.22,
  },
  mapBgWashOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  nodeColumnWrapper: {
    width: '100%',
    alignItems: 'center',
    zIndex: 2,
    paddingHorizontal: 12,
  },

  /* 3D World Gate Landmark Cards */
  worldGateCard: {
    width: '94%',
    maxWidth: 680,
    overflow: 'hidden',
    marginTop: 14,
    marginBottom: 38,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    borderWidth: 2.5,
    borderBottomWidth: 8,
  },
  classGateSpecial: {
    borderWidth: 3,
    borderBottomWidth: 7,
  },
  classGateBadgePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    alignSelf: 'flex-start',
    marginBottom: 4,
    borderColor: '#8ED7FF',
    backgroundColor: '#5CC6FF',
    borderWidth: 0,
    borderTopWidth: 2,
    borderTopColor: '#8ED7FF',
    borderBottomWidth: 3,
    borderBottomColor: '#2D93D6',
    borderRadius: radii.full,
  },
  classGateBadgeText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0B4A75',
  },
  worldGateTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 18,
    paddingBottom: 10,
    borderBottomWidth: 1.5,
    position: 'relative',
  },
  worldBuntingSvgWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 12,
    overflow: 'hidden',
  },
  worldPillTag: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radii.full,
    borderWidth: 1.5,
  },
  worldPillTagText: {
    fontSize: 14,
    fontWeight: '800',
  },
  rewardPillTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderColor: '#FACC15',
    backgroundColor: '#FFD84A',
    borderWidth: 0,
    borderTopWidth: 2,
    borderTopColor: '#FFE88A',
    borderBottomWidth: 3,
    borderBottomColor: '#D9A000',
    borderRadius: radii.full,
  },
  rewardPillTagText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#6B3300',
  },
  worldGateMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  worldGateIcon3DBadge: {
    width: 64,
    height: 64,
    borderRadius: 20,
    borderWidth: 2.5,
    borderBottomWidth: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  worldGateTextCol: {
    flex: 1,
  },
  worldGateTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#2B2757',
  },
  worldGateSub: {
    marginTop: 2,
    lineHeight: 17,
    fontSize: 14,
    fontWeight: '800',
    color: '#5F5A8E',
  },
  worldGateBottomStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#F8F5FF',
    borderTopWidth: 2,
    borderTopColor: '#EFE9FA',
  },
  worldGateLevelRange: {
    fontSize: 14,
    fontWeight: '800',
    color: '#5F5A8E',
  },
  worldGateStatusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    fontSize: 14,
    fontWeight: '900',
    borderRadius: radii.full,
    overflow: 'hidden',
  },
  statusCompleted: {
    backgroundColor: '#A5E496',
    color: '#1F5A14',
  },
  statusActive: {
    backgroundColor: '#FFDE80',
    color: '#6B3B00',
  },
  statusLocked: {
    backgroundColor: '#EFE9FA',
    color: '#5F5A8E',
  },

  /* Ambient Nature Scenery */
  ambientSceneryWrap: {
    position: 'absolute',
    top: 10,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
    width: 86,
    height: 76,
  },
  sceneryLeft: {
    left: 16,
  },
  sceneryRight: {
    right: 16,
  },
  miniReefBase: {
    position: 'absolute',
    bottom: -4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sceneryShadowPatch: {
    position: 'absolute',
    bottom: 6,
    width: 68,
    height: 22,
    borderRadius: 20,
    opacity: 0.2,
  },
  sceneryEmojiPrimary: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  sceneryEmojiSecondary: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* 3D Cobblestone Stepping Stones Path */
  steppingDotsRow: {
    height: 68,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    marginVertical: 2,
    position: 'relative',
    zIndex: 1,
  },
  stepDot: {
    width: 19,
    height: 19,
    borderRadius: 9.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2B2757',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.14,
    shadowRadius: 2,
    elevation: 2,
    backgroundColor: '#FFF3C6',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 5,
    borderBottomColor: '#D9A000',
  },
  stepDotCompleted: {
    shadowColor: '#22C55E',
    shadowOpacity: 0.35,
    shadowRadius: 3,
    backgroundColor: '#A5E496',
    borderColor: '#FFFFFF',
    borderBottomColor: '#46A835',
  },
  stepDotCurrent: {
    shadowColor: '#EAB308',
    shadowOpacity: 0.35,
    shadowRadius: 3,
    backgroundColor: '#FFD84A',
    borderColor: '#FFFFFF',
    borderBottomColor: '#D9A000',
  },
  stepDotCore: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
  },
  stepDotCheck: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: -1,
  },

  /* Node Content Wrapper */
  nodeContentWrap: {
    alignItems: 'center',
    position: 'relative',
    marginVertical: 6,
  },
  islandPedestalWrap: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
    paddingBottom: 22,
  },
  islandPedestalSvg: {
    position: 'absolute',
    bottom: -14,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 0,
  },

  /* Player Avatar Current Marker */
  playerAvatarBadge: {
    alignItems: 'center',
    marginBottom: 6,
    zIndex: 10,
  },
  playerSpeechBubble: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginBottom: 2,
    shadowColor: '#B45309',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 3,
    backgroundColor: '#FF7563',
    borderRadius: radii.full,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  playerSpeechText: {
    letterSpacing: 0.3,
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  playerSpeechTail: {
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 5,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    alignSelf: 'center',
    marginBottom: 2,
    borderTopColor: '#FF7563',
  },
  playerAvatarPill: {
    width: 48,
    height: 48,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 3,
    borderColor: '#FFD84A',
  },
  playerAvatar3DImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  playerAvatarEmoji: {
    fontSize: 26,
  },
  playerAvatarHatWrap: {
    position: 'absolute',
    top: -10,
    right: -6,
    zIndex: 4,
  },
  playerAvatarHat: {
    position: 'absolute',
    top: -9,
    right: -6,
    fontSize: 16,
    shadowColor: '#784820',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 1,
  },
  playerNamePill: {
    marginTop: 3,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderColor: '#FDE68A',
    shadowColor: '#784820',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 1.5,
    elevation: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.full,
    borderWidth: 0,
    borderBottomWidth: 3,
    borderBottomColor: '#F5DCA8',
  },
  playerNameText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#6B3300',
  },

  /* Landmark Special Ribbon */
  landmarkBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 8,
    shadowColor: '#B45309',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
    backgroundColor: '#FFD84A',
    borderRadius: radii.full,
    borderWidth: 2,
    borderColor: '#FFE88A',
    borderBottomWidth: 5,
    borderBottomColor: '#D9A000',
  },
  landmarkBadgeText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#6B3300',
  },

  /* Node Button */
  nodeButton: {
    width: 82,
    height: 82,
    borderRadius: 41,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3.5,
    borderBottomWidth: 8,
    position: 'relative',
  },
  nodeGlossHighlight: {
    position: 'absolute',
    top: 5,
    width: 46,
    height: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  nodeCurrentGlowRing: {
    position: 'absolute',
    width: 98,
    height: 98,
    borderRadius: 49,
    borderWidth: 3.5,
    zIndex: -1,
    borderColor: '#FFE88A',
    backgroundColor: 'rgba(255, 216, 74, 0.28)',
  },
  nodeButtonCompleted: {
    backgroundColor: '#7FD86C',
    borderColor: '#A5E496',
    borderBottomColor: '#46A835',
  },
  nodeButtonCurrent: {
    backgroundColor: '#5CC6FF',
    borderColor: '#8ED7FF',
    borderBottomColor: '#2D93D6',
  },
  nodeButtonLocked: {
    backgroundColor: '#F4F0FF',
    borderColor: '#FFFFFF',
    borderBottomColor: '#ADA6D6',
  },
  nodeButtonClassLocked: {
    backgroundColor: '#FFDE80',
    borderColor: '#FFE88A',
    borderBottomColor: '#D49F00',
  },
  nodeLockCornerBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 24,
    height: 24,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
    backgroundColor: '#7457DA',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  completedCheckCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  completedStarsRow: {
    position: 'absolute',
    top: -15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    zIndex: 4,
  },
  miniStar: {
    fontSize: 12,
  },
  miniStarCenter: {
    fontSize: 15,
    marginTop: -3,
  },
  nodeIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeIconCurrentDisc: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
  },
  nodeIconText: {
    fontSize: 22,
  },
  nodeNum: {
    marginTop: 2,
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  nodeNumLocked: {
    color: '#5F5A8E',
  },
  nodeNumCompleted: {
    color: '#FFFFFF',
  },
  nodeTitlePill: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    marginTop: 7,
    maxWidth: 185,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.full,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 5,
    borderBottomColor: '#E6DCF2',
  },
  nodeTitlePillCurrent: {
    backgroundColor: '#E4F5FF',
    borderColor: '#FFFFFF',
    borderBottomColor: '#5CC6FF',
  },
  nodeTitlePillCompleted: {
    backgroundColor: '#E8F8E3',
    borderColor: '#FFFFFF',
    borderBottomColor: '#7FD86C',
  },
  nodeTitleText: {
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '900',
    color: '#2B2757',
  },
  nodeTitleTextCurrent: {
    color: '#0B4A75',
  },
  nodeTitleTextCompleted: {
    color: '#1F5A14',
  },

  /* 4. CHALLENGE QUIZ MODAL */
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
    backgroundColor: 'rgba(40, 30, 90, 0.62)',
  },
  modalBox: {
    width: '100%',
    maxWidth: 420,
    padding: 20,
    alignItems: 'center',
    backgroundColor: '#FFF9F0',
    borderRadius: 30,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    borderBottomWidth: 9,
    borderBottomColor: '#E8D3B4',
  },
  modalRibbonHeader: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    marginBottom: 16,
    backgroundColor: '#FFB547',
    borderWidth: 0,
    borderTopWidth: 2,
    borderTopColor: '#FFCE85',
    borderBottomWidth: 4,
    borderBottomColor: '#D98318',
    borderRadius: radii.full,
  },
  modalRibbonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },
  modalPromptCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    width: '100%',
    marginBottom: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 5,
    borderBottomColor: '#E6DCF2',
  },
  modalPromptText: {
    flex: 1,
    lineHeight: 22,
    paddingRight: 8,
    fontSize: 17,
    fontWeight: '900',
    color: '#2B2757',
  },
  speakerBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: '#8ED7FF',
    backgroundColor: '#FF7563',
    borderWidth: 0,
    borderTopWidth: 2,
    borderTopColor: '#FF9F91',
    borderBottomWidth: 4,
    borderBottomColor: '#CF4232',
    borderRadius: 19,
  },
  speakerBtnIcon: {
    fontSize: 18,
  },
  optionsCol: {
    width: '100%',
    gap: 10,
    marginBottom: 14,
  },
  optBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 2,
    borderBottomWidth: 7,
    borderColor: '#FFFFFF',
    borderBottomColor: '#E6DCF2',
  },
  optBtnCorrect: {
    backgroundColor: '#E3F7DE',
    borderColor: '#7FD86C',
    borderBottomColor: '#46A835',
  },
  optBtnErrorShake: {
    backgroundColor: '#FFE0DA',
    borderColor: '#FF7563',
  },
  optLetterBadge: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: '#8ED7FF',
    backgroundColor: '#5CC6FF',
    borderWidth: 0,
    borderTopWidth: 2,
    borderTopColor: '#8ED7FF',
    borderBottomWidth: 3,
    borderBottomColor: '#2D93D6',
    borderRadius: 18,
  },
  optLetterText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0B4A75',
  },
  optBtnText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '900',
    color: '#2B2757',
  },
  feedbackSuccessCard: {
    padding: 12,
    alignItems: 'center',
    width: '100%',
    marginBottom: 10,
    backgroundColor: '#E3F7DE',
    borderRadius: 22,
    borderBottomWidth: 5,
    borderBottomColor: '#7FD86C',
  },
  feedbackSuccessTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#1F5A14',
  },
  feedbackSuccessCoins: {
    marginTop: 2,
    fontSize: 15,
    fontWeight: '800',
    color: '#1F5A14',
  },
  feedbackErrorCard: {
    padding: 10,
    alignItems: 'center',
    width: '100%',
    marginBottom: 10,
    backgroundColor: '#FFE0DA',
    borderRadius: 22,
    borderBottomWidth: 5,
    borderBottomColor: '#FF9F91',
  },
  feedbackErrorTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#A0281A',
  },
  nextLevelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 24,
    marginTop: 8,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    backgroundColor: '#46A835',
    borderRadius: radii.full,
    borderTopWidth: 2,
    borderTopColor: '#7FD86C',
    borderBottomWidth: 6,
    borderBottomColor: '#2F7F22',
  },
  nextLevelBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  nextLevelBtnText: {
    flexShrink: 1,
    lineHeight: 22,
    letterSpacing: 0.3,
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  closeBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: radii.full,
  },
  closeBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#5F5A8E',
  },

  /* 5. CLASS UPGRADE CELEBRATION MODAL */
  upgradeModalBox: {
    width: '100%',
    maxWidth: 440,
    padding: 24,
    alignItems: 'center',
    backgroundColor: '#FFF9F0',
    borderRadius: 30,
    borderWidth: 3,
    borderColor: '#FFE88A',
    borderBottomWidth: 9,
    borderBottomColor: '#D9A000',
  },
  upgradeIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    backgroundColor: '#FFD84A',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    borderBottomWidth: 6,
    borderBottomColor: '#D9A000',
  },
  upgradeModalTitle: {
    textAlign: 'center',
    marginBottom: 8,
    fontSize: 22,
    fontWeight: '900',
    color: '#2B2757',
  },
  upgradeModalDesc: {
    fontSize: 15,
    fontWeight: '800',
    color: '#5F5A8E',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 16,
  },
  upgradeBenefitsCard: {
    padding: 14,
    width: '100%',
    marginBottom: 18,
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 5,
    borderBottomColor: '#E6DCF2',
  },
  upgradeBenefitsTitle: {
    marginBottom: 2,
    textTransform: 'uppercase',
    fontSize: 15,
    fontWeight: '900',
    color: '#2B2757',
  },
  upgradeBenefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  upgradeBenefitItem: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2B2757',
    lineHeight: 18,
  },
  upgradeConfirmBtn: {
    borderColor: '#8ED7FF',
    paddingVertical: 12,
    paddingHorizontal: 22,
    width: '100%',
    alignItems: 'center',
    marginBottom: 10,
    backgroundColor: '#2D93D6',
    borderWidth: 0,
    borderTopWidth: 2,
    borderTopColor: '#5CC6FF',
    borderBottomWidth: 6,
    borderBottomColor: '#1F6FA8',
    borderRadius: 22,
  },
  upgradeConfirmBtnText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  upgradeLaterBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  upgradeLaterBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#7C77A8',
  },
  authLockContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'transparent',
  },
  authLockCard: {
    padding: 28,
    alignItems: 'center',
    maxWidth: 420,
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 30,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 9,
    borderBottomColor: '#E6DCF2',
    shadowColor: '#32235A',
    shadowOffset: { width: 3, height: 12 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 6,
  },
  authLockIconWrap: {
    width: 90,
    height: 90,
    borderRadius: 45,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    backgroundColor: '#ECE5FF',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    borderBottomWidth: 6,
    borderBottomColor: '#C3B0FF',
  },
  authLockTitle: {
    textAlign: 'center',
    marginBottom: 8,
    fontSize: 21,
    fontWeight: '900',
    color: '#2B2757',
  },
  authLockDesc: {
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
    fontSize: 15,
    fontWeight: '700',
    color: '#5F5A8E',
  },
  authLockLoginBtn: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    width: '100%',
    alignItems: 'center',
    marginBottom: 12,
    backgroundColor: '#7457DA',
    borderRadius: 22,
    borderTopWidth: 2,
    borderTopColor: '#A88BFF',
    borderBottomWidth: 6,
    borderBottomColor: '#5539B8',
  },
  authLockLoginBtnText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  authLockRegisterBtn: {
    paddingVertical: 13,
    paddingHorizontal: 24,
    width: '100%',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 6,
    borderBottomColor: '#DCD2F7',
    borderRadius: 22,
  },
  authLockRegisterBtnText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#7457DA',
  },
});
