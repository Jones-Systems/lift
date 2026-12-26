// The walker between exercises: walking on, stretching while resting and sitting on the bench. Drawn by the same rig as
// the exercises; angles were authored for this theme from a plain description of each movement.
import { compileClip } from '../../features/shared/figure/clip';
import { JOINTS, type Joint } from '../../features/shared/figure/rig';

type Key = { id: string; holdMs: number; toNextMs: number; ease: 'linear' | 'in' | 'out' | 'inOut'; angles: Partial<Record<Joint, number>> };
const pose = (key: Key) => ({ ...key, angles: Object.fromEntries(JOINTS.map((joint) => [joint, key.angles[joint] ?? 0])) });
const clip = (id: string, label: string, contact: 'nearAnkle' | 'sacrum', at: [number, number], planted: string[], keys: Key[]) => compileClip({
  id, version: 1, movement: 'stand', label, source: 'Hand-authored for this theme from a plain description of the movement; no motion capture.',
  anchor: { contact, at }, planted, stillKey: keys[0].id, keys: keys.map(pose),
});
const FEET = ['nearToe', 'nearHeel', 'farToe', 'farHeel'];

/** Walking on the spot: the hips stay put and the land goes by. */
export const walkClip = clip('t4-walk', 'Walking', 'sacrum', [98, 130], [], [
  { id: 'near-ahead', holdMs: 0, toNextMs: 260, ease: 'linear', angles: { pelvis: 3, spine: 3, neck: -5, hipNear: 27, kneeNear: 5, ankleNear: 2, hipFar: -18, kneeFar: 16, ankleFar: -14, shoulderNear: -24, elbowNear: 22, shoulderFar: 26, elbowFar: 30 } },
  { id: 'far-passing', holdMs: 0, toNextMs: 260, ease: 'linear', angles: { pelvis: 3, spine: 3, neck: -5, hipNear: 3, kneeNear: 5, ankleNear: 4, hipFar: 18, kneeFar: 56, ankleFar: 2, shoulderNear: 2, elbowNear: 24, shoulderFar: 2, elbowFar: 24 } },
  { id: 'far-ahead', holdMs: 0, toNextMs: 260, ease: 'linear', angles: { pelvis: 3, spine: 3, neck: -5, hipNear: -18, kneeNear: 16, ankleNear: -14, hipFar: 27, kneeFar: 5, ankleFar: 2, shoulderNear: 26, elbowNear: 30, shoulderFar: -24, elbowFar: 22 } },
  { id: 'near-passing', holdMs: 0, toNextMs: 260, ease: 'linear', angles: { pelvis: 3, spine: 3, neck: -5, hipNear: 18, kneeNear: 56, ankleNear: 2, hipFar: 3, kneeFar: 5, ankleFar: 4, shoulderNear: 2, elbowNear: 24, shoulderFar: 2, elbowFar: 24 } },
]);

/** Resting on your feet: a breath, a long reach overhead, hands on hips, then a loose lean to shake the arms out. */
export const stretchClip = clip('t4-stretch', 'Stretching', 'nearAnkle', [112, 220], FEET, [
  { id: 'arrive', holdMs: 0, toNextMs: 900, ease: 'inOut', angles: { spine: 2, neck: 6, shoulderNear: 6, elbowNear: 12, shoulderFar: -2, elbowFar: 12 } },
  { id: 'breathe', holdMs: 120, toNextMs: 1500, ease: 'inOut', angles: { spine: -5, neck: -16, shoulderNear: -14, elbowNear: 16, shoulderFar: -18, elbowFar: 14 } },
  { id: 'reach', holdMs: 900, toNextMs: 1500, ease: 'inOut', angles: { spine: -7, neck: -14, shoulderNear: 172, elbowNear: 10, shoulderFar: 164, elbowFar: 14 } },
  { id: 'hips', holdMs: 900, toNextMs: 1000, ease: 'inOut', angles: { spine: 1, neck: -4, shoulderNear: -26, elbowNear: 74, wristNear: 30, shoulderFar: -18, elbowFar: 70, wristFar: 30 } },
  { id: 'shake', holdMs: 0, toNextMs: 420, ease: 'inOut', angles: { spine: 10, neck: 10, shoulderNear: 30, elbowNear: 6, wristNear: -30, shoulderFar: 6, elbowFar: 34, wristFar: 30 } },
  { id: 'shake-back', holdMs: 0, toNextMs: 800, ease: 'inOut', angles: { spine: 9, neck: 8, shoulderNear: 4, elbowNear: 34, wristNear: 30, shoulderFar: 28, elbowFar: 6, wristFar: -30 } },
]);

/** Sitting back with hands on knees. The seat is at 190 of the rig's 240 units. */
export const sitClip = clip('t4-sit', 'Sitting', 'nearAnkle', [138, 220], FEET, [
  { id: 'in', holdMs: 300, toNextMs: 1800, ease: 'inOut', angles: { pelvis: -6, spine: 8, neck: -2, hipNear: 86, kneeNear: 92, ankleNear: 0, hipFar: 86, kneeFar: 92, ankleFar: 0, shoulderNear: 34, elbowNear: 34, shoulderFar: 40, elbowFar: 30 } },
  { id: 'full', holdMs: 500, toNextMs: 2200, ease: 'inOut', angles: { pelvis: -6, spine: 4, neck: -8, hipNear: 86, kneeNear: 92, ankleNear: 0, hipFar: 86, kneeFar: 92, ankleFar: 0, shoulderNear: 37, elbowNear: 31, shoulderFar: 43, elbowFar: 27 } },
  { id: 'out', holdMs: 700, toNextMs: 900, ease: 'inOut', angles: { pelvis: -6, spine: 9, neck: 2, hipNear: 86, kneeNear: 92, ankleNear: 0, hipFar: 86, kneeFar: 92, ankleFar: 0, shoulderNear: 33, elbowNear: 35, shoulderFar: 39, elbowFar: 31 } },
]);
