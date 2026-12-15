import { JOINTS } from '../../features/shared/figure/rig';

// Both forearms finish at the same angle to gravity. The hand artwork
// counter-rotates by this angle so the two palms cup one upright bell.
export const GOBLET_FOREARM = 155;

export function gobletPose(angles: readonly number[]): number[] {
  'worklet';
  const pose = angles.slice();
  const lean = pose[JOINTS.indexOf('pelvis')] + pose[JOINTS.indexOf('spine')];
  // The far arm projects a little farther forward in profile. Compensate
  // for trunk lean on every frame, including the clip's delayed far shoulder.
  const near = 14;
  const far = 28;
  pose[JOINTS.indexOf('shoulderNear')] = lean + near;
  pose[JOINTS.indexOf('elbowNear')] = GOBLET_FOREARM - near;
  pose[JOINTS.indexOf('wristNear')] = 0;
  pose[JOINTS.indexOf('shoulderFar')] = lean + far;
  pose[JOINTS.indexOf('elbowFar')] = GOBLET_FOREARM - far;
  pose[JOINTS.indexOf('wristFar')] = 0;
  return pose;
}
