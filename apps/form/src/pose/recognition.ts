// Development only. No capture, review or suggestion path imports this module.
import { angleAt, angleFromVertical, distance, median, point, seen } from './geometry';
import { BAR_CONFIDENCE_GATE, BAR_COVERAGE_GATE, MIN_CLIP_SECONDS, MIN_TRACKED_FRAME_SHARE } from './thresholds';
import type { ExerciseKind, Landmark, PoseFrame } from './types';
import type { Film, Pattern, Reason, RecognitionResult, Side, UnknownResult } from './movementAssessment';

export const movementRecognitionEnabled = false;
export const movementRecognition = movementRecognitionEnabled ? recognize : undefined;

const patterns: Record<ExerciseKind, Pattern> = {
  squat: 'squat', hack_squat: 'squat', deadlift: 'hinge', rdl: 'hinge',
  bench_press: 'push', overhead_press: 'overhead',
};
const unsure = (reason: Reason): UnknownResult => ({ status: 'not_sure', confidence: 'low', reason });
const patternOnly = (pattern: Pattern): RecognitionResult =>
  ({ status: 'pattern_only', pattern, confidence: 'medium', reason: 'ambiguous' });
const identify = (exercise: ExerciseKind): RecognitionResult =>
  ({ status: 'identified', exercise, pattern: patterns[exercise], confidence: 'medium', patternConfidence: 'medium' });

const unit = (n: number) => Number.isFinite(n) && n >= 0 && n <= 1;
function valid(p: unknown): p is Landmark {
  if (!p || typeof p !== 'object') return false;
  const { x, y, confidence } = p as Landmark;
  return unit(x) && unit(y) && unit(confidence);
}
const positive = (n: number) => Number.isFinite(n) && n > 0;

// Metadata can veto an observation. It never votes for a class.
function validate({ frames, bar, singleSubject, protocol, calibration }: Film): Reason | null {
  if (singleSubject !== true) return 'identity_uncertain';
  if (!protocol || !['side', 'front', 'oblique'].includes(protocol.view)) return 'unknown_view';
  if (!positive(protocol.nominalFps) || !['live', 'offline'].includes(protocol.mode) ||
      !calibration || (calibration.calibrated !== false && (calibration.calibrated !== true ||
      !positive(calibration.plateDiameterMm) || !unit(calibration.plateDiameterFrameHeight) ||
      calibration.plateDiameterFrameHeight === 0))) return 'invalid_input';
  if (!Array.isArray(frames) || !Array.isArray(bar) || !frames.length) return 'invalid_input';
  const times = new Set<number>();
  let last = -1;
  for (const frame of frames) {
    if (!frame || !positive(frame.aspectRatio) || frame.aspectRatio !== frames[0].aspectRatio ||
        !Number.isFinite(frame.t) || frame.t < 0 || frame.t <= last || !frame.joints ||
        !Object.values(frame.joints).every(p => valid(p) &&
          (!('source' in p) || p.source === 'observed'))) return 'invalid_input';
    if (last >= 0 && frame.t - last > 0.35) return 'insufficient_evidence';
    times.add(frame.t);
    last = frame.t;
  }
  if (frames.length < 7 || last - frames[0].t < MIN_CLIP_SECONDS) return 'insufficient_evidence';
  last = -1;
  for (const sample of bar) {
    if (!sample || !['tracked', 'interpolated', 'occluded'].includes(sample.source)) return 'invalid_input';
    if (sample.source !== 'occluded' && !valid(sample.point)) return 'invalid_input';
    const t = sample.source === 'occluded' ? sample.t : sample.point.t;
    if (!times.has(t) || t <= last) return 'invalid_input';
    last = t;
  }
  return null;
}

