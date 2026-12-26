// Side-view observations. A heel leaving the floor and the load slowing then
// gaining speed are separate events. Neither identifies why it happened.
import { barCoverage, metresPerFrameHeight, smoothBarTrack } from './barPath';
import { angleAboveLevel, angleAt, angleFromVertical, distance, median, seen, smooth, weakest } from './geometry';
import { barTrackFromPose, checkClipSetup, findReps, nearSideOfClip, type LiftSetInput } from './liftReview';
import {
  BAR_COVERAGE_GATE, BAR_MAX_GAP_S, MIN_CLIP_SECONDS, REACH as R, REP_FRAME_COVERAGE_GATE,
  REP_MIN_TRAVEL_SHARE_OF_TORSO, SIDE_MAX_SHOULDER_TO_TORSO,
} from './thresholds';
import type { BarTrackPoint, Joint, Landmark, PoseFrame, Rep, SmoothedBarPoint, WithheldReason } from './types';

// Uncalibrated development diagnostics only. No display, save or demand adapter.
export type ReachBarSample =
  | { source: 'tracked' | 'interpolated'; point: BarTrackPoint }
  | { source: 'occluded'; t: number };
export type ReachInput = Pick<LiftSetInput, 'exercise' | 'frames' | 'protocol' | 'calibration'> & {
  /** One sample per frame on the pose clock. Do not pass a compacted path. */
  bar?: readonly ReachBarSample[];
  singleSubject: boolean | null;
  levelCamera: boolean | null;
  /** Hypothetical per-landmark displacement radius in frame heights for sensitivity testing. */
  pointError: number;
};
type Reason = WithheldReason | 'identity_uncertain' | 'uncertain_contact' | 'ambiguous' | 'unsupported';
type Withheld = { status: 'withheld'; reason: Reason };
type Angle<M extends string> = Withheld | {
  status: 'experimental';
  metric: M;
  // Bounds describe perturbation of observed points, not calibrated film error.
  sensitivity: { degrees: number; low: number; high: number };
};
type Side = 'left' | 'right';
export type ReachRep = {
  rep: number;
  side: Side;
  knee: Angle<'kneeInteriorDeg'>;
  trunkThigh: Angle<'trunkThighBendDeg'>;
  trunkLean: Angle<'trunkLeanDeg'>;
  thigh: Angle<'thighAboveLevelDeg'>;
  heel: Withheld;
  flatFootShin: Withheld;
  midfoot: Withheld;
};
export type Reach = {
  version: 2;
  reps: ReachRep[];
  abstained: Reason | null;
  speed: Withheld | { status: 'experimental'; result: 'smooth' };
  slowest: Withheld;
};
export type Ways = { deeper: 'yes' | 'no' | 'cannot tell'; by?: number };

const withheld = (reason: Reason): Withheld => ({ status: 'withheld', reason });

// Landmarks can disappear at different instants. Bridge a short hole only between
// two observations of the same joint above the provider gate. Never extend an end.
function trace(frames: readonly PoseFrame[], key: Joint) {
  const points = frames.map(f => seen(f, key));
  let last = -1;
  points.forEach((p, i) => {
    if (!p) return;
    if (last >= 0 && i > last + 1) {
      const gap = frames[i]!.t - frames[last]!.t;
      const a = points[last]!;
      for (let j = last + 1; gap <= BAR_MAX_GAP_S && j < i; j++) {
        const u = (frames[j]!.t - frames[last]!.t) / gap;
        points[j] = { x: a.x + u * (p.x - a.x), y: a.y + u * (p.y - a.y) };
      }
    }
    last = i;
  });
  return points;
}

function spread(xs: number[]): number {
  const mid = median(xs);
  return 1.4826 * median(xs.map(x => Math.abs(x - mid)));
}

function windowSize(times: number[]): number {
  const step = median(times.slice(1).map((t, i) => t - times[i]!));
  return Math.max(R.minSamples, Math.round(R.smoothingS / step));
}

