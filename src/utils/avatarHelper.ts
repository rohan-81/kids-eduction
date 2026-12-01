/**
 * Avatar Emoji and Slug mapping helper.
 * Ensures consistent rendering of child avatars whether stored as emojis or slug strings (e.g. 'fox' -> '🦊').
 * Supports ultra-high resolution 3D Pixar-style boy avatar (512x512).
 */
import type { ImageSourcePropType } from 'react-native';
import { AVATAR_3D_BOY, AVATAR_3D_GIRL } from './imageHelper';
import { characterAsset, appAsset, ImageAsset, RemoteImageSource } from './remoteAssets';

export { AVATAR_3D_BOY, AVATAR_3D_GIRL };

const AVATAR_3D_CHARACTERS: Record<string, RemoteImageSource> = {
  lion: characterAsset('3d_lion'),
  '🦁': characterAsset('3d_lion'),
  bunny: characterAsset('3d_hare'),
  rabbit: characterAsset('3d_hare'),
  '🐰': characterAsset('3d_hare'),
  dog: characterAsset('3d_dog'),
  puppy: characterAsset('3d_dog'),
  '🐶': characterAsset('3d_dog'),
  tiger: characterAsset('3d_tiger'),
  '🐯': characterAsset('3d_tiger'),
  monkey: characterAsset('3d_monkey'),
  '🐵': characterAsset('3d_monkey'),
  elephant: characterAsset('3d_elephant'),
  '🐘': characterAsset('3d_elephant'),
  bear: characterAsset('3d_bear'),
  '🐻': characterAsset('3d_bear'),
  peacock: characterAsset('3d_peacock'),
  '🦚': characterAsset('3d_peacock'),
  fox: characterAsset('3d_fox'),
  '🦊': characterAsset('3d_fox'),
  panda: characterAsset('3d_panda'),
  '🐼': characterAsset('3d_panda'),
  cat: characterAsset('3d_cat'),
  '🐱': characterAsset('3d_cat'),
  star: characterAsset('3d_twinkling_star'),
  '⭐': characterAsset('3d_twinkling_star'),
  rocket: characterAsset('3d_rocket'),
  '🚀': characterAsset('3d_rocket'),
  parrot: characterAsset('3d_parrot'),
  '🦜': characterAsset('3d_parrot'),
  deer: characterAsset('3d_deer'),
  '🦌': characterAsset('3d_deer'),
  giraffe: characterAsset('3d_giraffe'),
  '🦒': characterAsset('3d_giraffe'),
  zebra: characterAsset('3d_zebra'),
  '🦓': characterAsset('3d_zebra'),
  cow: characterAsset('3d_cow'),
  '🐮': characterAsset('3d_cow'),
  horse: characterAsset('3d_horse'),
  '🐴': characterAsset('3d_horse'),
  chick: characterAsset('3d_chick'),
  duck: characterAsset('3d_chick'),
  '🐥': characterAsset('3d_chick'),
  koala: characterAsset('3d_koala'),
  '🐨': characterAsset('3d_koala'),
  unicorn: appAsset('magic/3d_unicorn.webp'),
  '🦄': appAsset('magic/3d_unicorn.webp'),
  dolphin: appAsset('magic/3d_dolphin.webp'),
  '🐬': appAsset('magic/3d_dolphin.webp'),
};

const AVATAR_ACCESSORY_3D_ART: Record<string, ImageAsset> = {
  // Hats
  '👑': appAsset('magic/ui_crown.webp'),
  '🥳': characterAsset('3d_hat_party'),
  '🎓': characterAsset('3d_hat_grad'),
  '🤠': characterAsset('3d_hat_cowboy'),
  '🎀': characterAsset('3d_hat_bow'),
  // Accessories
  '🏅': require('../../assets/images/rewards/medal.webp'),
  '✨': appAsset('magic/tool_wand.webp'),
  '🎒': characterAsset('3d_backpack'),
  '🕶️': characterAsset('3d_glasses'),
  '🦸': appAsset('magic/tool_cape.webp'),
};

/** Returns 3D art for any avatar hat or accessory emoji (or null for ❌ / unmapped). */
export function getAvatarAccessory3DSource(emoji?: string | null): ImageAsset | null {
  if (!emoji || emoji === '❌') return null;
  return AVATAR_ACCESSORY_3D_ART[emoji.trim()] ?? null;
}

const SLUG_TO_EMOJI: Record<string, string> = {
  fox: '🦊',
  lion: '🦁',
  tiger: '🐯',
  rabbit: '🐰',
  bunny: '🐰',
  panda: '🐼',
  chick: '🐥',
  duck: '🐥',
  unicorn: '🦄',
  dolphin: '🐬',
  star: '⭐',
  bear: '🐻',
  monkey: '🐵',
  elephant: '🐘',
  koala: '🐨',
  rocket: '🚀',
  dog: '🐶',
  peacock: '🦚',
};

