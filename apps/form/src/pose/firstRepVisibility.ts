import { attachBar, filmingFix, filmingTargets, validFrames } from './filming';
import { exerciseStart, measuredInSetup, preSetBar, preSetJoint, setupCoreParts, setupPartJoints, sideVote } from './liftReview';
import type { Film, Fix, FramingTarget, Reason, Side } from './movementAssessment';
import { FIRST_REP_VISIBILITY, PRE_SET, REP_FRAME_COVERAGE_GATE } from './thresholds';
import { EXERCISE_KINDS } from './types';
import type { ExerciseKind, Joint, PreSetBodyPart, PreSetFrame, PreSetIssue, Rep, TimeSpan } from './types';

export type FirstRepBoundary = Pick<Rep, 'start' | 'startT' | 'turnT' | 'endT'>;
export type FirstRepPhase = 'start' | 'lowering' | 'turnaround' | 'lifting' | 'return';
type Status = 'seen' | 'not_seen' | 'uncertain';
type Signal = Joint | 'bar';
type Vote = ReturnType<typeof preSetJoint>;
type Loss = 'cut_off' | 'unseen';
type Requirement = { signal: Joint; part: PreSetBodyPart; side: Side } | { signal: 'bar' };
type Window = TimeSpan & { phase: FirstRepPhase };
type Sample = TimeSpan & { raw: PreSetFrame; side: Side | null; hasPose: boolean };
type Evidence = { votes: readonly Vote[]; losses: readonly (TimeSpan & { kind: Loss })[] };

export type FirstRepMeasurementVisibility = {
  target: FramingTarget;
  status: Status;
  phases: readonly (Window & {
    required: boolean;
    status: Status;
    directShare: number;
    inputs: readonly { signal: Signal; status: Status; directShare: number }[];
  })[];
};

export type FirstRepVisibilityResult = {
  side: Side | 'both' | null;
  measurements: readonly FirstRepMeasurementVisibility[];
} & (
  | { status: 'seen' }
  | { status: 'not_seen'; fix: Fix; phase: FirstRepPhase }
  | { status: 'not_sure'; reason: Reason }
);

// The dormant entry point mirrors recognition. Replay and fixtures use the pure function below.
export const firstRepVisibilityEnabled = false;
export const firstRepVisibility = firstRepVisibilityEnabled ? assessFirstRepVisibility : undefined;

const SIDES = ['left', 'right'] as const;
const TIME_EPSILON = 1e-9; // Seconds. Adjacent sample cells can differ by floating-point roundoff.

function phaseWindows({ start, startT, turnT, endT }: FirstRepBoundary): Window[] {
  const { endWindowS, endWindowShareOfLeg } = FIRST_REP_VISIBILITY;
  const before = Math.min(endWindowS, (turnT - startT) * endWindowShareOfLeg);
  const after = Math.min(endWindowS, (endT - turnT) * endWindowShareOfLeg);
  return [
    { phase: 'start', startT, endT: startT + before },
    { phase: start === 'top' ? 'lowering' : 'lifting', startT: startT + before, endT: turnT - before },
    { phase: 'turnaround', startT: turnT - before, endT: turnT + after },
    { phase: start === 'top' ? 'lifting' : 'lowering', startT: turnT + after, endT: endT - after },
    { phase: 'return', startT: endT - after, endT },
  ];
}

function neededDuring(target: FramingTarget, phase: FirstRepPhase, start: Rep['start']): boolean {
  const atTurn = phase === 'turnaround';
  const atRest = phase === 'start' || phase === 'return';
  const atBottom = start === 'top' ? atTurn : atRest;
  switch (target) {
    case 'trunkLeanDeg': case 'thighAboveLevelDeg': case 'kneeOffsetShins': return atBottom;
    case 'hipDropCm': return atTurn || atRest;
    case 'midfootTurnShareHeight': case 'pauseS': return atTurn;
    case 'ascent': case 'driftShare': case 'speed': case 'meanConcentricMps': case 'concentricS':
      return phase === 'lifting' || atTurn || (start === 'top' ? phase === 'return' : phase === 'start');
    case 'eccentricS': return phase === 'lowering' || atTurn || (start === 'top' ? phase === 'start' : phase === 'return');
    default: return true;
  }
}

