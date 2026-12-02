import { soundEffects } from '../services/soundEffects';
import { STICKER_SCENES, StickerItem, StickerScene, getStickerName } from '../data/stickersData';
import type { AgeGroup, AppLanguage } from '../types';

export interface PlacedSceneSticker {
  id: string;
  stickerId: string;
  x: number;
  y: number;
  sceneId: string;
  scale: number;
}

export const MIN_STICKER_SCALE = 0.65;
export const MAX_STICKER_SCALE = 1.75;
export const DEFAULT_STICKER_SCALE = 1.0;

export function clampScenePercent(value: number): number {
  if (!Number.isFinite(value)) return 50;
  return Math.max(8, Math.min(92, Math.round(value * 10) / 10));
}

export function clampStickerScale(value?: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_STICKER_SCALE;
  return Math.max(MIN_STICKER_SCALE, Math.min(MAX_STICKER_SCALE, Math.round(value * 100) / 100));
}

const ANIMAL_SOUND_BY_STICKER: Record<string, string> = {
  'stk-lion': 'lion',
  'stk-elephant': 'elephant',
  'stk-bunny': 'rabbit',
  'stk-fox': 'fox',
  'stk-panda': 'panda',
  'stk-monkey': 'monkey',
  'stk-parrot': 'parrot',
};

export function getStickerAnimalSoundKey(stickerId: string): string | null {
  return ANIMAL_SOUND_BY_STICKER[stickerId] || null;
}