const EMOJI_TO_SLUG: Record<string, string> = {
  '🦊': 'fox',
  '🦁': 'lion',
  '🐯': 'tiger',
  '🐰': 'rabbit',
  '🐼': 'panda',
  '🐥': 'chick',
  '🦄': 'unicorn',
  '🐬': 'dolphin',
  '⭐': 'star',
  '🐻': 'bear',
  '🐵': 'monkey',
  '🐘': 'elephant',
  '🐨': 'koala',
  '🚀': 'rocket',
  '🐶': 'dog',
  '🦚': 'peacock',
};

/**
 * Checks if avatar identifier refers to a 3D high-resolution child avatar.
 */
export function is3DAvatar(avatar?: string | null): boolean {
  if (!avatar || typeof avatar !== 'string') return false;
  const clean = avatar.trim().toLowerCase();
  return (
    clean === 'avatar_3d_boy' ||
    clean === 'avatar_3d_girl' ||
    clean === 'boy' ||
    clean === 'girl' ||
    clean === '3d_boy' ||
    clean === '3d_girl' ||
    clean === '3d' ||
    clean === '3d_hd' ||
    clean === '👦' ||
    clean === '👧' ||
    clean === 'little star' ||
    clean === 'default'
  );
}

/**
 * Normalizes any avatar input (slug, text, or emoji) into a clean, universally supported animal emoji.
 * If input is 'avatar_3d_boy', preserves 'avatar_3d_boy'.
 * If input is 'fox', returns '🦊'.
 */
export function normalizeAvatarEmoji(avatar?: string | null): string {
  if (!avatar || typeof avatar !== 'string') return '🦁';
  const cleanGirlCheck = avatar.trim().toLowerCase();
  if (
    cleanGirlCheck === 'avatar_3d_girl' ||
    cleanGirlCheck === 'girl' ||
    cleanGirlCheck === '3d_girl' ||
    cleanGirlCheck === '👧'
  ) {
    return '👧';
  }
  if (is3DAvatar(avatar)) return 'avatar_3d_boy';

  const clean = avatar.trim().toLowerCase();

  // 1. Direct slug match
  if (SLUG_TO_EMOJI[clean]) {
    return SLUG_TO_EMOJI[clean];
  }

  // 2. Partial / substring slug match
  for (const [slug, emoji] of Object.entries(SLUG_TO_EMOJI)) {
    if (clean.includes(slug)) {
      return emoji;
    }
  }

  // 3. If it's already an emoji or non-ASCII unicode symbol
  if (/[\uD800-\uDFFF]/.test(avatar) || /[^\x00-\x7F]/.test(avatar)) {
    return avatar.trim();
  }

  // Default fallback
  return '🦁';
}

export function getAvatarImageSource(avatar?: string | null): ImageSourcePropType | null {
  if (!avatar || typeof avatar !== 'string') return AVATAR_3D_BOY;
  const lower = avatar.trim().toLowerCase();
  if (lower === 'avatar_3d_girl' || lower === 'girl' || lower === '3d_girl' || lower === '👧') {
    return AVATAR_3D_GIRL;
  }
  if (is3DAvatar(avatar)) {
    return AVATAR_3D_BOY;
  }
  return null;
}

/**
 * High-definition 3D Pixar avatar source helper.
 * Resolves 3D child characters (Boy/Girl) and all companion animal avatars (Lion, Bunny, Puppy, Tiger, etc.)
 * to full-fidelity 3D renders matching the 3d_lion style.
 */
export function get3DAvatarSource(avatar?: string | null): RemoteImageSource | ImageSourcePropType | null {
  const childSource = getAvatarImageSource(avatar);
  if (childSource) return childSource;
  if (!avatar || typeof avatar !== 'string') return AVATAR_3D_BOY;
  const clean = avatar.trim();
  const lower = clean.toLowerCase();
  if (AVATAR_3D_CHARACTERS[clean]) return AVATAR_3D_CHARACTERS[clean];
  if (AVATAR_3D_CHARACTERS[lower]) return AVATAR_3D_CHARACTERS[lower];
  const slug = EMOJI_TO_SLUG[clean] || EMOJI_TO_SLUG[lower];
  if (slug && AVATAR_3D_CHARACTERS[slug]) return AVATAR_3D_CHARACTERS[slug];
  return null;
}

/**
 * Converts an emoji or identifier to a backend slug (e.g. '🦊' -> 'fox', 'avatar_3d_boy' -> 'avatar_3d_boy').
 */
export function emojiToAvatarSlug(emoji?: string | null): string {
  if (!emoji || typeof emoji !== 'string') return 'avatar_3d_boy';
  const trimmed = emoji.trim();
  const lower = trimmed.toLowerCase();
  if (lower === 'avatar_3d_girl' || lower === 'girl' || lower === '3d_girl' || lower === '👧') {
    return 'avatar_3d_girl';
  }
  if (is3DAvatar(trimmed)) return 'avatar_3d_boy';
  return EMOJI_TO_SLUG[trimmed] || 'lion';
}