function sampleWindows(raw: readonly PreSetFrame[], rep: FirstRepBoundary, exercise: ExerciseKind): Sample[] {
  const anchors = SIDES.flatMap(side => setupCoreParts(exercise).flatMap(part => setupPartJoints(side, part)));
  const half = PRE_SET.maxSampleSpanS / 2;
  return raw.map((sample, i) => {
    const { frame } = sample;
    const prev = raw[i - 1]?.frame.t;
    const next = raw[i + 1]?.frame.t;
    return {
      startT: Math.max(rep.startT, frame.t - half, prev === undefined ? rep.startT : (prev + frame.t) / 2),
      endT: Math.min(rep.endT, frame.t + half, next === undefined ? rep.endT : (frame.t + next) / 2),
      raw: sample,
      side: sideVote(frame),
      hasPose: anchors.filter(joint => preSetJoint(frame, joint) === 'seen').length >= PRE_SET.minObservedJoints,
    };
  });
}

const overlap = (a: TimeSpan, b: TimeSpan) => Math.max(0, Math.min(a.endT, b.endT) - Math.max(a.startT, b.startT));
const duration = ({ startT, endT }: TimeSpan) => endT - startT;

function directShare(samples: readonly Sample[], window: TimeSpan, isDirect: (i: number) => boolean): number {
  const seconds = samples.reduce((sum, sample, i) => sum + (isDirect(i) ? overlap(sample, window) : 0), 0);
  return Math.min(1, seconds / duration(window));
}

/** A gap, weak point or substituted point cannot extend a confirmed loss. */
function collectEvidence(samples: readonly Sample[], read: (sample: Sample) => Vote): Evidence {
  const votes = samples.map(read);
  const losses: (TimeSpan & { kind: Loss })[] = [];
  let run: { startT: number; endT: number; kind: Loss; count: number } | undefined;
  function endRun() {
    if (run && run.count >= 2 && duration(run) + TIME_EPSILON >= FIRST_REP_VISIBILITY.minLossS) {
      const { startT, endT, kind } = run;
      losses.push({ startT, endT, kind });
    }
    run = undefined;
  }
  samples.forEach((sample, i) => {
    const vote = votes[i];
    if (run && (vote !== run.kind || sample.startT - run.endT > TIME_EPSILON)) endRun();
    if (vote !== 'cut_off' && vote !== 'unseen') return;
    run = { startT: run?.startT ?? sample.startT, endT: sample.endT, kind: vote, count: (run?.count ?? 0) + 1 };
  });
  endRun();
  return { votes, losses };
}

function jointVote(sample: Sample, joint: Joint, nearSide: Side | undefined, foot: boolean, footPoints: boolean | undefined): Vote {
  const { frame } = sample.raw;
  const value = frame.joints[joint];
  if ((nearSide && sample.side && sample.side !== nearSide)
    || (foot && (footPoints === false || (!footPoints && !value)))
    || (value?.source && value.source !== 'observed')) return 'unknown';
  const vote = preSetJoint(frame, joint);
  return vote === 'unseen' && !sample.hasPose ? 'unknown' : vote;
}

function issueFor(input: Requirement, kind: Loss): PreSetIssue {
  if (input.signal === 'bar') return { code: kind === 'cut_off' ? 'bar_cut_off' : 'bar_not_seen' };
  return { code: kind === 'cut_off' ? 'body_cut_off' : 'joint_not_seen', part: input.part, side: input.side };
}

const ISSUE_ORDER = ['body_cut_off', 'joint_not_seen', 'bar_cut_off', 'bar_not_seen'] as const;

