// Deterministic bar-path tracking. A constant-velocity Kalman filter (one per axis, in frame-height
// units so x and y share a scale) smooths tracker points, rejects jumps with an innovation gate, and
// coasts through short gaps. The live tracker and the offline smoother share one step function, so a
// live session and a finished clip filter identically; offline adds a Rauch–Tung–Striebel backward pass.
// Metres appear only with a confirmed plate; otherwise every result is a share of travel or height.
import { clamp, valueAt } from './geometry';
import {
  BAR_CONFIDENCE_GATE, BAR_INITIAL_SPEED_SD, BAR_MAX_GAP_S, BAR_MEASUREMENT_CONFIDENCE_FLOOR, BAR_MEASUREMENT_SD,
  BAR_OUTLIER_GATE, BAR_PROCESS_ACCEL_SD, BAR_REACQUIRE_AFTER, LOOP_SAMPLE_SHARES, PLATE_DIAMETER_MM_RANGE,
} from './thresholds';
import type {
  BarPathSegment, BarSource, BarTrackPoint, PlateCalibration, Rep, RepBarMetrics, RepVelocity, ReplayPhase,
  SmoothedBarPoint, SmoothedBarStatus, TimeSpan,
} from './types';

/** Position and velocity on one axis, with the symmetric covariance [[pp, pv], [pv, vv]]. */
type Axis = { p: number; v: number; pp: number; pv: number; vv: number };
type Estimate = { x: Axis; y: Axis };

type FilterState = {
  estimate: Estimate | null;
  t: number;
  lastAcceptedT: number;
  rejectedRun: number;
};

/** What one step did, kept for the backward pass. predicted is null when the step restarted the track. */
type StepRecord = { t: number; status: SmoothedBarStatus; filtered: Estimate | null; predicted: Estimate | null; dt: number };

const accelVariance = BAR_PROCESS_ACCEL_SD ** 2;

function predictAxis(a: Axis, dt: number): Axis {
  return {
    p: a.p + a.v * dt,
    v: a.v,
    pp: a.pp + 2 * dt * a.pv + dt * dt * a.vv + (accelVariance * dt ** 4) / 4,
    pv: a.pv + dt * a.vv + (accelVariance * dt ** 3) / 2,
    vv: a.vv + accelVariance * dt * dt,
  };
}

function updateAxis(a: Axis, z: number, r: number): Axis {
  const s = a.pp + r;
  const kp = a.pp / s; const kv = a.pv / s;
  const innovation = z - a.p;
  return { p: a.p + kp * innovation, v: a.v + kv * innovation, pp: (1 - kp) * a.pp, pv: (1 - kp) * a.pv, vv: a.vv - kv * a.pv };
}

function measurementVariance(confidence: number): number {
  return (BAR_MEASUREMENT_SD / Math.max(BAR_MEASUREMENT_CONFIDENCE_FLOOR, Math.min(1, confidence))) ** 2;
}

function start(z: { x: number; y: number }, r: number): Estimate {
  const axis = (p: number): Axis => ({ p, v: 0, pp: r, pv: 0, vv: BAR_INITIAL_SPEED_SD ** 2 });
  return { x: axis(z.x), y: axis(z.y) };
}

function filled(point: BarTrackPoint | SmoothedBarPoint): boolean {
  return point.interpolated === true || point.source === 'interpolated';
}

export function measuredBarPoint(point: SmoothedBarPoint): boolean {
  return point.status === 'measured' && !filled(point);
}

function withSource(out: SmoothedBarPoint, point: BarTrackPoint): SmoothedBarPoint {
  if (point.source) out.source = point.source;
  if (filled(point)) out.interpolated = true;
  if (measuredBarPoint(out)) out.observation = point;
  return out;
}

/** A usable measurement in frame-height units, or null for a gap. */
function measurement(point: BarTrackPoint, aspectRatio: number): { x: number; y: number; r: number } | null {
  if (filled(point) || !Number.isFinite(point.x) || !Number.isFinite(point.y) || !(point.confidence >= BAR_CONFIDENCE_GATE)) return null;
  return { x: point.x * aspectRatio, y: point.y, r: measurementVariance(point.confidence) };
}

