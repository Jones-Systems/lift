import type { analyzeAngleEvidence, AngleEvidence } from '../../../pose/angleEvidence';
import type { readRepBarEvidence } from '../../../pose/barEvidence';
import type { checkFilming } from '../../../pose/filming';
import type { Confidence, Estimate, Reason } from '../../../pose/movementAssessment';
import type { ExerciseKind } from '../../../pose/types';
import type { GuidanceFinding } from './guidance';

type Capture = Pick<GuidanceFinding, 'reviewToken' | 'clipToken' | 'applicability' | 'readerVersion' |
  'observedAtMs' | 'expiresAtMs'> & { readonly basis: string };

// The capture owner attaches the same in-memory record at each producer, never at join time.
// Absence is representable for offline diagnostics. No reconstruction from timestamps or IDs.
type Bound<T> = T & { readonly capture: Capture | null };
type Angles = ReturnType<typeof analyzeAngleEvidence>;
type Rep = Angles['reps'][number];
type ReadingRep = { [K in keyof Rep]: K extends typeof metricFor[ExerciseKind] ? Rep[K] | Delivered : Rep[K] };
type ClipEvidence = {
  filming: Bound<ReturnType<typeof checkFilming>>;
  angles: Bound<Omit<Angles, 'reps'> & { reps: readonly ReadingRep[] }>;
} | { bar: ReturnType<typeof readRepBarEvidence> };

type Result = { status: 'observed'; findings: readonly GuidanceFinding[] }
  | { status: 'withheld'; reason: Reason; detail?: string; evidenceReason?: string | null };

const metricFor = {
  squat: 'kneeInteriorDeg', hack_squat: 'kneeInteriorDeg', rdl: 'trunkThighBendDeg',
  deadlift: 'trunkThighBendDeg', bench_press: 'elbowInteriorDeg', overhead_press: 'elbowInteriorDeg',
} as const satisfies Record<ExerciseKind, keyof Rep>;

// Only the withheld branch exists in the reader today. A future delivery must be explicit,
// bound to the same capture and rep, and independent of the diagnostic raw number.
type Delivered = Omit<AngleEvidence, 'status' | 'calibrationReason' | 'valueDeg' | 'confidence' | 'intervalDeg'> & {
  status: 'observed'; calibrationReason: null; valueDeg: number; intervalDeg: Pick<Estimate, 'low' | 'high'>;
  confidence: Confidence; capture: Capture; rep: number; metric: typeof metricFor[ExerciseKind];
};

const confident = (v: unknown) => v === 'high' || v === 'medium';
const named = (s: string) => typeof s === 'string' && !!s.trim() && s.trim() !== 'unknown';
const time = (n: number) => Number.isFinite(n) && n >= 0;
const hold = (reason: Reason, detail?: string, evidenceReason?: string | null): Result =>
  ({ status: 'withheld', reason, detail, evidenceReason });

