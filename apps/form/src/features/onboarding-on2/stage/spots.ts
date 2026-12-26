// Where the places a person can mark lie on the resting figure (left side; the right mirrors it), in metres.
import type { SpotId } from './types';

type Place = { /** The bone that carries it. */ bone: string; at: readonly [number, number, number]; size: number };
export const PLACES: Readonly<Record<SpotId, readonly Place[]>> = {
  neck: [{ bone: 'neckB', at: [0, 1.45, 0.0], size: 0.085 }],
  shoulder: [{ bone: 'humL', at: [0.19, 1.345, 0.0], size: 0.105 }],
  'upper-back': [{ bone: 'thorax', at: [0, 1.29, -0.10], size: 0.15 }],
  'lower-back': [{ bone: 'L3', at: [0, 1.02, -0.10], size: 0.13 }],
  'elbow-wrist': [{ bone: 'ulnaL', at: [0.292, 1.094, -0.003], size: 0.075 }, { bone: 'handL', at: [0.372, 0.885, 0.06], size: 0.065 }],
  hip: [{ bone: 'pelvis', at: [0.125, 0.875, 0.03], size: 0.105 }],
  knee: [{ bone: 'tibL', at: [0.137, 0.46, 0.02], size: 0.09 }],
  'ankle-foot': [{ bone: 'footL', at: [0.18, 0.07, -0.02], size: 0.095 }],
};
export const SPOT_IDS = Object.keys(PLACES) as SpotId[];
/** Which bone and point each tappable mark follows. Marks sit apart from each other, so shoulders and hips use one side each. */
export const MARKS: Readonly<Record<SpotId, Place>> = {
  neck: { bone: 'neckB', at: [-0.062, 1.44, 0.0], size: 0 },
  shoulder: { bone: 'humL', at: [0.2, 1.35, 0.02], size: 0 },
  'upper-back': { bone: 'thorax', at: [-0.06, 1.27, -0.08], size: 0 },
  'lower-back': { bone: 'L3', at: [0.0, 1.03, -0.08], size: 0 },
  'elbow-wrist': { bone: 'ulnaR', at: [-0.31, 1.06, 0.0], size: 0 },
  hip: { bone: 'pelvis', at: [0.14, 0.87, 0.03], size: 0 },
  knee: { bone: 'tibR', at: [-0.137, 0.46, 0.03], size: 0 },
  'ankle-foot': { bone: 'footL', at: [0.18, 0.08, 0.0], size: 0 },
};