/** One filter step: predict to the point's time, then accept, reject or restart. */
function step(state: FilterState, point: BarTrackPoint, aspectRatio: number): StepRecord {
  const z = measurement(point, aspectRatio);
  const dt = state.estimate ? Math.max(0, point.t - state.t) : 0;
  if (!state.estimate) {
    if (!z) return { t: point.t, status: 'gap', filtered: null, predicted: null, dt };
    state.estimate = start(z, z.r); state.t = point.t; state.lastAcceptedT = point.t; state.rejectedRun = 0;
    return { t: point.t, status: 'measured', filtered: state.estimate, predicted: null, dt: 0 };
  }
  const predicted: Estimate = { x: predictAxis(state.estimate.x, dt), y: predictAxis(state.estimate.y, dt) };
  state.t = point.t;
  const overGap = point.t - state.lastAcceptedT > BAR_MAX_GAP_S;
  if (!z) {
    state.estimate = predicted;
    return { t: point.t, status: overGap ? 'gap' : 'predicted', filtered: predicted, predicted, dt };
  }
  const distance = (z.x - predicted.x.p) ** 2 / (predicted.x.pp + z.r) + (z.y - predicted.y.p) ** 2 / (predicted.y.pp + z.r);
  if (overGap || (distance > BAR_OUTLIER_GATE && state.rejectedRun + 1 >= BAR_REACQUIRE_AFTER)) {
    // The track was lost (long gap) or the bar really is somewhere new: restart there.
    state.estimate = start(z, z.r); state.lastAcceptedT = point.t; state.rejectedRun = 0;
    return { t: point.t, status: 'measured', filtered: state.estimate, predicted: null, dt };
  }
  if (distance > BAR_OUTLIER_GATE) {
    state.estimate = predicted; state.rejectedRun += 1;
    return { t: point.t, status: 'rejected', filtered: predicted, predicted, dt };
  }
  state.estimate = { x: updateAxis(predicted.x, z.x, z.r), y: updateAxis(predicted.y, z.y, z.r) };
  state.lastAcceptedT = point.t; state.rejectedRun = 0;
  return { t: point.t, status: 'measured', filtered: state.estimate, predicted, dt };
}

function toPoint(t: number, e: Estimate, aspectRatio: number, status: SmoothedBarStatus): SmoothedBarPoint {
  return { t, x: e.x.p / aspectRatio, y: e.y.p, vx: e.x.v, vy: e.y.v, status };
}

function newState(): FilterState {
  return { estimate: null, t: 0, lastAcceptedT: 0, rejectedRun: 0 };
}

function inTimeOrder(points: readonly BarTrackPoint[]): BarTrackPoint[] {
  const out: BarTrackPoint[] = [];
  for (const point of points) {
    if (!Number.isFinite(point.t)) continue;
    if (out.length && point.t <= out[out.length - 1]!.t) continue;
    out.push(point);
  }
  return out;
}

/** Live bar tracking: push points as they arrive; each push returns the filtered point (null before the first sighting). */
export function createBarTracker(options: { aspectRatio: number }) {
  const state = newState();
  const history: SmoothedBarPoint[] = [];
  return {
    push(point: BarTrackPoint): SmoothedBarPoint | null {
      if (!Number.isFinite(point.t) || (history.length && point.t <= history[history.length - 1]!.t)) return null;
      const record = step(state, point, options.aspectRatio);
      if (!record.filtered) return null;
      const out = toPoint(record.t, record.filtered, options.aspectRatio, record.status);
      withSource(out, point);
      history.push(out);
      return out;
    },
    points(): readonly SmoothedBarPoint[] { return history; },
  };
}

