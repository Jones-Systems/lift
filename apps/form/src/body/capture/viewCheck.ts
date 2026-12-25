// One view judged by the estimator's own checks, so live guidance and the final result can never disagree.
import { FRONT_JOINTS, SCAN_LIMITS, estimateBodyScan, type ScanCapture, type ScanJoint, type ScanObservation, type ScanReason } from '../scan/bodyScan';
import type { CaptureView } from './types';

// The estimator judges a pair. The other view is this made-up figure, which passes every check, so only the real view can fail.
// Points are in image-height units around a vertical centre line, in a 3:4 frame.
const ASPECT = 3 / 4;
const FIGURE: Readonly<Record<string, readonly [number, number]>> = {
  nose: [0, 0.2], Shoulder: [0.1, 0.3], Elbow: [0.2, 0.3], Wrist: [0.3, 0.3], Hip: [0.07, 0.525], Knee: [0.07, 0.7125], Ankle: [0.07, 0.9],
};

function stand(view: CaptureView, capture: ScanCapture): ScanObservation {
  const joints = Object.fromEntries(FRONT_JOINTS.map(name => {
    const [across, y] = FIGURE[name.replace(/^(left|right)/, '')]!;
    const x = view === 'side' ? 0 : name.startsWith('right') ? -across : across;
    return [name, { x: 0.5 + x / ASPECT, y, confidence: 1 }];
  })) as Record<ScanJoint, { x: number; y: number; confidence: number }>;
  return { view, personCount: 1, poseCount: 1, personAligned: true, aspectRatio: ASPECT, joints,
    capture: { widthPx: 1200, heightPx: 1600, zoomFactor: 1, lensType: 'rear_wide', motion: 'measured', pitchDeg: 0, rollDeg: 0,
      opticalCenter: { x: 0.5, y: 0.5 }, visionRevision: capture.visionRevision, deviceModel: capture.deviceModel } };
}

/** The landmarks a view relies on: all of them from the front, and only the side facing the phone in a side view. */
export function reliedOn({ view, joints }: Pick<ScanObservation, 'view' | 'joints'>): readonly ScanJoint[] {
  if (view === 'front') return FRONT_JOINTS;
  const chain = (side: 'left' | 'right') => (['Shoulder', 'Hip', 'Knee', 'Ankle'] as const).map(part => `${side}${part}` as const);
  const weakest = (side: 'left' | 'right') => Math.min(...chain(side).map(name => joints[name]?.confidence ?? 0));
  return ['nose', ...chain(weakest('left') > weakest('right') ? 'left' : 'right')];
}

/** Why the estimator would refuse this view, or null when it passes every single-view check. */
export function viewIssue(observation: ScanObservation): ScanReason | null {
  const { view, capture } = observation;
  const result = view === 'front' ? estimateBodyScan(observation, stand('side', capture), 'synthetic')
    : estimateBodyScan(stand('front', capture), observation, 'synthetic');
  return result.status === 'unable_to_assess' && result.view === view ? result.reason : null;
}

/**
 * The same checks for pose and position alone. Vision's landmark scores are often low for people who are standing
 * perfectly well, and say little about how good the photo is, so they must never be what stops a scan from starting.
 */
export function poseIssue(observation: ScanObservation): ScanReason | null {
  const names = reliedOn(observation);
  const joints = Object.fromEntries(Object.entries(observation.joints).map(([name, point]) =>
    [name, names.includes(name as ScanJoint) ? { ...point, confidence: Math.max(point.confidence, SCAN_LIMITS.minScore) } : point]));
  return viewIssue({ ...observation, joints });
}

/** The lowest score among the landmarks this view relies on. */
export const weakestLandmark = (observation: ScanObservation): number =>
  Math.min(...reliedOn(observation).map(name => observation.joints[name]?.confidence ?? 0));
