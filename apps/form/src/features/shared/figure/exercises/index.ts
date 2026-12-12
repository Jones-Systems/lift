// Authored exercise clips. Each JSON file is one exercise's key poses and timing; add a file and list it
// here to add an exercise. Every clip is validated against the rig when this module loads.
import { compileClip, poseFrom, type CompiledClip, type FigureMovement } from '../clip';
import { JOINTS, type Joint } from '../rig';
import bicepCurl from './bicep-curl.json';
import calfRaise from './calf-raise.json';
import deadBug from './dead-bug.json';
import floorPress from './floor-press.json';
import forearmPlank from './forearm-plank.json';
import gluteBridge from './glute-bridge.json';
import overheadPress from './overhead-press.json';
import pushUp from './push-up.json';
import romanianDeadlift from './romanian-deadlift.json';
import splitSquat from './split-squat.json';
import squat from './squat.json';
import supportedRow from './supported-row.json';
import wallPushUp from './wall-push-up.json';

/** Raw clip files, exported for validation tests and tooling. The squat stays first (tests clone it). */
export const exerciseClipFiles: readonly unknown[] = [
  squat, romanianDeadlift, pushUp, floorPress, supportedRow, calfRaise, splitSquat, deadBug, wallPushUp,
  overheadPress, gluteBridge, forearmPlank, bicepCurl,
];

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
  at: [112, 223],
  prop: null,
  contacts: ['nearToe', 'nearHeel', 'farToe', 'farHeel'],
  keys: [poseFrom({ shoulderNear: 4, shoulderFar: -3 })],
  holds: [1000],
  travels: [0],
  eases: [0],
  lag: poseFrom({}),
  cycleMs: 1000,
  stillIndex: 0,
  keyPoseIndex: 0,
  demoCycles: null,
};

/**
 * Arms-up finish pose for the one celebratory moment (hinge-only, reached with a settling overshoot). Soft elbows keep
 * the hands clear of the top of the canvas through the overshoot on a standing figure.
 */
export const celebratePose: readonly number[] = poseFrom({
  spine: -6, neck: -10, shoulderNear: 145, elbowNear: 24, shoulderFar: 135, elbowFar: 30,
});

/** Joints the finish moment moves. The pelvis and legs keep the still pose, so a calf raise celebrates on its toes. */
const CELEBRATE_JOINTS: readonly Joint[] = ['spine', 'neck', 'shoulderNear', 'elbowNear', 'wristNear', 'shoulderFar', 'elbowFar', 'wristFar'];

/** The finish pose reached from a still pose: celebratePose's upper body over the still pose's pelvis and legs. */
export function celebrateTargetFor(still: readonly number[]): number[] {
  return JOINTS.map((joint, index) => (CELEBRATE_JOINTS.includes(joint) ? celebratePose[index] : still[index]));
}

/** The nod's chin drop and, on a standing figure, its bow from the waist (degrees). */
export const NOD_NECK = 14;
export const NOD_SPINE = 3;
/** The lowest point of a nod from a still pose. Only a standing figure bows, so no planted hand or elbow can slide. */
export function nodTargetFor(still: readonly number[], standing: boolean): number[] {
  return JOINTS.map((joint, index) => still[index] + (joint === 'neck' ? NOD_NECK : joint === 'spine' && standing ? NOD_SPINE : 0));
}

const STAND_TOLERANCE = 5;
/**
 * True when a clip's still pose stands upright on both feet together (pelvis, hips and knees within 5 degrees of
 * standing; both ankles alike), so the finish moment can raise the arms from it in place. Plank, hinged, split,
 * lying and wall stills cannot: they would have to jump to standing first.
 */
export function clipStandsStill(clip: CompiledClip): boolean {
  const still = clip.keys[clip.stillIndex];
  const angle = (joint: Joint) => still[JOINTS.indexOf(joint)];
  return Math.abs(angle('pelvis')) <= STAND_TOLERANCE
    && (['hipNear', 'kneeNear', 'hipFar', 'kneeFar'] as const).every((joint) => Math.abs(angle(joint)) <= STAND_TOLERANCE)
    && Math.abs(angle('ankleNear') - angle('ankleFar')) <= 1;
}

/** Clip for a movement: its authored clip, else standing. */
export function clipForMovement(movement: FigureMovement): CompiledClip {
  return movementClips[movement] ?? standingClip;
}

/** Catalog ids and display names compare as lowercase words joined by hyphens: spaces, underscores, brackets and
 * typographic dashes all separate words, so "Dumbbell row (single arm)", "dumbbell_row" and "Push‑up" match their slugs. */
