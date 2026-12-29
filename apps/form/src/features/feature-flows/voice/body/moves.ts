// The movements the person can show, and how the camera meets each of them.
export type PersonMove = 'dumbbell-squat' | 'push-up' | 'romanian-deadlift' | 'bent-over-row' | 'hip-hinge' | 'calf-raise' | 'bodyweight-squat';

export type MoveView = {
  /** Where the camera starts: turn, height, closeness. 0 looks the person in the face. */ view: readonly [yaw: number, pitch: number, zoom: number];
  /** The moment, as a share of the rep, that explains the movement on its own. */ telling: number;
};

export const MOVE_VIEWS: Readonly<Record<PersonMove | 'standing', MoveView>> = {
  'dumbbell-squat': { view: [0.72, 0.12, 1.04], telling: 0.52 },
  'push-up': { view: [0.68, 0.22, 1.06], telling: 0.32 },
  'romanian-deadlift': { view: [0.95, 0.14, 1.02], telling: 0.52 },
  // From further round, the far shoulder rises behind the head and reads as a lump.
  'bent-over-row': { view: [0.55, 0.16, 1.02], telling: 0.48 },
  'hip-hinge': { view: [0.95, 0.12, 1.04], telling: 0.52 },
  'calf-raise': { view: [1.05, 0.1, 1.04], telling: 0.42 },
  'bodyweight-squat': { view: [0.8, 0.12, 1.04], telling: 0.52 },
  standing: { view: [0.5, 0.08, 1.04], telling: 0 },
};
export const MOVE_IDS = Object.keys(MOVE_VIEWS).filter((id) => id !== 'standing') as PersonMove[];