/** Rauch–Tung–Striebel backward pass for one axis over a run of steps that share one track. */
function smoothAxis(records: readonly StepRecord[], axis: 'x' | 'y'): { p: number; v: number }[] {
  const out = records.map(r => ({ p: r.filtered![axis].p, v: r.filtered![axis].v }));
  for (let k = records.length - 2; k >= 0; k -= 1) {
    const filtered = records[k]!.filtered![axis]; const next = records[k + 1]!;
    const predicted = next.predicted![axis]; const dt = next.dt;
    // C = P F' inverse(P predicted), with F = [[1, dt], [0, 1]].
    const a = filtered.pp + dt * filtered.pv; const b = filtered.pv;
    const c = filtered.pv + dt * filtered.vv; const d = filtered.vv;
    const det = predicted.pp * predicted.vv - predicted.pv ** 2;
    if (!(det > 0)) continue;
    const inv = { pp: predicted.vv / det, pv: -predicted.pv / det, vv: predicted.pp / det };
    const c11 = a * inv.pp + b * inv.pv; const c12 = a * inv.pv + b * inv.vv;
    const c21 = c * inv.pp + d * inv.pv; const c22 = c * inv.pv + d * inv.vv;
    const dp = out[k + 1]!.p - predicted.p; const dv = out[k + 1]!.v - predicted.v;
    out[k] = { p: filtered.p + c11 * dp + c12 * dv, v: filtered.v + c21 * dp + c22 * dv };
  }
  return out;
}

/**
 * Filtered bar path for a finished clip, one point per input point in time order. Points inside long
 * gaps (or before the first sighting) are interpolated and keep the status 'gap'; metrics skip them.
 * smoother 'forward' returns exactly what the live tracker would have produced.
 */
export function smoothBarTrack(
  points: readonly BarTrackPoint[], options: { aspectRatio: number; smoother?: 'rts' | 'forward' },
): SmoothedBarPoint[] {
  const ordered = inTimeOrder(points);
  const state = newState();
  const records = ordered.map(point => step(state, point, options.aspectRatio));
  const out: (SmoothedBarPoint | null)[] = records.map(r => (r.filtered ? toPoint(r.t, r.filtered, options.aspectRatio, r.status) : null));
  if (options.smoother !== 'forward') {
    // Smooth each run that starts at a restart and has no gap inside.
    let runStart = -1;
    const flush = (end: number) => {
      if (runStart < 0 || end - runStart < 2) { runStart = -1; return; }
      const run = records.slice(runStart, end);
      const xs = smoothAxis(run, 'x'); const ys = smoothAxis(run, 'y');
      run.forEach((r, i) => {
        out[runStart + i] = { t: r.t, x: xs[i]!.p / options.aspectRatio, y: ys[i]!.p, vx: xs[i]!.v, vy: ys[i]!.v, status: r.status };
      });
      runStart = -1;
    };
    records.forEach((r, i) => {
      if (r.status === 'gap' || !r.filtered) { flush(i); return; }
      if (r.predicted === null) { flush(i); runStart = i; return; }
      if (runStart < 0) runStart = i;
    });
    flush(records.length);
  }
  // Interpolate gap positions between the nearest kept points so ribbons stay drawable.
  const kept = out.map((p, i) => (p && p.status !== 'gap' ? i : -1)).filter(i => i >= 0);
  if (kept.length === 0) return ordered.map(p => withSource({ t: p.t, x: Number.NaN, y: Number.NaN, vx: 0, vy: 0, status: 'gap' }, p));
  const times = kept.map(i => out[i]!.t);
  const field = (key: 'x' | 'y') => kept.map(i => out[i]![key]);
  const xs = field('x'); const ys = field('y');
  return ordered.map((point, i) => {
    const current = out[i];
    if (current && current.status !== 'gap') return withSource(current, point);
    return withSource({ t: point.t, x: valueAt(times, xs, point.t), y: valueAt(times, ys, point.t), vx: 0, vy: 0, status: 'gap' }, point);
  });
}

/** Share of points the tracker actually measured (not predicted, rejected or in a gap). */
export function barCoverage(track: readonly SmoothedBarPoint[]): number {
  return track.length ? track.filter(measuredBarPoint).length / track.length : 0;
}

/** Metres per frame height from a confirmed plate, or null when there is no usable confirmation. */
export function metresPerFrameHeight(calibration: PlateCalibration | null | undefined): number | null {
  if (!calibration || calibration.calibrated !== true) return null;
  const { plateDiameterMm: mm, plateDiameterFrameHeight: share } = calibration;
  if (!Number.isFinite(mm) || mm < PLATE_DIAMETER_MM_RANGE[0] || mm > PLATE_DIAMETER_MM_RANGE[1]) return null;
  if (!Number.isFinite(share) || share <= 0 || share > 1) return null;
  return mm / 1000 / share;
}