// If each endpoint moves by <= r, the segment can move by <= 2r.
// The tangent to that disk gives the largest change of direction.
type Reading = { value: number; error: number };
function angles(frame: PoseFrame, side: Side, radius: number) {
  const shoulder = seen(frame, `${side}Shoulder`); const hip = seen(frame, `${side}Hip`);
  const knee = seen(frame, `${side}Knee`); const ankle = seen(frame, `${side}Ankle`);
  const error = (length: number) => length >= R.minSegment && length > 2 * radius
    ? Math.asin(2 * radius / length) * 180 / Math.PI : Number.NaN;
  const thigh = hip && knee ? error(distance(hip, knee)) : Number.NaN;
  const trunk = hip && shoulder ? error(distance(hip, shoulder)) : Number.NaN;
  return {
    knee: hip && knee && ankle && { value: angleAt(hip, knee, ankle), error: thigh + error(distance(knee, ankle)) },
    bend: shoulder && hip && knee && { value: 180 - angleAt(shoulder, hip, knee), error: trunk + thigh },
    lean: shoulder && hip && { value: angleFromVertical(hip, shoulder), error: trunk },
    thigh: hip && knee && { value: angleAboveLevel(knee, hip), error: thigh },
  };
}

function usable(p: Reading | null): p is Reading {
  return !!p && Number.isFinite(p.value) && Number.isFinite(p.error);
}

function bounded<M extends string>(metric: M, valid: Reading[], take: (values: number[]) => number): Angle<M> {
  const value = take(valid.map(p => p.value));
  const signed = metric === 'thighAboveLevelDeg';
  const low = Math.max(signed ? -90 : 0, take(valid.map(p => p.value - p.error)));
  const high = Math.min(signed ? 90 : 180, take(valid.map(p => p.value + p.error)));
  return { status: 'experimental', metric, sensitivity: { degrees: value, low, high } };
}

function estimate<M extends string>(metric: M, readings: (Reading | null)[], take: (values: number[]) => number): Angle<M> {
  const valid = readings.filter(usable);
  if (valid.length < R.minSamples || valid.length < REP_FRAME_COVERAGE_GATE * readings.length) return withheld('joints_not_seen');
  return bounded(metric, valid, take);
}

// A squat needs direct evidence around the turn. Gaps elsewhere needn't
// veto it. Take the extremum over short runs throughout this rep, so the
// peak can precede the turn but a single bad frame cannot set it.
function squatPeak<M extends string>(
  metric: M, frames: readonly PoseFrame[], readings: (Reading | null)[], turnT: number, take: typeof Math.min,
): Angle<M> {
  const samples = readings.flatMap((p, i) => usable(p) ? [{ ...p, t: frames[i]!.t }] : []);
  const centers: number[] = [];
  for (let i = 1; i < samples.length - 1; i++) {
    if (samples[i + 1]!.t - samples[i - 1]!.t <= R.smoothingS) centers.push(i);
  }
  if (!centers.some(i => Math.abs(samples[i]!.t - turnT) <= R.smoothingS / 2)) return withheld('joints_not_seen');
  return bounded(metric, samples, xs => take(...centers.map(i => median([xs[i - 1]!, xs[i]!, xs[i + 1]!]))));
}