function observe(frame: PoseFrame, side: Side, tracked?: Landmark) {
  const shoulder = seen(frame, `${side}Shoulder`), hip = seen(frame, `${side}Hip`);
  if (!shoulder || !hip) return null;
  const knee = seen(frame, `${side}Knee`), ankle = seen(frame, `${side}Ankle`);
  const wrist = seen(frame, `${side}Wrist`), elbow = seen(frame, `${side}Elbow`);
  const other = side === 'left' ? 'right' : 'left';
  const farAnkle = seen(frame, `${other}Ankle`), farKnee = seen(frame, `${other}Knee`);
  return {
    t: frame.t, shoulder, hip, ankle, wrist, bar: tracked ? point(frame, tracked) : null,
    torso: distance(shoulder, hip), lean: angleFromVertical(hip, shoulder),
    hipAngle: knee ? angleAt(shoulder, hip, knee) : NaN,
    kneeAngle: knee && ankle ? angleAt(hip, knee, ankle) : NaN,
    elbowAngle: elbow && wrist ? angleAt(shoulder, elbow, wrist) : NaN,
    split: ankle && farAnkle && knee && farKnee ? Math.abs(ankle.x - farAnkle.x) : NaN,
    footGap: ankle && farAnkle ? farAnkle.y - ankle.y : NaN,
    kneeGap: knee && farKnee ? Math.abs(knee.y - farKnee.y) : NaN,
  };
}
type Sample = NonNullable<ReturnType<typeof observe>>;
type Signal = (s: Sample) => number;

// Count supported time windows instead of requiring simultaneous visibility
// in most individual frames. Each sample still comes from one frame and one side.
function covered(samples: Sample[], frames: readonly PoseFrame[]) {
  if (samples.length < 7) return false;
  const start = frames[0].t, end = frames[frames.length - 1].t;
  const windows = Math.ceil((end - start) / 0.2);
  const occupied = new Set(samples.map(s => Math.min(windows - 1, Math.floor((s.t - start) / 0.2))));
  return occupied.size >= MIN_TRACKED_FRAME_SHARE * windows &&
    samples[0].t - start <= 0.35 && end - samples[samples.length - 1].t <= 0.35 &&
    samples.every((s, i) => !i || s.t - samples[i - 1].t <= 0.5);
}

// A whole-clip excursion and return, independent of any rep finder or exercise.
// Require time on both ends of the range. A spike, half-cycle or mid-range cut is insufficient.
function excursion(samples: Sample[], read: Signal, travel: number) {
  const values = samples.map(read);
  const sorted = [...values].sort((a, b) => a - b);
  const trim = Math.floor(values.length * 0.05);
  const min = sorted[trim], max = sorted[values.length - 1 - trim];
  const range = max - min;
  if (!(range >= travel)) return null;
  const band = (value: number) => value <= min + 0.18 * range ? -1 : value >= max - 0.18 * range ? 1 : 0;
  const start = band(values[0]);
  if (!start || band(values[values.length - 1]) !== start) return null;
  const low = samples.filter((_, i) => band(values[i]) === -1);
  const high = samples.filter((_, i) => band(values[i]) === 1);
  const turn = start < 0 ? high : low;
  if (Math.min(low.length, high.length) < 2 || turn[0].t - samples[0].t < 0.18 ||
      samples[samples.length - 1].t - turn[turn.length - 1].t < 0.18) return null;
  return { low, high, startsLow: start < 0 };
}

const mid = (rows: Sample[], read: Signal) => median(rows.map(read));
function span(rows: Sample[], read: Signal) {
  const values = rows.map(read).sort((a, b) => a - b);
  const trim = Math.floor(rows.length * 0.05);
  return values[values.length - 1 - trim] - values[trim];
}

function follows(rows: Sample[], target: 'wrist' | 'shoulder', scale: number) {
  const close = rows.filter(s => s.bar && s[target] && distance(s.bar, s[target]) < 0.25 * scale);
  return close.length >= BAR_COVERAGE_GATE * rows.length;
}

