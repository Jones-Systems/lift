// Which exercise file plays each movement, where the camera stands, and which moment says the most on its own.
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';
import type { FigureMove } from './contract';
import type { Seat } from './renderer';

export type MoveInfo = { /** The engine's exercise. Always the movement it is named after, never a stand-in. */ file: unknown; /** Where the camera starts: turn and height. */ view: readonly [yaw: number, pitch: number]; /** The moment shown when nothing moves, 0 to 1 through the rep. */ still: number; /** 1 is the pace written in the exercise file. */ pace: number; seat?: Seat };
const move = (id: string, view: MoveInfo['view'], still: number, pace = 0.75, seat?: Seat): MoveInfo => ({ file: EXERCISE_FILES[id], view, still, pace, seat });
export const MOVES: Record<FigureMove, MoveInfo> = {
  'sit-to-stand': move('lateral-raise', [0.7, 0.1], 0.45),
  squat: move('lateral-raise', [0.7, 0.1], 0.45),
  hinge: move('reverse-lunge', [1.05, 0.1], 0.5),
  'push-up': move('push-up', [0.95, 0.14], 0.5),
  row: move('reverse-lunge', [1.05, 0.1], 0.5),
  press: move('lateral-raise', [0.5, 0.08], 0.5),
  'calf-raise': move('calf-raise', [0.9, 0.08], 0.4),
  lunge: move('reverse-lunge', [1.05, 0.1], 0.5),
  carry: move('calf-raise', [0.5, 0.08], 0),
};