// A pull starts at maximum bend. Include the setup up to departure, but
// never borrow points across adjacent repetitions. Require a local run of
// observed angles, not simultaneous visibility of the entire leg throughout.
function pullBend(frames: readonly PoseFrame[], rows: ReturnType<typeof angles>[]) {
  const readings = rows.map(p => p.bend);
  const radius = R.smoothingS;
  const peaks: Reading[] = [];
  for (const [i, frame] of frames.entries()) {
    const point = readings[i];
    if (!point || !Number.isFinite(point.error)) continue;
    const local: Reading[] = [];
    for (let j = i; j >= 0 && frame.t - frames[j]!.t <= radius; j--) {
      const p = readings[j];
      if (p && Number.isFinite(p.error)) local.unshift(p);
    }
    for (let j = i + 1; j < frames.length && frames[j]!.t - frame.t <= radius; j++) {
      const p = readings[j];
      if (p && Number.isFinite(p.error)) local.push(p);
    }
    if (local.length < R.minSamples) continue;
    const robust = local.map((p, j) => j === 0 || j === local.length - 1 ? p.value
      : median([local[j - 1]!.value, p.value, local[j + 1]!.value]));
    peaks.push({ value: robust.reduce((sum, x) => sum + x, 0) / robust.length, error: Math.max(...local.map(p => p.error)) });
  }
  return estimate('trunkThighBendDeg', peaks, xs => Math.max(...xs));
}

function observeRep(input: ReachInput, side: Side, rep: Rep, previous?: Rep): ReachRep {
  const squat = input.exercise === 'squat' || input.exercise === 'hack_squat';
  const hinge = input.exercise === 'deadlift' || input.exercise === 'rdl';
  const pull = input.exercise === 'deadlift';
  const start = pull ? previous?.endT ?? input.frames[0]!.t : rep.startT;
  const frames = input.frames.filter(f => f.t >= start && f.t <= rep.endT);
  const rows = frames.map(f => angles(f, side, input.pointError));
  const turn = frames.findIndex(f => f.t === rep.turnT);
  const bottom = rows.filter((_, i) => Math.abs(frames[i]!.t - rep.turnT) <= R.smoothingS / 2);
  const atBottom = (key: 'lean' | 'thigh') => {
    const point = rows[turn]?.[key];
    return point && Number.isFinite(point.error) ? bottom.map(row => row[key]) : [];
  };
  const aligned = squat && input.levelCamera === true;
  const noVertical = withheld(squat ? 'camera_angle' : 'unsupported');
  const visible = frames.length > 0 && frames.every(f => seen(f, `${side}Heel`) && seen(f, `${side}Toe`));
  // Even complete foot landmarks cannot establish support, toe contact or
  // a noise floor for separation. Neither a positive nor a negative is safe.
  const contact = withheld(!visible ? 'joints_not_seen' : input.protocol?.heels === 'raised' ? 'unsupported' : 'uncertain_contact');
  return {
    rep: rep.index, side,
    knee: squat ? squatPeak('kneeInteriorDeg', frames, rows.map(p => p.knee), rep.turnT, Math.min) : withheld('unsupported'),
    trunkThigh: pull ? pullBend(frames, rows)
      : squat ? squatPeak('trunkThighBendDeg', frames, rows.map(p => p.bend), rep.turnT, Math.max)
      : hinge ? estimate('trunkThighBendDeg', rows.map(p => p.bend), xs => Math.max(...xs)) : withheld('unsupported'),
    trunkLean: aligned ? estimate('trunkLeanDeg', atBottom('lean'), median) : noVertical,
    thigh: aligned ? estimate('thighAboveLevelDeg', atBottom('thigh'), median) : noVertical,
    heel: contact, flatFootShin: contact, midfoot: withheld(!visible ? 'joints_not_seen' : 'not_calibrated'),
  };
}

// How far the speed departs from the line between its neighbours, a fixed time
// apart. Frames spaced wider than that also see the curve of a real dip, which
// grows with the square of the spacing.
function speedJitter(speed: number[], step: number): number {
  const lag = Math.max(1, Math.round(R.jitterS / step));
  const bends = speed.slice(lag, -lag).map((v, i) => Math.abs(v - (speed[i]! + speed[i + 2 * lag]!) / 2));
  return 1.4826 * median(bends) * Math.min(1, (R.jitterS / (lag * step)) ** 2);
}

