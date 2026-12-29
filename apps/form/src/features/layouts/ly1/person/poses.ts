// The five postures and small movements of the self-check, as files for the shared 3D body. Numbers only, no new engine code.
// `stand` runs from lined up to head and shoulders a little forward, so one file can show what someone noticed.
import type { Exercise } from '../../../shared/figure3d/exercise';

export type PoseId = 'stand' | 'hipstand' | 'heel' | 'yraise' | 'chin';
const still = { cues: ['Stand as you usually do'], targets: {}, sources: [] };
const small: Exercise['muscles'] = { primary: ['gluteMed', 'calves', 'trapLower', 'neck'], secondary: [], stabilizer: [] };

export const POSES: Record<PoseId, Exercise> = {
  stand: {
    id: 'ly1-stand', version: 2, name: 'Stand', group: 'Check', root: { mode: 'stand', over: 0.03 }, hands: { mode: 'sides' }, load: { kind: 'none', share: 0 },
    tempo: { first: 'lift', start: 0.5, out: 2, end: 0.5, back: 2 }, feet: { width: 1.05, toeOut: 7 },
    pose: { knee: 3, pelvis: [3, 5], lumbar: [0, 5], neck: [-1, 9], chin: [8, -12], retract: [6, -10] }, muscles: small, ...still,
  },
  hipstand: {
    id: 'ly1-hipstand', version: 2, name: 'One-leg stand', group: 'Check', root: { mode: 'stand', over: 'balance' }, hands: { mode: 'sides' }, load: { kind: 'none', share: 0 },
    tempo: { first: 'lift', start: 0.2, out: 4, end: 0.2, back: 2 },
    feet: { width: 0.75, toeOut: 4, rear: { back: [[0, 0], [0.4, 0.12], [0.8, 0.13], [1, 0.26]], lift: 0.25, heel: [[0, 0], [0.4, 40], [1, 46]], shift: [[0, 0], [0.25, 0.06], [1, 0.078]] } },
    pose: { knee: 5, pelvis: 4, lumbar: 0, neck: -1, chin: 6, retract: 5 }, muscles: small, ...still,
  },
  heel: {
    id: 'ly1-heel', version: 2, name: 'Slow heel raise', group: 'Check', root: { mode: 'stand', over: 'balance' }, hands: { mode: 'sides' }, load: { kind: 'none', share: 0 },
    tempo: { first: 'lift', start: 0.3, out: 1, end: 0.6, back: 2.6 }, feet: { width: 0.9, toeOut: 5, heel: [0, 34] },
    pose: { knee: 5, pelvis: 3, lumbar: 0, neck: -3, chin: 5, retract: 6 }, muscles: small, ...still,
  },
  yraise: {
    id: 'ly1-yraise', version: 2, name: 'Y raise', group: 'Check', root: { mode: 'stand', over: 0 }, hands: { mode: 'free', elevation: [14, 142], plane: [40, 48], bend: [12, 5], rotation: [0, 0], pronation: [80, 40] }, load: { kind: 'none', share: 0 },
    tempo: { first: 'lift', start: 0.4, out: 1.8, end: 0.8, back: 2.2 }, feet: { width: 1.05, toeOut: 7 },
    pose: { knee: 6, pelvis: 3, lumbar: 0, neck: -2, chin: 6, retract: [6, 10], elevate: [0, 4] }, muscles: small, ...still,
  },
  chin: {
    id: 'ly1-chin', version: 2, name: 'Chin draw-back', group: 'Check', root: { mode: 'stand', over: 0.02 }, hands: { mode: 'sides' }, load: { kind: 'none', share: 0 },
    tempo: { first: 'lift', start: 0.4, out: 1.4, end: 2, back: 1.6 }, feet: { width: 1.05, toeOut: 7 },
    pose: { knee: 4, pelvis: 3, lumbar: 0, neck: [6, -2], chin: [-10, 20], retract: [2, 8] }, muscles: small, ...still,
  },
};
/** Seconds into each movement at which it shows best standing still, as a share of the rep. */
export const HELD: Record<PoseId, number> = { stand: 0, hipstand: 0.36, heel: 0.33, yraise: 0.42, chin: 0.4 };
