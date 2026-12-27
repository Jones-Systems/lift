import type { ClipAnalysisResult, MovementBarPoint, MovementPlateCalibration, PlateAnchorInput } from '../native/movementVision';

type Anchor = Pick<PlateAnchorInput, 'x' | 'y' | 'frameTimeSec'>;

/** Supplied by the caller that requested tracking. A seed alone cannot identify who chose it. */
export type BarTrackStart =
  | { kind: 'automatic'; anchor?: Anchor }
  | { kind: 'user_tap'; anchor: Anchor };

type RawClip = Pick<ClipAnalysisResult, 'barPath' | 'framesAnalyzed' | 'frameWidth' | 'frameHeight'> & {
  calibration: Pick<MovementPlateCalibration, 'detection'>;
};

type Sample = MovementBarPoint & { direct: boolean };

export type RepBarEvidence = {
  start: BarTrackStart | null;
  seed: { detection: 'contour' | 'roi_fallback'; point: MovementBarPoint } | null;
  aspectRatio: number | null;
  samples: readonly Sample[];
  coverage: {
    directCount: number;
    directShare: number;
    startDirect: boolean;
    endDirect: boolean;
    longestGapSamples: number;
    /** Span between observations bracketing a non-direct run, clipped to the ascent at either edge. */
    longestGapSec: number;
  } | null;
  /** Independent of sampling coverage. Even a continuous path can follow the wrong object. */
  plateIdentity: 'unconfirmed';
  evidenceIssues: readonly string[];
  withholdReason: string;
};

const unit = (n: number | null) => n !== null && Number.isFinite(n) && n >= 0 && n <= 1;
const time = (n: number) => Number.isFinite(n) && n >= 0;

function snapshotStart(start: BarTrackStart | null): BarTrackStart | null {
  if (!start || (start.kind !== 'automatic' && start.kind !== 'user_tap')) return null;
  const anchor = start.anchor;
  if (anchor === undefined && start.kind === 'automatic') return { kind: 'automatic' };
  if (!anchor || !unit(anchor.x) || !unit(anchor.y)) return null;
  const { x, y, frameTimeSec } = anchor;
  if (frameTimeSec !== undefined && !time(frameTimeSec)) return null;
  return { kind: start.kind, anchor: { x, y, frameTimeSec } };
}

function rawPoint(point: MovementBarPoint): boolean {
  if (!point || typeof point !== 'object' || 'status' in point || !time(point.timestampSec) || !unit(point.confidence)) return false;
  if (point.source === 'occluded') return point.x === null && point.y === null;
  return (point.source === 'tracked' || point.source === 'interpolated') && unit(point.x) && unit(point.y);
}

function coverage(samples: readonly Sample[]): NonNullable<RepBarEvidence['coverage']> {
  let directCount = 0;
  let longestGapSamples = 0;
  let longestGapSec = 0;
  let run = 0;
  let previous = samples[0].timestampSec;
  for (const sample of samples) {
    if (!sample.direct) {
      run++;
      longestGapSamples = Math.max(longestGapSamples, run);
    }
    if (run) longestGapSec = Math.max(longestGapSec, sample.timestampSec - previous);
    if (sample.direct) {
      directCount++;
      previous = sample.timestampSec;
      run = 0;
    }
  }
  return {
    directCount, directShare: directCount / samples.length, longestGapSamples, longestGapSec,
    startDirect: samples[0].direct, endDirect: samples[samples.length - 1].direct,
  };
}

/**
 * Pass the complete native clip, before conversion or smoothing, and the expected frame times for
 * one ascent, including both supports. Use the same clip clock (e.g. timestamps from poseFrames).
 * Choose the window independently of bar visibility. Never shrink it to the surviving positions.
 * Coordinates remain upright frame fractions. Multiply x by aspectRatio for frame-height units.
 */
export function readRepBarEvidence(
  clip: RawClip, start: BarTrackStart | null, ascentTimesSec: readonly number[] | null,
): RepBarEvidence {
  const { barPath, framesAnalyzed, frameWidth, frameHeight } = clip;
  const issues: string[] = [];
  const result: RepBarEvidence = {
    start: snapshotStart(start), seed: null, aspectRatio: null, samples: [], coverage: null,
    plateIdentity: 'unconfirmed', evidenceIssues: issues, withholdReason: '',
  };
  function finish(issue?: string): RepBarEvidence {
    if (issue) issues.push(issue);
    result.withholdReason = [...issues, 'Nothing confirms that the tracked object is the right plate.'].join(' ');
    return result;
  }

  if (!result.start) issues.push('The start method or tap location is missing or invalid.');
  if (Number.isSafeInteger(frameWidth) && frameWidth > 0 && Number.isSafeInteger(frameHeight) && frameHeight > 0) {
    result.aspectRatio = frameWidth / frameHeight;
  } else issues.push('The upright frame dimensions are missing or invalid.');

  if (!barPath?.length || barPath.length !== framesAnalyzed) return finish('The original bar path is missing or incomplete.');
  let previous = -1;
  for (const point of barPath) {
    if (!rawPoint(point) || point.timestampSec <= previous) return finish('Expected original tracker points in increasing time order.');
    previous = point.timestampSec;
  }
  // Clip analysis emits only occlusions before start(), which returns the locator centre.
  // The calibration box can be clipped at the image edge, so its midpoint is not a substitute.
  const seed = barPath.find(p => p.source !== 'occluded');
  const detection = clip.calibration?.detection;
  if (seed?.source === 'tracked' && (detection === 'contour' || detection === 'roi_fallback')) {
    result.seed = { detection, point: { ...seed } };
  } else issues.push('The tracker’s initial location or detection method is unavailable.');

  if (!ascentTimesSec || ascentTimesSec.length < 4) return finish('The ascent needs both supports and at least two interior samples.');
  const first = barPath.findIndex(p => p.timestampSec === ascentTimesSec[0]);
  const points = barPath.slice(first, first + ascentTimesSec.length);
  if (first < 0 || points.length !== ascentTimesSec.length || points.some((p, i) => p.timestampSec !== ascentTimesSec[i])) {
    return finish('The original samples do not match every expected ascent time.');
  }
  // A fallback seed copies the requested anchor. Keep its native flag but do not count it as an observation.
  const samples = points.map(p => ({
    ...p, direct: p.source === 'tracked' && (p !== seed || result.seed?.detection === 'contour'),
  }));
  result.samples = samples;
  const stats = coverage(samples);
  result.coverage = stats;
  if (samples.some(p => p.source === 'occluded')) issues.push('The bar position is missing during the ascent.');
  if (stats.directCount * 10 < samples.length * 9) issues.push('Fewer than 90% of ascent samples were directly tracked.');
  if (!stats.startDirect) issues.push('The start of the ascent was not directly observed.');
  if (!stats.endDirect) issues.push('The end of the ascent was not directly observed.');
  const bottom = samples[0].y;
  const top = samples[samples.length - 1].y;
  if (bottom !== null && top !== null && bottom <= top) issues.push('The path does not show upward travel.');
  return finish();
}