function classify(rows: Sample[], frames: readonly PoseFrame[]): RecognitionResult {
  if (!covered(rows, frames)) return unsure('joints_not_seen');
  const size = mid(rows, s => s.torso);
  if (!(size > 0.05) || rows.some((s, i) => i && distance(s.hip, rows[i - 1].hip) > 0.7 * size)) {
    return unsure('identity_uncertain');
  }
  const legs = rows.filter(s => Number.isFinite(s.kneeAngle) && Number.isFinite(s.hipAngle));
  const arms = rows.filter(s => Number.isFinite(s.elbowAngle));
  const lean = mid(rows, s => s.lean);
  const hipTravel = span(rows, s => s.hip.y) / size;
  const shoulderTravel = span(rows, s => s.shoulder.y) / size;
  const armCycle = covered(arms, frames) && excursion(arms, s => s.elbowAngle, 45);
  const legsSeen = covered(legs, frames);
  // With a reclined trunk the hip can briefly straighten on the descent.
  const legCycle = legsSeen && (excursion(legs, s => s.hipAngle, 43) ??
    excursion(legs, s => s.kneeAngle, 58));
  const kneeTravel = legsSeen ? span(legs, s => s.kneeAngle) : NaN;

  if (armCycle && !legCycle && span(rows, s => s.lean) < 25) {
    const { low: bent, high: straight, startsLow } = armCycle;
    if (mid(straight, s => s.elbowAngle) < 145 || mid(bent, s => s.elbowAngle) > 115) return unsure('ambiguous');
    const height = (s: Sample) => (s.shoulder.y - s.wrist!.y) / size;
    const up = mid(straight, height), down = mid(bent, height);
    const loaded = follows(arms, 'wrist', size) && follows(bent, 'wrist', size) && follows(straight, 'wrist', size);
    const fixedHands = span(arms, s => s.wrist!.y) < 0.16 * size && span(arms, s => s.wrist!.x) < 0.2 * size;
    if (fixedHands && shoulderTravel > 0.32 && hipTravel > 0.15 && !startsLow) {
      if (lean > 62 && lean < 115 && up < -0.55 && down - up > 0.3) return patternOnly('push');
      if (lean < 28 && up > 0.65 && up - down > 0.35) return patternOnly('pull');
    }
    if (hipTravel > 0.2 || shoulderTravel > 0.25) return unsure('ambiguous');
    if (lean < 25 && startsLow && up > 0.75 && Math.abs(down) < 0.4 && up - down > 0.5) {
      return loaded ? identify('overhead_press') : patternOnly('overhead');
    }
    if (Math.abs(lean - 90) < 18 && !startsLow && up > 0.6 && down > -0.1 && up - down > 0.32) {
      return loaded ? identify('bench_press') : patternOnly('push');
    }
    if (lean > 35 && lean < 100 && !startsLow && up < -0.55 && down - up > 0.3 &&
        mid(bent, s => distance(s.wrist!, s.shoulder)) < 0.75 * size) return patternOnly('pull');
    return unsure('unsupported');
  }

  if (!legCycle || armCycle || !legsSeen || shoulderTravel < 0.25 ||
      (covered(arms, frames) && span(arms, s => s.elbowAngle) > 65)) return unsure('insufficient_evidence');
  const { low: bottom, high: top, startsLow } = legCycle;
  if (mid(top, s => s.hipAngle) < 145 || mid(top, s => s.lean) > 30 ||
      mid(top, s => s.kneeAngle) < 145) return unsure('ambiguous');
  const stance = bottom.filter(s => Number.isFinite(s.split));
  const split = mid(stance, s => s.split) / size;
  const raisedLeg = mid(stance, s => s.footGap) < -0.4 * size;
  const staggered = split > 1.35 || (split > 0.65 && mid(stance, s => s.kneeGap) > 0.32 * size);
  if (!startsLow && hipTravel > 0.32 && kneeTravel > 42 &&
      stance.length >= MIN_TRACKED_FRAME_SHARE * bottom.length && (raisedLeg || staggered)) {
    return patternOnly('lunge_single_leg');
  }
  if (span(legs, s => s.ankle!.y) > 0.2 * size || span(legs, s => s.ankle!.x) > 0.3 * size) return unsure('ambiguous');

  // Mixed grips (rack and hanging) can masquerade as a single leg cycle.
  const hanging = (s: Sample) => s.wrist && s.wrist.y > s.hip.y + 0.3 * size;
  if (rows.filter(hanging).length > 0.12 * rows.length &&
      rows.filter(s => s.wrist && distance(s.wrist, s.shoulder) < 0.45 * size).length > 0.12 * rows.length) {
    return unsure('ambiguous');
  }
  const tilt = mid(bottom, s => s.lean);
  const handsLow = mid(bottom, s => s.wrist ? (s.wrist.y - s.hip.y) / size : NaN) > 0.38;
  const hangingAtTop = mid(top, s => s.wrist ? s.wrist.y - s.shoulder.y : NaN) > 0.55 * size;
  if (tilt > 42 && handsLow && hangingAtTop && covered(arms, frames) && mid(arms, s => s.elbowAngle) > 145 &&
      (kneeTravel < 60 || startsLow)) {
    const floorGap = mid(bottom, s => s.wrist ? (s.ankle!.y - s.wrist.y) / size : NaN);
    if (follows(legs, 'wrist', size) && follows(top, 'wrist', size) && follows(bottom, 'wrist', size)) {
      if (startsLow && floorGap >= -0.1 && floorGap < 0.82 && kneeTravel > 30) return identify('deadlift');
      if (!startsLow && floorGap > 0.82 && kneeTravel < 45) return identify('rdl');
    }
    return patternOnly('hinge');
  }
  if (!startsLow && kneeTravel > 58 && hipTravel > 0.38 && tilt < 55 && !handsLow) {
    if (follows(legs, 'shoulder', size) && follows(bottom, 'shoulder', size) && follows(top, 'shoulder', size)) {
      // A recline alone is not evidence of a sled. Require a diagonal, rigid guided track.
      const dx = mid(bottom, s => s.shoulder.x) - mid(top, s => s.shoulder.x);
      const dy = mid(bottom, s => s.shoulder.y) - mid(top, s => s.shoulder.y);
      const reclined = mid(top, s => s.lean) > 12 && span(legs, s => s.lean) < 9;
      if (reclined && dy > 0 && Math.abs(dx) > 0.28 * dy &&
          mid(legs, s => (s.shoulder.x - s.hip.x) * dx) > 0) {
        const tracked = legs.filter(s => s.bar);
        const residual = span(tracked, s => (s.bar!.x * dy - s.bar!.y * dx) / Math.hypot(dx, dy));
        if (residual < 0.1 * size) return identify('hack_squat');
      }
      if (!reclined && Math.abs(dx) < 0.26 * dy) return identify('squat');
    }
    return patternOnly('squat');
  }
  return unsure('ambiguous');
}

