import { estimateBodyScanFromFrames } from '../scan/bodyScan';
import type { CapturedObservation } from './types';

/** How far apart the front view's rounds measure, as a share of their mean torso ÷ leg. Null unless every round has a result. */
export function roundsApart(front: readonly CapturedObservation[]): number | null {
  const values: number[] = [];
  for (const stand of new Set(front.map(frame => frame.stand))) {
    const result = estimateBodyScanFromFrames(front.filter(frame => frame.stand === stand), [], 'synthetic');
    if (result.status !== 'estimated') return null;
    values.push(result.ranges.torsoToLeg.value);
  }
  if (values.length < 2) return null;
  return (Math.max(...values) - Math.min(...values)) * values.length / values.reduce((sum, value) => sum + value, 0);
}