function phaseSpans(rep: Rep): [ReplayPhase, TimeSpan][] {
  const turn: ReplayPhase = rep.start === 'top' ? 'bottom' : 'lockout';
  const ordered: [ReplayPhase, TimeSpan][] = rep.start === 'top'
    ? [['eccentric', rep.phases.eccentric], [turn, rep.phases.pause], ['concentric', rep.phases.concentric]]
    : [['concentric', rep.phases.concentric], [turn, rep.phases.pause], ['eccentric', rep.phases.eccentric]];
  return ordered.filter(([, span]) => span.endT > span.startT);
}

/** Usable points (not in a gap) with their times, positions in frame heights, and velocities. */
function usable(track: readonly SmoothedBarPoint[], aspectRatio: number) {
  const kept = track.filter(p => p.status !== 'gap' && Number.isFinite(p.x) && Number.isFinite(p.y));
  return {
    t: kept.map(p => p.t), x: kept.map(p => p.x * aspectRatio), y: kept.map(p => p.y), vy: kept.map(p => p.vy),
  };
}

/** Bar path cut into rep and phase pieces, with interpolated end points so neighbouring pieces join. */
export function splitBarPath(track: readonly SmoothedBarPoint[], reps: readonly Rep[]): BarPathSegment[] {
  const kept = track.filter(p => p.status !== 'gap' && Number.isFinite(p.x) && Number.isFinite(p.y));
  if (kept.length < 2) return [];
  const times = kept.map(p => p.t); const xs = kept.map(p => p.x); const ys = kept.map(p => p.y);
  const at = (t: number) => ({ t, x: valueAt(times, xs, t), y: valueAt(times, ys, t) });
  return reps.flatMap(rep => phaseSpans(rep).map(([phase, span]) => ({
    rep: rep.index, phase,
    points: [at(span.startT), ...kept.filter(p => p.t > span.startT && p.t < span.endT).map(p => ({ t: p.t, x: p.x, y: p.y })), at(span.endT)],
  })));
}

/** x where a path first crosses height level, by linear interpolation; null if it never does. */
function crossing(path: readonly { x: number; y: number }[], level: number): number | null {
  for (let i = 1; i < path.length; i += 1) {
    const a = path[i - 1]!; const b = path[i]!;
    if ((a.y - level) * (b.y - level) <= 0 && a.y !== b.y) return a.x + ((level - a.y) / (b.y - a.y)) * (b.x - a.x);
  }
  return null;
}

export type RepBarContext = {
  aspectRatio: number;
  source: BarSource;
  /** Standing height in frame heights, when the whole body was seen standing. */
  stature: number | null;
  /** Mid-foot x in frame heights at a time, or null when the feet are not seen. */
  midfootX: ((t: number) => number | null) | null;
  /** +1 or −1: the image direction counted as forward (the facing direction, or the head for bench). */
  forward: 1 | -1;
  metresPerFrameHeight: number | null;
};

