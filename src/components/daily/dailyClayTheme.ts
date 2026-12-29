import { clayTones, type ClayTone } from '../../theme/clayTheme';
import type { DailyGame } from '../../utils/dailyGames';

/**
 * A2 clay colours for the daily games (saturated toy-box bodies; the shared dailyGameTheme keeps
 * the art + pastel values other screens use). Same shape as dailyGameTheme for drop-in use.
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

const make = (t: ClayTone): DailyClayColors => ({
  fill: t.c,
  border: t.hi,
  lip: t.d,
  ink: t.ink,
  cta: t.c,
  ctaLip: t.d,
  ctaInk: '#FFFFFF',
  tone: t,
});

export const dailyClayTheme: Record<DailyGame, DailyClayColors> = {
  scale: make(clayTones.green),
  count: make(clayTones.pink),
  picture: make(clayTones.purple),
  riddle: make(clayTones.orange),
  story: make(clayTones.sky),
  map: make(clayTones.teal),
  festival: make(clayTones.coral),
};

export const goldenClayTheme: DailyClayColors = make(clayTones.yellow);
