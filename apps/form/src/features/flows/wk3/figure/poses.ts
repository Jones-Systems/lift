// Which part of the movement belongs to which step of the set. The person moves only while the step changes, then stands.
import { EXERCISE_FILES } from '../../../shared/figure3d/exercises';
import type { MoveId, Step } from '../model';

type Tempo = { start: number; out: number; end: number; back: number };

/** Where the rep starts and stops for a step, as shares of a whole rep, and how long that takes in seconds. */
export function partOf(move: MoveId, step: Step): { from: number; to: number; seconds: number } {
  const { start, out, end, back } = (EXERCISE_FILES[move] as { tempo: Tempo }).tempo, whole = start + out + end + back;
  const low = (start + out + end / 2) / whole;
  if (step === 'lower') return { from: start / whole, to: low, seconds: out + end / 2 };
  if (step === 'press') return { from: low, to: 1, seconds: back + end / 2 };
  return step === 'finish' ? { from: 1, to: 1, seconds: 0 } : { from: 0, to: 0, seconds: 0 };
}

/** Where the camera stands: turn, height, closeness. */
export const VIEW: Record<MoveId, readonly [yaw: number, pitch: number, zoom: number]> = {
  'bench-press': [2.2, 0.32, 1.04],
  'back-squat': [0.7, 0.12, 1.06],
  'push-up': [1.2, 0.16, 1.12],
};