const STICKER_SOUND_CUE: Record<string, { en: string; gu: string; hi: string }> = {
  'stk-lion': { en: 'Roar! I am the brave Lion!', gu: 'ગર્જના! હું બહાદુર સિંહ છું!', hi: 'दहाड़! मैं बहादुर शेर हूँ!' },
  'stk-elephant': { en: 'Trumpet! Happy big Elephant!', gu: 'પાઉં-પાઉં! ખુશખુશાલ મોટો હાથી!', hi: 'चिंघाड़! खुश नटखट हाथी!' },
  'stk-bunny': { en: 'Hop hop! Fluffy Bunny says hello!', gu: 'કૂદકા મારતું સફેદ સસલું હેલો કહે છે!', hi: 'कूद-कूद! प्यारा खरगोश नमस्ते कहता है!' },
  'stk-butterfly': { en: 'Flutter flutter! Colorful Butterfly!', gu: 'ફરર ફરર ઉડતું રંગબેરંગી પતંગિયું!', hi: 'फड़फड़ उड़ती रंग-बिरंगी तितली!' },
  'stk-fox': { en: 'Yip yip! Clever Orange Fox!', gu: 'ચાલાક અને ચતુર નારંગી શિયાળ!', hi: 'चालाक और प्यारी लोमड़ी!' },
  'stk-panda': { en: 'Munch munch! Cuddly Panda!', gu: 'વાંસ ખાતું વ્હાલું પાંડા રીંછ!', hi: 'चटर-पटर खाता प्यारा पांडा!' },
  'stk-monkey': { en: 'Ooh ooh aah! Playful Monkey!', gu: 'હૂપ હૂપ કરતો મસ્તીખોર વાંદરો!', hi: 'हूप-हूप करता नटखट बंदर!' },
  'stk-parrot': { en: 'Squawk! Singing Green Parrot!', gu: 'મીઠું મીઠું બોલતો લીલો પોપટ!', hi: 'टें-टें कर मीठा गाता तोता!' },
  'stk-rocket': { en: 'Whoosh! 3, 2, 1, blast off Rocket!', gu: 'ઝૂમ! ૩, ૨, ૧, રોકેટ આકાશમાં ઉડ્યું!', hi: 'ज़ूम! ३, २, १, रॉकेट अंतरिक्ष में उड़ा!' },
  'stk-star': { en: 'Twinkle twinkle! Golden Star glows!', gu: 'ટમટમ ચમકતો સોનેરી તારો!', hi: 'टिमटिम चमकता प्यारा तारा!' },
  'stk-moon': { en: 'Shining crescent Moon smiles!', gu: 'ચમકતા ચંદામામા મીઠું હસે છે!', hi: 'चमकते चंदा मामा मुस्कुराए!' },
  'stk-astronaut': { en: 'Floating happily in space!', gu: 'અવકાશમાં મજાથી તરતો યાત્રી!', hi: 'अंतरिक्ष में मज़े से तैरता यात्री!' },
  'stk-ufo': { en: 'Beep boop! Friendly Alien UFO!', gu: 'બીપ બૂપ! ચમકતી ઉડતી રકાબી!', hi: 'बीप-बूप! प्यारी उड़न तश्तरी!' },
  'stk-saturn': { en: 'Spinning rings around Saturn!', gu: 'શનિ ગ્રહના સુંદર વલયો ફરે છે!', hi: 'शनि ग्रह के सुंदर छल्ले घूमते हैं!' },
  'stk-crown': { en: 'Sparkle! Royal Golden Crown!', gu: 'ચમકતો શાહી સોનાનો મુગટ!', hi: 'चमकता शाही सोने का ताज!' },
  'stk-rainbow': { en: 'Seven bright colors in the Rainbow!', gu: 'મેઘધનુષના સાત સુંદર રંગો!', hi: 'इंद्रधनुष के सात प्यारे रंग!' },
  'stk-unicorn': { en: 'Sparkle neigh! Magical Unicorn!', gu: 'રંગીન પાંખોવાળો જાદુઈ ઘોડો ચમકે છે!', hi: 'चमकता हुआ जादुई यूनिकॉर्न!' },
  'stk-wand': { en: 'Abracadabra! Magic Wand sparks!', gu: 'આબરા-કા-ડાબરા! ચમકતી જાદુઈ લાકડી!', hi: 'आबरा-का-डाबरा! जादुई छड़ी!' },
  'stk-gem': { en: 'Shining Crystal Gem glitters!', gu: 'ચમકતો સુંદર હીરો ઝળહળે છે!', hi: 'चमकता प्यारा हीरा झिलमिलाया!' },
  'stk-icecream': { en: 'Yum yum! Sweet Ice Cream scoop!', gu: 'યમ યમ! ઠંડી અને મીઠી આઈસ્ક્રીમ!', hi: 'यम-यम! ठंडी मीठी आइसक्रीम!' },
  'stk-teddy': { en: 'Big warm hug from Teddy Bear!', gu: 'વ્હાલા ટેડી બેરનું મીઠું આલિંગન!', hi: 'प्यारे टेडी बियर की झप्पी!' },
  'stk-cake': { en: 'Hooray! Sweet Celebration Cake!', gu: 'હુરે! જન્મદિવસની મીઠી કેક!', hi: 'हुर्रे! जश्न का मीठा केक!' },
  'stk-balloon': { en: 'Pop pop! Floating Party Balloon!', gu: 'ઊંચે ઉડતો રંગીન ફુગ્ગો!', hi: 'ऊपर उड़ता रंगीन गुब्बारा!' },
  'stk-guitar': { en: 'Strum strum! Happy Guitar song!', gu: 'ઝણઝણ વાગતું મીઠું ગીત ગિટાર!', hi: 'झनझन बजता प्यारा गिटार!' },
};

const SCENE_LOCATIVE: Record<string, { en: string; gu: string; hi: string }> = {
  park: { en: 'in Sunny Garden Park', gu: 'તડકાવાળા બગીચામાં', hi: 'धूपदार बगीचे में' },
  space: { en: 'in Cosmic Galaxy', gu: 'અંતરિક્ષ આકાશમાં', hi: 'अंतरिक्ष गैलेक्सी में' },
  ocean: { en: 'at Ocean Reef', gu: 'સમુદ્ર સફારીમાં', hi: 'सागर रीफ सफारी में' },
  castle: { en: 'at Fairy Castle', gu: 'જાદુઈ પરી મહેલમાં', hi: 'जादुई परी महल में' },
  mountain: { en: 'on Snowy Mountain', gu: 'બર્ફીલા પર્વત પર', hi: 'बर्फीले पर्वत पर' },
  dino: { en: 'in Dino Valley', gu: 'ડાયનાસોર ખીણમાં', hi: 'डायनासोर घाटी में' },
};

