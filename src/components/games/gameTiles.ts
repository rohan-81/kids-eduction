import type { TextStyle, ViewStyle } from 'react-native';
import { clayTones, clayInk, type ClayTone } from '../../theme/clayTheme';

/** Idle answer-tile colours, cycled by option index (sky, orange, green, purple, pink, teal). */
export const ANSWER_TONES: ClayTone[] = [
  clayTones.sky,
  clayTones.orange,
  clayTones.green,
  clayTones.purple,
  clayTones.pink,
  clayTones.teal,
];

export type AnswerTileState = 'idle' | 'picked' | 'correct' | 'wrong' | 'reveal' | 'dim';

/** Work out a tile's state from the usual quiz flags. */
export function answerTileState(opts: { answered: boolean; selected: boolean; correct: boolean }): AnswerTileState {
  const { answered, selected, correct } = opts;
  if (!answered) return selected ? 'picked' : 'idle';
  if (selected) return correct ? 'correct' : 'wrong';
  return correct ? 'reveal' : 'dim';
}

export function answerTileTone(index: number, state: AnswerTileState): ClayTone {
  if (state === 'correct' || state === 'reveal') return clayTones.green;
  if (state === 'wrong') return clayTones.coral;
  if (state === 'picked') return clayTones.yellow;
  return ANSWER_TONES[index % ANSWER_TONES.length];
}

/**
 * Saturated clay tile face (A2 home-tile look): coloured body with a light rim on top and a thick
 * darker lip; the label sits on a white plate inside (see answerPlate). One soft shadow only.
 */
export function answerTileFace(index: number, state: AnswerTileState, radius = 24): ViewStyle {
  const t = answerTileTone(index, state);
  return {
    backgroundColor: t.c,
    borderRadius: radius,
    borderWidth: 0,
    borderTopWidth: 2,
    borderTopColor: t.hi,
    borderBottomWidth: 7,
    borderBottomColor: t.d,
    padding: 7,
    shadowColor: '#32235A',
    shadowOffset: { width: 2, height: 8 },
    shadowOpacity: state === 'dim' ? 0 : 0.14,
    shadowRadius: 10,
    elevation: state === 'dim' ? 0 : 4,
    opacity: state === 'dim' ? 0.5 : 1,
  };
}

/** White inner plate that carries the emoji + label in ink. */
export function answerPlate(state: AnswerTileState, radius = 18): ViewStyle {
  return {
    flexGrow: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius,
    backgroundColor: state === 'correct' || state === 'reveal' ? '#F2FFEC' : state === 'wrong' ? '#FFF1EE' : '#FFFFFF',
    borderBottomWidth: 3,
    borderBottomColor: 'rgba(43,39,87,0.08)',
    paddingHorizontal: 8,
    paddingVertical: 6,
  };
}

export function answerLabelColor(state: AnswerTileState): TextStyle {
  if (state === 'correct' || state === 'reveal') return { color: clayTones.green.ink };
  if (state === 'wrong') return { color: clayTones.coral.d };
  return { color: clayInk.ink };
}
