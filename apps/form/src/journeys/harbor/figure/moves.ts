// Which exercise file plays for each movement in the plan, and where the camera starts.
import { EXERCISE_FILES } from '../../../features/shared/figure3d/exercises';
import type { Movement } from '../../athlete/contract';

export type View = { /** Radians. 0 is face on, a quarter turn is side on. */ yaw: number; pitch: number; /** 1 fits the whole repetition. */ zoom: number };
export type FigureMove = { file: string; view: View; /** The clearest single moment, as a share of the repetition. */ still: number };
const move = (file: string, yaw: number, pitch: number, zoom: number, still: number): FigureMove => ({ file, view: { yaw, pitch, zoom }, still });

export const figureMoves: Record<Movement, FigureMove> = {
  'goblet-squat': move('goblet-squat', 0.75, 0.12, 1.02, 0.53),
  'supported-row': move('one-arm-row', -0.95, 0.12, 1.02, 0.5),
  'floor-press': move('floor-press', 1.05, 0.34, 1.02, 0.5),
  'dumbbell-hinge': move('dumbbell-deadlift', 1.1, 0.12, 1, 0.53),
  'bodyweight-squat': move('bodyweight-squat', 0.85, 0.12, 1.02, 0.53),
  'overhead-press': move('dumbbell-press', 0.5, 0.08, 1, 0.5),
  'split-squat': move('split-squat', 1.05, 0.12, 1, 0.53),
  'calf-raise': move('standing-calf-raise', 2.2, 0.12, 1.02, 0.45),
  'push-up': move('push-up', 0.95, 0.18, 1.04, 0.5),
  'bicep-curl': move('dumbbell-curl', 0.6, 0.1, 1.04, 0.45),
  'glute-bridge': move('glute-bridge', 1.15, 0.2, 1.02, 0.5),
  'dead-bug': move('dead-bug', 1.1, 0.34, 1.02, 0.25),
  'wall-push-up': move('wall-push-up', 1.1, 0.1, 1, 0.5),
  'forearm-plank': move('forearm-plank', 1.0, 0.18, 1.04, 0),
};
export const figureMove = (movement: Movement | null | undefined) => movement ? figureMoves[movement] : undefined;
export const fileOf = (move: FigureMove) => EXERCISE_FILES[move.file];
