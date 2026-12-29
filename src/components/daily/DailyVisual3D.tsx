import React from 'react';
import { Image } from 'expo-image';
import Svg, { Circle, Ellipse, Path, Polygon, Rect } from 'react-native-svg';
import {
  AlarmClockArt,
  BalloonsArt,
  CandyArt,
  DropArt,
  FishArt,
  FlowerArt,
  MoonArt,
  MusicArt,
  PaletteArt,
  RainbowArt,
  RoseArt,
  SunArt,
  SunflowerArt,
  UmbrellaArt,
} from '../art3d/Art3D';

const WEBP_3D_MAP: Record<string, number> = {
  '🍎': require('../../../assets/images/daily/lesson-apple.webp'),
  '🍌': require('../../../assets/images/daily/lesson-banana.webp'),
  '🍇': require('../../../assets/images/daily/lesson-grapes.webp'),
  '🥭': require('../../../assets/images/daily/lesson-mango.webp'),
  '🍍': require('../../../assets/images/daily/lesson-pineapple.webp'),
  '🍓': require('../../../assets/images/daily/lesson-strawberry.webp'),
  '🍉': require('../../../assets/images/daily/lesson-watermelon.webp'),
  '🍊': require('../../../assets/images/daily/lesson-orange.webp'),
  '🍋': require('../../../assets/images/cloud/daily_lemon.webp'),
  '🥥': require('../../../assets/images/cloud/daily_coconut.webp'),
  '🪁': require('../../../assets/images/cloud/daily_kite.webp'),
  '🐘': require('../../../assets/images/3d_style/avatar_3d_elephant.webp'),
  '🦚': require('../../../assets/images/daily/peacock.webp'),
  '📚': require('../../../assets/images/cloud/new_icon_book.webp'),
  '🎁': require('../../../assets/images/rewards/gift.webp'),
};

const ART3D_MAP: Record<string, React.ComponentType<{ size?: number }>> = {
  '☀️': SunArt,
  '🌙': MoonArt,
  '☂️': UmbrellaArt,
  '🐟': FishArt,
  '🕰️': AlarmClockArt,
  '🌼': SunflowerArt,
  '🌺': RoseArt,
  '🌸': FlowerArt,
  '🌷': RoseArt,
  '🎶': MusicArt,
  '🎈': BalloonsArt,
  '🎨': PaletteArt,
  '💧': DropArt,
  '🍬': CandyArt,
  '🌈': RainbowArt,
};