// Slope of a local Gaussian-weighted line in frame heights/second. Center
// in time so a partial window at either end still preserves constant speed.
function velocity(up: readonly SmoothedBarPoint[], index: number) {
  const t = up[index]!.t;
  let start = index;
  while (start > 0 && t - up[start - 1]!.t <= 3 * R.velocitySigmaS) start--;
  let weight = 0; let time = 0; let height = 0; let square = 0; let product = 0;
  for (let j = start; j < up.length; j++) {
    const dt = up[j]!.t - t;
    if (dt > 3 * R.velocitySigmaS) break;
    const p = up[j]!;
    const w = Math.exp(-0.5 * (dt / R.velocitySigmaS) ** 2);
    weight += w; time += w * dt; height += w * p.y;
    square += w * dt * dt; product += w * dt * p.y;
  }
  return (time * height - weight * product) / (weight * square - time * time);
}

// A track can help segment a rep without qualifying its speed. Never let
// interpolation, an occlusion or a fallback to pose count as a direct fix.
function ascent(track: readonly SmoothedBarPoint[], samples: readonly ReachBarSample[], rep: Rep): Reach['speed'] {
  const { startT, endT } = rep.phases.concentric;
  const up = track.filter(p => p.t >= startT && p.t <= endT);
  const fixes = samples.filter(p => {
    const t = p.source === 'occluded' ? p.t : p.point.t;
    return t >= startT && t <= endT;
  });
  if (up.length < R.minUpSamples || up.length !== fixes.length
    || fixes.some(p => p.source === 'occluded')
    || up.filter((p, i) => p.status === 'measured' && fixes[i]!.source === 'tracked').length < R.directShare * up.length
    || up.some((p, i) => p.status === 'gap' || (i > 0 && p.t - up[i - 1]!.t > BAR_MAX_GAP_S))) return withheld('bar_not_seen');
  const bottom = up[0]!.y; const travel = bottom - up[up.length - 1]!.y;
  if (!(travel > 0)) return withheld('ambiguous');
  const raw = up.map(p => -p.vy);
  const speed = up.map((_, i) => velocity(up, i));
  const jitter = speedJitter(raw, (up[up.length - 1]!.t - up[0]!.t) / (up.length - 1));
  const peak = Math.max(...speed);
  if (!(peak > 0) || R.dipNoise * jitter >= peak) return withheld('ambiguous');
  const later = speed.slice();
  for (let i = later.length - 2; i >= 0; i--) later[i] = Math.max(later[i]!, later[i + 1]!);
  let prior = 0; let interior = 0;
  for (let i = 2; i < up.length - 2; i++) {
    prior = Math.max(prior, speed[i - 2]!);
    const at = (bottom - up[i]!.y) / travel;
    if (at <= R.dipEdge || at >= 1 - R.dipEdge) continue;
    interior++;
    const v = speed[i]!;
    // Both small recovered drops and real dips preclude smooth. No location
    // leaves this reader, even on a clean track with an obvious dip.
    if (v < R.stopShare * peak || (prior > 0 && prior - v >= R.recovery * prior
      && later[i + 2]! - v >= R.recovery * prior)) return withheld('ambiguous');
  }
  return interior >= R.minSamples ? { status: 'experimental', result: 'smooth' } : withheld('bar_not_seen');
}

// A shoulder moving across the body can look like a front view. Confirm the
// separation on the hips when there are enough observations of both sides.
function hipsSideOn(frames: readonly PoseFrame[], side: Side): boolean {
  const widths: number[] = [];
  for (const f of frames) {
    const left = seen(f, 'leftHip'); const right = seen(f, 'rightHip');
    const shoulder = seen(f, `${side}Shoulder`);
    if (left && right && shoulder) widths.push(distance(left, right) / distance(shoulder, side === 'left' ? left : right));
  }
  return widths.length >= R.minSamples && median(widths) <= SIDE_MAX_SHOULDER_TO_TORSO;
}