// The plate and the hand can project to different places in the image. Check that
// they move together between the same three postures, without treating gaps as tracks.
function loadMovesWithHands(phases: Sample[][], size: number) {
  const pairs = phases.map(phase => phase.filter(s => s.bar && s.wrist));
  if (pairs.some((p, i) => p.length < 2 || p.length < BAR_COVERAGE_GATE * phases[i].length)) return false;
  const heights = pairs.map(p => mid(p, s => s.bar!.y));
  const hands = pairs.map(p => mid(p, s => s.wrist!.y));
  // A nearer plate can travel farther in the image. Require comparable excursions
  // in both directions and a return to the original level for both signals.
  return Math.abs(heights[0] - heights[2]) < 0.25 * size && Math.abs(hands[0] - hands[2]) < 0.25 * size &&
    [0, 2].every(i => {
      const handTravel = hands[i] - hands[1], loadTravel = heights[i] - heights[1];
      return handTravel > 0.45 * size && loadTravel > 0.45 * size &&
        loadTravel > 0.7 * handTravel && loadTravel < 1.5 * handTravel;
    }) &&
    pairs.every(p => mid(p, s => Math.abs(s.bar!.x - s.wrist!.x)) < 0.65 * size) &&
    pairs.every(p => mid(p, s => Math.abs(s.bar!.y - s.wrist!.y)) < size);
}

