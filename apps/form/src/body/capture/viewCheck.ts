// One view judged by the estimator's own checks, so live guidance and the final result can never disagree.
import { FRONT_JOINTS, estimateBodyScan, type ScanCapture, type ScanJoint, type ScanObservation, type ScanReason } from '../scan/bodyScan';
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

/** Why this view cannot be measured, or null when it passes every single-view check. */
export function viewIssue(observation: ScanObservation): ScanReason | null {
  const { view, capture } = observation;
  const result = view === 'front' ? estimateBodyScan(observation, stand('side', capture), 'synthetic')
    : estimateBodyScan(stand('front', capture), observation, 'synthetic');
  return result.status === 'unable_to_assess' && result.view === view ? result.reason : null;
}

/** The weakest landmark this view relies on. A side view relies on the side facing the camera. */
export function weakestLandmark({ view, joints }: ScanObservation): number {
  const score = (name: ScanJoint) => joints[name]?.confidence ?? 0;
  if (view === 'front') return Math.min(...FRONT_JOINTS.map(score));
  const chain = (side: 'left' | 'right') => Math.min(...(['Shoulder', 'Hip', 'Knee', 'Ankle'] as const).map(part => score(`${side}${part}`)));
  return Math.min(score('nose'), Math.max(chain('left'), chain('right')));
}
