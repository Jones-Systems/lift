// Side-view observations. A heel leaving the floor and the load slowing then
// gaining speed are separate events. Neither identifies why it happened.
import { barCoverage, smoothBarTrack } from './barPath';
import { angleAboveLevel, angleAt, angleFromVertical, clamp, distance, mean, median, seen, smooth } from './geometry';
import { barTrackFromPose, checkClipSetup, findReps, nearSideOfClip, type LiftSetInput } from './liftReview';
import {
  BAR_COVERAGE_GATE, BAR_MAX_GAP_S, LOCKOUT_WINDOW_S, REACH as R, REP_FRAME_COVERAGE_GATE,
  SIDE_MAX_SHOULDER_TO_TORSO, STICKING_REPORT_MIN_SLOWDOWN,
} from './thresholds';
import type { Joint, PoseFrame, Rep, SmoothedBarPoint, WithheldReason } from './types';

/** Angles and estimated one-standard-deviation errors are in degrees. */
export type Shown = { atLeast?: number; heelsRoseAt?: number; error: number };
export type Have = Partial<Record<'ankle' | 'hip', Shown>>;
/** Fraction of upward travel from the bottom, fraction of earlier speed lost, and contributing reps. */
export type Slowest = { at: number; slowdown: number; reps: number };
/** abstained explains missing joint evidence. A separate load track may still show a dip. */
export type Reach = { have: Have; slowest: Slowest | null; abstained: WithheldReason | null };
export type Ways = { deeper: 'yes' | 'no' | 'cannot tell'; by?: number };