// A load that travels and never comes back is either a failed rep or a tracker
// that slid off the plate. The joints can tell which. A load that stays put is
// believed, since a lifter can bend down to the bar without lifting it.
function leftTheLoad({ frames, exercise }: LiftSetInput, side: Side, track: readonly SmoothedBarPoint[]) {
  if (findReps(frames, exercise, { bar: track })?.length !== 0) return false;
  const torso = median(frames.map(f => {
    const shoulder = seen(f, `${side}Shoulder`); const hip = seen(f, `${side}Hip`);
    return shoulder && hip ? distance(shoulder, hip) : Number.NaN;
  }));
  const heights = track.filter(p => p.status !== 'gap').map(p => p.y);
  return Math.max(...heights) - Math.min(...heights) >= REP_MIN_TRAVEL_SHARE_OF_TORSO * torso;
}

// Joint motion can locate a rep even when it cannot reliably locate a speed dip.
function repPath(input: LiftSetInput, side: Side) {
  const { frames, exercise, bar } = input;
  const aspectRatio = frames[0]!.aspectRatio;
  const inClip = (bar ?? []).filter(p => p.t >= frames[0]!.t && p.t <= frames[frames.length - 1]!.t);
  const tracked = smoothBarTrack(inClip, { aspectRatio });
  // One well-seen sample can have 100% coverage of the supplied track.
  const duration = frames[frames.length - 1]!.t - frames[0]!.t;
  if (tracked.length >= R.minUpSamples && barCoverage(tracked) >= BAR_COVERAGE_GATE
    && tracked[tracked.length - 1]!.t - tracked[0]!.t >= BAR_COVERAGE_GATE * duration
    && !leftTheLoad(input, side, tracked)) {
    return { path: tracked, tracker: true };
  }

  const proxy = exercise === 'hack_squat' ? frames.map(f => {
    const p = f.joints[`${side}Hip`];
    return { t: f.t, x: p?.x ?? 0, y: p?.y ?? 0, confidence: p?.confidence ?? 0 };
  }) : barTrackFromPose(frames, exercise);
  const primary = smoothBarTrack(proxy, { aspectRatio });
  const y = smooth(primary.map(p => p.status === 'gap' ? Number.NaN : p.y), windowSize(frames.map(f => f.t)));
  return { path: primary.map((p, i) => ({ ...p, y: y[i]! })), tracker: false };
}

// Nose-to-ankle extent can be short when crouched or lying down. For ratios
// check the projected segment itself for size and for stability across frames.
function resolvedSegment(frames: readonly PoseFrame[], side: Side, press: boolean) {
  const sizes = frames.map(f => {
    const a = seen(f, press ? `${side}Shoulder` : `${side}Knee`);
    const b = seen(f, press ? `${side}Hip` : `${side}Ankle`);
    return a && b ? distance(a, b) : Number.NaN;
  }).filter(Number.isFinite);
  const size = median(sizes);
  return sizes.length >= R.minSamples && size >= R.minSegment && spread(sizes) <= R.segmentVariation * size;
}

function validPoint(p: Landmark) {
  return [p.x, p.y, p.confidence].every(v => Number.isFinite(v) && v >= 0 && v <= 1);
}

function validFrames(frames: readonly PoseFrame[]) {
  return frames.every((f, i) => Number.isFinite(f.t) && f.t >= 0 && (!i || f.t > frames[i - 1]!.t)
    && f.aspectRatio === frames[0]!.aspectRatio && f.aspectRatio > 0 && Number.isFinite(f.aspectRatio)
    && Object.values(f.joints).every(p => p && validPoint(p)));
}

function timingBar({ frames, bar }: ReachInput): BarTrackPoint[] {
  if (!bar || bar.length !== frames.length) return [];
  const points: BarTrackPoint[] = [];
  for (const [i, sample] of bar.entries()) {
    const t = frames[i]!.t;
    if (sample.source === 'occluded') {
      if (sample.t !== t) return [];
      points.push({ t, x: 0, y: 0, confidence: 0 });
    } else {
      if ((sample.source !== 'tracked' && sample.source !== 'interpolated')
        || !sample.point || sample.point.t !== t || !validPoint(sample.point)) return [];
      points.push(sample.source === 'tracked' ? sample.point : { ...sample.point, confidence: 0 });
    }
  }
  return points;
}

