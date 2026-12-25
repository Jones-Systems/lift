import { estimateBodyScan, type ScanEstimate, type ScanJoint, type ScanObservation, type ScanPoint, type ScanReason, type ScanResult } from '../scan/bodyScan';
import type { AnalysisOptions, CapturedObservation, CaptureView } from './types';
import { viewIssue, weakestLandmark } from './viewCheck';

/** The clearest frame that passes. When none passes, a frame showing the most common problem, so the advice fits. */
export function bestFrame(frames: readonly CapturedObservation[]): CapturedObservation {
  const issues = frames.map(viewIssue);
  const clearest = (wanted: ScanReason | null) => frames.filter((_, i) => issues[i] === wanted)
    .reduce((best, frame) => weakestLandmark(frame) > weakestLandmark(best) ? frame : best);
  if (issues.includes(null)) return clearest(null);
  const tally = new Map<ScanReason | null, number>();
  for (const issue of issues) tally.set(issue, (tally.get(issue) ?? 0) + 1);
  return clearest([...tally].reduce((most, entry) => entry[1] > most[1] ? entry : most)[0]);
}

/**
 * The only place burst frames become a result. It measures from one frame per view until the estimator takes the
 * whole burst (`estimateBodyScanFromFrames`, same arguments); then this body becomes that call.
 */
export function estimateFromFrames(front: readonly CapturedObservation[], side: readonly CapturedObservation[],
  source: ScanEstimate['source'], _options: AnalysisOptions = {}): ScanResult {
  const best = bestFrame(front);
  return estimateBodyScan(best, side.length ? bestFrame(side) : echo(best), source);
}

/**
 * Today's estimator needs a side view. Without one it gets the front view's own torso and leg back, which agree with
 * the front exactly, so the result is the front view's alone.
 */
function echo(front: CapturedObservation): ScanObservation {
  const joints: Record<string, ScanPoint> = {};
  const { nose, leftShoulder, rightShoulder, leftHip, rightHip } = front.joints;
  const point = (y: number): ScanPoint => ({ x: 0.5, y, confidence: 1 });
  if (nose && leftShoulder && rightShoulder && leftHip && rightHip) {
    const { torso, thigh, shin } = lengths(front);
    const hip = (leftHip.y + rightHip.y) / 2;
    for (const side of ['left', 'right']) {
      Object.assign(joints, { [`${side}Shoulder`]: point(hip - torso), [`${side}Hip`]: point(hip),
        [`${side}Knee`]: point(hip + thigh), [`${side}Ankle`]: point(hip + thigh + shin) });
    }
    joints.nose = point(nose.y);
  }
  return { ...front, view: 'side', joints };
}
function lengths({ joints, aspectRatio }: CapturedObservation) {
  const at = (name: ScanJoint) => ({ x: (joints[name]?.x ?? 0) * aspectRatio, y: joints[name]?.y ?? 0 });
  const between = (a: Readonly<{ x: number; y: number }>, b: Readonly<{ x: number; y: number }>) => Math.hypot(a.x - b.x, a.y - b.y);
  const middle = (part: 'Shoulder' | 'Hip') => {
    const left = at(`left${part}`), right = at(`right${part}`);
    return { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 };
  };
  const both = (from: 'Hip' | 'Knee', to: 'Knee' | 'Ankle') =>
    (between(at(`left${from}`), at(`left${to}`)) + between(at(`right${from}`), at(`right${to}`))) / 2;
  return { torso: between(middle('Shoulder'), middle('Hip')), thigh: both('Hip', 'Knee'), shin: both('Knee', 'Ankle') };
}

/** How far apart separate rounds measure, as a share of their mean torso ÷ leg. Null unless every round has a result. */
export function roundsApart(frames: Readonly<Record<CaptureView, readonly CapturedObservation[]>>): number | null {
  const values: number[] = [];
  for (const stand of new Set([...frames.front, ...frames.side].map(frame => frame.stand))) {
    const [front, side] = [frames.front, frames.side].map(view => view.filter(frame => frame.stand === stand)) as
      [CapturedObservation[], CapturedObservation[]];
    if (!front.length || (frames.side.length > 0 && !side.length)) return null;
    const result = estimateFromFrames(front, side, 'synthetic');
    if (result.status !== 'estimated') return null;
    values.push(result.ranges.torsoToLeg.value);
  }
  if (values.length < 2) return null;
  return (Math.max(...values) - Math.min(...values)) * values.length / values.reduce((sum, value) => sum + value, 0);
}
