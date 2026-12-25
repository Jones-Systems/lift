import { SCAN_LIMITS, atMost, type ScanCapture } from '../scan/bodyScan';
import type { CapturedObservation } from './types';

/** Where to stand. At 2 m a point 10 cm off the body's plane shifts 5% in size; at 3 m, 3.3%. */
export const TARGET_DISTANCE_M = 3;
/**
 * Nearer than this, Form asks for more room once. It is advice: the scan still works. The bench's arm error was 4.2 cm
 * beyond this distance and 5.8 cm under 2 m.
 */
export const NEAR_DISTANCE_M = 2.8;
/** Eye-to-ankle height over full height: 0.88 in both men and women (ANSUR II, n = 6,068, SD 0.005). */
const NOSE_TO_ANKLE = 0.88;
const TYPICAL_HEIGHT_CM = 170;

/** Distance from the phone in metres, about ±10% without a typed height. Null when the lens geometry is unknown. */
export function distanceM(observation: CapturedObservation, heightCm: number | null): number | null {
  const { joints, capture } = observation;
  const nose = joints.nose, left = joints.leftAnkle, right = joints.rightAnkle;
  const ankle = left && right ? (left.confidence >= right.confidence ? left : right) : left ?? right;
  if (!capture.intrinsics || !nose || !ankle) return null;
  const spanPx = (ankle.y - nose.y) * capture.heightPx;
  if (!(spanPx > 0)) return null;
  return capture.intrinsics.fy * NOSE_TO_ANKLE * (heightCm ?? TYPICAL_HEIGHT_CM) / 100 / spanPx;
}

export type PhoneLevel = 'level' | 'unknown' | 'top_toward_you' | 'top_away' | 'turn_left' | 'turn_right';

/** Which way to move the phone, for someone looking at its screen. The limit is the estimator's own. */
export function phoneLevel(capture: Pick<ScanCapture, 'motion' | 'pitchDeg' | 'rollDeg'>): PhoneLevel {
  if (capture.motion !== 'measured' || capture.pitchDeg === null || capture.rollDeg === null) return 'unknown';
  const limit = SCAN_LIMITS.maxCameraTiltDeg;
  const pitched = !atMost(Math.abs(capture.pitchDeg), limit), rolled = !atMost(Math.abs(capture.rollDeg), limit);
  if (rolled && (!pitched || Math.abs(capture.rollDeg) >= Math.abs(capture.pitchDeg))) {
    return capture.rollDeg > 0 ? 'turn_left' : 'turn_right';
  }
  // Gravity turns toward the back of the phone (negative) when its top leans away from the person at the screen.
  return pitched ? capture.pitchDeg < 0 ? 'top_toward_you' : 'top_away' : 'level';
}
