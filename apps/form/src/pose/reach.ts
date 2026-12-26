// Evidence from a side view. A demonstrated angle is a lower bound. Only a rising
// foot during descent can add a stop, and a dip in speed says nothing about a joint.
import { barCoverage, smoothBarTrack } from './barPath';
import { angleAt, angleFromVertical, clamp, distance, median, seen, smooth } from './geometry';
import { barTrackFromPose, checkClipSetup, findReps, nearSideOfClip, type LiftSetInput } from './liftReview';
import {
  BAR_COVERAGE_GATE, BAR_MAX_GAP_S, LOCKOUT_WINDOW_S, REACH as R, REP_FRAME_COVERAGE_GATE, STICKING_REPORT_MIN_SLOWDOWN,
} from './thresholds';
import type { PoseFrame, Rep, SmoothedBarPoint, WithheldReason } from './types';

/** Angles and estimated one-standard-deviation errors are in degrees. */
export type Shown = { atLeast?: number; stoppedAt?: number; error: number };
export type Have = Partial<Record<'ankle' | 'hip', Shown>>;
/** Fraction of upward travel from the bottom, fraction of earlier speed lost, and contributing reps. */
export type Slowest = { at: number; slowdown: number; reps: number };
export type Reach = { have: Have; slowest: Slowest | null; abstained: WithheldReason | null };
export type Comparison = { verdict: 'ankles or balance' | 'no difference' | 'cannot tell'; gain: number | null };

type Side = 'left' | 'right';
type Bend = { ankle: number; hip: number; height: number; stop?: number };

function leg(frame: PoseFrame, side: Side) {
  const shoulder = seen(frame, `${side}Shoulder`); const hip = seen(frame, `${side}Hip`);
  const knee = seen(frame, `${side}Knee`); const ankle = seen(frame, `${side}Ankle`);
  if (!shoulder || !hip || !knee || !ankle) return null;
  const heel = seen(frame, `${side}Heel`); const toe = seen(frame, `${side}Toe`);
  const shin = distance(knee, ankle); const thigh = distance(hip, knee);
  if (!(shin > 0 && thigh > 0 && distance(shoulder, hip) > 0)) return null;
  return {
    t: frame.t, shin, length: shin + thigh, height: ankle.y - hip.y,
    ankle: angleFromVertical(ankle, knee), hip: 180 - angleAt(shoulder, hip, knee),
    ankleY: ankle.y, foot: heel && toe ? heel.y - toe.y : Number.NaN,
  };
}
type Sample = NonNullable<ReturnType<typeof leg>>;

function spread(xs: number[]): number {
  const mid = median(xs);
  return 1.4826 * median(xs.map(x => Math.abs(x - mid)));
}

function windowSize(times: number[]): number {
  const step = median(times.slice(1).map((t, i) => t - times[i]!));
  return Math.max(R.minSamples, Math.round(R.smoothingS / step));
}

function bendInRep(rows: (Sample | null)[], frames: readonly PoseFrame[], rep: Rep, squat: boolean): Bend | null {
  const near = rows.filter((s, i) => frames[i]!.t >= rep.startT - LOCKOUT_WINDOW_S && frames[i]!.t <= rep.endT + LOCKOUT_WINDOW_S);
  const points = near.filter((s): s is Sample => s !== null);
  if (points.length < R.minSamples || points.length < REP_FRAME_COVERAGE_GATE * near.length) return null;
  const times = points.map(p => p.t);
  const width = windowSize(times);
  const heights = smooth(points.map(p => p.height), width);
  const length = median(points.map(p => p.length));
  const lowest = Math.min(...heights); const travel = Math.max(...heights) - lowest;
  const depth = heights.map(h => 1 - (h - lowest) / travel);
  const top = points.filter((_, i) => depth[i]! < R.topShare);
  const bottom = points.filter((_, i) => depth[i]! > R.bottomShare);
  if (!top.length || !bottom.length) return null;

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
  const down = points.findIndex((p, i) => p.t < rep.turnT && lifted[i]! > gate);
  const rose = squat && before.length && after.length && down >= 0
    && lifted.filter((v, i) => v > gate && times[i]! <= rep.turnT).length >= R.minSamples;
  const flat = Math.max(R.flatShin, noise / Math.sqrt(width));
  const limit = rose ? lifted.slice(0, down + 1).findLastIndex(v => v <= flat) : points.length - 1;
  const angles = (key: 'ankle' | 'hip') => {
    const values = points.map((p, i) => i <= limit && lifted[i]! <= flat ? p[key] : Number.NaN);
    const filtered = smooth(values, width);
    const usable = filtered.filter((_, i) => Number.isFinite(values[i]));
    return usable.length >= R.minSamples ? Math.max(...usable) : Number.NaN;
  };
  const ankle = angles('ankle'); const hip = angles('hip');
  if (!Number.isFinite(ankle + hip)) return null;
  // A centred angle at the last planted frame estimates the transition. Only the
  // earlier, planted observations contribute to the lower bound above.
  const stop = rose ? smooth(points.map(p => p.ankle), width)[limit] : undefined;
  return { ankle, hip, height: lowest / length, stop };
}

function shown(values: number[], margin: number, error: number): Shown {
  return { atLeast: Math.max(0, median(values) - margin), error: Math.hypot(error, spread(values)) };
}