const GU_VERB_BY_STICKER: Record<string, 'આવ્યો' | 'આવી' | 'આવ્યું'> = {
  'stk-lion': 'આવ્યો',
  'stk-elephant': 'આવ્યો',
  'stk-monkey': 'આવ્યો',
  'stk-parrot': 'આવ્યો',
  'stk-star': 'આવ્યો',
  'stk-moon': 'આવ્યો',
  'stk-astronaut': 'આવ્યો',
  'stk-saturn': 'આવ્યો',
  'stk-crown': 'આવ્યો',
  'stk-unicorn': 'આવ્યો',
  'stk-gem': 'આવ્યો',
  'stk-teddy': 'આવ્યો',
  'stk-balloon': 'આવ્યો',
  'stk-ufo': 'આવી',
  'stk-wand': 'આવી',
  'stk-icecream': 'આવી',
  'stk-cake': 'આવી',
  'stk-bunny': 'આવ્યું',
  'stk-butterfly': 'આવ્યું',
  'stk-fox': 'આવ્યું',
  'stk-panda': 'આવ્યું',
  'stk-rocket': 'આવ્યું',
  'stk-rainbow': 'આવ્યું',
  'stk-guitar': 'આવ્યું',
};

const HI_FEM_STICKERS = new Set(['stk-butterfly', 'stk-fox', 'stk-ufo', 'stk-wand', 'stk-icecream']);

/**
 * Plays a sticker's matching real animal recording (when available) or playful WebAudio chime.
 */
export async function playStickerEffect(sticker: StickerItem): Promise<void> {
  const animalKey = getStickerAnimalSoundKey(sticker.id);
  if (animalKey) {
    const played = await soundEffects.playAnimalSound(animalKey, 1800);
    if (played) return;
  }

  if (sticker.category === 'space') {
    soundEffects.playLevelUp();
  } else if (sticker.category === 'magic') {
    soundEffects.playWheelJackpot();
  } else if (sticker.category === 'treats') {
    soundEffects.playCorrectSound();
  } else {
    soundEffects.playTadaaa();
  }
}

/**
 * Generates a spoken trilingual story line tailored by standard (`2-4`, `4-6`, `6-8`) and sequence step.
 */
export function buildStickerStoryLine(
  sticker: StickerItem,
  scene: StickerScene,
  language: AppLanguage,
  ageGroup: AgeGroup,
  stepIndex: number,
  totalSteps: number
): string {
  const stickerName = getStickerName(sticker, language);
  const sceneName = scene.name[language] || scene.name.en;
  const locative = SCENE_LOCATIVE[scene.id]?.[language] || (
    language === 'gu' ? `${sceneName}માં` : language === 'hi' ? `${sceneName} में` : `in ${sceneName}`
  );
  const cue = STICKER_SOUND_CUE[sticker.id]?.[language] || stickerName;

  if (ageGroup === '2-4') {
    return cue;
  }

  if (ageGroup === '4-6') {
    if (language === 'gu') {
      return `જુઓ ${locative} ${stickerName}! ${cue}`;
    }
    if (language === 'hi') {
      return `देखो ${locative} ${stickerName}! ${cue}`;
    }
    return `Look ${locative}, here is ${stickerName}! ${cue}`;
  }

  // Standard 6-8 (Class 3-5): richer narrative transition words (First / Next / Finally)
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === totalSteps - 1 && totalSteps > 1;
  if (language === 'gu') {
    const lead = isFirst ? 'સૌ પ્રથમ,' : isLast ? 'અને અંતે,' : 'પછી,';
    const verb = GU_VERB_BY_STICKER[sticker.id] || 'આવ્યું';
    return `${lead} ${locative} ${stickerName} ${verb}! ${cue}`;
  }
  if (language === 'hi') {
    const lead = isFirst ? 'सबसे पहले,' : isLast ? 'और आखिर में,' : 'फिर,';
    const verb = HI_FEM_STICKERS.has(sticker.id) ? 'आई' : 'आया';
    return `${lead} ${locative} ${stickerName} ${verb}! ${cue}`;
  }
  const lead = isFirst ? 'First,' : isLast ? 'Finally,' : 'Next,';
  return `${lead} ${stickerName} arrived ${locative}! ${cue}`;
}