export function readReach(input: ReachInput): Reach {
  const { exercise, frames, calibration } = input;
  const slowest = withheld('not_calibrated');
  const refuse = (abstained: Reason): Reach => ({ version: 2, abstained, reps: [], speed: withheld(abstained), slowest });
  if (input.singleSubject !== true) return refuse('identity_uncertain');
  if (input.protocol?.view !== 'side') return refuse('camera_angle');
  if (!validFrames(frames) || !Number.isFinite(input.pointError) || input.pointError <= 0
    || (calibration?.calibrated && metresPerFrameHeight(calibration) === null)) return refuse('setup');
  const issues = checkClipSetup(frames, exercise);
  if (issues.includes('too_short') || issues.includes('body_cut_off') || issues.includes('frame_shape_unknown')) return refuse('setup');

  const side = nearSideOfClip(frames, exercise);
  const { path, tracker } = repPath({ exercise, frames, bar: timingBar(input) }, side);
  const reps = findReps(frames, exercise, { bar: path });
  if (!reps?.length) return refuse(!reps || issues.includes('hard_to_see') ? 'joints_not_seen' : 'no_reps');
  if ((exercise === 'squat' || exercise === 'hack_squat') && reps.some(rep => rep.start !== 'top')) return refuse('no_reps');
  const reads = tracker && input.bar ? reps.map(rep => ascent(path, input.bar!, rep)) : [withheld('bar_not_seen')];
  // One unreadable ascent must not turn into a smooth set.
  const speed = reads.find(r => r.status === 'withheld') ?? reads[0]!;
  if (issues.includes('not_side_on') && !hipsSideOn(frames, side)) return { ...refuse('camera_angle'), speed };
  const press = exercise === 'bench_press' || exercise === 'overhead_press';
  if (issues.includes('too_far') && !resolvedSegment(frames, side, press)) return { ...refuse('setup'), speed };
  const observations = reps.map((rep, i) => observeRep(input, side, rep, reps[i - 1]));
  const anyAngle = observations.some(r => [r.knee, r.trunkThigh, r.trunkLean, r.thigh].some(a => a.status === 'experimental'));
  const abstained = anyAngle || speed.status === 'experimental' ? null : press ? speed.reason : 'joints_not_seen';
  return { version: 2, reps: observations, abstained, speed, slowest };
}

