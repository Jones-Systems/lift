// Everyday movements for the 3D person, without weights: standing up from low, stepping down to one knee, bending to pick
// something up, reaching overhead, rising on the toes, and pushing up from the floor. They reuse the app's own exercise
// files where one exists, with the weight left out.
import { EXERCISE_FILES } from '../../shared/figure3d/exercises';

export type MotionId = 'low' | 'lunge' | 'hinge' | 'reach' | 'toes' | 'floor';
type Json = Record<string, unknown>;
const file = (id: string) => EXERCISE_FILES[id] as Json;
const none = { kind: 'none', share: 0 }, feet = (width: number, toeOut: number) => ({ width, toeOut });

export const MOTIONS: Record<MotionId, unknown> = {
  low: { ...file('back-squat'), id: 'sgl-low', name: 'Stand up from low', root: { mode: 'stand', over: 'balance' }, load: none,
    hands: { mode: 'free', elevation: [8, 62], plane: 78, bend: [14, 34], pronation: 85 },
    feet: feet(1.5, 14), pose: { knee: [5, 104], pelvis: [3, 30], lumbar: [0, 8], neck: [-2, -24], retract: 2 }, targets: {}, sources: [] },
  lunge: { ...file('reverse-lunge'), id: 'sgl-lunge', name: 'One knee, then up', load: none },
  hinge: { ...file('romanian-deadlift'), id: 'sgl-hinge', name: 'Bend and pick up', root: { mode: 'stand', over: 'balance' }, load: none,
    hands: { mode: 'free', elevation: [8, 74], plane: 84, bend: [10, 6], pronation: 90 },
    feet: feet(1.3, 8), pose: { knee: [6, 48], pelvis: [3, 62], lumbar: [0, 10], neck: [-2, -30], retract: 0 }, targets: {}, sources: [] },
  reach: { ...file('lateral-raise'), id: 'sgl-reach', name: 'Reach overhead', load: none,
    hands: { mode: 'free', elevation: [20, 158], plane: [60, 62], bend: [112, 14], pronation: [90, 90] },
    pose: { knee: 5, pelvis: 2, lumbar: [0, -4], neck: [-2, -10], retract: 2, elevate: [0, 14] }, targets: {}, sources: [] },
  toes: { ...file('calf-raise'), id: 'sgl-toes', name: 'Rise on your toes', load: none },
  floor: { ...file('push-up'), id: 'sgl-floor', name: 'Push up from the floor' },
};
/** Where the camera stands: turn, height, closeness. */
export const VIEW: Record<MotionId, readonly [number, number, number]> = {
  low: [0.95, 0.12, 1], lunge: [1.05, 0.12, 1], hinge: [1.15, 0.12, 1], reach: [0.6, 0.1, 1], toes: [1.2, 0.1, 1], floor: [1.05, 0.22, 1.04],
};
