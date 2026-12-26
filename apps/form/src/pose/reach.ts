// Side-view observations. A heel leaving the floor and the load slowing then
// gaining speed are separate events. Neither identifies why it happened.
import { barCoverage, smoothBarTrack } from './barPath';
import { angleAboveLevel, angleAt, angleFromVertical, clamp, distance, median, seen, smooth, weakest } from './geometry';
import { barTrackFromPose, checkClipSetup, findReps, nearSideOfClip, type LiftSetInput } from './liftReview';
import {
  BAR_COVERAGE_GATE, BAR_MAX_GAP_S, MIN_CLIP_SECONDS, REACH as R, REP_FRAME_COVERAGE_GATE,
  REP_MIN_TRAVEL_SHARE_OF_TORSO, REP_START_WINDOW_S, SIDE_MAX_SHOULDER_TO_TORSO, STICKING_REPORT_MIN_SLOWDOWN,
} from './thresholds';
import type { Joint, PoseFrame, Rep, SmoothedBarPoint, WithheldReason } from './types';

/** Angles and estimated one-standard-deviation errors are in degrees. */
export type Shown = { atLeast?: number; heelsRoseAt?: number; error: number };
export type Have = Partial<Record<'ankle' | 'hip', Shown>>;
/** Fraction of upward travel from the bottom, fraction of earlier speed lost, and contributing reps. */
export type Slowest = { at: number; slowdown: number; reps: number };
/** A smooth ascent has a null slowest and slowestReason. Angles can be usable without the bar. */
export type Reach = {
  have: Have;
  abstained: WithheldReason | null;
  slowest: Slowest | null;
  slowestReason: WithheldReason | null;
};
export type Ways = { deeper: 'yes' | 'no' | 'cannot tell'; by?: number };

type Side = 'left' | 'right';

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

function legs(frames: readonly PoseFrame[], side: Side) {
  const shoulders = trace(frames, `${side}Shoulder`); const hips = trace(frames, `${side}Hip`);
  const knees = trace(frames, `${side}Knee`); const ankles = trace(frames, `${side}Ankle`);
  const other = trace(frames, side === 'left' ? 'rightAnkle' : 'leftAnkle');
  return frames.map((frame, i) => {
    const ankle = ankles[i]; const knee = knees[i]; const hip = hips[i]; const shoulder = shoulders[i];
    if (!knee || !ankle) return null;
    const heel = seen(frame, `${side}Heel`); const toe = seen(frame, `${side}Toe`);
    const shoe = heel && toe ? angleAboveLevel(toe, heel) : undefined;
    const shin = distance(knee, ankle);
    if (!(shin > 0)) return null;
    return {
      t: frame.t, shin,
      height: hip ? ankle.y - hip.y : Number.NaN,
      // When the shoe is visible, measure relative to its support.
      ankle: angleFromVertical(ankle, knee) - (shoe ?? 0),
      hip: hip && shoulder ? 180 - angleAt(shoulder, hip, knee) : Number.NaN,
      ankleY: ankle.y, seenAnkle: !!seen(frame, `${side}Ankle`), otherY: other[i]?.y ?? Number.NaN,
      foot: shoe === undefined ? Number.NaN : -shoe,
    };
  });
}
type Sample = NonNullable<ReturnType<typeof legs>[number]>;

function spread(xs: number[]): number {
  const mid = median(xs);
  return 1.4826 * median(xs.map(x => Math.abs(x - mid)));
}

function windowSize(times: number[]): number {
  const step = median(times.slice(1).map((t, i) => t - times[i]!));
  return Math.max(R.minSamples, Math.round(R.smoothingS / step));
}

type RollSample = {
  lean: number; lift: number; descending: boolean; bottom: boolean; seconds: number;
};

