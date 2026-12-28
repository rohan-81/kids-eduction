import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { colors } from '../src/theme/colors';
import { spacing, radii, shadows } from '../src/theme/spacing';
import { Header } from '../src/components/Header';
import { useApp } from '../src/context/AppContext';
import { soundEffects } from '../src/services/soundEffects';
import { audioService } from '../src/services/audioService';
import { storageService, getTodayDateKey } from '../src/services/storageService';
import { recordDailyMissionEvent } from '../src/utils/dailyMissionTracker';
import { GardenPlant } from '../src/types';
import { GoldCoinIcon } from '../src/components/common/GoldCoinIcon';
import * as Art from '../src/components/art3d/Art3D';
import { ClayBadgeToken } from '../src/components/SubjectBadgeIcons';
import { SUBJECT_CARD_ART } from '../src/utils/imageHelper';
import { Glyph } from '../src/components/fun';
import { AppGlobalBackground } from '../src/components/common/AppGlobalBackground';
import { formatNumberDigits } from '../src/utils/languageData';
import type { TimerHandle } from '../src/utils/runtime';
import Svg, { Path, Circle, Rect, Ellipse, Defs, LinearGradient, Stop } from 'react-native-svg';
import {
  GARDEN_SUPPLY_OFFERS,
  GARDEN_DECORATION_ITEMS,
  type GardenSupplyOffer,
  type GardenDecorationItem,
} from '../src/utils/gardenShop';

type ArtIcon = React.FC<{ size?: number }>;
/** Saved plants keep their emoji id (backend data); the UI renders crisp 3D art for it. */
const PLANT_ART: Record<string, ArtIcon> = {
  '🌹': Art.RoseArt,
  '🌻': Art.SunflowerArt,
  '🥭': Art.MangoArt,
  '🍓': Art.StrawberryArt,
  '🌸': Art.LotusArt,
  '\u{1FAB7}': Art.LotusArt,
};
const plantArt = (icon?: string): ArtIcon => (icon && PLANT_ART[icon]) || Art.FlowerArt;

const SEED_TYPES: Array<{ nameGu: string; nameHi: string; nameEn: string; finalIcon: string }> = [
  { nameGu: 'ગુલાબ', nameHi: 'गुलाब', nameEn: 'Rose', finalIcon: '🌹' },
  { nameGu: 'સૂર્યમુખી', nameHi: 'सूरजमुखी', nameEn: 'Sunflower', finalIcon: '🌻' },
  { nameGu: 'કેરીનું ઝાડ', nameHi: 'आम का पेड़', nameEn: 'Mango Tree', finalIcon: '🥭' },
  { nameGu: 'સ્ટ્રોબેરી', nameHi: 'स्ट्रॉबेरी', nameEn: 'Strawberry', finalIcon: '🍓' },
  { nameGu: 'કમળ', nameHi: 'कमल', nameEn: 'Lotus', finalIcon: '🌸' },
];

const PLANT_NAME_HI: Record<string, string> = {
  Rose: 'गुलाब',
  Sunflower: 'सूरजमुखी',
  'Mango Tree': 'आम का पेड़',
  Strawberry: 'स्ट्रॉबेरी',
  Lotus: 'कमल',
  'ગુલાબ': 'गुलाब',
  'સૂર્યમુખી': 'सूरजमुखी',
  'કેરીનું ઝાડ': 'आम का पेड़',
  'સ્ટ્રોબેરી': 'स्ट्रॉबेरी',
  'કમળ': 'कमल',
};

const getPlantName = (plant: GardenPlant, lang: string) => {
  if (lang === 'en') return plant.nameEn || plant.nameGu;
  if (lang === 'hi') return plant.nameHi || PLANT_NAME_HI[plant.nameEn] || PLANT_NAME_HI[plant.nameGu] || plant.nameGu;
  return plant.nameGu;
};

function ShopItemArt({ itemId, size = 40 }: { itemId: string; size?: number }) {
  switch (itemId) {
    case 'water-pack':
      return <Art.DropArt size={size} />;
    case 'seed-pack':
      return <Art.SproutArt size={size} />;
    case 'magic-bloom':
      return <Art.SunArt size={size} />;
    case 'decor-butterfly':
      return <Art.ButterflyArt size={size} />;
    case 'decor-rainbow':
      return <Art.RainbowArt size={size} />;
    case 'decor-birdhouse':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Rect x="21" y="31" width="6" height="14" rx="2" fill="#92400E" />
          <Path d="M8 22 L24 8 L40 22 Z" fill="#EF4444" stroke="#B91C1C" strokeWidth="2" />
          <Rect x="13" y="21" width="22" height="14" rx="3" fill="#FDE68A" stroke="#D97706" strokeWidth="2" />
          <Circle cx="24" cy="27" r="4.5" fill="#78350F" />
          <Rect x="20" y="32.5" width="8" height="2.5" rx="1" fill="#B45309" />
        </Svg>
      );
    case 'decor-fountain':
      return (
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Path d="M24 14 Q18 6 12 13" stroke="#38BDF8" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <Path d="M24 14 Q30 6 36 13" stroke="#38BDF8" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <Ellipse cx="24" cy="21" rx="10" ry="3.5" fill="#7DD3FC" stroke="#0284C7" strokeWidth="1.5" />
          <Rect x="20" y="22" width="8" height="9" rx="2" fill="#CBD5E1" stroke="#64748B" strokeWidth="1.5" />
          <Ellipse cx="24" cy="34" rx="16" ry="5.5" fill="#BAE6FD" stroke="#0284C7" strokeWidth="2" />
          <Path d="M10 35 H38 V40 Q24 44 10 40 Z" fill="#94A3B8" stroke="#475569" strokeWidth="1.5" />
        </Svg>
      );
    default:
      return <Art.FlowerArt size={size} />;
  }
}

