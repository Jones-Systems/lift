// Authored exercise clips. Each JSON file is one exercise's key poses and timing; add a file and list it
// here to add an exercise. Every clip is validated against the rig when this module loads.
import { compileClip, poseFrom, type CompiledClip, type FigureMovement } from '../clip';
import pushUp from './push-up.json';
import romanianDeadlift from './romanian-deadlift.json';
import squat from './squat.json';

/** Raw clip files, exported for validation tests and tooling. */
export const exerciseClipFiles: readonly unknown[] = [squat, romanianDeadlift, pushUp];

/** Compiled clips by id. An invalid file throws here, so a broken clip fails tests and development builds. */
export const exerciseClips: Readonly<Record<string, CompiledClip>> = Object.fromEntries(
  exerciseClipFiles.map((file) => {
    const clip = compileClip(file);
    return [clip.id, clip];
  }),
);

/** The clip that demonstrates each movement pattern, where one has been authored. */
export const movementClips: Partial<Record<FigureMovement, CompiledClip>> = Object.fromEntries(
  Object.values(exerciseClips).map((clip) => [clip.movement, clip]),
);

/** Upright standing pose, used for movements that have no authored clip yet (never a hole). */
export const standingClip: CompiledClip = {
  id: 'stand',
  movement: 'stand',
  label: 'Standing',
  anchor: 'nearAnkle',
  at: [112, 220],
  keys: [poseFrom({ shoulderNear: 4, shoulderFar: -3 })],
  holds: [1000],
  travels: [0],
  eases: [0],
  lag: poseFrom({}),
  cycleMs: 1000,
  stillIndex: 0,
};

/** Arms-up finish pose for the one celebratory moment (hinge-only, reached with a settling overshoot). */
export const celebratePose: readonly number[] = poseFrom({
  spine: -6, neck: -10, shoulderNear: 145, elbowNear: 12, shoulderFar: 135, elbowFar: 18,
});

/** Clip for a movement: its authored clip, else standing. */
export function clipForMovement(movement: FigureMovement): CompiledClip {
  return movementClips[movement] ?? standingClip;
}

const normalize = (value: string) => value.trim().toLowerCase().replace(/[\s_]+/g, '-');

/**
 * Exact catalog ids or display names whose movement pattern has an authored clip. Extend only when the
 * clip genuinely shows that exercise; an unknown movement gets null, never a mismatched demonstration.
 */
export const exerciseMovements: Readonly<Record<string, FigureMovement>> = {
  squat: 'squat',
  'goblet-squat': 'squat',
  'bodyweight-squat': 'squat',
  'air-squat': 'squat',
  'box-squat': 'squat',
  'chair-squat': 'squat',
  'sit-to-stand': 'squat',
  'romanian-deadlift': 'hinge',
  rdl: 'hinge',
  'dumbbell-romanian-deadlift': 'hinge',
  'hip-hinge': 'hinge',
  'push-up': 'push',
  pushup: 'push',
};

/** Movement pattern for an exercise by catalog id or display name, or null when none is authored. */
export function figureMovementFor(exercise: { exerciseId?: string | null; name?: string | null } | string | null | undefined): FigureMovement | null {
  const keys = typeof exercise === 'string' ? [exercise] : [exercise?.exerciseId, exercise?.name];
  for (const key of keys) {
    if (key && exerciseMovements[normalize(key)]) return exerciseMovements[normalize(key)];
  }
  return null;
}
