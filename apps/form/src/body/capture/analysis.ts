import { estimateBodyScanFromFrames } from '../scan/bodyScan';
import { BURST_FRAMES, MAX_STANDS } from './limits';
import { exact, parseObservation, record } from './observation';
import type { AnalysisOptions, CapturedObservation, CaptureView, PhotoAnalysisConsent, PhotoAnalysisResult } from './types';

/** The device model reported by the simulator's drawn figure. Its results are samples and can never be saved. */
export const SAMPLE_DEVICE_MODEL = 'synthetic-simulator-feed';

// Invalid envelopes return null and retire the lease. A valid but unusable pose abstains with retake guidance.
function observe(value: unknown, view: CaptureView, id: string): readonly CapturedObservation[] | null {
  if (!record(value) || !exact(value, ['frameId', 'view', 'frames']) || value.frameId !== id || value.view !== view
    || !Array.isArray(value.frames) || value.frames.length < 1 || value.frames.length > MAX_STANDS * BURST_FRAMES) return null;
  const frames: CapturedObservation[] = [];
  for (const frame of value.frames) {
    const observation = parseObservation(frame, view);
    // Frames arrive in the order they were taken.
    if (!observation || observation.stand < (frames.at(-1)?.stand ?? 1)) return null;
    frames.push(observation);
  }
  return Object.freeze(frames);
}

export function measurePhotoPair(value: unknown, consent: PhotoAnalysisConsent, synthetic: boolean,
  options: AnalysisOptions = {}): PhotoAnalysisResult | null {
  if (!record(value) || !exact(value, ['leaseId', 'operationId', 'front', 'side'])
    || value.leaseId !== consent.leaseId || value.operationId !== consent.operationId
    || consent.frontFrameId === consent.sideFrameId) return null;
  const front = observe(value.front, 'front', consent.frontFrameId);
  // A front-only scan must come back without a side view, not with an unexpected one.
  const side = consent.sideFrameId !== null ? observe(value.side, 'side', consent.sideFrameId) : value.side === null ? [] : null;
  if (!front || !side) return null;
  const sample = synthetic || [...front, ...side].some(frame => frame.capture.deviceModel === SAMPLE_DEVICE_MODEL);
  return estimateBodyScanFromFrames(front, side, sample ? 'synthetic' : 'vision', options);
}