const normalize = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/**
 * Exact catalog ids or display names whose movement pattern has an authored clip. Extend only when the
 * clip genuinely shows that exercise; an unknown movement gets null, never a mismatched demonstration.
 * Never map a bare pattern id ('press', 'row', 'calf', 'hinge'): fixtures reuse them for different exercises
 * (id 'press' is a floor press in one catalog and an overhead press in another), so those match by name only.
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
  'dumbbell-rdl': 'hinge',
  'dumbbell-hinge': 'hinge',
  'hip-hinge': 'hinge',
  'push-up': 'push',
  pushup: 'push',
  // Lying on the back, knees bent, dumbbells pressed from elbows-on-the-floor. Not a bench press (no bench).
  'floor-press': 'press',
  'dumbbell-floor-press': 'press',
  'db-floor-press': 'press',
  // One arm rows from a staggered hinge, the free hand braced on the front knee. Not machine, cable, barbell or two-arm rows.
  'supported-row': 'row',
  'one-arm-dumbbell-row': 'row',
  'one-arm-row': 'row',
  'single-arm-dumbbell-row': 'row',
  'single-arm-row': 'row',
  'dumbbell-row': 'row',
  'db-row': 'row',
  'one-arm-db-row': 'row',
  'single-arm-db-row': 'row',
  '1-arm-dumbbell-row': 'row',
  '1-arm-db-row': 'row',
  'dumbbell-one-arm-row': 'row',
  'dumbbell-single-arm-row': 'row',
  'dumbbell-row-one-arm': 'row',
  'dumbbell-row-single-arm': 'row',
  'supported-dumbbell-row': 'row',
  // Both heels rise together, knees straight. Not seated or single-leg variants.
  'calf-raise': 'calf',
  'standing-calf-raise': 'calf',
  'bodyweight-calf-raise': 'calf',
  'heel-raise': 'calf',
  // Both feet stay planted. Not stepping lunges or a rear foot raised on a bench.
  'split-squat': 'split',
  'dumbbell-split-squat': 'split',
  'bodyweight-split-squat': 'split',
  'static-lunge': 'split',
  'stationary-lunge': 'split',
  'dead-bug': 'deadbug',
  deadbug: 'deadbug',
  'wall-push-up': 'wallpush',
  'wall-pushup': 'wallpush',
  'wall-press-up': 'wallpush',
  // Standing, both dumbbells pressed from the shoulders to straight arms overhead. Not seated, machine, landmine or push press.
  'overhead-press': 'overhead',
  'dumbbell-overhead-press': 'overhead',
  'db-overhead-press': 'overhead',
  'standing-overhead-press': 'overhead',
  'standing-dumbbell-press': 'overhead',
  'standing-dumbbell-shoulder-press': 'overhead',
  // Lying on the back, both feet planted, hips lifted to a straight shoulder-hip-knee line. Not single-leg, hip thrust or loaded variants.
  'glute-bridge': 'bridge',
  'bodyweight-glute-bridge': 'bridge',
  'hip-bridge': 'bridge',
  // On forearms and toes. Not a side plank or a straight-arm (high) plank.
  plank: 'plank',
  'forearm-plank': 'plank',
  'front-plank': 'plank',
  'elbow-plank': 'plank',
  'low-plank': 'plank',
  // Standing, both arms curling dumbbells with the palms up. Never the bare id 'curl' (leg curl). Not hammer, preacher, cable or barbell curls.
  'bicep-curl': 'curl',
  'biceps-curl': 'curl',
  'dumbbell-curl': 'curl',
  'dumbbell-bicep-curl': 'curl',
  'dumbbell-biceps-curl': 'curl',
  'standing-dumbbell-curl': 'curl',
  'db-curl': 'curl',
};

/** Movement pattern for an exercise by catalog id or display name, or null when none is authored. */
export function figureMovementFor(exercise: { exerciseId?: string | null; name?: string | null } | string | null | undefined): FigureMovement | null {
  const keys = typeof exercise === 'string' ? [exercise] : [exercise?.exerciseId, exercise?.name];
  for (const key of keys) {
    if (typeof key !== 'string') continue;
    const slug = normalize(key);
    // Own entries only: a name like "constructor" must not resolve through the object prototype.
    if (slug && Object.prototype.hasOwnProperty.call(exerciseMovements, slug)) return exerciseMovements[slug];
  }
  return null;
}
