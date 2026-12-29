import type { MoveId } from '../model';
/** Where the camera stands for each movement: turn, height and closeness. */
export const VIEW: Record<MoveId, readonly [yaw: number, pitch: number, zoom: number]> = {
  'back-squat': [0.76, 0.12, 0.94], 'bench-press': [2.2, 0.42, 1.04], 'bent-over-row': [2.36, 0.16, 1.02], 'reverse-lunge': [1.05, 0.1, 1.04], 'calf-raise': [0.9, 0.08, 1.04],
};