function bendInRep(rows: (Sample | null)[], frames: readonly PoseFrame[], rep: Rep, reps: Rep[]) {
  const previous = reps[rep.index - 1]; const next = reps[rep.index + 1];
  // Noisy speed peaks can truncate either end. Include the standing stretch
  // between turns. Stop at the final lockout to exclude a cut-off descent.
  const from = previous ? (previous.turnT + rep.turnT) / 2 : frames[0]!.t;
  const to = next ? (next.turnT + rep.turnT) / 2 : rep.endT + REP_START_WINDOW_S;
  const near = rows.filter((_, i) => frames[i]!.t >= from && frames[i]!.t <= to);
  const points = near.filter((s): s is Sample => s !== null);
  if (points.length < R.minSamples || points.length < REP_FRAME_COVERAGE_GATE * near.length) return null;
  const times = points.map(p => p.t);
  const width = windowSize(times);
  const heights = smooth(points.map(p => p.height), width);
  const valid = heights.filter(Number.isFinite).sort((a, b) => a - b);
  const edge = Math.max(1, Math.floor(valid.length * R.plateauShare));
  const lowest = median(valid.slice(0, edge)); const travel = median(valid.slice(-edge)) - lowest;
  if (!(travel > 0)) return null;
  const depth = heights.map(h => 1 - (h - lowest) / travel);
  const standing = (side: Sample[]) => {
    const high = median(side.map(p => p.height).filter(Number.isFinite).sort((a, b) => b - a).slice(0, edge));
    return side.filter(p => p.height >= high - R.topShare * travel);
  };
  const before = standing(points.filter(p => p.t < rep.turnT));
  const after = standing(points.filter(p => p.t > rep.turnT));
  const top = before.concat(after);
  if (!top.length) return null;

  // A heel relative to a planted toe cancels camera motion. With Vision interpolate
  // each ankle's standing level independently to remove slow camera drift.
  const hasFoot = points.filter(p => Number.isFinite(p.foot)).length >= REP_FRAME_COVERAGE_GATE * points.length;
  const start = median(before.map(p => p.t)); const end = median(after.map(p => p.t));
  const shin = median(points.map(p => p.shin));
  const liftFrom = (key: 'ankleY' | 'otherY' | 'foot') => {
    const base = median(before.map(p => p[key])); const change = median(after.map(p => p[key])) - base;
    return points.map(p => {
      const u = clamp((p.t - start) / (end - start), 0, 1);
      return (base + change * u - p[key]) * (key === 'foot' ? R.pivotPerDegree : 1 / shin);
    });
  };
  const rise = liftFrom(hasFoot ? 'foot' : 'ankleY');
  const other = liftFrom('otherY');
  const lifted = smooth(rise.map((v, i) => !hasFoot && Number.isFinite(other[i]) ? (v + other[i]!) / 2 : v), width);
  const filtered = (key: 'ankle' | 'hip') => {
    const values = points.map(p => p[key]);
    return smooth(values.map((v, i) => {
      if (!Number.isFinite(v) || i === 0 || i === values.length - 1) return v;
      return median([values[i - 1]!, v, values[i + 1]!]);
    }), width).map((v, i) => Number.isFinite(values[i]) ? v : Number.NaN);
  };
  const angles = filtered('ankle'); const hips = filtered('hip');
  const lean = hasFoot ? angles.map((a, i) => a + lifted[i]! / R.pivotPerDegree) : angles;
  const stance = hasFoot ? 0 : median(top.map(p => p.ankle));
  const samples: RollSample[] = [];
  if (before.length && after.length && rep.start === 'top') {
    const step = median(times.slice(1).map((t, i) => t - times[i]!));
    for (let i = 0; i < points.length; i++) {
      const p = points[i]!;
      if (!p.seenAnkle || !Number.isFinite(rise[i]) || !Number.isFinite(depth[i])) continue;
      const lift = lifted[i]!;
      samples.push({
        lean: lean[i]!, lift, seconds: step,
        descending: p.t < rep.turnT && depth[i]! < R.bottomShare && depth[i]! > R.topShare,
        bottom: depth[i]! >= R.bottomShare,
      });
    }
  }
  return { stance, angles, lean, hips, samples };
}

type Bend = NonNullable<ReturnType<typeof bendInRep>>;

// After the foot pivots, each extra radian of shin lean lifts the ankle by
// roughly its distance to the ball of the foot. Fit one onset across the set.
function rollInSet(bends: Bend[]) {
  const samples = bends.flatMap(b => b.samples);
  if (!samples.length) return;
  let slope = R.pivotPerDegree;
  const stance = median(bends.map(b => b.stance));
  let corner = 0; let best = 0;
  const peak = samples.reduce((max, s) => Math.max(max, s.lean), stance);
  // Two independent stretches at the minimum rise give the lever prior its weight.
  const prior = 2 * (R.riseShin / R.pivotPerDegree) ** 2;
  for (let angle = stance; angle < peak; angle += R.fitStepDeg) {
    let xx = 0; let xy = 0;
    for (const s of samples) {
      if (s.lean <= angle) continue;
      const x = s.lean - angle;
      // Count stretches of correlated shake instead of individual frames.
      xx += x * x * s.seconds / R.shakeS;
      xy += x * s.lift * s.seconds / R.shakeS;
    }
    // Constrain the slope towards the expected lever. A visible roll can
    // refine it, but small movements cannot identify a lever on their own.
    const fit = clamp((xy + prior * R.pivotPerDegree) / (xx + prior), R.pivotPerDegree / 2, R.pivotPerDegree * 2);
    // Reduction in squared residual relative to a flat foot, less the slope penalty.
    const gain = fit * (2 * xy - fit * xx) - prior * (fit - R.pivotPerDegree) ** 2;
    if (gain > best) { best = gain; corner = angle; slope = fit; }
  }
  if (!best) return;
  const noise = spread(samples.map(s => s.lift - slope * Math.max(0, s.lean - corner)));
  const levels = bends.map(b => median(b.samples.filter(s => s.bottom).map(s => s.lift)));
  // Several frames in the pause or on the way up cannot establish a roll
  // during descent. The bottom must also agree across observable reps.
  const onDescent = bends.some((b, i) => levels[i]! > R.flatShin
    && b.samples.filter(s => s.descending && s.lean > corner && s.lift > R.flatShin).length >= R.minSamples);
  const bottom = median(levels);
  const raised = levels.filter(v => v > R.flatShin).length;
  const rose = onDescent && raised >= Math.min(levels.filter(Number.isFinite).length, R.minRiseReps)
    && bottom >= R.riseShin && Math.sqrt(best) > R.riseNoise * Math.max(R.shakeShin, noise);
  // An ambiguous roll cannot justify a heel event. Still allow for it when
  // estimating the least bend shown, within the uncertainty of the ankle point.
  let bound = Infinity;
  if (rose) bound = corner;
  else if (bends.length >= R.minRiseReps && bottom > R.flatShin) {
    const typical = median(bends.map(b => peakAngle(b.angles)));
    bound = bottom > R.shakeShin ? corner + R.flatShin / slope
      : Math.max(corner, typical - (bottom - R.flatShin) / R.pivotPerDegree);
  }
  return { corner, rose, bound };
}

