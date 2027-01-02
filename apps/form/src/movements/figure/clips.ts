import type { Clip, Point, Pose } from './athlete/contract';
import { clips as shared } from './athlete/index';
import { checkClips } from './checks';
import {
  bentOverRow, carry, ease, hammerCurl, hipHinge, march, overheadTriceps, reverseFly, reverseLunge,
  sideLegLift, sideRaise, singleLegCalfRaise, singleLegDeadlift, singleLegSit, singleLegSquat, sitToStand, stepUp, tricepsKickback, wallSit,
  type Side,
} from './poses';
import {
  backLift, birdDog, bridgeMarch, inclinePushUp, kneePlank, kneePushUp, longArmBackLift, oneArmPushUp, plankLegLift, singleLegBridge, toeTap,
} from './poses2';

type First = 'lower' | 'lift' | 'steady';

/** One rep: a short rest, out, a short hold, back. Lowering always gets more of the clock than lifting. */
function effortAt(phase: number, first: First) {
  const t = phase - Math.floor(phase);
  const out = first === 'lift' ? 0.37 : 0.44, home = first === 'lower' ? 0.37 : 0.44;
  return t < 0.5 ? ease(t, 0.03, 0.03 + out) : 1 - ease(t, 0.53, 0.53 + home);
}

const clip = (
  durationMs: number, azimuth: number, span: number, target: Clip['target'], first: First, sample: (effort: number) => Pose,
): Clip & { first: First } => ({ durationMs, azimuth, span, target, first, pose: phase => sample(effortAt(phase, first)) });

/** One rep on each side in a single loop, for movements that swap as they go. */
const swap = (
  durationMs: number, azimuth: number, span: number, target: Clip['target'], sample: (effort: number, side: Side) => Pose,
): Clip => ({
  durationMs, azimuth, span, target,
  pose(phase) {
    const t = (phase - Math.floor(phase)) * 2;
    return sample(effortAt(t, 'steady'), t < 1 ? 1 : -1);
  },
});

/** The shared clips hold every handle the same way round. Turn it in these hands so the thumbs match the words. */
const regrip = (source: Clip, sides: Side[]): Clip => ({
  ...source,
  pose(phase) {
    const pose = source.pose(phase);
    const turned = (center: Point) => sides.some(side => center === (side === 1 ? pose.right : pose.left).grip);
    return {
      ...pose,
      weights: pose.weights.map(({ center, axis: [x, y, z] }) => ({ center, axis: turned(center) ? [-x, -y, -z] : [x, y, z] })),
    };
  },
});

