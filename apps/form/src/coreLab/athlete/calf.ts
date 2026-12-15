import { tokens as v3 } from '../../features/shared/editions.tokens';
import type { CompiledClip } from '../../features/shared/figure/clip';
import { JOINTS, RIG_CONTACTS, RIG_PARTS, solveRig } from '../../features/shared/figure/rig';

// The rail and the hands share the mat's coordinate system at every figure size.
export const CALF_RAIL = { left: v3.offset.pt151, top: v3.offset.pt113, palmX: 170 } as const;

const palm = RIG_CONTACTS.nearPalm;
const wrist = RIG_PARTS[palm.part];
const elbow = RIG_PARTS[wrist.parent];
const shoulder = RIG_PARTS[elbow.parent];
const upper = elbow.pivot[1] - shoulder.pivot[1];
const lower = wrist.pivot[1] - elbow.pivot[1];
const shoulderIndex = elbow.parent * 3;
const degrees = 180 / Math.PI;

export function calfPose(angles: readonly number[], clip: CompiledClip): number[] {
  'worklet';
  // The toe pivot moves the shoulders both up and forward. Solve from that
  // actual position, including between keys and during a confirmation nod.
  const frame = solveRig(angles, clip.anchor, clip.at);
  // At -90 degrees the palm offset [x, y] projects to [y, -x].
  const dx = CALF_RAIL.palmX - palm.offset[1] - frame[shoulderIndex];
  const dy = CALF_RAIL.top + palm.offset[0] - frame[shoulderIndex + 1];
  const cosine = (dx * dx + dy * dy - upper * upper - lower * lower) / (2 * upper * lower);
  const bend = Math.acos(Math.min(1, Math.max(-1, cosine)));
  const reach = Math.atan2(dx, dy) - Math.atan2(lower * Math.sin(bend), upper + lower * Math.cos(bend));
  const flexion = reach * degrees;
  const lean = angles[JOINTS.indexOf('pelvis')] + angles[JOINTS.indexOf('spine')];
  const pose = angles.slice();
  // The far arm's perspective offset applies to the whole chain along the rail.
  pose[JOINTS.indexOf('shoulderNear')] = pose[JOINTS.indexOf('shoulderFar')] = lean + flexion;
  pose[JOINTS.indexOf('elbowNear')] = pose[JOINTS.indexOf('elbowFar')] = bend * degrees;
  pose[JOINTS.indexOf('wristNear')] = pose[JOINTS.indexOf('wristFar')] = 90 - flexion - bend * degrees;
  return pose;
}
