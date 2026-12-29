// The movements the body can show, where the camera stands for each and the moment that explains it best on its own.
export type BodyMove = 'back-squat' | 'bench-press' | 'bent-over-row' | 'biceps-curl' | 'calf-raise' | 'deadlift' | 'lateral-raise' | 'overhead-press' | 'pull-up' | 'push-up' | 'reverse-lunge' | 'romanian-deadlift';

export type MoveView = { /** Turn, 0 facing you, and height of the camera, in radians. */ yaw: number; pitch: number; /** The moment of the rep to hold when the body stands still, 0 to 1. */ at: number };

export const MOVE_VIEW: Record<BodyMove, MoveView> = {
  'back-squat': { yaw: 0.85, pitch: 0.14, at: 0.5 },
  'bench-press': { yaw: 2.35, pitch: 0.42, at: 0.36 },
  'bent-over-row': { yaw: 0.95, pitch: 0.16, at: 0.42 },
  'biceps-curl': { yaw: 0.7, pitch: 0.1, at: 0.42 },
  'calf-raise': { yaw: 2.2, pitch: 0.1, at: 0.42 },
  deadlift: { yaw: 0.9, pitch: 0.16, at: 0.24 },
  'lateral-raise': { yaw: 0.35, pitch: 0.1, at: 0.42 },
  'overhead-press': { yaw: 0.6, pitch: 0.1, at: 0.52 },
  'pull-up': { yaw: 2.5, pitch: 0.06, at: 0.5 },
  'push-up': { yaw: 1.0, pitch: 0.18, at: 0.5 },
  'reverse-lunge': { yaw: 1.05, pitch: 0.12, at: 0.52 },
  'romanian-deadlift': { yaw: 1.0, pitch: 0.14, at: 0.5 },
};