function ClayToySvg({ kind, size }: { kind: string; size: number }) {
  switch (kind) {
    case '🐝':
      return (
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Ellipse cx="38" cy="30" rx="14" ry="18" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="2" transform="rotate(-18 38 30)" />
          <Ellipse cx="62" cy="30" rx="14" ry="18" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="2" transform="rotate(18 62 30)" />
          <Ellipse cx="50" cy="60" rx="28" ry="22" fill="#CA8A04" />
          <Ellipse cx="50" cy="56" rx="28" ry="22" fill="#FACC15" stroke="#B45309" strokeWidth="2" />
          <Rect x="36" y="36" width="8" height="40" rx="4" fill="#1E293B" />
          <Rect x="54" y="36" width="8" height="40" rx="4" fill="#1E293B" />
          <Circle cx="30" cy="52" r="3.5" fill="#1E293B" />
          <Path d="M26,61 Q30,66 34,61" fill="none" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
          <Ellipse cx="44" cy="44" rx="8" ry="3.5" fill="#FFFFFF" opacity="0.55" />
        </Svg>
      );
    case '🚂':
      return (
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Rect x="16" y="44" width="52" height="28" rx="8" fill="#DC2626" stroke="#991B1B" strokeWidth="2" />
          <Rect x="50" y="24" width="28" height="48" rx="7" fill="#2563EB" stroke="#1E40AF" strokeWidth="2" />
          <Rect x="56" y="31" width="16" height="14" rx="3" fill="#BAE6FD" />
          <Rect x="22" y="24" width="12" height="22" rx="4" fill="#F59E0B" stroke="#B45309" strokeWidth="2" />
          <Circle cx="28" cy="14" r="6" fill="#E2E8F0" />
          <Circle cx="38" cy="10" r="4.5" fill="#F1F5F9" />
          <Circle cx="30" cy="76" r="11" fill="#1E293B" stroke="#FACC15" strokeWidth="3" />
          <Circle cx="62" cy="76" r="13" fill="#1E293B" stroke="#FACC15" strokeWidth="3" />
        </Svg>
      );
    case '🕯️':
      return (
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Circle cx="50" cy="24" r="16" fill="#FEF08A" opacity="0.45" />
          <Path d="M50,10 Q61,24 50,36 Q39,24 50,10 Z" fill="#F97316" />
          <Path d="M50,16 Q56,25 50,33 Q44,25 50,16 Z" fill="#FEF08A" />
          <Rect x="34" y="40" width="32" height="48" rx="9" fill="#E2E8F0" />
          <Rect x="34" y="38" width="32" height="46" rx="9" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="2" />
          <Path d="M36,42 Q44,54 50,45 Q58,56 64,42 L64,48 L36,48 Z" fill="#FDE68A" />
        </Svg>
      );
    case '🪔':
      return (
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Circle cx="50" cy="30" r="18" fill="#FEF08A" opacity="0.45" />
          <Path d="M50,14 Q62,30 50,44 Q38,30 50,14 Z" fill="#F97316" />
          <Path d="M50,21 Q56,31 50,41 Q44,31 50,21 Z" fill="#FEF08A" />
          <Path d="M16,56 Q50,86 84,56 Q68,52 50,58 Q32,52 16,56 Z" fill="#B45309" />
          <Path d="M16,52 Q50,82 84,52 Q68,46 50,52 Q32,46 16,52 Z" fill="#D97706" stroke="#92400E" strokeWidth="2" />
          <Ellipse cx="50" cy="52" rx="22" ry="6" fill="#FDE047" opacity="0.7" />
        </Svg>
      );
    case '🏮':
      return (
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Rect x="48" y="8" width="4" height="12" fill="#78350F" />
          <Rect x="34" y="20" width="32" height="8" rx="4" fill="#F59E0B" />
          <Ellipse cx="50" cy="50" rx="28" ry="26" fill="#E11D48" stroke="#9F1239" strokeWidth="2" />
          <Ellipse cx="50" cy="50" rx="16" ry="25" fill="#F43F5E" opacity="0.6" />
          <Rect x="36" y="72" width="28" height="8" rx="4" fill="#F59E0B" />
          <Rect x="47" y="80" width="6" height="12" rx="3" fill="#FACC15" />
        </Svg>
      );
    case '🏺':
      return (
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Ellipse cx="50" cy="60" rx="28" ry="26" fill="#B45309" />
          <Ellipse cx="50" cy="57" rx="28" ry="26" fill="#EA580C" stroke="#9A3412" strokeWidth="2" />
          <Rect x="34" y="22" width="32" height="12" rx="6" fill="#F59E0B" stroke="#B45309" strokeWidth="2" />
          <Circle cx="36" cy="54" r="4" fill="#FEF08A" />
          <Circle cx="50" cy="62" r="4.5" fill="#38BDF8" />
          <Circle cx="64" cy="54" r="4" fill="#FEF08A" />
        </Svg>
      );
    case '🥁':
      return (
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Rect x="22" y="34" width="56" height="40" rx="14" fill="#B45309" />
          <Rect x="22" y="30" width="56" height="40" rx="14" fill="#F97316" stroke="#9A3412" strokeWidth="2" />
          <Polygon points="30,32 42,68 54,32 66,68 74,32" fill="none" stroke="#FEF08A" strokeWidth="3" />
          <Ellipse cx="24" cy="50" rx="8" ry="18" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
          <Ellipse cx="76" cy="50" rx="8" ry="18" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
        </Svg>
      );
    case '🧵':
      return (
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Rect x="28" y="26" width="44" height="48" rx="6" fill="#0EA5E9" stroke="#0369A1" strokeWidth="2" />
          <Rect x="22" y="18" width="56" height="10" rx="5" fill="#D97706" />
          <Rect x="22" y="72" width="56" height="10" rx="5" fill="#D97706" />
          <Path d="M30,36 L70,42 M30,48 L70,54 M30,60 L70,66" stroke="#BAE6FD" strokeWidth="3" />
        </Svg>
      );
    case '🪈':
      return (
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Rect x="14" y="42" width="72" height="16" rx="8" fill="#B45309" transform="rotate(-22 50 50)" />
          <Rect x="14" y="39" width="72" height="16" rx="8" fill="#F59E0B" stroke="#92400E" strokeWidth="2" transform="rotate(-22 50 50)" />
          <Circle cx="38" cy="54" r="3" fill="#451A03" />
          <Circle cx="50" cy="49" r="3" fill="#451A03" />
          <Circle cx="62" cy="44" r="3" fill="#451A03" />
          <Circle cx="72" cy="40" r="3" fill="#451A03" />
        </Svg>
      );
    case '🎀':
      return (
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Path d="M46,52 L32,84 L46,78 Z" fill="#DB2777" />
          <Path d="M54,52 L68,84 L54,78 Z" fill="#DB2777" />
          <Ellipse cx="32" cy="44" rx="18" ry="14" fill="#F472B6" stroke="#BE185D" strokeWidth="2" />
          <Ellipse cx="68" cy="44" rx="18" ry="14" fill="#F472B6" stroke="#BE185D" strokeWidth="2" />
          <Circle cx="50" cy="46" r="10" fill="#EC4899" stroke="#BE185D" strokeWidth="2" />
        </Svg>
      );
    case '🍫':
      return (
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Rect x="24" y="18" width="52" height="66" rx="9" fill="#5C2E0E" />
          <Rect x="24" y="14" width="52" height="66" rx="9" fill="#78350F" stroke="#451A03" strokeWidth="2" />
          <Rect x="32" y="22" width="16" height="14" rx="3" fill="#92400E" />
          <Rect x="52" y="22" width="16" height="14" rx="3" fill="#92400E" />
          <Rect x="32" y="40" width="16" height="14" rx="3" fill="#92400E" />
          <Rect x="52" y="40" width="16" height="14" rx="3" fill="#92400E" />
          <Rect x="22" y="52" width="56" height="30" rx="6" fill="#EF4444" stroke="#B91C1C" strokeWidth="2" />
        </Svg>
      );
    case '🔥':
      return (
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Path d="M52,12 C68,30 82,46 78,66 C74,82 62,90 48,90 C32,90 22,78 24,62 C26,48 34,42 38,34 C40,46 46,48 48,38 C49,28 48,20 52,12 Z" fill="#F97316" stroke="#EA580C" strokeWidth="2" />
          <Path d="M50,42 C60,52 66,62 62,74 C59,82 54,86 48,86 C40,86 34,78 36,68 C38,60 44,54 50,42 Z" fill="#FDE047" />
        </Svg>
      );
    default:
      return null;
  }
}

export function DailyVisual3D({ visual, size = 56 }: { visual?: string; size?: number }) {
  if (!visual) return null;
  const webp = WEBP_3D_MAP[visual];
  if (webp) {
    return <Image source={webp} style={{ width: size, height: size, borderRadius: Math.round(size * 0.22) }} contentFit="contain" />;
  }
  const ClayComp = ART3D_MAP[visual];
  if (ClayComp) {
    return <ClayComp size={size} />;
  }
  const custom = ClayToySvg({ kind: visual, size });
  if (custom) return custom;
  return null;
}

