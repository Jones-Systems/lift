import type { Clip, Point, Pose } from '../../journeys/athlete/contract';
import { clips as shared } from '../../journeys/athlete/poses';
import {
  bentOverRow, carry, ease, hammerCurl, hipHinge, march, overheadTriceps, reverseFly, reverseLunge,
  sideLegLift, sideRaise, singleLegCalfRaise, singleLegDeadlift, sitToStand, stepUp, tricepsKickback, wallSit,
  type Side,
} from './poses';
import { backLift, birdDog, inclinePushUp, kneePlank, kneePushUp, singleLegBridge } from './poses2';

type First = 'lower' | 'lift' | 'steady';

/** One rep: a short rest, out, a short hold, back. Lowering always gets more of the clock than lifting. */
function effortAt(phase: number, first: First) {
  const t = phase - Math.floor(phase);
  const out = first === 'lift' ? 0.37 : 0.44, home = first === 'lower' ? 0.37 : 0.44;
  return t < 0.5 ? ease(t, 0.03, 0.03 + out) : 1 - ease(t, 0.53, 0.53 + home);
}

const clip = (
  durationMs: number, azimuth: number, span: number, target: Clip['target'], first: First, sample: (effort: number) => Pose,
): Clip => ({ durationMs, azimuth, span, target, pose: phase => sample(effortAt(phase, first)) });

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
  'bicep-curl': regrip(shared['bicep-curl'], [-1, 1]),
  'dumbbell-hinge': regrip(shared['dumbbell-hinge'], [1]),
  'supported-row': regrip(shared['supported-row'], [1]),
  'floor-press': regrip(shared['floor-press'], [-1]),
  'overhead-press': regrip(shared['overhead-press'], [-1]),
  // Legs
  'sit-to-stand': clip(4300, 30, 2.02, [-0.1, 0.86, 0], 'lift', sitToStand),
  'wall-sit': clip(5600, 42, 1.72, [-0.2, 0.84, 0], 'steady', wallSit),
  'step-up': clip(4300, 24, 2.2, [0.1, 1, 0], 'lift', stepUp),
  'reverse-lunge': clip(5200, 24, 2.02, [-0.02, 0.85, 0], 'steady', reverseLunge),
  'single-leg-calf-raise': clip(3200, 28, 2.12, [0.03, 0.92, 0], 'lift', singleLegCalfRaise),
  // Hips
  'hip-hinge': clip(3900, 22, 2.04, [0.06, 0.87, 0], 'lower', hipHinge),
  'single-leg-deadlift': clip(4700, 16, 2.04, [0, 0.86, 0], 'lower', singleLegDeadlift),
  'single-leg-bridge': clip(3900, 18, 1.81, [-0.08, 0.36, 0], 'lift', singleLegBridge),
  'side-leg-lift': clip(3500, 62, 2.02, [0, 0.86, 0.08], 'lift', sideLegLift),
  // Chest
  'incline-push-up': clip(3400, 18, 1.98, [-0.2, 0.5, 0], 'lower', inclinePushUp),
  'knee-push-up': clip(3400, 20, 1.8, [-0.14, 0.36, 0], 'lower', kneePushUp),
  // Back
  'bent-over-row': clip(3500, 26, 1.9, [0, 0.74, 0], 'lift', bentOverRow),
  'reverse-fly': clip(3700, 52, 1.9, [0, 0.76, 0], 'lift', reverseFly),
  'back-lift': clip(4000, 24, 2.1, [-0.08, 0.22, 0], 'lift', backLift),
  // Shoulders and arms
  'hammer-curl': clip(3400, 32, 2.04, [0.09, 0.87, 0], 'lift', hammerCurl),
  'side-raise': clip(3700, 60, 2.04, [0.02, 0.88, 0], 'lift', sideRaise),
  'triceps-kickback': clip(3400, 20, 1.9, [-0.04, 0.74, 0], 'lift', tricepsKickback),
  'overhead-triceps': clip(3700, 48, 2.42, [0, 1.07, 0], 'lift', overheadTriceps),
  // Middle
  'standing-march': swap(4200, 30, 2.04, [0.06, 0.88, 0], march),
  'suitcase-carry': swap(3800, 34, 2.04, [0.05, 0.88, 0], carry),
  'bird-dog': swap(8200, 20, 2.1, [0, 0.42, 0], birdDog),
  'knee-plank': clip(4600, 20, 1.9, [-0.3, 0.3, 0], 'steady', kneePlank),
};

export function clipFor(id: string): Clip {
  return clips[id] ?? clips['bodyweight-squat'];
}

const swaps = new Set(['standing-march', 'suitcase-carry', 'bird-dog']);
/** How far into the effort a phase is, 0 to 1, for anything that moves along. Movements that swap sides peak twice. */
export const effortOf = (id: string, phase: number) =>
  0.5 - 0.5 * Math.cos(phase * Math.PI * (swaps.has(id) ? 4 : 2));

/** The one frame that says the most about each movement, for still pictures and the calm version. */
export const stillPhase: Record<string, number> = {
  ...Object.fromEntries(Object.keys(clips).map(id => [id, swaps.has(id) ? 0.25 : 0.5])),
  // Halfway tells more than either end when an end is simply standing up or lying down.
  'sit-to-stand': 0.2, 'step-up': 0.18, 'bicep-curl': 0.3, 'hammer-curl': 0.28, 'overhead-triceps': 0.17,
};