/** Describes detector evidence inside the supplied first completed cycle. The caller owns the boundary and subject identity. */
export function assessFirstRepVisibility(
  film: Film, exercise: ExerciseKind, requested: readonly FramingTarget[], rep: FirstRepBoundary | null,
): FirstRepVisibilityResult {
  const targets = [...new Set(requested)];
  const unknownMeasurement = (target: FramingTarget): FirstRepMeasurementVisibility => ({ target, status: 'uncertain', phases: [] });
  const unsure = (reason: Reason): FirstRepVisibilityResult => ({
    status: 'not_sure', reason, side: null, measurements: targets.map(unknownMeasurement),
  });

  if (!EXERCISE_KINDS.includes(exercise) || !targets.length) return unsure('unsupported');
  if (!rep) return unsure('no_reps');
  const { startT, turnT, endT } = rep;
  if (![startT, turnT, endT].every(Number.isFinite) || !(0 <= startT && startT < turnT && turnT < endT)
    || rep.start !== exerciseStart(exercise)) return unsure('invalid_input');
  const view = film.protocol.view;
  if (view !== 'side' && view !== 'front') return unsure('unknown_view');
  if (film.singleSubject !== true) return unsure('identity_uncertain');
  const bounded: Film = {
    ...film,
    frames: film.frames.filter(({ t }) => t >= startT && t <= endT),
    bar: film.bar.filter(sample => {
      const t = sample.source === 'occluded' ? sample.t : sample.point.t;
      return t >= startT && t <= endT;
    }),
  };
  if (!validFrames(bounded)) return unsure('invalid_input');
  if (bounded.frames.length < 2 || duration(rep) + TIME_EPSILON < PRE_SET.minSpanS
    || bounded.frames[0]!.t - startT > PRE_SET.maxSampleSpanS
    || endT - bounded.frames.at(-1)!.t > PRE_SET.maxSampleSpanS) return unsure('insufficient_evidence');

  const attached = attachBar(bounded);
  const samples = sampleWindows(attached.frames, rep, exercise);
  const nearSide = view === 'side' ? SIDES.find(side => directShare(samples, rep, i => samples[i]!.side === side) >= PRE_SET.issueTimeShare) : undefined;
  const side: Side | 'both' = nearSide ?? 'both';
  const windows = phaseWindows(rep);
  const needs = measuredInSetup(exercise);
  const evidence = new Map<Signal, Evidence>();
  const warnings: { issue: PreSetIssue; phase: FirstRepPhase }[] = [];

  function observe(input: Requirement): Evidence {
    const cached = evidence.get(input.signal);
    if (cached) return cached;
    const collected = collectEvidence(samples, sample => input.signal === 'bar'
      ? (!attached.valid || sample.raw.bar?.source === 'interpolated' ? 'unknown' : preSetBar(sample.raw))
      : jointVote(sample, input.signal, nearSide, input.part === 'foot', film.previewSignals?.footPoints));
    evidence.set(input.signal, collected);
    return collected;
  }

  const measurements = targets.map((target): FirstRepMeasurementVisibility => {
    const definition = filmingTargets[target];
    if (!definition || (definition.view && definition.view !== view)) return unknownMeasurement(target);
    const requirement = needs[definition.measurement];
    if (!requirement) return unknownMeasurement(target);
    const sides = nearSide ? [nearSide] : SIDES;
    const inputs: Requirement[] = sides.flatMap(side => requirement.parts.flatMap(part =>
      setupPartJoints(side, part).map(signal => ({ signal, part, side }))));
    if (requirement.bar) inputs.push({ signal: 'bar' });
    const observations = inputs.map(observe);
    const phases = windows.map(window => {
      const required = neededDuring(target, window.phase, rep.start);
      const statusOf = (share: number, lost: boolean): Status => lost ? 'not_seen' : share >= REP_FRAME_COVERAGE_GATE ? 'seen' : 'uncertain';
      const localLoss = Math.min(duration(window), FIRST_REP_VISIBILITY.minLossS) * FIRST_REP_VISIBILITY.phaseMinLossShare;
      const overlaps = (i: number, kind?: Loss) => observations[i]!.losses.some(loss =>
        (!kind || kind === loss.kind) && overlap(loss, window) + TIME_EPSILON >= localLoss);
      const states = inputs.map((input, i) => {
        const share = directShare(samples, window, j => observations[i]!.votes[j] === 'seen');
        if (required) {
          for (const kind of ['cut_off', 'unseen'] as const) {
            if (!overlaps(i, kind)) continue;
            // With an unresolved near side, both sides must support the same fix in this window.
            if (nearSide || view === 'front' || input.signal === 'bar' || inputs.some((other, j) =>
              other.signal !== 'bar' && other.side !== input.side && other.part === input.part && overlaps(j, kind))) {
              warnings.push({ issue: issueFor(input, kind), phase: window.phase });
            }
          }
        }
        return { signal: input.signal, status: statusOf(share, overlaps(i)), directShare: share };
      });
      const share = directShare(samples, window, i => observations.every(signal => signal.votes[i] === 'seen'));
      return { ...window, required, directShare: share, inputs: states, status: statusOf(share, states.some(input => input.status === 'not_seen')) };
    });
    const requiredPhases = phases.filter(phase => phase.required);
    const status = requiredPhases.some(phase => phase.status === 'not_seen') ? 'not_seen'
      : requiredPhases.every(phase => phase.status === 'seen') ? 'seen' : 'uncertain';
    return { target, status, phases };
  });

  for (const code of ISSUE_ORDER) {
    const warning = warnings.find(({ issue }) => issue.code === code);
    if (warning) return { status: 'not_seen', fix: filmingFix(warning.issue), phase: warning.phase, side, measurements };
  }
  return measurements.every(measurement => measurement.status === 'seen') ? { status: 'seen', side, measurements }
    : { status: 'not_sure', reason: 'insufficient_evidence', side, measurements };
}
