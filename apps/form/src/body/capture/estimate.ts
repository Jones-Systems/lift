import { estimateBodyScan, type ScanEstimate, type ScanReason, type ScanResult } from '../scan/bodyScan';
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
  return estimateBodyScan(bestFrame(front), bestFrame(side), source);
}

/** How far apart separate rounds measure, as a share of their mean torso ÷ leg. Null unless every round has a result. */
export function roundsApart(frames: Readonly<Record<CaptureView, readonly CapturedObservation[]>>): number | null {
  const values: number[] = [];
  for (const stand of new Set([...frames.front, ...frames.side].map(frame => frame.stand))) {
    const [front, side] = [frames.front, frames.side].map(view => view.filter(frame => frame.stand === stand)) as
      [CapturedObservation[], CapturedObservation[]];
    if (!front.length || !side.length) return null;
    const result = estimateFromFrames(front, side, 'synthetic');
    if (result.status !== 'estimated') return null;
    values.push(result.ranges.torsoToLeg.value);
  }
  if (values.length < 2) return null;
  return (Math.max(...values) - Math.min(...values)) * values.length / values.reduce((sum, value) => sum + value, 0);
}
