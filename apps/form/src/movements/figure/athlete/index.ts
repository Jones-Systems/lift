import type { Clip, Movement } from './contract';
import { calfRaise, curl, hinge, overheadPress, splitSquat, squat } from './standing';
import { deadBug, floorPress, gluteBridge } from './supine';
import { plank, pushUp, row, wallPushUp } from './supported';

// Phase is a clock, not a joint angle. Leave room for a brief pause at both
// reversals and spend more of the clock lowering a load than raising it.
function travel(time: number, start: number, end: number) {
  const t = Math.min(1, Math.max(0, (time - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

function clip(
  durationMs: number, azimuth: number, span: number, target: Clip['target'],
  first: 'lower' | 'lift' | 'steady', sample: Clip['pose'],
): Clip & { first: string } {
  const outward = first === 'lift' ? 0.37 : 0.44;
  const returnTime = first === 'lower' ? 0.37 : 0.44;
  return {
    durationMs, azimuth, span, target, first,
    pose(phase) {
      const t = phase - Math.floor(phase);
      const amount = t < 0.5
        ? travel(t, 0.03, 0.03 + outward)
        : 1 - travel(t, 0.53, 0.53 + returnTime);
      return sample(amount);
    },
  };
}

export const clips: Record<Movement, Clip> = {
  'goblet-squat': clip(3950, 34, 2.04, [0.04, 0.87, 0], 'lower', t => squat(t, true)),
  'floor-press': clip(3400, 27, 1.91, [-0.04, 0.38, 0], 'lift', floorPress),
  'supported-row': clip(3550, 24, 1.93, [-0.04, 0.67, 0], 'lift', row),
  'dumbbell-hinge': clip(4000, 18, 2.04, [0.08, 0.87, 0], 'lower', hinge),
  'calf-raise': clip(3050, 23, 2.12, [0.08, 0.92, 0], 'lift', calfRaise),
  'bodyweight-squat': clip(3600, 28, 2.04, [0.15, 0.87, 0], 'lower', t => squat(t, false)),
  'push-up': clip(3350, 17, 2.05, [-0.06, 0.42, 0], 'lower', pushUp),
  'split-squat': clip(3950, 22, 1.98, [0.05, 0.84, 0], 'lower', splitSquat),
  'dead-bug': clip(5050, 25, 2.44, [-0.1, 0.43, 0], 'steady', deadBug),
  'wall-push-up': clip(3400, -14, 2.16, [0.38, 0.92, 0], 'lower', wallPushUp),
  'overhead-press': clip(3600, 57, 2.46, [0.04, 1.08, 0], 'lift', overheadPress),
  'glute-bridge': clip(3850, 16, 1.81, [-0.1, 0.34, 0], 'lift', gluteBridge),
  'forearm-plank': clip(4800, 19, 2.14, [-0.02, 0.27, 0], 'steady', plank),
  'bicep-curl': clip(3450, 38, 2.04, [0.09, 0.87, 0], 'lift', curl),
};