// A full floor-to-standing-to-floor motion can be visible without a continuous
// knee or elbow trace. Never use a single detection or a lockout alone.
function floorPull(rows: Sample[]): RecognitionResult | null {
  const size = mid(rows, s => s.torso);
  if (!(size > 0.05)) return null;
  if (rows.some((s, i) => i && distance(s.hip, rows[i - 1].hip) > 0.7 * size) ||
      rows.filter(s => s.wrist && distance(s.wrist, s.shoulder) < 0.45 * size).length > 0.12 * rows.length) return null;
  const direct = rows.filter(s => s.wrist && s.ankle && s.torso > 0.6 * size && s.torso < 1.4 * size);
  if (direct.length < 9) return null;
  const tops = direct.filter(s => s.lean < 25 && s.wrist!.y - s.shoulder.y > 0.55 * size &&
    s.ankle!.y - s.wrist!.y > 0.8 * size);
  if (tops.length < 3) return null;
  const bottom = direct.filter(s => s.lean > 42 && s.wrist!.y - s.hip.y > 0.38 * size &&
    s.wrist!.y - s.shoulder.y > 0.55 * size && s.ankle!.y - s.wrist!.y >= -0.1 * size &&
    s.ankle!.y - s.wrist!.y < 0.82 * size);
  const first = bottom.filter(s => s.t < tops[0].t - 0.18);
  const last = bottom.filter(s => s.t > tops[tops.length - 1].t + 0.18);
  const phases = [first, tops, last];
  if (phases.some(p => p.length < 3 || span(p, s => s.t) < 0.1)) return null;
  if (span(direct, s => s.ankle!.x) > 0.3 * size || span(direct, s => s.ankle!.y) > 0.2 * size ||
      span(direct, s => s.wrist!.x) > 0.55 * size ||
      phases.some(p => !(mid(p, s => s.elbowAngle) >= 145)) || !(mid(tops, s => s.kneeAngle) >= 145) ||
      rows.some((s, i) => i && s.t - rows[i - 1].t > 0.5)) return null;
  const shoulderAtTop = mid(tops, s => s.shoulder.y);
  if ([first, last].some(p => mid(p, s => s.shoulder.y) - shoulderAtTop <= 0.45 * size)) return null;
  return loadMovesWithHands(phases, size) ? identify('deadlift') : patternOnly('hinge');
}

// Reference paths in torso lengths. Wrist height supplies phase (0 at the high
// hand, 1 at the low hand), so a pause or a slower return need not match a clock.
// Shoulder and hip are displacements from the high-hand posture. The hand starts
// at handY relative to the shoulder. Lean and joint bend are in quarter turns.
type Motion = {
  lift: ExerciseKind; shoulder: number; hip: number; handY: number;
  lean: number; bend: number;
};
const paths: Motion[] = [
  { lift: 'squat', shoulder: 1, hip: 0.85, handY: 0, lean: 0.4, bend: 1.3 },
  { lift: 'squat', shoulder: 0.45, hip: 0.38, handY: 0, lean: 0.25, bend: 0.8 },
  { lift: 'squat', shoulder: 1, hip: 0.85, handY: 0.35, lean: 0.4, bend: 1.3 },
  { lift: 'rdl', shoulder: 0.5, hip: 0.09, handY: 1.05, lean: 0.6, bend: 0.25 },
  { lift: 'deadlift', shoulder: 1.15, hip: 0.46, handY: 1.05, lean: 0.75, bend: 0.85 },
  { lift: 'bench_press', shoulder: 0, hip: 0, handY: -1, lean: 1, bend: 1.5 },
  { lift: 'overhead_press', shoulder: 0.1, hip: 0, handY: -1, lean: 0, bend: 1.5 },
];

function rankMotions(bands: Sample[][], origin: number, travel: number, size: number) {
  const high = bands[0];
  const shoulder = mid(high, s => s.shoulder.y), hip = mid(high, s => s.hip.y);
  const knee = mid(high, s => s.kneeAngle);
  // Score the worst of the three phase bands so a long rest cannot outvote
  // missing or contradictory motion. Never substitute a zero for a missing joint.
  const observations = bands.map(band => ({
    d: (mid(band, s => s.wrist!.y) - origin) / travel,
    shoulder: (mid(band, s => s.shoulder.y) - shoulder) / size,
    hip: (mid(band, s => s.hip.y) - hip) / size,
    handY: mid(band, s => (s.wrist!.y - s.shoulder.y) / size),
    lean: mid(band, s => s.lean) / 90,
    elbow: (170 - mid(band, s => s.elbowAngle)) / 90,
    knee: (knee - mid(band, s => s.kneeAngle)) / 90,
  }));
  function error(path: Motion, sample: typeof observations[number]) {
    const press = path.lift === 'bench_press' || path.lift === 'overhead_press', d = sample.d;
    // Near lockout even a small drop in reach can require substantial elbow flexion.
    return Math.hypot(
      sample.shoulder - d * path.shoulder,
      sample.hip - d * path.hip,
      sample.handY - path.handY - (press ? 0.85 * d : 0),
      sample.lean - (press ? path.lean : path.lean * d),
      press ? sample.elbow - path.bend * Math.sqrt(d) : sample.knee - path.bend * d,
    );
  }
  return paths.map(path => ({
    lift: path.lift, score: Math.max(...observations.map(sample => error(path, sample))),
  })).filter(p => Number.isFinite(p.score)).sort((a, b) => a.score - b.score);
}

