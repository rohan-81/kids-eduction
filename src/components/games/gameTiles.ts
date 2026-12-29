import type { TextStyle, ViewStyle } from 'react-native';
import { cloudColors, cloudShadow, cloudTints, type CloudTint } from '../../theme/cloudTheme';

/** Soft pastel tints cycled by option index where a game wants colour (lav, blue, peach, mint, sun, rose). */
export const ANSWER_TINTS: Exclude<CloudTint, 'glass'>[] = ['lav', 'blue', 'peach', 'mint', 'sun', 'rose'];

/** Back-compat alias: pastel tint pairs [light, tint] per option index. */
export const ANSWER_TONES = ANSWER_TINTS.map((k) => ({ light: cloudTints[k][0], c: cloudTints[k][1] }));

export type AnswerTileState = 'idle' | 'picked' | 'correct' | 'wrong' | 'reveal' | 'dim';

/** Work out a tile's state from the usual quiz flags. */
export function answerTileState(opts: { answered: boolean; selected: boolean; correct: boolean }): AnswerTileState {
  const { answered, selected, correct } = opts;
  if (!answered) return selected ? 'picked' : 'idle';
  if (selected) return correct ? 'correct' : 'wrong';
  return correct ? 'reveal' : 'dim';
}

const SUCCESS_INK = '#23935F';
const WRONG_INK = '#D94862';

/**
 * P3 Cloud Glass answer tile (32_odd_one_out): frosted white glass, 1.5px white edge, one soft shadow.
 * Picked = lavender + indigo edge, correct / reveal = mint + green edge, wrong = rose + heart edge.
 */
export function answerTileFace(_index: number, state: AnswerTileState, radius = 24): ViewStyle {
  const base: ViewStyle = {
    backgroundColor: 'rgba(255,255,255,0.86)',
    borderRadius: radius,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    padding: 4,
    ...cloudShadow.small,
  };
  if (state === 'picked') return { ...base, backgroundColor: cloudColors.lav, borderWidth: 2.5, borderColor: cloudColors.indigo };
  if (state === 'correct') return { ...base, backgroundColor: cloudColors.mint, borderWidth: 2.5, borderColor: cloudColors.success };
  if (state === 'reveal') return { ...base, backgroundColor: cloudColors.mint, borderWidth: 2.5, borderColor: '#9EDFC0' };
  if (state === 'wrong') return { ...base, backgroundColor: cloudColors.rose, borderWidth: 2.5, borderColor: cloudColors.heart };
  if (state === 'dim') return { ...base, opacity: 0.5, boxShadow: undefined };
  return base;
}

/** Inner content area of a tile (no separate plate in Cloud Glass: content sits straight on the glass). */
export function answerPlate(_state: AnswerTileState, radius = 18): ViewStyle {
  return {
    flexGrow: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius,
    paddingHorizontal: 8,
    paddingVertical: 6,
  };
}

export function answerLabelColor(state: AnswerTileState): TextStyle {
  if (state === 'correct' || state === 'reveal') return { color: SUCCESS_INK };
  if (state === 'wrong') return { color: WRONG_INK };
  return { color: cloudColors.navy };
}