function peakAngle(values: number[]): number {
  const usable = values.filter(Number.isFinite);
  return usable.length >= R.minSamples ? Math.max(...usable) : Number.NaN;
}

function shown(values: number[], margin: number, error: number): Shown {
  const scatter = spread(values);
  return { atLeast: Math.max(0, median(values) - margin), error: Math.hypot(error, scatter) };
}

// How far the speed departs from the line between its neighbours, a fixed time
// apart. Frames spaced wider than that also see the curve of a real dip, which
// grows with the square of the spacing.
function speedJitter(speed: number[], step: number): number {
  const lag = Math.max(1, Math.round(R.jitterS / step));
  const bends = speed.slice(lag, -lag).map((v, i) => Math.abs(v - (speed[i]! + speed[i + 2 * lag]!) / 2));
  return 1.4826 * median(bends) * Math.min(1, (R.jitterS / (lag * step)) ** 2);
}

// A real dip needs a peak on both sides. Compare speeds in frame heights per second,
// then divide by the peak and by the distance travelled. Neither ratio needs a plate.
type Dip = { at: number; slowdown: number; prominence: number };
function dipInRep(track: readonly SmoothedBarPoint[], rep: Rep): Dip | null | undefined {
  const { startT, endT } = rep.phases.concentric;
  const up = track.filter(p => p.t >= startT && p.t <= endT);
  if (up.length < R.minUpSamples || barCoverage(up) < BAR_COVERAGE_GATE
    || up.some((p, i) => p.status === 'gap' || (i > 0 && p.t - up[i - 1]!.t > BAR_MAX_GAP_S))) return undefined;
  const bottom = up[0]!.y; const travel = bottom - up[up.length - 1]!.y;
  if (!(travel > 0)) return undefined;
  const raw = up.map(p => -p.vy);
  const speed = smooth(raw, windowSize(up.map(p => p.t)));
  const jitter = speedJitter(raw, (up[up.length - 1]!.t - up[0]!.t) / (up.length - 1));
  const later = speed.slice();
  for (let i = later.length - 2; i >= 0; i--) later[i] = Math.max(later[i]!, later[i + 1]!);
  let peak = 0; let best: Dip | null = null; let height = 0;
  for (let i = 0; i < up.length; i++) {
    const at = (bottom - up[i]!.y) / travel;
    const v = Math.max(0, speed[i]!);
    peak = Math.max(peak, v);
    if (!(peak > 0 && at > R.dipEdge && at < 1 - R.dipEdge)) continue;
    const slowdown = (peak - v) / peak;
    const recovery = (later[i]! - v) / peak;
    const score = Math.min(slowdown, recovery);
    if (score >= R.recovery && score > (best?.prominence ?? 0)) {
      best = { at, slowdown, prominence: score }; height = score * peak;
    }
  }
  if (!best || height >= R.dipNoise * jitter) return best;
  // Within the track's own shake. One big enough to report leaves the pull unread
  // instead of smooth. A smaller one would not be reported on its own either way.
  return best.prominence < STICKING_REPORT_MIN_SLOWDOWN ? null : undefined;
}