function matchMotion(rows: Sample[], frames: readonly PoseFrame[]): RecognitionResult | null {
  const size = mid(rows, s => s.torso);
  if (!(size > 0.05) || rows.some((s, i) => i && (s.t - rows[i - 1].t > 0.5 ||
      distance(s.hip, rows[i - 1].hip) > 0.7 * size))) return null;
  const hands = rows.filter(s => s.wrist);
  if (hands.length < 12 || hands[0].t - frames[0].t > 0.35 ||
      frames[frames.length - 1].t - hands[hands.length - 1].t > 0.35 ||
      hands.some((s, i) => i && s.t - hands[i - 1].t > 0.5)) return null;
  const cycle = excursion(hands, s => s.wrist!.y, 0.25 * size);
  if (!cycle) return null;
  // Image y increases down. Compare both directions against the same path.
  const { low: high, high: low, startsLow: startsHigh } = cycle;
  const origin = mid(high, s => s.wrist!.y);
  const travel = mid(low, s => s.wrist!.y) - origin;
  const phase = (s: Sample) => (s.wrist!.y - origin) / travel;
  const between = hands.filter(s => phase(s) > 0.25 && phase(s) < 0.75);
  const turn = startsHigh ? low : high;
  if (Math.min(high.length, low.length) < 3 || !between.some(s => s.t < turn[0].t) ||
      !between.some(s => s.t > turn[turn.length - 1].t)) return null;

  const bands = [high, between, low];
  const ranked = rankMotions(bands, origin, travel, size);
  const best = ranked[0];
  if (!best || best.score > 0.55) return null;
  const { lift } = best, pattern = patterns[lift];
  const close = ranked.filter(p => p.score - best.score < 0.15);
  if (close.some(p => patterns[p.lift] !== pattern)) return null;
  const press = pattern === 'push' || pattern === 'overhead';
  if (startsHigh !== (lift !== 'deadlift' && lift !== 'overhead_press')) return null;
  const knee = mid(high, s => s.kneeAngle);
  const kneeBend = knee - mid(low, s => s.kneeAngle);
  if (press) {
    if (bands.some(band => band.filter(s => Number.isFinite(s.elbowAngle)).length < 2) ||
        !(mid(high, s => s.elbowAngle) > 140 && mid(low, s => s.elbowAngle) < 120) ||
        span(rows, s => s.hip.y) > 0.2 * size) return null;
  } else {
    const feet = hands.filter(s => s.ankle);
    if (!(knee > 145) || bands.some(band => band.filter(s => Number.isFinite(s.kneeAngle)).length < 2) ||
        span(feet, s => s.ankle!.x) > 0.3 * size || span(feet, s => s.ankle!.y) > 0.2 * size ||
        span(hands, s => s.wrist!.y - s.shoulder.y) > 0.4 * size ||
        mid(low, s => s.split) > 0.65 * size || Math.abs(mid(low, s => s.footGap)) > 0.4 * size) return null;
    if (pattern === 'squat' && !(kneeBend > 45)) return null;
    if (pattern === 'hinge' && (!(mid(hands, s => s.elbowAngle) > 145) ||
        (startsHigh && kneeBend > 45))) return null;
  }
  const target = pattern === 'squat' ? 'shoulder' : 'wrist';
  if (close.some(p => p.lift !== lift) || !bands.every(band => follows(band, target, size)) ||
      !follows(hands, target, size)) return patternOnly(pattern);
  const loadHeight = (s: Sample) => s.bar?.y ?? NaN;
  const descent = mid(low, loadHeight) - mid(high, loadHeight);
  if (!(descent > 0.7 * travel && descent < 1.4 * travel)) return patternOnly(pattern);
  if (pattern === 'squat' && (mid(high, s => s.lean) > 12 ||
      Math.abs(mid(low, s => s.shoulder.x) - mid(high, s => s.shoulder.x)) > 0.26 * travel)) return patternOnly(pattern);
  if (pattern === 'hinge') {
    const gap = mid(low, s => s.ankle ? (s.ankle.y - s.wrist!.y) / size : NaN);
    if (startsHigh ? !(gap > 0.82) : !(gap >= -0.1 && gap < 0.82 && kneeBend > 30)) {
      return patternOnly(pattern);
    }
  }
  return identify(lift);
}

