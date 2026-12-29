// Named ways of looking at the body, and where a tape goes on it. All in the body's own metres.
import type { Band } from './types';

/** The side a phone films from, facing right. */
export const SIDE = -Math.PI / 2;
export const FRONT = 0;
/** Turned a little, so the body has depth and both arms are clear of the trunk. */
export const FRONT_TURNED = -0.42;
export const BODY_HEIGHT = 1.72;

/** Where the tape lies for each measurement. */
export const BANDS: Record<'waist' | 'hips' | 'chest' | 'thigh' | 'arm', Band> = {
  waist: { on: 'trunk', at: 1.03 },
  hips: { on: 'trunk', at: 0.835 },
  chest: { on: 'trunk', at: 1.245 },
  thigh: { on: 'thigh', at: 0.68 },
  arm: { on: 'arm', at: 0.135 },
};

/** How far forward the middle of the foot is in the body's own space. The review's mid-foot line goes through it. */
export const MID_FOOT = 0.0952;