type Side = 'left' | 'right';
type Bend = { stance: number; ankle: number; hip: number; height: number; scatter: number; riseAngle?: number };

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
  return frames.map((frame, i) => {
    const ankle = ankles[i]; const knee = knees[i]; const hip = hips[i]; const shoulder = shoulders[i];
    if (!knee || !ankle) return null;
    const heel = seen(frame, `${side}Heel`); const toe = seen(frame, `${side}Toe`);
    const shin = distance(knee, ankle);
    if (!(shin > 0)) return null;
    return {
      t: frame.t, shin, length: hip ? shin + distance(hip, knee) : Number.NaN,
      height: hip ? ankle.y - hip.y : Number.NaN,
      // When the shoe is visible, measure relative to its support.
      ankle: angleFromVertical(ankle, knee) - (heel && toe ? angleAboveLevel(toe, heel) : 0),
      hip: hip && shoulder ? 180 - angleAt(shoulder, hip, knee) : Number.NaN,
      ankleY: ankle.y, seenAnkle: !!seen(frame, `${side}Ankle`), foot: heel && toe ? heel.y - toe.y : Number.NaN,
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

function bendInRep(rows: (Sample | null)[], frames: readonly PoseFrame[], rep: Rep, squat: boolean): Bend | null {
  const near = rows.filter((_, i) => frames[i]!.t >= rep.startT - LOCKOUT_WINDOW_S && frames[i]!.t <= rep.endT + LOCKOUT_WINDOW_S);
  const points = near.filter((s): s is Sample => s !== null);
  if (points.length < R.minSamples || points.length < REP_FRAME_COVERAGE_GATE * near.length) return null;
  const times = points.map(p => p.t);
  const width = windowSize(times);
  const heights = smooth(points.map(p => p.height), width);
  const valid = heights.filter(Number.isFinite);
  const lengths = points.map(p => p.length); const length = median(lengths);
  const edge = Math.max(1, Math.floor(valid.length * R.plateauShare));
  valid.sort((a, b) => a - b);
  const lowest = median(valid.slice(0, edge)); const travel = median(valid.slice(-edge)) - lowest;
  const depth = heights.map(h => 1 - (h - lowest) / travel);
  const top = points.filter((_, i) => depth[i]! < R.topShare);
  if (!top.length || !(travel > 0)) return null;

  // A heel relative to a planted toe cancels camera motion. With Vision only the ankle
  // is available, so interpolate between the two standing levels to remove slow drift.
  const hasFoot = points.filter(p => Number.isFinite(p.foot)).length >= REP_FRAME_COVERAGE_GATE * points.length;
  const ground = (p: Sample) => hasFoot ? p.foot : p.ankleY;
  const before = top.filter(p => p.t < rep.turnT); const after = top.filter(p => p.t > rep.turnT);
  const first = before.length ? before : top; const last = after.length ? after : top;
  const start = median(first.map(p => p.t)); const end = median(last.map(p => p.t));
  const base = median(first.map(ground)); const change = median(last.map(ground)) - base;
  const shin = median(points.map(p => p.shin));
  const rise = points.map(p => {
    const u = end > start ? clamp((p.t - start) / (end - start), 0, 1) : 0;
    return (base + change * u - ground(p)) / shin;
  });
  const lifted = smooth(rise, width);
  const noise = spread(rise.filter((_, i) => depth[i]! < R.topShare));
  const gate = Math.max(R.riseShin, R.riseNoise * noise / Math.sqrt(width));
  // The turn may be anywhere in a bottom pause. Require some descent still to go
  // and a raised foot around the bottom, not just a few swapped ankle labels.
  const flat = Math.max(R.flatShin, noise / Math.sqrt(width));
  const bottomRise = median(lifted.filter((_, i) => depth[i]! >= R.bottomShare));
  // Walk back from the last rise on descent to the last planted sample.
  let limit = points.length - 1;
  while (limit >= 0 && !(times[limit]! < rep.turnT && depth[limit]! < R.bottomShare
    && depth[limit]! > R.topShare && lifted[limit]! > gate)) limit--;
  while (limit >= 0 && !(lifted[limit]! <= flat)) limit--;
  const support = rise.filter((v, i) => v > gate && i > limit && times[i]! <= rep.turnT && points[i]!.seenAnkle);
  const rose = squat && before.length > 0 && after.length > 0 && limit >= 0
    && bottomRise > R.bottomRiseShin && support.length >= R.minSamples;
  if (!rose) limit = points.length - 1;
  const angles = (key: 'ankle' | 'hip') => {
    const values = points.map((p, i) => i <= limit && lifted[i]! <= flat ? p[key] : Number.NaN);
    const filtered = smooth(values.map((v, i) => {
      if (!Number.isFinite(v) || i === 0 || i === values.length - 1) return v;
      return median([values[i - 1]!, v, values[i + 1]!]);
    }), width);
    const usable = filtered.filter((_, i) => Number.isFinite(values[i]));
    return usable.length >= R.minSamples ? Math.max(...usable) : Number.NaN;
  };
  const ankle = angles('ankle'); const hip = angles('hip');
  if (!Number.isFinite(ankle) || (!squat && !Number.isFinite(hip))) return null;
  // Estimate the transition from the last planted samples only.
  const contact = points.slice(Math.max(0, limit + 1 - R.minSamples), limit + 1);
  const riseAngle = rose ? median(contact.map(p => p.ankle)) : undefined;
  const stance = hasFoot ? 0 : median(points.map(p => p.ankle).sort((a, b) => a - b).slice(0, edge));
  // Hip height is relative to the floor. Measuring from the raised ankle
  // would credit a deeper squat even when only the foot moved.
  const floorHeight = hasFoot ? lowest : median(heights.map((h, i) =>
    depth[i]! >= R.bottomShare ? h + lifted[i]! * shin : Number.NaN));
  // Use the drop from standing to cancel a constant detector offset between hip and ankle.
  const drop = median(top.map(p => p.height)) - floorHeight;
  return { stance, ankle, hip, height: 1 - drop / length, scatter: spread(lengths) / length, riseAngle };
}

function shown(values: number[], margin: number, error: number): Shown {
  const scatter = spread(values);
  return { atLeast: Math.max(0, median(values) - margin), error: Math.hypot(error, scatter) };
}

// A real dip needs a peak on both sides. Compare speeds in frame heights per second,
// then divide by the peak and by the distance travelled. Neither ratio needs a plate.
function dipInRep(track: readonly SmoothedBarPoint[], rep: Rep, tracker: boolean, range: number) {
  const { startT, endT } = rep.phases.concentric;
  const up = track.filter(p => p.t >= startT && p.t <= endT);
  if (up.length < R.minUpSamples || barCoverage(up) < BAR_COVERAGE_GATE
    || up.some((p, i) => p.status === 'gap' || (i > 0 && p.t - up[i - 1]!.t > BAR_MAX_GAP_S))) return null;
  const bottom = up[0]!.y; const travel = bottom - up[up.length - 1]!.y;
  if (!(travel > 0) || (!tracker && travel < R.minUpShare * range)) return null;
  // The joint proxy gets two extra centred passes to reduce jitter without shifting the dip.
  const width = Math.round((tracker ? R.speedWindow : R.proxyWindow) * up.length);
  const first = smooth(up.map(p => -p.vy), width);
  const speed = tracker ? first : smooth(smooth(first, width), width);
  const later = speed.slice();
  for (let i = later.length - 2; i >= 0; i--) later[i] = Math.max(later[i]!, later[i + 1]!);
  let peak = 0; let best = null; let prominence = 0;
  for (let i = 0; i < up.length; i++) {
    const at = (bottom - up[i]!.y) / travel;
    const v = Math.max(0, speed[i]!);
    peak = Math.max(peak, v);
    if (!(peak > 0 && at > R.dipEdge && at < 1 - R.dipEdge)) continue;
    const slowdown = (peak - v) / peak;
    const recovery = (later[i]! - v) / peak;
    const score = Math.min(slowdown, recovery);
    if (score >= (tracker ? R.recovery : R.proxyRecovery) && score > prominence) {
      prominence = score; best = { at, slowdown, prominence };
    }
  }
  return best;
}

function slowestIn(track: readonly SmoothedBarPoint[], reps: Rep[], tracker: boolean): Slowest | null {
  const measured = track.filter(p => p.status === 'measured').map(p => p.y);
  if (!measured.length) return null;
  const range = Math.max(...measured) - Math.min(...measured);
  const dips = reps.map(rep => dipInRep(track, rep, tracker, range)).filter(d => d !== null);
  if (!dips.length) return null;
  // A majority at one height outweighs a deeper dip elsewhere. Never average
  // conflicting groups into a third location that none of the reps showed.
  dips.sort((a, b) => a.at - b.at);
  const groups = dips.map((d, i) => dips.slice(i).filter(p => p.at - d.at <= R.dipWindow));
  const same = groups.reduce((a, b) => a.length >= b.length ? a : b);
  if (same.length * 2 <= dips.length) return null;
  if (same.length === 1 && same[0]!.prominence < (tracker ? STICKING_REPORT_MIN_SLOWDOWN : R.isolatedDip)) return null;
  return { at: median(same.map(d => d.at)), slowdown: median(same.map(d => d.slowdown)), reps: same.length };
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

// Keep the primary landmark's position. Average velocities only for joints
// carried together, so a change of which side is visible cannot jump the path.
function loadPath({ frames, exercise, bar }: LiftSetInput, side: Side) {
  const aspectRatio = frames[0]!.aspectRatio;
  const inClip = (bar ?? []).filter(p => p.t >= frames[0]!.t && p.t <= frames[frames.length - 1]!.t);
  const tracked = smoothBarTrack(inClip, { aspectRatio });
  if (barCoverage(tracked) >= BAR_COVERAGE_GATE) return { path: tracked, tracker: true };

  const other = side === 'left' ? 'right' : 'left';
  const raw = (joint: Joint) => frames.map(f => {
    const p = f.joints[joint];
    return { t: f.t, x: p?.x ?? 0, y: p?.y ?? 0, confidence: p?.confidence ?? 0 };
  });
  const proxy = exercise === 'hack_squat' ? raw(`${side}Hip`) : barTrackFromPose(frames, exercise);
  const primary = smoothBarTrack(proxy, { aspectRatio });
  const cues: Joint[] = exercise === 'squat' ? ['neck', `${other}Shoulder`]
    : exercise === 'hack_squat' ? ['root', `${other}Hip`] : [`${other}Wrist`];
  const extra = cues.map(key => smoothBarTrack(raw(key), { aspectRatio })).filter(a => barCoverage(a) >= BAR_COVERAGE_GATE);
  // A short centred window on the proxy position keeps tracker jitter from
  // breaking a single continuous ascent into several short phases.
  const y = smooth(primary.map(p => p.status === 'gap' ? Number.NaN : p.y), windowSize(frames.map(f => f.t)));
  const path = primary.map((p, i) => {
    const speeds = extra.flatMap(a => a[i]!.status === 'measured' ? [a[i]!.vy] : []);
    return { ...p, y: y[i]!, vy: mean([p.vy, ...speeds]) };
  });
  return { path, tracker: false };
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

function measure(input: LiftSetInput): Reach & { heights: number[]; scatter: number } {
  const { exercise, frames } = input;
  const withhold = (abstained: WithheldReason) => ({ abstained, have: {}, slowest: null, scatter: 0, heights: [] });
  if (frames.some((f, i) => !Number.isFinite(f.t) || (i > 0 && f.t <= frames[i - 1]!.t))) return withhold('setup');
  const issues = checkClipSetup(frames, exercise);
  if (input.protocol?.view && input.protocol.view !== 'side') return withhold('camera_angle');
  if (issues.includes('too_short') || issues.includes('body_cut_off') || issues.includes('frame_shape_unknown')) return withhold('setup');

  const side = nearSideOfClip(frames, exercise);
  const { path: bar, tracker } = loadPath(input, side);
  const reps = findReps(frames, exercise, { bar });
  if (!reps?.length) return withhold(!reps || issues.includes('hard_to_see') ? 'joints_not_seen' : 'no_reps');
  const slowest = slowestIn(bar, reps, tracker);
  // A load track can show a change of speed even when the angle cannot be read.
  if (issues.includes('not_side_on') && !hipsSideOn(frames, side)) return { ...withhold('camera_angle'), slowest };
  const press = exercise === 'bench_press' || exercise === 'overhead_press';
  if (issues.includes('too_far') && !resolvedSegment(frames, side, press)) return { ...withhold('setup'), slowest };
  const have: Have = {};
  if (press) return { have, slowest, scatter: 0, heights: [], abstained: null };

  const squat = exercise === 'squat' || exercise === 'hack_squat';
  const rows = legs(frames, side);
  const bends = reps.map(rep => bendInRep(rows, frames, rep, squat)).filter(b => b !== null);
  if (!bends.length) return { ...withhold('joints_not_seen'), slowest };
  const hips = bends.map(b => b.hip).filter(Number.isFinite);
  if (hips.length) have.hip = shown(hips, R.hipMarginDeg, R.hipErrorDeg);
  if (squat) {
    // A shin already inclined at the top may include camera roll or a raised
    // support. Do not count all that inclination as demonstrated travel.
    const stance = median(bends.map(b => b.stance));
    const extra = Math.max(0, stance - R.stanceAllowanceDeg);
    have.ankle = shown(bends.map(b => b.ankle), R.ankleMarginDeg + extra * R.stanceDiscount, R.ankleErrorDeg);
    const events = bends.flatMap(b => b.riseAngle === undefined ? [] : [b.riseAngle]);
    if (events.length >= Math.min(reps.length, R.minRiseReps)) {
      have.ankle.heelsRoseAt = Math.max(0, median(events) - Math.max(0, stance - R.eventAllowanceDeg));
    }
  }
  const heights = bends.map(b => b.height).filter(Number.isFinite);
  return { have, slowest, abstained: null, heights, scatter: median(bends.map(b => b.scatter)) };
}

export function readReach(input: LiftSetInput): Reach {
  const { have, slowest, abstained } = measure(input);
  return { have, slowest, abstained };
}

/** Two views of the same person's squat. Positive gain means deeper, in leg lengths. */
export function compareWays(plain: LiftSetInput, helped: LiftSetInput): Ways {
  const unknown = { deeper: 'cannot tell' } as const;
  if (plain.exercise !== helped.exercise || (plain.exercise !== 'squat' && plain.exercise !== 'hack_squat')) return unknown;
  const a = measure(plain); const b = measure(helped);
  if (!a.heights.length || !b.heights.length) return unknown;
  const gain = median(a.heights) - median(b.heights);
  // A leg whose projected length changes with the view gives a noisy scale.
  const uncertainty = Math.hypot(spread(a.heights), spread(b.heights), a.scatter, b.scatter);
  const deeper = gain > R.gainLeg + uncertainty ? 'yes'
    : Math.abs(gain) + uncertainty < R.matchLeg ? 'no' : 'cannot tell';
  return { deeper, by: gain };
}
