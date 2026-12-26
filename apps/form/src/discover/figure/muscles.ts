import type { Muscle } from '../contract';
import type { Pose } from '../../journeys/athlete/contract';
import { STRIDE, type Mesh } from '../../journeys/athlete/render/mesh';

// Joints are created in a fixed order in render/body.ts: hips, neck, head, then for each side four for the
// arm, five for the leg, a hand, a shoe and, when that foot is near the floor, its shadow.
type Side = { upperArm: number[]; upperLeg: number[]; seat: number; lowerLeg: number };
function sides(pose: Pose): Side[] {
  const at = (n: number): Side => ({ upperArm: [n, n + 1], upperLeg: [n + 4, n + 5], seat: n + 8, lowerLeg: n + 7 });
  return [at(3), at(3 + 11 + (pose.left.toe[1] < 0.15 ? 1 : 0))];
}
const ease = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** 1 between low and high, fading out over `soft` metres at each end. */
const band = (value: number, low: number, high: number, soft = 0.035) => ease(low - soft, low + soft, value) * (1 - ease(high - soft, high + soft, value));

/** One warmth value per vertex: 1 for muscles that do most of the work, less for the helpers. */
export function warmth(mesh: Mesh, pose: Pose, main: Muscle[], also: Muscle[]) {
  const out = new Float32Array(mesh.data.length / STRIDE);
  const pair = sides(pose);
  const amount = (muscle: Muscle) => main.includes(muscle) ? 1 : also.includes(muscle) ? 0.45 : 0;
  const a = Object.fromEntries((['shoulders', 'chest', 'upper-back', 'front-arms', 'back-arms', 'middle', 'glutes', 'front-thighs', 'back-thighs', 'calves'] as const)
    .map(muscle => [muscle, amount(muscle)])) as Record<Muscle, number>;
  for (let i = 0, k = 0; k < mesh.data.length; i++, k += STRIDE) {
    if (mesh.data[k + 10] < 0) continue;
    const x = mesh.data[k], y = mesh.data[k + 1], joint = mesh.data[k + 9];
    const front = ease(-0.01, 0.04, x), behind = ease(-0.01, 0.04, -x);
    let heat = 0;
    if (joint === 0) {
      heat = Math.max(a.chest * front * band(y, 0.35, 0.47), a['upper-back'] * behind * band(y, 0.29, 0.52),
        a.middle * Math.max(front, 0.35) * band(y, 0.12, 0.29), a.glutes * behind * band(y, -0.06, 0.09), a.shoulders * band(y, 0.5, 0.58) * 0.6);
    } else for (const side of pair) {
      if (side.upperArm.includes(joint)) {
        heat = Math.max(a.shoulders * ease(0.2, 0.27, y), a['front-arms'] * front * band(y, 0.06, 0.2), a['back-arms'] * behind * band(y, 0.06, 0.22));
      } else if (side.upperLeg.includes(joint)) {
        heat = Math.max(a['front-thighs'] * front * band(y, 0.07, 0.33), a['back-thighs'] * behind * band(y, 0.06, 0.3), a.glutes * behind * ease(0.29, 0.35, y));
      } else if (joint === side.seat) heat = a.glutes * behind;
      else if (joint === side.lowerLeg) heat = a.calves * behind * band(y, -0.27, -0.08);
    }
    out[i] = heat;
  }
  return out;
}