/** Bar metrics for one rep from the filtered track; null when too little of the rep was tracked. */
export function measureRepBar(track: readonly SmoothedBarPoint[], rep: Rep, ctx: RepBarContext): RepBarMetrics | null {
  const all = usable(track, ctx.aspectRatio);
  const inRep = all.t.map((t, i) => i).filter(i => all.t[i]! >= rep.startT && all.t[i]! <= rep.endT);
  if (inRep.length < 3) return null;
  const ys = inRep.map(i => all.y[i]!); const xs = inRep.map(i => all.x[i]!);
  const top = Math.min(...ys); const travel = Math.max(...ys) - top;
  if (!(travel > 0)) return null;
  const xAt = (t: number) => valueAt(all.t, all.x, t);
  const xRef = xAt(rep.startT);
  const drift = Math.max(...xs.map(x => Math.abs(x - xRef)));
  const cm = (v: number | null) => (v !== null && ctx.metresPerFrameHeight !== null ? v * ctx.metresPerFrameHeight * 100 : null);
  let turnOffset: number | null = null; let maxOffset: number | null = null;
  if (ctx.midfootX && ctx.stature) {
    const mid = ctx.midfootX(rep.turnT);
    if (mid !== null) turnOffset = (ctx.forward * (xAt(rep.turnT) - mid)) / ctx.stature;
    for (const i of inRep) {
      const m = ctx.midfootX(all.t[i]!);
      if (m === null) continue;
      const offset = (ctx.forward * (all.x[i]! - m)) / ctx.stature;
      if (maxOffset === null || Math.abs(offset) > Math.abs(maxOffset)) maxOffset = offset;
    }
  }
  const pathOf = (span: TimeSpan) => inRep.filter(i => all.t[i]! >= span.startT && all.t[i]! <= span.endT)
    .map(i => ({ x: all.x[i]!, y: all.y[i]! }));
  const down = pathOf({ startT: rep.startT, endT: rep.turnT });
  const up = pathOf({ startT: rep.turnT, endT: rep.endT });
  const widths = LOOP_SAMPLE_SHARES.map(share => {
    const level = top + share * travel;
    const a = crossing(down, level); const b = crossing(up, level);
    return a !== null && b !== null ? Math.abs(a - b) : null;
  }).filter((w): w is number => w !== null);
  const concentric = rep.phases.concentric;
  const shift = ctx.forward * (xAt(concentric.endT) - xAt(concentric.startT));
  return {
    source: ctx.source,
    verticalTravel: travel,
    plumbDriftShareOfTravel: drift / travel,
    plumbDriftShareOfHeight: ctx.stature ? drift / ctx.stature : null,
    plumbDriftCm: cm(drift),
    midfootOffsetTurnShareOfHeight: turnOffset,
    midfootOffsetMaxShareOfHeight: maxOffset,
    midfootOffsetMaxCm: maxOffset !== null && ctx.stature ? cm(maxOffset * ctx.stature) : null,
    loopWidthShareOfTravel: widths.length ? widths.reduce((s, w) => s + w, 0) / widths.length / travel : null,
    concentricShiftShareOfTravel: shift / travel,
  };
}

/**
 * Slowdown in the middle of the lift up: the deepest dip in upward speed that is followed by speeding
 * up again, as a share of the speed before it. 0 when the bar speeds up then slows only to lock out.
 */
export function stickingSlowdown(upwardSpeeds: readonly number[]): number {
  let worst = 0;
  for (let j = 1; j < upwardSpeeds.length - 1; j += 1) {
    const before = Math.max(...upwardSpeeds.slice(0, j + 1));
    const after = Math.max(...upwardSpeeds.slice(j + 1));
    if (!(before > 0)) continue;
    worst = Math.max(worst, (Math.min(before, after) - upwardSpeeds[j]!) / before);
  }
  return clamp(worst, 0, 1);
}

/**
 * Concentric speed for one rep in metres per second. Withheld, with the reason, whenever there is no
 * confirmed plate or the bar was not tracked through the lift up: never an uncalibrated guess.
 */
export function measureRepVelocity(
  track: readonly SmoothedBarPoint[], rep: Rep, aspectRatio: number, metresPerFh: number | null,
): RepVelocity {
  const withheld = (reason: 'not_calibrated' | 'bar_not_seen'): RepVelocity =>
    ({ status: 'withheld', meanConcentricMps: null, peakConcentricMps: null, stickingSlowdown: null, lossVsBestPct: null, reason });
  if (metresPerFh === null) return withheld('not_calibrated');
  const all = usable(track, aspectRatio);
  const span = rep.phases.concentric;
  const inside = all.t.map((t, i) => i).filter(i => all.t[i]! >= span.startT && all.t[i]! <= span.endT);
  const duration = span.endT - span.startT;
  if (inside.length < 3 || !(duration > 0)) return withheld('bar_not_seen');
  const rise = valueAt(all.t, all.y, span.startT) - valueAt(all.t, all.y, span.endT);
  const upward = inside.map(i => -all.vy[i]!);
  return {
    status: 'measured',
    meanConcentricMps: (rise / duration) * metresPerFh,
    peakConcentricMps: Math.max(...upward) * metresPerFh,
    stickingSlowdown: stickingSlowdown(upward),
    lossVsBestPct: 0,
    reason: null,
  };
}