// A real dip needs a peak on both sides. Compare speeds in frame heights per second,
// then divide by the peak and by the distance travelled. Neither ratio needs a plate.
function dipInRep(track: readonly SmoothedBarPoint[], rep: Rep) {
  const { startT, endT } = rep.phases.concentric;
  const up = track.filter(p => p.t >= startT && p.t <= endT);
  if (up.length < R.minUpSamples || barCoverage(up) < BAR_COVERAGE_GATE
    || up.some((p, i) => p.status === 'gap' || (i > 0 && p.t - up[i - 1]!.t > BAR_MAX_GAP_S))) return null;
  const bottom = up[0]!.y; const travel = bottom - up[up.length - 1]!.y;
  if (!(travel > 0)) return null;
  // Three short centred passes suppress alternating tracker errors without shifting the dip.
  const width = Math.round(R.speedWindow * up.length);
  const speed = smooth(smooth(smooth(up.map(p => -p.vy), width), width), width);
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
    if (score >= R.recovery && score > prominence) {
      prominence = score; best = { at, slowdown };
    }
  }
  return best;
}

function slowestIn(track: readonly SmoothedBarPoint[], reps: Rep[]): Slowest | null {
  const dips = reps.map(rep => dipInRep(track, rep)).filter(d => d !== null);
  if (!dips.length) return null;
  const deepest = dips.reduce((a, b) => a.slowdown >= b.slowdown ? a : b);
  const same = dips.filter(d => Math.abs(d.at - deepest.at) < R.dipWindow);
  if (same.length === 1 && deepest.slowdown < (reps.length > 1 ? R.isolatedDip : STICKING_REPORT_MIN_SLOWDOWN)) return null;
  return { at: median(same.map(d => d.at)), slowdown: median(same.map(d => d.slowdown)), reps: same.length };
}

function measure(input: LiftSetInput): Reach & { heights: number[] } {
  const { exercise, frames } = input;
  const withhold = (abstained: WithheldReason) => ({ abstained, have: {}, slowest: null, heights: [] });
  if (frames.some((f, i) => !Number.isFinite(f.t) || (i > 0 && f.t <= frames[i - 1]!.t))) return withhold('setup');
  const issues = checkClipSetup(frames, exercise);
  if ((input.protocol?.view && input.protocol.view !== 'side') || issues.includes('not_side_on')) return withhold('camera_angle');
  if (issues.length) return withhold(issues.includes('hard_to_see') ? 'joints_not_seen' : 'setup');

  const side = nearSideOfClip(frames, exercise);
  const aspectRatio = frames[0]!.aspectRatio;
  const tracked = smoothBarTrack(input.bar ?? [], { aspectRatio });
  const proxy = exercise === 'hack_squat' ? frames.map(f => {
    const hip = f.joints[`${side}Hip`];
    return { t: f.t, x: hip?.x ?? 0, y: hip?.y ?? 0, confidence: hip?.confidence ?? 0 };
  }) : barTrackFromPose(frames, exercise);
  const bar = barCoverage(tracked) >= BAR_COVERAGE_GATE ? tracked : smoothBarTrack(proxy, { aspectRatio });
  const reps = findReps(frames, exercise, { bar });
  if (!reps?.length) return withhold(reps ? 'no_reps' : 'joints_not_seen');
  const slowest = slowestIn(bar, reps);
  const have: Have = {};
  if (exercise === 'bench_press' || exercise === 'overhead_press') return { have, slowest, heights: [], abstained: null };

  const squat = exercise === 'squat' || exercise === 'hack_squat';
  const rows = frames.map(f => leg(f, side));
  const bends = reps.map(rep => bendInRep(rows, frames, rep, squat)).filter(b => b !== null);
  if (!bends.length) return { ...withhold('joints_not_seen'), slowest };
  have.hip = shown(bends.map(b => b.hip), R.hipMarginDeg, R.hipErrorDeg);
  if (squat) {
    have.ankle = shown(bends.map(b => b.ankle), R.ankleMarginDeg, R.ankleErrorDeg);
    const stops = bends.flatMap(b => b.stop === undefined ? [] : [b.stop]);
    if (stops.length >= Math.min(reps.length, R.minRiseReps)) have.ankle.stoppedAt = median(stops);
  }
  return { have, slowest, abstained: null, heights: bends.map(b => b.height) };
}

export function readReach(input: LiftSetInput): Reach {
  const { have, slowest, abstained } = measure(input);
  return { have, slowest, abstained };
}

/** Two views of the same person's squat. Positive gain means deeper, in leg lengths. */
export function compareWays(plain: LiftSetInput, helped: LiftSetInput): Comparison {
  const unknown = { verdict: 'cannot tell', gain: null } as const;
  if (plain.exercise !== helped.exercise || (plain.exercise !== 'squat' && plain.exercise !== 'hack_squat')) return unknown;
  const a = measure(plain); const b = measure(helped);
  if (!a.heights.length || !b.heights.length) return unknown;
  const gain = median(a.heights) - median(b.heights);
  const uncertainty = Math.hypot(spread(a.heights), spread(b.heights));
  const verdict = gain > R.gainLeg + uncertainty ? 'ankles or balance'
    : Math.abs(gain) + uncertainty < R.matchLeg ? 'no difference' : 'cannot tell';
  return { verdict, gain };
}