export interface SceneVisualTheme {
  id: string;
  skyTop: string;
  skyBottom: string;
  hillBack: string;
  hillFront: string;
  accent: string;
  badgeBg: string;
  badgeText: string;
  isNight: boolean;
}

export const BONUS_STICKER_SCENES: StickerScene[] = [
  {
    id: 'mountain',
    name: {
      en: 'Snowy Mountain',
      gu: 'બર્ફીલો પર્વત',
      hi: 'बर्फीला पर्वत',
    },
    icon: '🏔️',
    bgColor: '#E0F2FE',
    groundColor: '#93C5FD',
    decorEmojis: ['❄️', '🏔️', '🌲', '☁️'],
  },
  {
    id: 'dino',
    name: {
      en: 'Dino Valley',
      gu: 'ડાયનાસોર ખીણ',
      hi: 'डायनासोर घाटी',
    },
    icon: '🦕',
    bgColor: '#FEF3C7',
    groundColor: '#4ADE80',
    decorEmojis: ['🌋', '🌴', '🦕', '☀️'],
  },
];

export const ALL_STICKER_SCENES: StickerScene[] = [...STICKER_SCENES, ...BONUS_STICKER_SCENES];

const SCENE_COIN_PRICES: Record<string, number> = {
  mountain: 35,
  dino: 45,
};

export function getSceneCoinPrice(sceneId: string): number {
  return SCENE_COIN_PRICES[sceneId] ?? 0;
}

const PREMIUM_STICKER_PRICES: Record<string, number> = {
  'stk-unicorn': 50,
  'stk-astronaut': 45,
  'stk-ufo': 45,
  'stk-saturn': 40,
  'stk-wand': 40,
  'stk-gem': 35,
  'stk-cake': 35,
  'stk-guitar': 35,
  'stk-balloon': 25,
};

const CATEGORY_DEFAULT_PRICE: Record<string, number> = {
  animals: 25,
  space: 35,
  magic: 40,
  treats: 30,
};

export function getStickerCoinPrice(stickerId: string, category: string = 'animals'): number {
  return PREMIUM_STICKER_PRICES[stickerId] ?? CATEGORY_DEFAULT_PRICE[category] ?? 30;
}

const SCENE_THEMES: Record<string, SceneVisualTheme> = {
  park: {
    id: 'park',
    skyTop: '#BAE6FD',
    skyBottom: '#ECFEFF',
    hillBack: '#86EFAC',
    hillFront: '#34D399',
    accent: '#F59E0B',
    badgeBg: '#FEF3C7',
    badgeText: '#B45309',
    isNight: false,
  },
  space: {
    id: 'space',
    skyTop: '#1E1B4B',
    skyBottom: '#4338CA',
    hillBack: '#312E81',
    hillFront: '#4F46E5',
    accent: '#FDE047',
    badgeBg: '#E0E7FF',
    badgeText: '#3730A3',
    isNight: true,
  },
  ocean: {
    id: 'ocean',
    skyTop: '#7DD3FC',
    skyBottom: '#22D3EE',
    hillBack: '#0EA5E9',
    hillFront: '#FCD34D',
    accent: '#FFFFFF',
    badgeBg: '#CFFAFE',
    badgeText: '#0E7490',
    isNight: false,
  },
  castle: {
    id: 'castle',
    skyTop: '#DDD6FE',
    skyBottom: '#FCE7F3',
    hillBack: '#C084FC',
    hillFront: '#A855F7',
    accent: '#F472B6',
    badgeBg: '#FAE8FF',
    badgeText: '#86198F',
    isNight: false,
  },
  mountain: {
    id: 'mountain',
    skyTop: '#93C5FD',
    skyBottom: '#E0F2FE',
    hillBack: '#CBD5E1',
    hillFront: '#38BDF8',
    accent: '#0284C7',
    badgeBg: '#E0F2FE',
    badgeText: '#0369A1',
    isNight: false,
  },
  dino: {
    id: 'dino',
    skyTop: '#FDE68A',
    skyBottom: '#FFEDD5',
    hillBack: '#65A30D',
    hillFront: '#22C55E',
    accent: '#EA580C',
    badgeBg: '#FFEDD5',
    badgeText: '#9A3412',
    isNight: false,
  },
};

