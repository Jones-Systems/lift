// How the person stands and moves in this flow. Numbers only, in the shared exercise format, so the shared solver checks them.
import type { Exercise } from '../../../shared/figure3d/exercise';

export type PoseId = 'stand' | 'head' | 'blades' | 'hip' | 'heels';
/** How someone stands, each from -1 to 1. Plus is the person's right for `shoulder`, `hips` and `weight`; for `head` it is forward. */
export type Stance = Readonly<{ head?: number; shoulder?: number; hips?: number; weight?: number }>;

const arms: Exercise['hands'] = { mode: 'free', elevation: 13, plane: 5, bend: 14, rotation: 0, pronation: 88 };
/** The muscles this flow can point to. Every pose shares the list, so changing pose never repaints the body. */
const muscles: Exercise['muscles'] = { primary: ['neck', 'trapLower', 'trapMid', 'serratus', 'gluteMed', 'calves', 'shin'], secondary: [], stabilizer: [] };
const base = {
  version: 2 as const, group: 'Small muscles', load: { kind: 'none' as const, share: 0 }, muscles, cues: ['Slow and easy'], targets: {}, sources: [],
};
const standing: Exercise['root'] = { mode: 'stand', over: 'balance' };
const feet = { width: 1.15, toeOut: 7 };
const calm = { knee: 4, pelvis: 2, lumbar: 0, neck: 0, retract: 4 };
const still: Exercise['tempo'] = { first: 'lift', start: 1, out: 1, end: 1, back: 1 };

export const POSES: Record<PoseId | 'headForward', Exercise> = {
  stand: { ...base, id: 'ly2-stand', name: 'Standing', root: standing, hands: arms, tempo: still, feet, pose: calm },
  headForward: { ...base, id: 'ly2-head-forward', name: 'Head in front', root: standing, hands: arms, tempo: still, feet, pose: { ...calm, chin: -15, neck: 15, lumbar: 7, retract: -9 } },
  head: { ...base, id: 'ly2-head', name: 'Head back', root: standing, hands: arms, tempo: { first: 'lift', start: 0.5, out: 1.6, end: 1.6, back: 1.6 }, feet, pose: { ...calm, chin: [-13, 17], neck: [9, 0], retract: [-2, 6] } },
  blades: {
    ...base, id: 'ly2-blades', name: 'Wall slide', root: standing, tempo: { first: 'lift', start: 0.6, out: 2, end: 0.6, back: 2.4 }, feet,
    hands: { mode: 'free', elevation: [62, 150], plane: [6, 14], bend: [112, 26], rotation: [30, 20], pronation: 80 }, pose: { ...calm, retract: [14, 4], elevate: [-6, 2] },
  },
  hip: {
    ...base, id: 'ly2-hip', name: 'One-foot stand', root: standing, hands: arms, tempo: { first: 'lower', start: 0.6, out: 1.6, end: 2.4, back: 1.6 },
    feet: { ...feet, rear: { back: [0, 0.34], lift: 0.12, heel: [0, 40], shift: [0, 0.09], weight: 0 } }, pose: { ...calm, knee: [4, 9] },
  },
  heels: { ...base, id: 'ly2-heels', name: 'Slow heel raise', root: standing, hands: arms, tempo: { first: 'lift', start: 0.5, out: 1.4, end: 1, back: 2.2 }, feet: { ...feet, heel: [0, 34] }, pose: calm },
};
