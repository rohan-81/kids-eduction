import { GAME_3D_ART } from '../utils/imageHelper';
import type { DailyGame } from '../utils/dailyGames';

export const dailyGameTheme = {
  scale: { art: require('../../assets/images/daily_scale_3d.webp'), fill: '#E7FAF0', border: '#A7E8C7', lip: '#16B57A', ink: '#145840', cta: '#14B87A', ctaLip: '#0D8A5A', ctaInk: '#FFFFFF' },
  count: { art: GAME_3D_ART.counting, fill: '#FFEAF0', border: '#FBC0CE', lip: '#EC3B6E', ink: '#7B1D3B', cta: '#EC3B6E', ctaLip: '#BF2150', ctaInk: '#FFFFFF' },
  picture: { art: GAME_3D_ART.picturePuzzle, fill: '#F1EAFF', border: '#D4BFFA', lip: '#8347EA', ink: '#4D2287', cta: '#7C3AED', ctaLip: '#5B21B6', ctaInk: '#FFFFFF' },
  riddle: { art: GAME_3D_ART.wordbuilder, fill: '#FFF5D6', border: '#F6CB5B', lip: '#EAA116', ink: '#6F3C04', cta: '#F59E0B', ctaLip: '#C77703', ctaInk: '#FFFFFF' },
  story: { art: require('../../assets/images/3d_style/new_icon_book.webp'), fill: '#E4F4FF', border: '#AEDBFF', lip: '#1E9CE6', ink: '#164B77', cta: '#0EA5E9', ctaLip: '#0284C7', ctaInk: '#FFFFFF' },
  map: { art: require('../../assets/images/3d_style/new_icon_globe.webp'), fill: '#E3FAF6', border: '#A2E7DC', lip: '#14A392', ink: '#12534D', cta: '#0D9488', ctaLip: '#0F766E', ctaInk: '#FFFFFF' },
  festival: { art: GAME_3D_ART.findObject, fill: '#FFEBF3', border: '#F8BBD4', lip: '#EA236C', ink: '#7D1942', cta: '#E11D62', ctaLip: '#AE1149', ctaInk: '#FFFFFF' },
} satisfies Record<DailyGame, { art: number; fill: string; border: string; lip: string; ink: string; cta: string; ctaLip: string; ctaInk: string }>;

export const goldenGameTheme = { fill: '#FFF2C8', border: '#F2B938', lip: '#D88D0F', ink: '#6E3C02', cta: '#F59E0B', ctaLip: '#C77703', ctaInk: '#FFFFFF' };