/** Translate a complete clip as one batch. Never discard a failed rep to admit a better one. */
export function filmFindings(clip: ClipEvidence): Result {
  if (!clip || typeof clip !== 'object') return hold('invalid_input');
  if ('bar' in clip) return hold('identity_uncertain', clip.bar?.withholdReason);
  const { angles, filming } = clip;
  if (!angles || !Object.hasOwn(metricFor, angles.exercise)) return hold('invalid_input');
  if (angles.abstained !== null) return hold(angles.abstained || 'invalid_input');
  if (!Array.isArray(angles.reps) || !angles.reps.length) return hold('no_reps');
  const metric = metricFor[angles.exercise];
  const readings: Delivered[] = [];
  const reps: readonly ReadingRep[] = angles.reps;
  for (const [i, rep] of reps.entries()) {
    const angle: AngleEvidence | Delivered = rep?.[metric];
    if (!angle || rep.index !== i) return hold('invalid_input');
    if (angle.status === 'withheld') return hold('not_calibrated', angle.calibrationReason, angle.evidenceReason);
    if (angle.status !== 'observed' || angle.calibrationReason !== null || angle.evidenceReason !== null ||
        angle.directEvidence !== true || !confident(angle.confidence)) return hold('insufficient_evidence');
    if (!angles.capture || angle.capture !== angles.capture || angle.rep !== i || angle.metric !== metric ||
        angle.side !== angles.side || angle.confirmedSide !== angles.side || angle.sideAtFrame !== angles.side ||
        angle.measuredView !== 'side' || angle.rollDeg !== 0) return hold('not_comparable');
    const { frame, joints, valueDeg, intervalDeg } = angle;
    if (!frame || !Number.isSafeInteger(frame.index) || frame.index < 0 || !time(frame.t) ||
        !time(rep.startT) || !time(rep.endT) || rep.endT <= rep.startT ||
        frame.t < rep.startT || frame.t > rep.endT) return hold('invalid_input');
    const parts = metric === 'elbowInteriorDeg' ? ['Shoulder', 'Elbow', 'Wrist'] :
      metric === 'kneeInteriorDeg' ? ['Hip', 'Knee', 'Ankle'] : ['Shoulder', 'Hip', 'Knee', 'Ankle'];
    if (!Array.isArray(joints) || joints.length !== parts.length || !parts.every(part =>
      joints.some(j => j?.joint === angles.side + part && j.source === 'observed'))) return hold('joints_not_seen');
    if (angle.rawReviewDeg === null || !Number.isFinite(angle.rawReviewDeg) ||
        angle.rawReviewDeg < 0 || angle.rawReviewDeg > 180 || !Number.isFinite(valueDeg) || !intervalDeg ||
        !Number.isFinite(intervalDeg.low) || !Number.isFinite(intervalDeg.high) ||
        intervalDeg.low < 0 || intervalDeg.low > valueDeg || intervalDeg.high < valueDeg || intervalDeg.high > 180 ||
        Math.max(valueDeg - intervalDeg.low, intervalDeg.high - valueDeg) > 5) return hold('insufficient_evidence');
    readings.push(angle);
  }

  const source = angles.capture;
  if (!source || !filming || filming.capture !== source || typeof source.reviewToken !== 'symbol' ||
      typeof source.clipToken !== 'symbol' || source.reviewToken === source.clipToken) return hold('not_comparable');
  const { applicability: a, readerVersion, basis, reviewToken, clipToken, observedAtMs, expiresAtMs } = source;
  if (!a || a.exercise !== angles.exercise || a.side !== angles.side || a.view !== 'side' ||
      (a.side !== 'left' && a.side !== 'right') || !Number.isSafeInteger(a.reviewGeneration) || a.reviewGeneration < 0 ||
      ![a.variantId, a.purposeId, a.setupId, readerVersion, basis].every(named) ||
      !time(observedAtMs) || !time(expiresAtMs) || expiresAtMs <= observedAtMs) return hold('not_comparable');

  if (filming.status === 'not_sure') return hold(filming.reason ?? 'insufficient_evidence');
  if (filming.status !== 'ready' || !confident(filming.confidence)) return hold('setup');
  const { evidence, measurements } = filming;
  const window = evidence?.window;
  if (evidence?.singleSubject !== true || !window || !Number.isFinite(window.sampledS) || window.sampledS <= 0 ||
      evidence.subjectCoveredS !== window.sampledS || window.sustainedChain !== true ||
      evidence.protocolView !== a.view || window.measuredView !== a.view || window.side !== a.side ||
      !Array.isArray(measurements)) return hold('insufficient_evidence');
  const matches = measurements.filter(m => m?.target === metric);
  const [target] = matches;
  if (matches.length !== 1 || !target) return hold('ambiguous');
  if (target.status !== 'framed') return hold(target.reason ?? 'insufficient_evidence');
  if (!confident(target.confidence) || evidence.targets?.[metric]?.directChain !== true) return hold('insufficient_evidence');

  const { view, side, exercise, variantId, setupId, purposeId, reviewGeneration } = a;
  return { status: 'observed', findings: readings.map(({ rep, valueDeg, intervalDeg, confidence }): GuidanceFinding => ({
    kind: 'film_finding', version: 1, reviewToken, clipToken, readerVersion, observedAtMs, expiresAtMs,
    applicability: { exercise, variantId, setupId, purposeId, reviewGeneration, view, side },
    filming: { reviewToken, clipToken, view, side, status: 'ready', confidence: filming.confidence,
      measurements: [{ target: metric, status: 'framed', confidence: target.confidence }] },
    finding: { status: 'observed', view, side, rep, basis, confidence,
      observation: { kind: 'number', metric, estimate: { value: valueDeg, low: intervalDeg.low, high: intervalDeg.high } } },
  })) };
}