// Only the hip and a reference for scale are needed for depth. A cropped
// head, an untracked bar or a failed ascent need not hide the descent.
function squatDepth(input: LiftSetInput) {
  const { frames } = input;
  if ((input.protocol?.view && input.protocol.view !== 'side') || !validFrames(frames)
    || frames.length < R.minSamples || frames[frames.length - 1]!.t - frames[0]!.t < MIN_CLIP_SECONDS) return;
  const quality = (side: Side) => frames.reduce((sum, f) =>
    sum + weakest(f, [`${side}Hip`, `${side}Knee`, `${side}Ankle`]), 0);
  const side = quality('left') >= quality('right') ? 'left' : 'right';
  const hips = trace(frames, `${side}Hip`); const ankles = trace(frames, `${side}Ankle`);
  const knees = trace(frames, `${side}Knee`);
  const width = windowSize(frames.map(f => f.t));
  const leg = frames.map((_, i) => {
    const hip = hips[i]; const ankle = ankles[i]; const knee = knees[i];
    return hip && ankle && knee ? distance(hip, knee) + distance(knee, ankle) : Number.NaN;
  });
  const hipY = smooth(hips.map(h => h?.y ?? Number.NaN), width);
  const height = hipY.map((y, i) => (ankles[i]?.y ?? Number.NaN) - y);
  const visible = height.filter(Number.isFinite).sort((a, b) => a - b);
  if (visible.length < R.minSamples * 2) return;
  const tail = Math.max(R.minSamples, Math.floor(visible.length * R.plateauShare));
  const stand = median(visible.slice(-tail));
  const travel = stand - median(visible.slice(0, tail));
  // Perspective and knee travel can change apparent leg length at depth.
  // Check for scale instability while standing, when that effect is smallest.
  const upright = leg.filter((v, i) => stand - height[i]! < R.topShare * travel && Number.isFinite(v));
  const lengths = leg.filter(Number.isFinite);
  if (lengths.length < R.minSamples) return;
  const length = median(lengths);
  if (!(stand >= R.minSegment && travel > R.topShare * length)
    || spread(upright.length >= R.minSamples ? upright : lengths) > R.segmentVariation * length) return;
  // Split at mid-travel so a small dip in confidence at lockout cannot
  // fragment a descent. Compare the bottom to both adjacent standing levels.
  const rest = frames.map((_, i) => i).filter(i => stand - height[i]! < travel / 2);
  const drops: number[] = []; const errors: number[] = []; const shifts: number[] = [];
  for (let i = 0; i < rest.length; i++) {
    const start = rest[i]!; const end = rest[i + 1] ?? frames.length;
    if (end - start < width) continue;
    const bottom: number[] = []; const floor: number[] = [];
    for (let j = start; j < end; j++) {
      if (stand - height[j]! > R.bottomShare * travel) {
        bottom.push(hipY[j]!);
        floor.push(ankles[j]!.y);
      }
    }
    if (bottom.length < R.minSamples) continue;
    const low = median(bottom);
    const reversal = hipY.slice(start).findIndex(y => y >= low);
    if (reversal < 0 || !hipY.slice(start + reversal).some(y => low - y > R.topShare * travel)) continue;
    const top = rest.filter(j => stand - height[j]! < R.topShare * travel
      && Math.abs(frames[j]!.t - frames[start + reversal]!.t) < frames[end - 1]!.t - frames[start]!.t + R.shakeS);
    if (top.length < R.minSamples) continue;
    const high = top.map(j => hipY[j]!);
    drops.push((low - median(high)) / stand);
    errors.push(Math.hypot(spread(bottom), spread(high)) / stand);
    shifts.push((median(top.map(j => ankles[j]!.y)) - median(floor)) / stand);
  }
  if (!drops.length) return;
  // A moving foot or camera can shift the floor reference even if reps
  // agree. Compare it over the very same standing and bottom windows.
  const drop = median(drops);
  const noise = Math.hypot(spread(drops), median(errors)) / Math.sqrt(drops.length);
  return { drop, noise, drift: median(shifts), scale: stand / length };
}

/** Two views of the same person's squat. Positive gain means deeper, in leg lengths. */
export function compareWays(plain: LiftSetInput, helped: LiftSetInput): Ways {
  const unknown = { deeper: 'cannot tell' } as const;
  if (plain.exercise !== helped.exercise || (plain.exercise !== 'squat' && plain.exercise !== 'hack_squat')) return unknown;
  const a = squatDepth(plain); const b = squatDepth(helped);
  if (!a || !b) return unknown;
  const gain = (b.drop - a.drop) * (a.scale + b.scale) / 2;
  const uncertainty = Math.hypot(a.noise, b.noise, a.drift, b.drift);
  // An unknown support height adds uncertainty to a drop measured from standing.
  const support = plain.protocol?.heels === helped.protocol?.heels ? 0 : R.matchLeg;
  const deeper = gain > R.gainLeg + support + R.depthNoise * uncertainty ? 'yes'
    : Math.abs(gain) + uncertainty < R.matchLeg ? 'no' : 'cannot tell';
  return { deeper, by: gain };
}
