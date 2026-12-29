import type { ClayTone } from '../../theme/clayTheme';
import { cloudColors, cloudTints, type CloudTint } from '../../theme/cloudTheme';
import type { DailyGame } from '../../utils/dailyGames';

/**
 * P3 Cloud Glass colours for the daily game cards: soft pastel tint faces with a white glass edge,
 * navy ink and the peach CTA. Same shape as before (`tone` kept for older callers).
 */
export interface DailyClayColors {
  fill: string;
  border: string;
  lip: string;
  ink: string;
  cta: string;
  ctaLip: string;
  ctaInk: string;
  tone: ClayTone;
}

const make = (tint: Exclude<CloudTint, 'glass'>): DailyClayColors => {
  const [light, fill] = cloudTints[tint];
  return {
    fill,
    border: '#FFFFFF',
    lip: fill,
    ink: cloudColors.navy,
    cta: cloudColors.peach,
    ctaLip: cloudColors.peach,
    ctaInk: cloudColors.navy,
    tone: { c: fill, hi: light, lo: fill, d: fill, ink: cloudColors.navy },
  };
};

export const dailyClayTheme: Record<DailyGame, DailyClayColors> = {
  scale: make('mint'),
  count: make('rose'),
  picture: make('lav'),
  riddle: make('peach'),
  story: make('blue'),
  map: make('mint'),
  festival: make('sun'),
};

export const goldenClayTheme: DailyClayColors = make('sun');
