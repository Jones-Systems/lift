// Which exercise file plays each movement, where the camera stands, and which moment says the most on its own.
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import type { FigureMove } from './contract';
import type { Seat } from './renderer';

export type MoveInfo = { /** The engine's exercise. Always the movement it is named after, never a stand-in. */ file: unknown; /** Where the camera starts: turn and height. */ view: readonly [yaw: number, pitch: number]; /** The moment shown when nothing moves, 0 to 1 through the rep. */ still: number; /** 1 is the pace written in the exercise file. */ pace: number; seat?: Seat };
const move = (id: string, view: MoveInfo['view'], still: number, pace = 0.75, seat?: Seat): MoveInfo => ({ file: EXERCISE_FILES[id], view, still, pace, seat });
/** A plain stool, as high as a dining chair. It stands as close behind the calves as a stool can. */
const STOOL: Seat = { z: -0.24, wide: 0.21, deep: 0.16, high: 0.445 };
export const MOVES: Record<FigureMove, MoveInfo> = {
  'sit-to-stand': move('chair-squat', [0.95, 0.09], 0.52, 0.85, STOOL),
  squat: move('dumbbell-squat', [0.75, 0.09], 0.55, 0.85),
  hinge: move('dumbbell-hinge', [1.2, 0.08], 0.56, 0.85),
  'push-up': move('push-up', [1.0, 0.13], 0.58, 0.8),
  row: move('dumbbell-row', [1.1, 0.1], 0.49, 0.8),
  press: move('dumbbell-press', [0.5, 0.06], 0.49, 0.85),
  'calf-raise': move('bodyweight-calf-raise', [0.95, 0.07], 0.42, 0.75),
  lunge: move('bodyweight-lunge', [1.05, 0.09], 0.57, 0.85),
  carry: move('dumbbell-hold', [0.55, 0.06], 0.5, 0.8),
};
export const ALL_MOVES = Object.keys(MOVES) as FigureMove[];