/** Every movement in the library, keyed by the movement id. */
export const clips: Record<string, Clip> = {
  ...shared,
  // Seen a little more from the front, so the weight stands out against the chest even in a small picture.
  'goblet-squat': { ...shared['goblet-squat'], azimuth: shared['goblet-squat'].azimuth + 22 },
  'bicep-curl': regrip(shared['bicep-curl'], [-1, 1]),
  'dumbbell-hinge': regrip(shared['dumbbell-hinge'], [1]),
  'supported-row': regrip(shared['supported-row'], [1]),
  'floor-press': regrip(shared['floor-press'], [-1]),
  'overhead-press': regrip(shared['overhead-press'], [-1]),
  // Legs
  'sit-to-stand': clip(4600, 30, 2.02, [0.02, 0.87, 0], 'lift', sitToStand),
  'single-leg-sit': clip(4900, 34, 2.02, [0.1, 0.87, 0], 'lift', singleLegSit),
  'single-leg-squat': clip(5200, 36, 2.02, [0.16, 0.85, 0], 'lower', singleLegSquat),
  'wall-sit': clip(5600, 42, 1.9, [-0.27, 0.88, 0], 'steady', wallSit),
  'step-up': clip(4300, 24, 2.14, [0.2, 0.96, 0], 'lift', stepUp),
  'reverse-lunge': clip(5200, 24, 2.0, [-0.07, 0.86, 0], 'steady', reverseLunge),
  'single-leg-calf-raise': clip(3200, 28, 2.08, [0.02, 0.91, 0], 'lift', singleLegCalfRaise),
  // Hips
  'hip-hinge': clip(3900, 22, 2.02, [0.08, 0.87, 0], 'lower', hipHinge),
  'single-leg-deadlift': clip(4700, 16, 2.0, [-0.12, 0.86, 0], 'lower', singleLegDeadlift),
  'single-leg-bridge': clip(3900, 18, 1.81, [0.02, 0.44, 0], 'lift', singleLegBridge),
  'bridge-march': swap(5200, 20, 1.81, [-0.02, 0.44, 0], bridgeMarch),
  'side-leg-lift': clip(3500, 62, 2.02, [-0.04, 0.87, 0.08], 'lift', sideLegLift),
  // Chest
  'incline-push-up': clip(3400, 18, 1.96, [-0.1, 0.55, 0], 'lower', inclinePushUp),
  'knee-push-up': clip(3400, 20, 1.9, [-0.22, 0.34, 0], 'lower', kneePushUp),
  'one-arm-push-up': clip(4200, 26, 2.05, [-0.06, 0.42, 0], 'lower', oneArmPushUp),
  // Back
  'bent-over-row': clip(3500, 26, 1.7, [0.08, 0.66, 0], 'lift', bentOverRow),
  'reverse-fly': clip(3700, 52, 1.7, [0.2, 0.66, 0], 'lift', reverseFly),
  'back-lift': clip(4000, 34, 1.8, [-0.13, 0.19, 0], 'lift', backLift),
  'long-arm-back-lift': clip(4000, 34, 2.2, [0.1, 0.19, 0], 'lift', longArmBackLift),
  // Shoulders and arms
  'hammer-curl': clip(3400, 32, 2.04, [0.16, 0.87, 0], 'lift', hammerCurl),
  'side-raise': clip(3700, 60, 2.04, [0, 0.87, 0], 'lift', sideRaise),
  'triceps-kickback': clip(3400, 20, 1.7, [0, 0.68, 0], 'lift', tricepsKickback),
  'overhead-triceps': clip(3700, 34, 2.36, [0, 1.04, 0], 'lift', overheadTriceps),
  // Middle
  'standing-march': swap(4200, 30, 2.02, [0.16, 0.87, 0], march),
  'suitcase-carry': swap(3800, 34, 2.02, [0.12, 0.87, 0], carry),
  'bird-dog': swap(8200, 28, 2.1, [-0.12, 0.34, 0], birdDog),
  'toe-taps': swap(5600, 25, 2.0, [-0.1, 0.43, 0], toeTap),
  'plank-leg-lift': swap(5600, 24, 2.14, [-0.1, 0.3, 0], plankLegLift),
  'knee-plank': clip(4600, 26, 1.9, [-0.27, 0.23, 0], 'steady', kneePlank),
  // The first check
  ...checkClips,
};

export function clipFor(id: string): Clip {
  return clips[id] ?? clips['bodyweight-squat'];
}

/** How far each way a figure can turn before its wall hides it, in degrees. Anything not listed turns freely. */
export const turnLimits: Record<string, [least: number, most: number]> = {
  'wall-push-up': [-160, 15], 'wall-sit': [-40, 130],
  'check-shoulders': [-50, 120], 'check-ankles-right': [-130, 40], 'check-ankles-left': [-40, 130],
};

export const swaps = new Set(['standing-march', 'suitcase-carry', 'bird-dog', 'bridge-march', 'toe-taps', 'plank-leg-lift']);
/** The way out of a rep: the shares of the loop spent going and coming back. */
export function travelOf(id: string) {
  const first = (clips[id] as { first?: First }).first ?? 'steady';
  return { out: first === 'lift' ? 0.37 : 0.44, home: first === 'lower' ? 0.37 : 0.44 };
}
/** How far into the effort a phase is, 0 to 1, for anything that moves along. Movements that swap sides peak twice. */
export const effortOf = (id: string, phase: number) =>
  0.5 - 0.5 * Math.cos(phase * Math.PI * (swaps.has(id) ? 4 : 2));

/**
 * The moment to hold for a chosen phase. Halfway shows a movement at its fullest, but one that changes sides is back where it
 * began by then, so it shows the first side at its far end instead.
 */
export const momentOf = (id: string, phase: number) => phase === 0.5 && swaps.has(id) ? 0.25 : phase;

/** The one frame that says the most about each movement, for still pictures and the calm version. */
export const stillPhase: Record<string, number> = {
  ...Object.fromEntries(Object.keys(clips).map(id => [id, swaps.has(id) ? 0.25 : 0.5])),
  // Halfway tells more than either end when an end is simply standing up or lying down.
  'sit-to-stand': 0.2, 'single-leg-sit': 0.18, 'step-up': 0.18, 'bicep-curl': 0.3, 'hammer-curl': 0.28, 'overhead-triceps': 0.19,
};