function slowestIn(track: readonly SmoothedBarPoint[], reps: Rep[]): Pick<Reach, 'slowest' | 'slowestReason'> {
  const reads = reps.map(rep => dipInRep(track, rep));
  const dips = reads.filter(d => d != null);
  const none = { slowest: null, slowestReason: null };
  if (!dips.length) return { ...none, slowestReason: reads.every(d => d === undefined) ? 'bar_not_seen' : null };
  // A majority at one height outweighs a deeper dip elsewhere. Never average
  // conflicting groups into a third location that none of the reps showed.
  dips.sort((a, b) => a.at - b.at);
  const groups = dips.map((d, i) => dips.slice(i).filter(p => p.at - d.at <= R.dipWindow));
  const same = groups.reduce((a, b) => a.length >= b.length ? a : b);
  if (same.length * 2 <= dips.length) return { ...none, slowestReason: 'too_few_reps' };
  if (same.length === 1 && same[0]!.prominence < STICKING_REPORT_MIN_SLOWDOWN) return none;
  const slowest = { at: median(same.map(d => d.at)), slowdown: median(same.map(d => d.slowdown)), reps: same.length };
  return { slowest, slowestReason: null };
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

function validTimes(frames: readonly PoseFrame[]) {
  return frames.every((f, i) => Number.isFinite(f.t) && (!i || f.t > frames[i - 1]!.t));
}

export function readReach(input: LiftSetInput): Reach {
  const { exercise, frames } = input;
  const withhold = (abstained: WithheldReason) => ({ abstained, have: {}, slowest: null, slowestReason: abstained });
  if (!validTimes(frames)) return withhold('setup');
  const issues = checkClipSetup(frames, exercise);
  if (input.protocol?.view && input.protocol.view !== 'side') return withhold('camera_angle');
  if (issues.includes('too_short') || issues.includes('body_cut_off') || issues.includes('frame_shape_unknown')) return withhold('setup');

  const side = nearSideOfClip(frames, exercise);
  const { path: bar, tracker } = repPath(input, side);
  const reps = findReps(frames, exercise, { bar });
  if (!reps?.length) return withhold(!reps || issues.includes('hard_to_see') ? 'joints_not_seen' : 'no_reps');
  const speed = tracker ? slowestIn(bar, reps) : { slowest: null, slowestReason: 'bar_not_seen' as const };
  // A load track can show a change of speed even when the angle cannot be read.
  if (issues.includes('not_side_on') && !hipsSideOn(frames, side)) return { ...withhold('camera_angle'), ...speed };
  const press = exercise === 'bench_press' || exercise === 'overhead_press';
  if (issues.includes('too_far') && !resolvedSegment(frames, side, press)) return { ...withhold('setup'), ...speed };
  const have: Have = {};
  if (press) return { have, ...speed, abstained: speed.slowestReason };

  const squat = exercise === 'squat' || exercise === 'hack_squat';
  const rows = legs(frames, side);
  const bends = reps.map(rep => bendInRep(rows, frames, rep, reps)).filter(b => b !== null);
  if (!bends.length) return { ...withhold('joints_not_seen'), ...speed };
  const readAnkle = squat && input.protocol?.heels !== 'raised';
  const roll = readAnkle ? rollInSet(bends) : undefined;
  const hips = bends.map(b => peakAngle(b.hips.filter((_, i) =>
    !roll?.rose || b.lean[i]! <= roll.corner))).filter(Number.isFinite);
  if (hips.length) have.hip = shown(hips, R.hipMarginDeg, R.hipErrorDeg);
  if (readAnkle) {
    // Attenuate the standing correction near upright, where lean loses its sign.
    const stance = median(bends.map(b => b.stance));
    const offset = (stance - R.standingShinDeg) * R.stanceDiscount * Math.min(1, 2 * stance / R.standingShinDeg);
    const peaks = bends.map(b => peakAngle(b.angles));
    const shownBends = peaks.map(a => Math.min(a, roll?.bound ?? Infinity));
    // Between-rep disagreement limits how precisely a set can establish a lower bound.
    const uncertainty = spread(peaks) / Math.sqrt(peaks.length);
    have.ankle = shown(shownBends, Math.hypot(R.ankleMarginDeg, uncertainty) + offset, R.ankleErrorDeg);
    if (roll?.rose) have.ankle.heelsRoseAt = Math.max(0, roll.corner - offset);
  }
  return { have, ...speed, abstained: have.ankle || have.hip ? null : 'joints_not_seen' };
}

// Only the hip and a reference for scale are needed for depth. A cropped
// head, an untracked bar or a failed ascent need not hide the descent.
function squatDepth(input: LiftSetInput) {
  const { frames } = input;
  if ((input.protocol?.view && input.protocol.view !== 'side') || !validTimes(frames)
    || frames.length < R.minSamples || frames[frames.length - 1]!.t - frames[0]!.t < MIN_CLIP_SECONDS
    || frames.some(f => !(f.aspectRatio > 0 && Number.isFinite(f.aspectRatio)))) return;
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