// A plate can obscure the hips and knees. A low start, long rise and return
// with hanging hands can support a hinge, but cannot prove floor contact,
// knee strategy or the difference between a deadlift and a Romanian deadlift.
function loadedHinge(film: Film, tracked: Map<number, Landmark>): boolean {
  const { frames } = film;
  // The validated bar timestamps are a unique subset of the frame times.
  // Do not bridge even one missing or interpolated observation on this path.
  if (film.protocol.view !== 'side' || tracked.size !== frames.length ||
      [...tracked.values()].some(p => p.confidence < 0.5)) return false;
  const path = frames.map(f => point(f, tracked.get(f.t)!));
  const heights = path.map(p => p.y).sort((a, b) => a - b);
  const trim = Math.floor(0.05 * heights.length);
  const top = heights[trim], bottom = heights[heights.length - 1 - trim];
  const travel = bottom - top;
  if (!(travel > 0)) return false;
  const progress = path.map(p => (bottom - p.y) / travel);
  if (progress[0] > 0.15 || progress[progress.length - 1] > 0.15 ||
      path.some((p, i) => i && distance(p, path[i - 1]) > 0.25 * travel)) return false;

  return (['left', 'right'] as const).some(side => {
    const pairs = frames.flatMap((frame, i) => {
      const wrist = seen(frame, `${side}Wrist`), shoulder = seen(frame, `${side}Shoulder`);
      if (!wrist || !shoulder) return [];
      const ankle = seen(frame, `${side}Ankle`), elbow = seen(frame, `${side}Elbow`);
      return [{ t: frame.t, wrist, shoulder, ankle, bar: path[i], rise: progress[i],
        angle: elbow ? angleAt(shoulder, elbow, wrist) : NaN }];
    });
    if (pairs.length < 12 || pairs.length < MIN_TRACKED_FRAME_SHARE * frames.length ||
        pairs[0].t - frames[0].t > 0.35 || frames[frames.length - 1].t - pairs[pairs.length - 1].t > 0.35 ||
        pairs.some((p, i) => i && p.t - pairs[i - 1].t > 0.5)) return false;
    const arm = median(pairs.map(p => distance(p.shoulder, p.wrist)));
    if (!(arm > 0.06 && travel > 0.8 * arm && travel < 1.7 * arm)) return false;
    const high = pairs.filter(p => p.rise > 0.85);
    if (high.length < 3) return false;
    const first = pairs.filter(p => p.rise < 0.15 && p.t < high[0].t - 0.25);
    const last = pairs.filter(p => p.rise < 0.15 && p.t > high[high.length - 1].t + 0.25);
    const middle = pairs.filter(p => p.rise > 0.25 && p.rise < 0.75);
    if (!middle.some(p => p.t < high[0].t) || !middle.some(p => p.t > high[high.length - 1].t)) return false;

    // Perspective can separate the plate and hand. Allow an offset only if
    // it stays consistent while both rise and fall above a planted foot.
    const offsetX = median(pairs.map(p => p.wrist.x - p.bar.x));
    const offsetY = median(pairs.map(p => p.wrist.y - p.bar.y));
    const left = path.reduce((x, p) => Math.min(x, p.x), Infinity);
    if (path.some(p => p.x - left > 0.35 * arm)) return false;
    const foot = pairs.find(p => p.ankle)?.ankle;
    if (!foot || Math.abs(offsetY) > 0.75 * arm ||
        pairs.some(p => p.wrist.y - p.shoulder.y < 0.65 * arm ||
          Math.abs(p.wrist.x - p.bar.x) > 0.55 * arm ||
          Math.abs(p.wrist.x - p.bar.x - offsetX) > 0.2 * arm ||
          Math.abs(p.wrist.y - p.bar.y - offsetY) > 0.25 * arm ||
          (p.ankle && distance(p.ankle, foot) > 0.2 * arm))) return false;
    for (const group of [first, high, last]) {
      const angles = group.map(p => p.angle).filter(Number.isFinite);
      if (group.length < 3 || group[group.length - 1].t - group[0].t < 0.1 ||
          angles.length < 2 || median(angles) <= 145) return false;
      const gaps = group.flatMap(p => p.ankle ? [(p.ankle.y - p.wrist.y) / arm] : []);
      const gap = median(gaps);
      if (gaps.length < 3 || (group === high ? gap < 1 : gap < -0.1 || gap > 0.5)) return false;
    }
    const peak = median(high.map(p => p.shoulder.y));
    return [first, last].every(group => median(group.map(p => p.shoulder.y)) - peak > 0.65 * arm);
  });
}