export default function VirtualGardenScreen() {
  const { progress, updateProgress, spendCoins, addCoins, speak, language } = useApp();
  const activeLang = language || 'en';

  const plants = progress.gardenPlants || [];
  const waterCount = progress.water || 0;
  const seedCount = progress.seeds || 0;
  const coins = progress.coins || 0;
  const decorations = progress.gardenDecorations || [];

  const [harvestModal, setHarvestModal] = useState<string | null>(null);
  const [shopFeedback, setShopFeedback] = useState<{ text: string; tone: 'success' | 'warn' } | null>(null);
  const isActionInProgressRef = useRef(false);
  const gardenTimerRef = useRef<TimerHandle | null>(null);

  useEffect(() => {
    return () => {
      if (gardenTimerRef.current) clearTimeout(gardenTimerRef.current);
      audioService.stop();
      soundEffects.stopAnimalSound();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      return () => {
        if (gardenTimerRef.current) {
          clearTimeout(gardenTimerRef.current);
          gardenTimerRef.current = null;
        }
        audioService.stop();
        soundEffects.stopAnimalSound();
      };
    }, [])
  );

  const getStageDisplay = (plant: GardenPlant) => {
    switch (plant.stage) {
      case 0:
        return {
          icon: Art.SeedArt as ArtIcon,
          artSize: 52,
          label: activeLang === 'en' ? 'Seed' : activeLang === 'hi' ? 'बीज' : 'બીજ',
          desc: activeLang === 'en' ? 'Add water so it sprouts' : activeLang === 'hi' ? 'पानी दें ताकि अंकुर फूटे' : 'પાણી આપો જેથી અંકુર ફૂટે',
        };
      case 1:
        return {
          icon: Art.SproutArt as ArtIcon,
          artSize: 44,
          label: activeLang === 'en' ? 'Little Sprout' : activeLang === 'hi' ? 'छोटा अंकुर' : 'નાનો અંકુર',
          desc: activeLang === 'en' ? 'Give a little more water' : activeLang === 'hi' ? 'थोड़ा और पानी दें' : 'હજુ થોડું પાણી આપો',
        };
      case 2:
        return {
          icon: Art.SproutArt as ArtIcon,
          artSize: 60,
          label: activeLang === 'en' ? 'Growing Plant' : activeLang === 'hi' ? 'हरा-भरा पौधा' : 'લીલોછમ છોડ',
          desc: activeLang === 'en' ? 'Flowers will bloom soon!' : activeLang === 'hi' ? 'जल्द ही फूल खिलेंगे!' : 'જલ્દી ફૂલ ખીલશે!',
        };
      case 3:
      default:
        return {
          icon: plantArt(plant.icon),
          artSize: 64,
          label: activeLang === 'en' ? 'Fully Bloomed!' : activeLang === 'hi' ? 'खिला हुआ फूल/फल!' : 'ખીલેલું ફૂલ/ફળ!',
          desc: activeLang === 'en' ? 'Grown to full maturity!' : activeLang === 'hi' ? 'पौधा पूरी तरह बड़ा हो गया!' : 'સંપૂર્ણ મોટો થઈ ગયો!',
        };
    }
  };

  const handleWater = async (plantId: string) => {
    if (isActionInProgressRef.current) return;
    if (waterCount <= 0) {
      speak(
        activeLang === 'en'
          ? 'Out of water! Complete more lessons to earn water drops!'
          : activeLang === 'hi'
          ? 'पानी खत्म हो गया है! नए पाठ सीखकर पानी प्राप्त करें!'
          : 'પાણી ખલાસ થઈ ગયું છે! નવા લેસન ભણીને પાણી મેળવો!',
        activeLang
      );
      return;
    }

    isActionInProgressRef.current = true;
    try {
      soundEffects.playBubblePop();
      let maturedPlant: GardenPlant | null = null;
      const { progress: latestProg, result: watered } = await storageService.mutateProgress<boolean>((cur) => {
        const curWater = cur.water ?? 0;
        if (curWater <= 0) {
          return { patch: null, result: false };
        }
        const curPlants = cur.gardenPlants && cur.gardenPlants.length > 0 ? cur.gardenPlants : plants;
        const nextPlants = curPlants.map((p) => {
          if (p.id === plantId) {
            const nextStage = Math.min(p.maxStage, p.stage + 1);
            if (nextStage === p.maxStage && p.stage < p.maxStage) {
              maturedPlant = p;
            }
            return { ...p, stage: nextStage };
          }
          return p;
        });
        return {
          patch: {
            water: curWater - 1,
            waterSpentTotal: (cur.waterSpentTotal ?? 0) + 1,
            ...(maturedPlant ? { coins: (cur.coins || 0) + 25 } : {}),
            gardenPlants: nextPlants,
          },
          result: true,
        };
      });

      if (!watered) return;
      void recordDailyMissionEvent('garden', getTodayDateKey());

      if (maturedPlant) {
        const mp: GardenPlant = maturedPlant;
        const plantName =
          activeLang === 'en'
            ? mp.nameEn
            : activeLang === 'hi'
            ? (mp.nameHi || mp.nameGu)
            : mp.nameGu;

        if (gardenTimerRef.current) clearTimeout(gardenTimerRef.current);
        gardenTimerRef.current = setTimeout(() => {
          soundEffects.playTadaaa();
          setHarvestModal(
            activeLang === 'en'
              ? `${plantName} has fully bloomed!`
              : activeLang === 'hi'
              ? `${plantName} पूरी तरह खिल गया!`
              : `${plantName} પૂર્ણ ખીલી ગયું!`
          );
          speak(
            activeLang === 'en'
              ? `Hooray! ${plantName} has fully bloomed! You earned 25 bonus coins!`
              : activeLang === 'hi'
              ? `शाबाश! ${plantName} पूरी तरह खिल गया! आपको २५ बोनस सिक्के मिले!`
              : `${plantName} સંપૂર્ણ ખીલી ગયું! તમને ૨૫ સિક્કા બોનસ મળ્યા!`,
            activeLang
          );
        }, 300);
      }

      await updateProgress({
        water: latestProg.water,
        waterSpentTotal: latestProg.waterSpentTotal,
        coins: latestProg.coins,
        gardenPlants: latestProg.gardenPlants,
      });
    } finally {
      isActionInProgressRef.current = false;
    }
  };

  const handlePlantNewSeed = async (seedType: typeof SEED_TYPES[0]) => {
    if (isActionInProgressRef.current) return;
    if (seedCount <= 0) {
      speak(
        activeLang === 'en'
          ? 'Out of seeds! Play games to earn new seeds!'
          : activeLang === 'hi'
          ? 'बीज समाप्त हो गए हैं! नए खेल खेलकर बीज कमाएं!'
          : 'બીજ ખૂટી ગયા છે! નવી રમતો રમીને બીજ કમાઓ!',
        activeLang
      );
      return;
    }

    isActionInProgressRef.current = true;
    try {
      soundEffects.playBubblePop();
      const newPlant: GardenPlant = {
        id: `plant-${Date.now()}`,
        nameGu: seedType.nameGu,
        nameHi: seedType.nameHi,
        nameEn: seedType.nameEn,
        icon: seedType.finalIcon,
        stage: 0,
        maxStage: 3,
      };

      const { progress: latestProg, result: planted } = await storageService.mutateProgress<boolean>((cur) => {
        const curSeeds = cur.seeds ?? 0;
        if (curSeeds <= 0) return { patch: null, result: false };
        const curPlants = cur.gardenPlants && cur.gardenPlants.length > 0 ? cur.gardenPlants : plants;
        return {
          patch: {
            seeds: curSeeds - 1,
            seedsSpentTotal: (cur.seedsSpentTotal ?? 0) + 1,
            gardenPlants: [...curPlants, newPlant],
          },
          result: true,
        };
      });
      if (!planted) return;
      await updateProgress({
        seeds: latestProg.seeds,
        seedsSpentTotal: latestProg.seedsSpentTotal,
        gardenPlants: latestProg.gardenPlants,
      });
      const sName =
        activeLang === 'en'
          ? seedType.nameEn
          : activeLang === 'hi'
          ? seedType.nameHi
          : seedType.nameGu;
      speak(
        activeLang === 'en'
          ? `Planted a new ${sName} seed! Now give it some water!`
          : activeLang === 'hi'
          ? `नया ${sName} का बीज बोया! अब इसे थोड़ा पानी दें!`
          : `નવું ${sName} નું બીજ વાવ્યું! હવે તેને પાણી આપો!`,
        activeLang
      );
    } finally {
      isActionInProgressRef.current = false;
    }
  };

  const ensureCanAfford = (cost: number): boolean => {
    if (coins >= cost) return true;
    const needed = formatNumberDigits(cost - coins, activeLang);
    const msg =
      activeLang === 'en'
        ? `Need ${needed} more coins! Play games or bloom plants to earn coins.`
        : activeLang === 'hi'
        ? `${needed} और सिक्के चाहिए! सिक्के कमाने के लिए खेल खेलें या पौधे खिलाएं।`
        : `${needed} વધુ સિક્કા જોઈએ છે! સિક્કા કમાવા રમતો રમો અથવા છોડ ખીલવો.`;
    setShopFeedback({ text: msg, tone: 'warn' });
    speak(msg, activeLang);
    return false;
  };

  const triggerBloomCelebration = (mp: GardenPlant) => {
    const plantName =
      activeLang === 'en'
        ? mp.nameEn
        : activeLang === 'hi'
        ? (mp.nameHi || mp.nameGu)
        : mp.nameGu;
    if (gardenTimerRef.current) clearTimeout(gardenTimerRef.current);
    gardenTimerRef.current = setTimeout(() => {
      soundEffects.playTadaaa();
      setHarvestModal(
        activeLang === 'en'
          ? `${plantName} has fully bloomed!`
          : activeLang === 'hi'
          ? `${plantName} पूरी तरह खिल गया!`
          : `${plantName} પૂર્ણ ખીલી ગયું!`
      );
      speak(
        activeLang === 'en'
          ? `Hooray! ${plantName} has fully bloomed! You earned 25 bonus coins!`
          : activeLang === 'hi'
          ? `शाबाश! ${plantName} पूरी तरह खिल गया! आपको २५ बोनस सिक्के मिले!`
          : `${plantName} સંપૂર્ણ ખીલી ગયું! તમને ૨૫ સિક્કા બોનસ મળ્યા!`,
        activeLang
      );
    }, 300);
  };

  const handleBuySupply = async (offer: GardenSupplyOffer) => {
    if (isActionInProgressRef.current) return;
    if (!ensureCanAfford(offer.cost)) return;

    if (offer.id === 'magic-bloom') {
      const targetIndex = plants.findIndex((p) => p.stage < p.maxStage);
      if (targetIndex === -1) {
        const msg =
          activeLang === 'en'
            ? 'All your plants are already blooming! Plant a new seed first.'
            : activeLang === 'hi'
            ? 'आपके सभी पौधे पहले से खिले हैं! पहले नया बीज बोएं।'
            : 'તમારા બધા છોડ પહેલેથી જ ખીલેલા છે! પહેલા નવું બીજ વાવો.';
        setShopFeedback({ text: msg, tone: 'warn' });
        speak(msg, activeLang);
        return;
      }

      isActionInProgressRef.current = true;
      try {
        let maturedPlant: GardenPlant | null = null;
        const { progress: latestProg, result: spent } = await storageService.mutateProgress<boolean>((current) => {
          if ((current.coins || 0) < offer.cost) {
            return { patch: null, result: false };
          }
          const nextPlants = (current.gardenPlants || plants).map((p, idx) => {
            if (idx !== targetIndex) return p;
            const nextStage = Math.min(p.maxStage, p.stage + offer.amount);
            if (nextStage === p.maxStage && p.stage < p.maxStage) {
              maturedPlant = p;
            }
            return { ...p, stage: nextStage };
          });
          const bonus = maturedPlant ? 25 : 0;
          return {
            patch: {
              coins: (current.coins || 0) - offer.cost + bonus,
              coinsSpentTotal: (current.coinsSpentTotal || 0) + offer.cost,
              gardenPlants: nextPlants,
            },
            result: true,
          };
        });
        if (!spent) return;
        await updateProgress({
          coins: latestProg.coins,
          coinsSpentTotal: latestProg.coinsSpentTotal,
          gardenPlants: latestProg.gardenPlants,
        });
        if (maturedPlant) {
          triggerBloomCelebration(maturedPlant);
          const msg =
            activeLang === 'en'
              ? 'Magic Sunshine bloomed your plant! +25 bonus coins!'
              : activeLang === 'hi'
              ? 'जादुई धूप ने पौधा खिला दिया! +२५ बोनस सिक्के!'
              : 'જાદુઈ તડકાથી છોડ ખીલી ગયો! +૨૫ બોનસ સિક્કા!';
          setShopFeedback({ text: msg, tone: 'success' });
        } else {
          soundEffects.playTadaaa();
          const msg =
            activeLang === 'en'
              ? 'Magic Sunshine helped your plant grow faster!'
              : activeLang === 'hi'
              ? 'जादुई धूप से आपका पौधा तेजी से बढ़ा!'
              : 'જાદુઈ તડકાથી તમારો છોડ ઝડપથી ઉગ્યો!';
          setShopFeedback({ text: msg, tone: 'success' });
          speak(msg, activeLang);
        }
      } finally {
        isActionInProgressRef.current = false;
      }
      return;
    }

    isActionInProgressRef.current = true;
    try {
      const spent = await spendCoins(offer.cost, (current) =>
        offer.id === 'water-pack'
          ? { water: (current.water || 0) + offer.amount }
          : { seeds: (current.seeds || 0) + offer.amount }
      );
      if (!spent) return;
      soundEffects.playTadaaa();
      const title = offer.title[activeLang];
      const msg =
        activeLang === 'en'
          ? `Bought ${title} for your garden!`
          : activeLang === 'hi'
          ? `बगीचे के लिए ${title} खरीदा गया!`
          : `બગીચા માટે ${title} ખરીદ્યું!`;
      setShopFeedback({ text: msg, tone: 'success' });
      speak(msg, activeLang);
    } finally {
      isActionInProgressRef.current = false;
    }
  };

  const handleBuyDecoration = async (decor: GardenDecorationItem) => {
    if (isActionInProgressRef.current) return;
    if (decorations.includes(decor.id)) {
      const msg =
        activeLang === 'en'
          ? `${decor.title.en} is already sparkling in your garden!`
          : activeLang === 'hi'
          ? `${decor.title.hi} पहले से आपके बगीचे में चमक रहा है!`
          : `${decor.title.gu} પહેલેથી જ તમારા બગીચામાં ચમકી રહ્યું છે!`;
      setShopFeedback({ text: msg, tone: 'success' });
      return;
    }
    if (!ensureCanAfford(decor.cost)) return;

    isActionInProgressRef.current = true;
    try {
      const spent = await spendCoins(decor.cost, (current) => ({
        gardenDecorations: Array.from(new Set([...(current.gardenDecorations || []), decor.id])),
      }));
      if (!spent) return;
      soundEffects.playTadaaa();
      const title = decor.title[activeLang];
      const msg =
        activeLang === 'en'
          ? `Hooray! Added ${title} to your Magic Garden!`
          : activeLang === 'hi'
          ? `वाह! आपके जादुई बगीचे में ${title} जुड़ गया!`
          : `વાહ! તમારા જાદુઈ બગીચામાં ${title} ઉમેરાયું!`;
      setShopFeedback({ text: msg, tone: 'success' });
      speak(msg, activeLang);
    } finally {
      isActionInProgressRef.current = false;
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppGlobalBackground id="gardenBgGrad" />
      <Header
        title={
          activeLang === 'en'
            ? 'Magic Garden'
            : activeLang === 'hi'
            ? 'जादुई बगीचा'
            : 'જાદુઈ બગીચો'
        }
        showBack={true}
        backHref="/home"
      />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Garden Inventory Status */}
        <View style={[styles.statusBar, shadows.soft]}>
          <View style={styles.statusCol}>
            <Art.DropArt size={30} />
            <Text style={styles.statusVal}>
              {activeLang === 'en'
                ? `${formatNumberDigits(waterCount, activeLang)} Drops`
                : activeLang === 'hi'
                ? `${formatNumberDigits(waterCount, activeLang)} बूंदें`
                : `${formatNumberDigits(waterCount, activeLang)} ટીપાં`}
            </Text>
            <Text style={styles.statusLabel}>{activeLang === 'en' ? 'Water' : activeLang === 'hi' ? 'पानी' : 'પાણી'}</Text>
          </View>
          <View style={styles.statusDivider} />
          <View style={styles.statusCol}>
            <Art.SproutArt size={30} />
            <Text style={styles.statusVal}>
              {activeLang === 'en'
                ? `${formatNumberDigits(seedCount, activeLang)} Seeds`
                : activeLang === 'hi'
                ? `${formatNumberDigits(seedCount, activeLang)} बीज`
                : `${formatNumberDigits(seedCount, activeLang)} બીજ`}
            </Text>
            <Text style={styles.statusLabel}>{activeLang === 'en' ? 'Seeds' : activeLang === 'hi' ? 'बीज' : 'બીજ'}</Text>
          </View>
          <View style={styles.statusDivider} />
          <View style={styles.statusCol}>
            <GoldCoinIcon size={28} />
            <Text style={styles.statusVal}>{formatNumberDigits(coins, activeLang)}</Text>
            <Text style={styles.statusLabel}>{activeLang === 'en' ? 'Coins' : activeLang === 'hi' ? 'सिक्के' : 'સિક્કા'}</Text>
          </View>
        </View>

        {/* Tip banner */}
        <View style={[styles.tipCard, styles.rowCenter]}>
          <ClayBadgeToken art={SUBJECT_CARD_ART.logic} tone="gold" size={34} />
          <Text style={[styles.tipText, { flex: 1 }]}>
            {activeLang === 'en'
              ? 'Tip: The more lessons and games you complete, the more water and seeds you earn for your garden!'
              : activeLang === 'hi'
              ? 'सलाह: आप जितने अधिक पाठ और खेल पूरे करेंगे, आपके बगीचे के लिए उतना ही अधिक पानी और बीज मिलेंगे!'
              : 'ટીપ: તમે જેટલા વધુ પાઠ અને રમતો રમશો, તેટલું વધારે પાણી અને બીજ બગીચા માટે મળશે!'}
          </Text>
        </View>

        {/* Live Decorated Garden Lawn */}
        <View style={[styles.lawnCard, shadows.soft]}>
          <View style={styles.lawnHeader}>
            <Text style={styles.lawnTitle}>
              {activeLang === 'en'
                ? 'My Cozy Garden View'
                : activeLang === 'hi'
                ? 'मेरा सजा हुआ जादुई बगीचा'
                : 'મારો શણગારેલો જાદુઈ બગીચો'}
            </Text>
            <View style={styles.lawnCountBadge}>
              <Text style={styles.lawnCountText}>
                {formatNumberDigits(decorations.length, activeLang)} / {formatNumberDigits(GARDEN_DECORATION_ITEMS.length, activeLang)}
              </Text>
            </View>
          </View>
          <View style={styles.lawnSceneBox}>
            <Svg width="100%" height={124} viewBox="0 0 360 124" preserveAspectRatio="none">
              <Defs>
                <LinearGradient id="lawnSkyGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#BAE6FD" />
                  <Stop offset="1" stopColor="#ECFDF5" />
                </LinearGradient>
                <LinearGradient id="lawnHillGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#86EFAC" />
                  <Stop offset="1" stopColor="#22C55E" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="360" height="124" rx="16" fill="url(#lawnSkyGrad)" />
              <Circle cx="308" cy="28" r="18" fill="#FACC15" opacity={0.92} />
              <Ellipse cx="96" cy="30" rx="28" ry="10" fill="#FFFFFF" opacity={0.85} />
              <Ellipse cx="212" cy="24" rx="22" ry="8" fill="#FFFFFF" opacity={0.75} />
              {decorations.includes('decor-rainbow') && (
                <>
                  <Path d="M40 86 A130 92 0 0 1 320 86" stroke="#FB7185" strokeWidth="6" fill="none" opacity={0.82} />
                  <Path d="M48 86 A122 84 0 0 1 312 86" stroke="#FBBF24" strokeWidth="5.5" fill="none" opacity={0.82} />
                  <Path d="M56 86 A114 76 0 0 1 304 86" stroke="#34D399" strokeWidth="5.5" fill="none" opacity={0.82} />
                  <Path d="M64 86 A106 68 0 0 1 296 86" stroke="#60A5FA" strokeWidth="5.5" fill="none" opacity={0.82} />
                </>
              )}
              <Path d="M0 78 Q95 56 180 74 T360 72 L360 124 L0 124 Z" fill="#4ADE80" />
              <Path d="M0 92 Q125 76 240 94 T360 88 L360 124 L0 124 Z" fill="url(#lawnHillGrad)" />
              <Ellipse cx="180" cy="112" rx="92" ry="9" fill="#FEF3C7" opacity={0.65} />
            </Svg>

            <View style={styles.lawnItemsOverlay} pointerEvents="none">
              {decorations.includes('decor-birdhouse') && (
                <View style={[styles.lawnDecorSlot, styles.lawnDecorLeft]}>
                  <ShopItemArt itemId="decor-birdhouse" size={44} />
                </View>
              )}
              {decorations.includes('decor-fountain') && (
                <View style={[styles.lawnDecorSlot, styles.lawnDecorCenter]}>
                  <ShopItemArt itemId="decor-fountain" size={48} />
                </View>
              )}
              {decorations.includes('decor-butterfly') && (
                <View style={[styles.lawnDecorSlot, styles.lawnDecorRight]}>
                  <ShopItemArt itemId="decor-butterfly" size={40} />
                </View>
              )}
            </View>

            {decorations.length === 0 && (
              <View style={styles.lawnEmptyHint} pointerEvents="none">
                <Text style={styles.lawnEmptyText}>
                  {activeLang === 'en'
                    ? 'Unlock Rainbow, Birdhouse & Fountain below!'
                    : activeLang === 'hi'
                    ? 'नीचे सिक्कों से इंद्रधनुष, चिड़ियाघर और फव्वारा सजाएं!'
                    : 'નીચે સિક્કાથી મેઘધનુષ્ય, ચકલીઘર અને ફુવારો શણગારો!'}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Plants Plots Grid */}
        <Text style={styles.sectionTitle}>
          {activeLang === 'en' ? 'Garden Pots:' : activeLang === 'hi' ? 'बगीचे के गमले:' : 'બગીચાના કૂંડાઓ:'}
        </Text>
        <View style={styles.plantsGrid}>
          {plants.map((plant) => {
            const display = getStageDisplay(plant);
            const isFull = plant.stage >= plant.maxStage;

            return (
              <View key={plant.id} style={[styles.plantCard, shadows.card]}>
                <View style={styles.potVisual}>
                  <View style={styles.plantEmoji}>{React.createElement(display.icon, { size: display.artSize })}</View>
                  <View style={styles.potGraphic}>
                    <View style={styles.potRim} />
                    <View style={styles.potBody} />
                  </View>
                </View>

                <Text style={styles.plantName}>
                  {getPlantName(plant, activeLang)}
                </Text>
                <Text style={styles.plantStageTag}>{display.label}</Text>
                <Text style={styles.plantDesc}>{display.desc}</Text>

                <TouchableOpacity
                  style={[
                    styles.waterBtn,
                    (waterCount <= 0 || isFull) && styles.waterBtnDisabled,
                  ]}
                  onPress={() => handleWater(plant.id)}
                  disabled={waterCount <= 0 || isFull}
                  activeOpacity={0.8}
                >
                  <View style={styles.rowCenter}>
                    <Glyph name={isFull ? 'sparkle' : 'drop'} size={14} color="#FFFFFF" strokeWidth={2} />
                    <Text style={styles.waterBtnText}>
                      {isFull
                        ? (activeLang === 'en' ? 'Fully Grown!' : activeLang === 'hi' ? 'पूरी तरह बड़ा हो गया!' : 'સંપૂર્ણ મોટો થયો!')
                        : (activeLang === 'en' ? 'Water Plant (-1)' : activeLang === 'hi' ? 'पानी दें (-१)' : 'પાણી પીવડાવો (-૧)')}
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>

        {/* Seed Planting Shop */}
        <View style={[styles.seedSection, shadows.soft]}>
          <View style={styles.rowCenter}>
            <Art.SproutArt size={28} />
            <Text style={[styles.seedSectionTitle, { flexShrink: 1 }]}>
              {activeLang === 'en' ? 'Plant a New Seed:' : activeLang === 'hi' ? 'नया बीज बोएं:' : 'નવું બીજ વાવો:'}
            </Text>
          </View>
          <Text style={styles.seedSectionDesc}>
            {activeLang === 'en'
              ? 'Choose a flower or tree seed to plant in a pot:'
              : activeLang === 'hi'
              ? 'गमले में बोने के लिए कोई भी फूल या पेड़ का बीज चुनें:'
              : 'નીચેનામાંથી કોઈપણ ફૂલ કે ઝાડનું બીજ કૂંડામાં વાવો:'}
          </Text>

          <View style={styles.seedChoicesRow}>
            {SEED_TYPES.map((st, sIdx) => (
              <TouchableOpacity
                key={`seed-type-${sIdx}`}
                style={[styles.seedChoiceBtn, seedCount <= 0 && { opacity: 0.5 }]}
                onPress={() => handlePlantNewSeed(st)}
                disabled={seedCount <= 0}
                activeOpacity={0.8}
              >
                <View style={styles.seedChoiceIcon}>{React.createElement(plantArt(st.finalIcon), { size: 40 })}</View>
                <Text style={styles.seedChoiceName}>
                  {activeLang === 'en' ? st.nameEn : activeLang === 'hi' ? st.nameHi : st.nameGu}
                </Text>
                <View style={styles.rowCenter}>
                  <Text style={styles.seedCost}>-{formatNumberDigits(1, activeLang)}</Text>
                  <Glyph name="sprout" size={12} color="#15803D" strokeWidth={2} />
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Magic Garden Coin Shop */}
        <View style={[styles.shopSection, shadows.soft]}>
          <View style={styles.shopHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.shopTitle}>
                {activeLang === 'en'
                  ? 'Magic Garden Coin Shop'
                  : activeLang === 'hi'
                  ? 'जादुई बगीचा कॉइन शॉप'
                  : 'જાદુઈ બગીચો કોઈન શોપ'}
              </Text>
              <Text style={styles.shopSubtitle}>
                {activeLang === 'en'
                  ? 'Spend coins on water, seeds, sunshine boosts & cozy lawn toys!'
                  : activeLang === 'hi'
                  ? 'पानी, बीज, जादुई धूप और बगीचे के खिलौनों पर सिक्के खर्च करें!'
                  : 'પાણી, બીજ, જાદુઈ તડકો અને બગીચાના રમકડાં પર સિક્કા વાપરો!'}
              </Text>
            </View>
            <View style={styles.shopCoinPill}>
              <GoldCoinIcon size={18} />
              <Text style={styles.shopCoinText}>{formatNumberDigits(coins, activeLang)}</Text>
            </View>
          </View>

          {shopFeedback && (
            <View
              style={[
                styles.shopFeedbackBanner,
                shopFeedback.tone === 'success' ? styles.shopFeedbackSuccess : styles.shopFeedbackWarn,
              ]}
            >
              <Text
                style={[
                  styles.shopFeedbackText,
                  shopFeedback.tone === 'warn' && styles.shopFeedbackTextWarn,
                ]}
              >
                {shopFeedback.text}
              </Text>
            </View>
          )}

          <Text style={styles.shopGroupLabel}>
            {activeLang === 'en'
              ? 'Water, Seeds & Sunshine Boosts'
              : activeLang === 'hi'
              ? 'पानी, बीज और जादुई बूस्ट'
              : 'પાણી, બીજ અને જાદુઈ બૂસ્ટ'}
          </Text>
          <View style={styles.shopGrid}>
            {GARDEN_SUPPLY_OFFERS.map((offer) => (
              <TouchableOpacity
                key={offer.id}
                testID={`garden-supply-${offer.id}`}
                style={styles.shopItemCard}
                onPress={() => handleBuySupply(offer)}
                activeOpacity={0.8}
              >
                <View style={styles.shopArtCircle}>
                  <ShopItemArt itemId={offer.id} size={36} />
                </View>
                <Text style={styles.shopItemTitle}>{offer.title[activeLang]}</Text>
                <Text style={styles.shopItemDesc}>{offer.subtitle[activeLang]}</Text>
                <View style={styles.shopBuyBadge}>
                  <GoldCoinIcon size={14} />
                  <Text style={styles.shopBuyBadgeText}>
                    {formatNumberDigits(offer.cost, activeLang)}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.shopGroupLabel, { marginTop: spacing.md }]}>
            {activeLang === 'en'
              ? '3D Garden Decorations'
              : activeLang === 'hi'
              ? '3D बगीचा सजावट'
              : '3D બગીચા શણગાર'}
          </Text>
          <View style={styles.shopGrid}>
            {GARDEN_DECORATION_ITEMS.map((decor) => {
              const owned = decorations.includes(decor.id);
              return (
                <TouchableOpacity
                  key={decor.id}
                  testID={`garden-decor-${decor.id}`}
                  style={[styles.shopItemCard, owned && styles.shopItemCardOwned]}
                  onPress={() => handleBuyDecoration(decor)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.shopArtCircle, owned && styles.shopArtCircleOwned]}>
                    <ShopItemArt itemId={decor.id} size={36} />
                  </View>
                  <Text style={styles.shopItemTitle}>{decor.title[activeLang]}</Text>
                  <Text style={styles.shopItemDesc}>{decor.subtitle[activeLang]}</Text>
                  {owned ? (
                    <View style={styles.shopOwnedBadge}>
                      <Text style={styles.shopOwnedText}>
                        {activeLang === 'en' ? 'Owned ✓' : activeLang === 'hi' ? 'सजाया हुआ ✓' : 'મળી ગયું ✓'}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.shopBuyBadge}>
                      <GoldCoinIcon size={14} />
                      <Text style={styles.shopBuyBadgeText}>
                        {formatNumberDigits(decor.cost, activeLang)}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* Harvest celebration modal */}
      <Modal visible={!!harvestModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.harvestBox, shadows.card]}>
            <View style={[styles.harvestEmoji, styles.rowCenter]}>
              <Art.FlowerArt size={48} />
              <Art.ButterflyArt size={48} />
              <Art.AppleArt size={48} />
            </View>
            <Text style={styles.harvestTitle}>{harvestModal}</Text>
            <Text style={styles.harvestDesc}>
              {activeLang === 'en'
                ? 'Your plant has fully grown with care and love! +25 coins'
                : activeLang === 'hi'
                ? 'आपकी देखभाल और प्यार से पौधा पूरी तरह खिल गया है! +२५ सिक्के'
                : 'તમારા પ્રેમ અને પાણીથી છોડ સંપૂર્ણ ખીલી ગયો છે! +૨૫ સિક્કા'}
            </Text>
            <TouchableOpacity
              style={styles.harvestCloseBtn}
              onPress={() => setHarvestModal(null)}
            >
              <Text style={styles.harvestCloseText}>
                {activeLang === 'en' ? 'Awesome! Great!' : activeLang === 'hi' ? 'अरे वाह! बहुत खूब!' : 'અરે વાહ! ખુબ સરસ!'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl * 2,
  },
  statusBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: spacing.md,
    marginBottom: spacing.md,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 7,
    borderBottomColor: '#E6DCF2',
    shadowColor: '#32235A',
    shadowOffset: { width: 2, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
    borderRadius: 26,
  },
  statusCol: {
    alignItems: 'center',
  },
  statusVal: {
    fontSize: 18,
    fontWeight: '900',
    color: '#2B2757',
  },
  statusLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#5F5A8E',
  },
  statusDivider: {
    width: 1,
    height: 36,
    backgroundColor: '#EFE9FA',
  },
  tipCard: {
    padding: spacing.md,
    marginBottom: spacing.xl,
    backgroundColor: '#FFF3C6',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 5,
    borderBottomColor: '#F5DCA8',
  },
  tipText: {
    lineHeight: 18,
    fontSize: 15,
    fontWeight: '800',
    color: '#6B3B00',
  },
  sectionTitle: {
    marginBottom: spacing.md,
    fontSize: 21,
    fontWeight: '900',
    color: '#2B2757',
  },
  plantsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  plantCard: {
    width: '47%',
    padding: spacing.md,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 7,
    borderBottomColor: '#A5E496',
    shadowColor: '#32235A',
    shadowOffset: { width: 2, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
    backgroundColor: '#F1FBEE',
    borderRadius: 28,
  },
  potVisual: {
    alignItems: 'center',
    marginVertical: spacing.xs,
  },
  plantEmoji: {
    height: 64,
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginBottom: -8,
  },
  potGraphic: {
    alignItems: 'center',
    marginTop: 4,
  },
  potRim: {
    width: 44,
    height: 8,
    borderColor: '#B45309',
    backgroundColor: '#FF9A5C',
    borderRadius: 6,
    borderWidth: 0,
    borderBottomWidth: 3,
    borderBottomColor: '#D9682B',
  },
  potBody: {
    width: 36,
    height: 22,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    marginTop: -1,
    borderColor: '#92400E',
    backgroundColor: '#F07A3A',
    borderWidth: 0,
    borderBottomWidth: 4,
    borderBottomColor: '#B9531F',
  },
  plantName: {
    marginTop: 4,
    fontSize: 18,
    fontWeight: '900',
    color: '#2B2757',
  },
  plantStageTag: {
    marginTop: 2,
    fontSize: 14,
    fontWeight: '900',
    color: '#46A835',
  },
  plantDesc: {
    textAlign: 'center',
    marginVertical: spacing.xs,
    fontSize: 14,
    fontWeight: '700',
    color: '#5F5A8E',
  },
  waterBtn: {
    backgroundColor: '#2D93D6',
    borderTopWidth: 2,
    borderTopColor: '#5CC6FF',
    borderBottomWidth: 5,
    borderBottomColor: '#1F6FA8',
    minHeight: 44,
    justifyContent: 'center',
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.full,
    width: '100%',
    alignItems: 'center',
    marginTop: 4,
  },
  waterBtnDisabled: {
    backgroundColor: '#CFC9E6',
    borderTopColor: '#E6E1F5',
    borderBottomColor: '#ADA6D6',
  },
  waterBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  seedSection: {
    padding: spacing.lg,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 7,
    borderBottomColor: '#E6DCF2',
    shadowColor: '#32235A',
    shadowOffset: { width: 2, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
    borderRadius: 28,
  },
  seedSectionTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#2B2757',
  },
  seedSectionDesc: {
    marginVertical: 4,
    fontSize: 15,
    fontWeight: '700',
    color: '#5F5A8E',
  },
  seedChoicesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  seedChoiceBtn: {
    width: '30%',
    padding: spacing.sm,
    alignItems: 'center',
    backgroundColor: '#FFF0D9',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 6,
    borderBottomColor: '#FFCE85',
    borderRadius: 22,
  },
  seedChoiceIcon: {
    alignItems: 'center',
  },
  seedChoiceName: {
    marginTop: 2,
    fontSize: 15,
    fontWeight: '900',
    color: '#2B2757',
  },
  seedCost: {
    marginTop: 2,
    fontSize: 14,
    fontWeight: '900',
    color: '#2F7F22',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    backgroundColor: 'rgba(40, 30, 90, 0.62)',
  },
  harvestBox: {
    padding: spacing.xl,
    alignItems: 'center',
    maxWidth: 360,
    width: '100%',
    backgroundColor: '#FFF9F0',
    borderRadius: 30,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    borderBottomWidth: 9,
    borderBottomColor: '#E8D3B4',
  },
  harvestEmoji: {
    marginBottom: spacing.md,
  },
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  harvestTitle: {
    textAlign: 'center',
    marginBottom: spacing.xs,
    fontSize: 23,
    fontWeight: '900',
    color: '#46A835',
  },
  harvestDesc: {
    textAlign: 'center',
    marginBottom: spacing.lg,
    fontSize: 15,
    fontWeight: '700',
    color: '#2B2757',
  },
  harvestCloseBtn: {
    backgroundColor: '#46A835',
    borderTopWidth: 2,
    borderTopColor: '#7FD86C',
    borderBottomWidth: 6,
    borderBottomColor: '#2F7F22',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.full,
  },
  harvestCloseText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },
  lawnCard: {
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 7,
    borderBottomColor: '#7FD86C',
    shadowColor: '#32235A',
    shadowOffset: { width: 2, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
    backgroundColor: '#E3F7DE',
    borderRadius: 28,
  },
  lawnHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  lawnTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#1F5A14',
  },
  lawnCountBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.full,
    backgroundColor: '#7FD86C',
    borderWidth: 0,
    borderTopWidth: 2,
    borderTopColor: '#A5E496',
    borderBottomWidth: 4,
    borderBottomColor: '#46A835',
  },
  lawnCountText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#1F5A14',
  },
  lawnSceneBox: {
    position: 'relative',
    overflow: 'hidden',
    height: 124,
    borderRadius: 22,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  lawnItemsOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 8,
    height: 60,
  },
  lawnDecorSlot: {
    position: 'absolute',
    bottom: 2,
  },
  lawnDecorLeft: {
    left: 24,
    bottom: 6,
  },
  lawnDecorCenter: {
    left: '50%',
    marginLeft: -24,
    bottom: 4,
  },
  lawnDecorRight: {
    right: 26,
    bottom: 22,
  },
  lawnEmptyHint: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 10,
    alignItems: 'center',
  },
  lawnEmptyText: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    overflow: 'hidden',
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '800',
    color: '#1F5A14',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: radii.full,
  },
  shopSection: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 7,
    borderBottomColor: '#FFCE85',
    shadowColor: '#32235A',
    shadowOffset: { width: 2, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
    backgroundColor: '#FFF8EC',
    borderRadius: 28,
  },
  shopHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  shopTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#6B3300',
  },
  shopSubtitle: {
    marginTop: 2,
    fontSize: 14,
    fontWeight: '700',
    color: '#5F5A8E',
  },
  shopCoinPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderColor: '#F59E0B',
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#FFD84A',
    borderWidth: 0,
    borderTopWidth: 2,
    borderTopColor: '#FFE88A',
    borderBottomWidth: 4,
    borderBottomColor: '#D9A000',
    borderRadius: radii.full,
  },
  shopCoinText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#6B3300',
  },
  shopFeedbackBanner: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
    borderRadius: 20,
    borderWidth: 2,
    borderBottomWidth: 5,
  },
  shopFeedbackSuccess: {
    backgroundColor: '#E3F7DE',
    borderColor: '#FFFFFF',
    borderBottomColor: '#7FD86C',
  },
  shopFeedbackWarn: {
    backgroundColor: '#FFF3C6',
    borderColor: '#FFFFFF',
    borderBottomColor: '#FFCF45',
  },
  shopFeedbackText: {
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
    color: '#1F5A14',
  },
  shopFeedbackTextWarn: {
    color: '#6B3B00',
  },
  shopGroupLabel: {
    marginBottom: spacing.sm,
    fontSize: 16,
    fontWeight: '900',
    color: '#2B2757',
  },
  shopGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  shopItemCard: {
    width: '48%',
    padding: spacing.sm,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderBottomWidth: 6,
    borderBottomColor: '#FFCE85',
  },
  shopItemCardOwned: {
    backgroundColor: '#F1FBEE',
    borderColor: '#FFFFFF',
    borderBottomColor: '#7FD86C',
  },
  shopArtCircle: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    borderColor: '#FDE68A',
    borderRadius: 28,
    backgroundColor: '#FFF3C6',
    borderWidth: 0,
    borderBottomWidth: 3,
    borderBottomColor: '#F5DCA8',
  },
  shopArtCircleOwned: {
    borderColor: '#A5E496',
    backgroundColor: '#E3F7DE',
    borderBottomColor: '#A5E496',
  },
  shopItemTitle: {
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '900',
    color: '#2B2757',
  },
  shopItemDesc: {
    textAlign: 'center',
    marginTop: 2,
    marginBottom: spacing.xs,
    fontSize: 14,
    fontWeight: '700',
    color: '#5F5A8E',
  },
  shopBuyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderColor: '#F59E0B',
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#FFD84A',
    borderWidth: 0,
    borderTopWidth: 2,
    borderTopColor: '#FFE88A',
    borderBottomWidth: 4,
    borderBottomColor: '#D9A000',
    borderRadius: radii.full,
  },
  shopBuyBadgeText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#6B3300',
  },
  shopOwnedBadge: {
    borderColor: '#4ADE80',
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#7FD86C',
    borderWidth: 0,
    borderTopWidth: 2,
    borderTopColor: '#A5E496',
    borderBottomWidth: 4,
    borderBottomColor: '#46A835',
    borderRadius: radii.full,
  },
  shopOwnedText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#1F5A14',
  },
});