export function getSceneVisualTheme(sceneId: string): SceneVisualTheme {
  return SCENE_THEMES[sceneId] || SCENE_THEMES.park;
}

export function getSceneById(sceneId: string): StickerScene {
  return ALL_STICKER_SCENES.find((s) => s.id === sceneId) || STICKER_SCENES[0];
}

export function getStandardSceneCopy(
  ageGroup: AgeGroup,
  language: AppLanguage
): { badge: string; title: string; subtitle: string; cta: string } {
  if (ageGroup === '2-4') {
    return {
      badge: language === 'gu' ? 'પ્રી-સ્કૂલ સ્ટુડિયો' : language === 'hi' ? 'प्री-स्कूल स्टूडियो' : 'PRE-SCHOOL STUDIO',
      title: language === 'gu' ? '3D સ્ટીકર સીન મેકર' : language === 'hi' ? '3D स्टिकर सीन मेकर' : '3D Sticker Scene Maker',
      subtitle:
        language === 'gu'
          ? 'પ્રાણીઓ અને રમકડાં મૂકો, અવાજ સાંભળો!'
          : language === 'hi'
            ? 'जानवर व खिलौने लगाएं, मज़ेदार आवाज़ सुनें!'
            : 'Place 3D stickers & tap Play Story to hear sounds!',
      cta: language === 'gu' ? 'સીન બનાવો →' : language === 'hi' ? 'सीन बनाएं →' : 'Create Scene →',
    };
  }
  if (ageGroup === '6-8') {
    return {
      badge: language === 'gu' ? 'ધોરણ ૩-૫ ક્રિએટિવ' : language === 'hi' ? 'कक्षा ३-५ क्रिएटिव' : 'CLASS 3-5 CREATOR',
      title: language === 'gu' ? '3D સ્ટોરી સીન સ્ટુડિયો' : language === 'hi' ? '3D स्टोरी सीन स्टूडियो' : '3D Story Scene Studio',
      subtitle:
        language === 'gu'
          ? 'પાર્ક, સ્પેસ, સમુદ્ર અને કિલ્લામાં વાર્તા રચો અને કાર્ડ સેવ કરો!'
          : language === 'hi'
            ? 'पार्क, अंतरिक्ष, समुद्र व महल में कहानी रचें और कार्ड सेव करें!'
            : 'Build worlds in Park, Space, Ocean & Castle, then play story & save keepsake!',
      cta: language === 'gu' ? 'સ્ટુડિયો ખોલો →' : language === 'hi' ? 'स्टूडियो खोलें →' : 'Open Studio →',
    };
  }
  return {
    badge: language === 'gu' ? 'ધોરણ ૧-૨ સ્ટુડિયો' : language === 'hi' ? 'कक्षा १-२ स्टूडियो' : 'CLASS 1-2 STUDIO',
    title: language === 'gu' ? '3D સ્ટીકર સીન મેકર' : language === 'hi' ? '3D स्टिकर सीन मेकर' : '3D Sticker Scene Maker',
    subtitle:
      language === 'gu'
        ? 'તમારા સ્ટીકરો ખેંચો, મોટા-નાના કરો અને વાર્તા સાંભળો!'
        : language === 'hi'
          ? 'अपने स्टिकर खींचें, बड़ा-छोटा करें और कहानी सुनें!'
          : 'Drag & resize 3D stickers across 4 scenes, play your story & save card!',
    cta: language === 'gu' ? 'સીન બનાવો →' : language === 'hi' ? 'सीन बनाएं →' : 'Make Scene →',
  };
}