/** Pure pre-confirmation guess. No review state is read, cached or written. */
export function recognize(film: Film): RecognitionResult {
  const reason = validate(film);
  if (reason) return unsure(reason);
  const tracked = new Map<number, Landmark>();
  for (const sample of film.bar) {
    if (sample.source === 'tracked' && sample.point.confidence >= BAR_CONFIDENCE_GATE) {
      tracked.set(sample.point.t, sample.point);
    }
  }
  const sides = (['left', 'right'] as const).map(side => {
    const raw = film.frames.map(f => observe(f, side, tracked.get(f.t))).filter((s): s is Sample => !!s);
    // Drop implausible torso lengths only when shoulder and ankle stay put.
    // A sustained shift of the whole subject still vetoes the recording.
    const size = mid(raw, s => s.torso);
    const rows = raw.filter((s, i) => {
      const before = raw[i - 1], after = raw[i + 1];
      if (before && s.ankle && before.ankle && s.t - before.t <= 0.25 &&
          (s.torso < 0.6 * size || s.torso > 1.4 * size) &&
          distance(before.shoulder, s.shoulder) < 0.25 * size &&
          distance(before.ankle, s.ankle) < 0.2 * size) return false;
      return !before || !after || after.t - before.t > 0.25 ||
        distance(before.hip, after.hip) > 0.25 * size || distance(s.hip, before.hip) <= 0.7 * size;
    });
    return rows;
  });
  const results = sides.map(rows => {
    const result = classify(rows, film.frames);
    if (result.status === 'identified' || (result.status === 'pattern_only' && result.pattern !== 'hinge')) return result;
    return floorPull(rows) ?? result;
  });

  if (results.some(r => r.status === 'not_sure' && r.reason === 'identity_uncertain')) return unsure('identity_uncertain');
  // Only reconsider two refusals. A disagreement or an identity veto stands.
  if (film.protocol.view === 'side' && results.every((r): boolean => r.status === 'not_sure')) {
    for (const [i, rows] of sides.entries()) results[i] = matchMotion(rows, film.frames) ?? results[i];
  }
  const [a, b] = results;
  if (a.status === 'not_sure' && b.status === 'not_sure') {
    if (a.reason === 'joints_not_seen' && b.reason === 'joints_not_seen' && loadedHinge(film, tracked)) {
      return patternOnly('hinge');
    }
    return a.reason === 'joints_not_seen' ? b : a;
  }
  if (a.status === 'not_sure') return b;
  if (b.status === 'not_sure') return a;
  if (a.pattern !== b.pattern) return unsure('ambiguous');
  if (a.status === 'identified' && b.status === 'identified' && a.exercise !== b.exercise) return patternOnly(a.pattern);
  return a.status === 'identified' ? a : b;
}

/** A correction or discarded review advances the generation, even when the new label is the same. */
export function currentGuess(guess: RecognitionResult, generation: number, active: number): RecognitionResult | null {
  return Number.isSafeInteger(generation) && generation >= 0 && generation === active ? guess : null;
}
