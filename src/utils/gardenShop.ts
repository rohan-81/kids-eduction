import type { AppLanguage } from '../types';

export interface GardenSupplyOffer {
  id: 'water-pack' | 'seed-pack' | 'magic-bloom';
  cost: number;
  amount: number;
  title: Record<AppLanguage, string>;
  subtitle: Record<AppLanguage, string>;
}

export interface GardenDecorationItem {
  id: 'decor-butterfly' | 'decor-rainbow' | 'decor-birdhouse' | 'decor-fountain';
  cost: number;
  title: Record<AppLanguage, string>;
  subtitle: Record<AppLanguage, string>;
}

export const GARDEN_SUPPLY_OFFERS: GardenSupplyOffer[] = [
  {
    id: 'water-pack',
    cost: 10,
    amount: 5,
    title: {
      en: '+5 Water Drops',
      gu: '+૫ પાણીનાં ટીપાં',
      hi: '+५ पानी की बूंदें',
    },
    subtitle: {
      en: 'Refill watering can',
      gu: 'ઝારી ભરો',
      hi: 'फव्वारा भरें',
    },
  },
  {
    id: 'seed-pack',
    cost: 15,
    amount: 3,
    title: {
      en: '+3 Seed Pouches',
      gu: '+૩ બીજ પેક',
      hi: '+३ बीज पैक',
    },
    subtitle: {
      en: 'Plant more flowers',
      gu: 'વધુ ફૂલો વાવો',
      hi: 'और फूल उगाएं',
    },
  },
  {
    id: 'magic-bloom',
    cost: 20,
    amount: 1,
    title: {
      en: 'Magic Sunshine Grow',
      gu: 'જાદુઈ સૂર્યપ્રકાશ',
      hi: 'जादुई धूप खाद',
    },
    subtitle: {
      en: 'Instant stage boost!',
      gu: 'તરત છોડ વધારો!',
      hi: 'तुरंत पौधा बढ़ाएं!',
    },
  },
];

export const GARDEN_DECORATION_ITEMS: GardenDecorationItem[] = [
  {
    id: 'decor-butterfly',
    cost: 15,
    title: {
      en: 'Friendly Butterflies',
      gu: 'રંગીન પતંગિયાં',
      hi: 'प्यारी तितलियाँ',
    },
    subtitle: {
      en: 'Flutter in the garden',
      gu: 'બગીચામાં ઉડે છે',
      hi: 'बगीचे में उड़ती हैं',
    },
  },
  {
    id: 'decor-rainbow',
    cost: 25,
    title: {
      en: 'Rainbow Sky Arch',
      gu: 'મેઘધનુષ કમાન',
      hi: 'इंद्रधनुष आर्च',
    },
    subtitle: {
      en: 'Colorful sky glow',
      gu: 'રંગબેરંગી આકાશ',
      hi: 'रंगीन आकाश की चमक',
    },
  },
  {
    id: 'decor-birdhouse',
    cost: 30,
    title: {
      en: 'Cozy Birdhouse',
      gu: 'ચકલી ઘર',
      hi: 'चिड़िया का घर',
    },
    subtitle: {
      en: 'Singing garden birds',
      gu: 'મીઠાં પક્ષીઓનો માળો',
      hi: 'गाती चिड़ियों का घर',
    },
  },
  {
    id: 'decor-fountain',
    cost: 40,
    title: {
      en: 'Wishing Fountain',
      gu: 'જાદુઈ ફુવારો',
      hi: 'जादुई फव्वारा',
    },
    subtitle: {
      en: 'Sparkling garden centerpiece',
      gu: 'ચમકતો સુંદર ફુવારો',
      hi: 'चमकता सुंदर फव्वारा',
    },
  },
];

