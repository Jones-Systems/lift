// Synthetic pose fixtures and the fixture provider. Every landmark and bar position comes from the
// stick-figure model below, driven by joint angles. Nothing here is derived from photos or footage of
// any person.
//
// Model: segment lengths are invented, rounded shares of standing height (H). Standing, the head top is
// at 0, the nose 0.06 H below it, the shoulder line ('neck') 0.18 H, the hips 0.18 + torso, the knees
// below by the thigh, the ankles below by the shin. Side views face image right, so the right side is
// nearest the camera and the far side is partly hidden (lower confidence). Heel and toe sit 0.03 H
// below the ankle, 0.03 H behind and 0.11 H ahead of it, so mid-foot is 0.04 H ahead of the ankle.
//
// Standing lifts use three angles (degrees from vertical, positive towards the facing direction):
// shin s (knee forward of ankle), thigh φ (hips behind the knee; 90 is level) and torso τ (shoulders
// forward of hips). Knee bend is φ + s and hip bend is φ + τ. Squats keep the bar over mid-foot by
// solving the shin angle; hinges hang straight arms to a bar over mid-foot; presses move the hands
// along a set path with a two-link arm.
import type {
  BarTrackPoint, ClipRef, FixtureClipId, FixtureStillId, Joint, Landmark, PlateCalibration, PoseCapabilities, PoseFrame,
  PoseProvider, RepStart, StillSource, VideoPose,
} from './types';
import { PoseUnavailableError } from './types';

export type FigureModel = {
  noseFromTop: number; neckFromTop: number; halfShoulder: number; torso: number; halfHip: number;
  thigh: number; shin: number; upperArm: number; forearm: number;
};

/** The sample person: legs a little long for the torso, so one suggestion fires. Ankles at 0.96 H. */
export const SAMPLE_FIGURE: Readonly<FigureModel> = Object.freeze({
  noseFromTop: 0.06, neckFromTop: 0.18, halfShoulder: 0.115, torso: 0.28, halfHip: 0.085,
  thigh: 0.255, shin: 0.245, upperArm: 0.17, forearm: 0.145,
});

/** A lifter with long thighs relative to shins and torso (same standing height). */
export const LONG_THIGH_FIGURE: Readonly<FigureModel> = Object.freeze({ ...SAMPLE_FIGURE, torso: 0.26, thigh: 0.28, shin: 0.22 });

/** Hand-computed ratios for SAMPLE_FIGURE (hand allowance 0.08 H each side, as in thresholds.ts). */
export const SAMPLE_EXPECTED = Object.freeze({
  torsoToLeg: 0.28 / (0.255 + 0.245), // 0.56
  armSpanToHeight: 2 * (0.115 + 0.17 + 0.145) + 2 * 0.08, // 1.02
  upperArmToForearm: 0.17 / 0.145, // 1.1724
  shoulderToHip: 0.23 / 0.17, // 1.3529
});

/** The synthetic person's standing height, used only to state what a confirmed plate would scale to. */
export const FIGURE_HEIGHT_M = 1.75;

/** Deterministic pseudo-random numbers (mulberry32), so fixtures never change between runs. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Pt = { x: number; y: number }; // frame-height units (or shares of H inside the body model)
type Noise = { jitter: number; confidence: (joint: Joint, random: () => number) => number; seed: number };

const NEAR_CONFIDENCE = (joint: Joint, random: () => number) => 0.86 + 0.1 * random() - (joint === 'nose' ? 0.02 : 0);
const cleanNoise = (seed: number, farSide?: 'left' | 'right'): Noise => ({
  jitter: 0.001, seed,
  confidence: (joint, random) => (farSide && joint.startsWith(farSide) ? 0.3 + 0.12 * random() : NEAR_CONFIDENCE(joint, random)),
});
const noisyNoise = (seed: number): Noise => ({ jitter: 0.02, seed, confidence: (_joint, random) => 0.15 + 0.45 * random() });

function toFrame(points: Partial<Record<Joint, Pt>>, aspectRatio: number, t: number, noise: Noise, random: () => number): PoseFrame {
  const joints: Partial<Record<Joint, Landmark>> = {};
  for (const [joint, p] of Object.entries(points) as [Joint, Pt][]) {
    const jx = (random() - 0.5) * 2 * noise.jitter; const jy = (random() - 0.5) * 2 * noise.jitter;
    joints[joint] = {
      x: round((p.x + jx) / aspectRatio), y: round(p.y + jy),
      confidence: round(Math.max(0, Math.min(1, noise.confidence(joint, random)))),
    };
  }
  return { t: round(t), aspectRatio, joints };
}
const round = (v: number) => Math.round(v * 10000) / 10000;

/** Front still in a T shape: arms straight out at shoulder height. */
export function frontStill(model: FigureModel = SAMPLE_FIGURE, options: { noisy?: boolean; seed?: number } = {}): PoseFrame {
  const aspect = 3 / 4; const H = 0.8; const top = 0.08; const cx = 0.5 * aspect;
  const y = (share: number) => top + share * H;
  const shoulderY = y(model.neckFromTop); const hipY = y(model.neckFromTop + model.torso);
  const kneeY = hipY + model.thigh * H; const ankleY = kneeY + model.shin * H;
  // The subject's left appears on the image right when facing the camera.
  const side = (sign: 1 | -1) => ({
    shoulder: { x: cx + sign * model.halfShoulder * H, y: shoulderY },
    elbow: { x: cx + sign * (model.halfShoulder + model.upperArm) * H, y: shoulderY },
    wrist: { x: cx + sign * (model.halfShoulder + model.upperArm + model.forearm) * H, y: shoulderY },
    hip: { x: cx + sign * model.halfHip * H, y: hipY },
    knee: { x: cx + sign * model.halfHip * H, y: kneeY },
    ankle: { x: cx + sign * model.halfHip * H, y: ankleY },
  });
  const l = side(1); const r = side(-1);
  const points: Partial<Record<Joint, Pt>> = {
    nose: { x: cx, y: y(model.noseFromTop) }, neck: { x: cx, y: shoulderY }, root: { x: cx, y: hipY },
    leftShoulder: l.shoulder, rightShoulder: r.shoulder, leftElbow: l.elbow, rightElbow: r.elbow,
    leftWrist: l.wrist, rightWrist: r.wrist, leftHip: l.hip, rightHip: r.hip,
    leftKnee: l.knee, rightKnee: r.knee, leftAnkle: l.ankle, rightAnkle: r.ankle,
  };
  const seed = options.seed ?? (options.noisy ? 11 : 1);
  const noise = options.noisy ? noisyNoise(seed) : { ...cleanNoise(seed), jitter: 0 };
  return toFrame(points, aspect, 0, noise, seededRandom(seed));
}

type Angles = { s: number; phi: number; tau: number };
const rad = (deg: number) => (deg * Math.PI) / 180;
const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
const scale = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });

/** Leg and torso points for one pose, ankle at the origin, in shares of H. */
function chain(model: FigureModel, a: Angles) {
  const ankle = { x: 0, y: 0 };
  const knee = { x: model.shin * Math.sin(rad(a.s)), y: -model.shin * Math.cos(rad(a.s)) };
  const hip = { x: knee.x - model.thigh * Math.sin(rad(a.phi)), y: knee.y - model.thigh * Math.cos(rad(a.phi)) };
  const shoulder = { x: hip.x + model.torso * Math.sin(rad(a.tau)), y: hip.y - model.torso * Math.cos(rad(a.tau)) };
  const head = model.neckFromTop - model.noseFromTop;
  const nose = { x: shoulder.x + head * Math.sin(rad(a.tau)) + 0.03, y: shoulder.y - head * Math.cos(rad(a.tau)) };
  return { ankle, knee, hip, shoulder, nose };
}

/** Elbow for a two-link arm from shoulder towards a hand target (the hand stops at full reach). Elbow hangs low. */
function arm(shoulder: Pt, target: Pt, upper: number, fore: number): { elbow: Pt; wrist: Pt } {
  const dx = target.x - shoulder.x; const dy = target.y - shoulder.y;
  const raw = Math.hypot(dx, dy) || 1e-9;
  const d = Math.max(Math.abs(upper - fore) + 1e-6, Math.min(upper + fore, raw));
  const u = { x: dx / raw, y: dy / raw };
  const wrist = add(shoulder, scale(u, d));
  const cos = Math.max(-1, Math.min(1, (upper * upper + d * d - fore * fore) / (2 * upper * d)));
  const alpha = Math.acos(cos);
  const rotate = (angle: number) => ({ x: u.x * Math.cos(angle) - u.y * Math.sin(angle), y: u.x * Math.sin(angle) + u.y * Math.cos(angle) });
  const a = add(shoulder, scale(rotate(alpha), upper)); const b = add(shoulder, scale(rotate(-alpha), upper));
  return { elbow: a.y >= b.y ? a : b, wrist };
}

const MIDFOOT = 0.04;
const FOOT = { heel: { x: -0.03, y: 0.03 }, toe: { x: 0.11, y: 0.03 } };

type Body = { nose: Pt; shoulder: Pt; elbow: Pt; wrist: Pt; hip: Pt; knee: Pt; ankle: Pt; heel?: Pt; toe?: Pt };

/** Near-side and far-side joint points from one body pose. */
function jointsOf(body: Body): Partial<Record<Joint, Pt>> {
  const far = (p: Pt) => ({ x: p.x - 0.01, y: p.y });
  const out: Partial<Record<Joint, Pt>> = {
    nose: body.nose, neck: body.shoulder, root: body.hip,
    rightShoulder: body.shoulder, rightElbow: body.elbow, rightWrist: body.wrist, rightHip: body.hip, rightKnee: body.knee, rightAnkle: body.ankle,
    leftShoulder: far(body.shoulder), leftElbow: far(body.elbow), leftWrist: far(body.wrist), leftHip: far(body.hip),
    leftKnee: far(body.knee), leftAnkle: far(body.ankle),
  };
  if (body.heel && body.toe) {
    out.rightHeel = body.heel; out.rightToe = body.toe; out.leftHeel = far(body.heel); out.leftToe = far(body.toe);
  }
  return out;
}

/** Side still, standing, arms relaxed. */
export function sideStill(model: FigureModel = SAMPLE_FIGURE, options: { noisy?: boolean; seed?: number } = {}): PoseFrame {
  const aspect = 3 / 4; const H = 0.8; const top = 0.08;
  const ankle = { x: 0.48 * aspect, y: top + (model.neckFromTop + model.torso + model.thigh + model.shin) * H };
  const c = chain(model, { s: 0, phi: 0, tau: 0 });
  const elbow = add(c.shoulder, { x: 0, y: model.upperArm }); const wrist = add(elbow, { x: 0, y: model.forearm });
  const body = jointsOf({ ...c, elbow, wrist });
  const points = Object.fromEntries(Object.entries(body).map(([j, p]) => [j, add(ankle, scale(p!, H))])) as Partial<Record<Joint, Pt>>;
  const seed = options.seed ?? (options.noisy ? 12 : 2);
  const noise = options.noisy ? noisyNoise(seed) : { ...cleanNoise(seed, 'left'), jitter: 0 };
  return toFrame(points, aspect, 0, noise, seededRandom(seed));
}

// Movements --------------------------------------------------------------------------------------

export type PoseContext = { leg: 'down' | 'up' | 'hold'; u: number; rep: number; model: FigureModel };
export type PoseAt = { body: Body; bar: Pt | null };

/**
 * A movement: where it starts, how it is laid out in the frame, and the body (shares of H from the
 * anchor, x towards the facing direction, y down) at depth d — 0 at the top, 1 at the bottom.
 */
export type Movement = {
  start: RepStart; layout: 'standing' | 'lying'; at: (d: number, ctx: PoseContext) => PoseAt;
  /** Horizontal placement of the anchor, as a share of the frame width (default 0.4 standing, 0.62 lying). */
  anchorX?: number;
};

type PerRep<T> = T | ((rep: number) => T);
const perRep = <T,>(value: PerRep<T>, rep: number): T => (typeof value === 'function' ? (value as (rep: number) => T)(rep) : value);

const BAR_BEHIND_SHOULDER = 0.01;

/**
 * Barbell squat kept balanced: the bar (just behind the shoulders) stays over mid-foot plus any drift,
 * by solving the shin angle. thighAboveLevel is the bottom thigh angle against level (negative below).
 */
export function squatMovement(options: {
  thighAboveLevel: PerRep<number>; bottomLean: number; standingLean?: number;
  hipsFirstExtra?: number; hipsFirstReps?: number[]; heelRise?: number; barDrift?: number;
  /** Thigh angle from vertical at the top; above about 10 the lifter never stands all the way up. */
  topThigh?: number;
}): Movement {
  const standing = options.standingLean ?? 5;
  return {
    start: 'top', layout: 'standing',
    at: (d, { leg, u, rep, model }) => {
      const topPhi = options.topThigh ?? 0;
      const phi = topPhi + (90 - perRep(options.thighAboveLevel, rep) - topPhi) * d;
      const hipsFirst = leg === 'up' && options.hipsFirstExtra && (!options.hipsFirstReps || options.hipsFirstReps.includes(rep))
        ? options.hipsFirstExtra * Math.sin(Math.PI * u) : 0;
      const tau = standing + (options.bottomLean - standing) * d + hipsFirst;
      const target = MIDFOOT + BAR_BEHIND_SHOULDER + (options.barDrift ?? 0) * d;
      const sinS = (target + model.thigh * Math.sin(rad(phi)) - model.torso * Math.sin(rad(tau))) / model.shin;
      const s = (Math.asin(Math.max(-1, Math.min(1, sinS))) * 180) / Math.PI;
      const c = chain(model, { s, phi, tau });
      const bar = add(c.shoulder, { x: -BAR_BEHIND_SHOULDER, y: 0.005 });
      const hands = arm(c.shoulder, add(bar, { x: -0.02, y: 0.03 }), model.upperArm, model.forearm);
      const rise = (options.heelRise ?? 0) * d;
      const lift = { x: 0, y: -0.6 * rise };
      const body: Body = {
        nose: add(c.nose, lift), shoulder: add(c.shoulder, lift), elbow: add(hands.elbow, lift), wrist: add(hands.wrist, lift),
        hip: add(c.hip, lift), knee: add(c.knee, lift), ankle: add(c.ankle, lift),
        heel: add(FOOT.heel, { x: 0, y: -rise }), toe: FOOT.toe,
      };
      return { body, bar: add(bar, lift) };
    },
  };
}

/** Machine hack squat: torso reclined on the pad, shins steady, no free bar. */
export function hackSquatMovement(options: { thighAboveLevel: PerRep<number>; bottomShin?: number; recline?: number }): Movement {
  const recline = options.recline ?? -20; const shinTop = 5; const shinBottom = options.bottomShin ?? 14;
  return {
    start: 'top', layout: 'standing', anchorX: 0.62,
    at: (d, { rep, model }) => {
      const c = chain(model, { s: shinTop + (shinBottom - shinTop) * d, phi: (90 - perRep(options.thighAboveLevel, rep)) * d, tau: recline });
      const hands = arm(c.shoulder, add(c.shoulder, { x: 0.03, y: 0.04 }), model.upperArm, model.forearm);
      return { body: { ...c, ...hands, heel: FOOT.heel, toe: FOOT.toe }, bar: null };
    },
  };
}

/**
 * Hinge (Romanian deadlift from the top, or deadlift from the floor): straight arms hang to a bar over
 * mid-foot, plus any drift (shares of H, growing towards the bottom).
 */
export function hingeMovement(options: { bottom: Angles; start?: RepStart; barDrift?: number; hipsFirstExtra?: number }): Movement {
  return {
    start: options.start ?? 'top', layout: 'standing',
    at: (d, { leg, u, model }) => {
      const hipsFirst = leg === 'up' && options.hipsFirstExtra ? options.hipsFirstExtra * Math.sin(Math.PI * u) : 0;
      const c = chain(model, { s: options.bottom.s * d, phi: options.bottom.phi * d, tau: options.bottom.tau * d + hipsFirst });
      const length = model.upperArm + model.forearm;
      const barX = MIDFOOT + (options.barDrift ?? 0) * d;
      const dx = barX - c.shoulder.x;
      const wrist = Math.abs(dx) < length ? { x: barX, y: c.shoulder.y + Math.sqrt(length * length - dx * dx) }
        : arm(c.shoulder, { x: barX, y: c.shoulder.y + length }, model.upperArm, model.forearm).wrist;
      const elbow = add(c.shoulder, scale({ x: wrist.x - c.shoulder.x, y: wrist.y - c.shoulder.y }, model.upperArm / length));
      return { body: { ...c, elbow, wrist, heel: FOOT.heel, toe: FOOT.toe }, bar: wrist };
    },
  };
}

/** Projected upper-arm length in a side view of a bench press (elbows out to the sides). */
const BENCH_FLARE = 0.6;

/**
 * Bench press, side view, lying with the head towards image right; anchor is the near shoulder.
 * The bar is lowered in a straight line and pressed back on the chosen path; lockoutShift moves the
 * lockout towards the head (+) or feet (−); stopShort stops the bar above the chest.
 */
export function benchMovement(options: { lockoutShift?: number; stopShort?: number; curve?: 'j' | 'straight' } = {}): Movement {
  return {
    start: 'top', layout: 'lying',
    at: (d, { leg, u, model }) => {
      const upper = model.upperArm * BENCH_FLARE; const reach = upper + model.forearm;
      const lockX = options.lockoutShift ?? 0;
      const lock = { x: lockX, y: -Math.sqrt(reach * reach - lockX * lockX) };
      const touch = { x: -0.06, y: -0.06 - (options.stopShort ?? 0) };
      const y = lock.y + (touch.y - lock.y) * d;
      const q = leg === 'up' ? u : 1 - d;
      const x = leg === 'up' && options.curve !== 'straight'
        ? touch.x + (lock.x - touch.x) * Math.sin((Math.PI * q) / 2)
        : lock.x + (touch.x - lock.x) * d;
      const shoulder = { x: 0, y: 0 };
      const hands = arm(shoulder, { x, y }, upper, model.forearm);
      const hip = { x: -model.torso, y: 0.01 };
      const knee = add(hip, { x: -0.24, y: -0.04 });
      const ankle = add(knee, { x: 0.03, y: 0.25 });
      return { body: { nose: { x: 0.07, y: -0.03 }, shoulder, ...hands, hip, knee, ankle }, bar: hands.wrist };
    },
  };
}

/**
 * Standing overhead press from the front rack (bottom) to lockout (top). lockoutForward finishes the
 * bar ahead of mid-foot; stopShort starts and returns the bar higher than the rack.
 */
export function overheadPressMovement(options: { lockoutForward?: number; stopShort?: number } = {}): Movement {
  return {
    start: 'bottom', layout: 'standing',
    at: (d, { leg, u, model }) => {
      const c = chain(model, { s: 0, phi: 0, tau: 2 });
      const reach = model.upperArm + model.forearm;
      const lockX = MIDFOOT + (options.lockoutForward ?? 0);
      const dx = lockX - c.shoulder.x;
      const lock = { x: lockX, y: c.shoulder.y - Math.sqrt(reach * reach - dx * dx) };
      const rack = { x: c.shoulder.x + 0.05, y: c.shoulder.y - 0.03 - (options.stopShort ?? 0) };
      const y = lock.y + (rack.y - lock.y) * d;
      const x = leg === 'up' ? rack.x + (lock.x - rack.x) * Math.sin((Math.PI * u) / 2) : lock.x + (rack.x - lock.x) * d;
      const hands = arm(c.shoulder, { x, y }, model.upperArm, model.forearm);
      return { body: { ...c, ...hands, heel: FOOT.heel, toe: FOOT.toe }, bar: hands.wrist };
    },
  };
}

export const MOVEMENTS = Object.freeze({
  /** Thighs 10 degrees below level at the bottom, torso leaning 40, chest and hips rising together. */
  squat: squatMovement({ thighAboveLevel: -10, bottomLean: 40 }),
  /** Stops with the thighs 30 degrees above level. */
  shallowSquat: squatMovement({ thighAboveLevel: 30, bottomLean: 24 }),
  /** Same way down as the squat; on the way up the torso tips further forward before the chest rises. */
  hipsFirstSquat: squatMovement({ thighAboveLevel: -10, bottomLean: 40, hipsFirstExtra: 40 }),
  /** Romanian-deadlift-style hinge: knee bend 25, hip bend 95 at the bottom. */
  hinge: hingeMovement({ bottom: { s: 10, phi: 15, tau: 80 } }),
  /** A hinge that bends the knees a lot: knee bend 75, hip bend 95. */
  kneeHeavyHinge: hingeMovement({ bottom: { s: 30, phi: 45, tau: 50 } }),
  /** Deadlift from the floor: starts at the bottom. */
  deadlift: hingeMovement({ bottom: { s: 20, phi: 60, tau: 60 }, start: 'bottom' }),
  /** Hack squat to 10 degrees below level. */
  hackSquat: hackSquatMovement({ thighAboveLevel: -10 }),
  bench: benchMovement(),
  overheadPress: overheadPressMovement(),
});

export type RepTiming = { eccentricS: number; pauseS: number; concentricS: number; restS: number };
export const DEFAULT_TIMING: Readonly<RepTiming> = Object.freeze({ eccentricS: 2.2, pauseS: 0.2, concentricS: 1.2, restS: 0.4 });

export type BarOptions = {
  /** Times (s) at which the tracker reports a wild jump. */
  outliers?: number[];
  /** Time windows in which the tracker loses the bar (confidence 0.1). */
  occlusions?: [number, number][];
};

export type ClipOptions = {
  fps?: number; reps?: number; noisy?: boolean; seed?: number; model?: FigureModel;
  timing?: Partial<RepTiming> | ((rep: number) => Partial<RepTiming>);
  /** Bar tracker points; on by default for movements with a bar. */
  bar?: boolean | BarOptions;
  /** Film from the other side: the lifter faces image left. */
  mirror?: boolean;
  /** Include heel and toe landmarks (default true). */
  feet?: boolean;
};

export type RepTruth = { startT: number; turnT: number; endT: number; eccentricS: number; pauseS: number; concentricS: number; barTravel: number | null };
export type ClipTruth = { reps: RepTruth[]; metresPerFrameHeight: number; aspectRatio: number };
export type GeneratedClip = VideoPose & { truth: ClipTruth };

/** Progress through a phase with a short speed-up and slow-down (trapezoidal speed profile). */
function progress(x: number): number {
  const a = 0.12; const v = 1 / (1 - a); const c = Math.max(0, Math.min(1, x));
  if (c < a) return (v * c * c) / (2 * a);
  if (c <= 1 - a) return v * (a / 2 + (c - a));
  return 1 - (v * (1 - c) * (1 - c)) / (2 * a);
}

type Piece = { t0: number; t1: number; d0: number; d1: number; leg: PoseContext['leg']; rep: number };

/**
 * Depth for a share of the vertical travel of the bar (or hips when there is no bar), so the load
 * itself follows the speed profile, as a bar tracker would see it. Built once per rep from a grid.
 */
function depthForTravel(movement: Movement, rep: number, model: FigureModel): (share: number) => number {
  const steps = 200;
  const ys = Array.from({ length: steps + 1 }, (_, i) => {
    const pose = movement.at(i / steps, { leg: 'hold', u: 0, rep, model });
    return (pose.bar ?? pose.body.hip).y;
  });
  const span = ys[steps]! - ys[0]!;
  let reach = 0;
  const shares = ys.map(y => (reach = Math.max(reach, span !== 0 ? (y - ys[0]!) / span : 0)));
  return share => {
    const target = Math.max(0, Math.min(1, share));
    const i = shares.findIndex(v => v >= target);
    if (i <= 0) return 0;
    const a = shares[i - 1]!; const b = shares[i]!;
    return (i - 1 + (b > a ? (target - a) / (b - a) : 0)) / steps;
  };
}

/**
 * A side-view clip: 0.6 s at the starting position, then reps (lower, pause, lift, rest, in the order
 * the lift starts), then 0.6 s more. Returns the truth (exact rep times and bar travel) for tests.
 */
export function generateClip(movement: Movement, options: ClipOptions = {}): GeneratedClip {
  const fps = Math.max(1, Math.min(60, Math.round(options.fps ?? 15)));
  const reps = options.reps ?? 5; const model = options.model ?? SAMPLE_FIGURE;
  const lying = movement.layout === 'lying';
  const aspect = lying ? 16 / 9 : 9 / 16; const H = lying ? 0.9 : 0.75; const top = 0.12;
  const anchorX = (movement.anchorX ?? (lying ? 0.62 : 0.4)) * aspect;
  const anchor = lying ? { x: anchorX, y: 0.5 } : { x: anchorX, y: top + (model.neckFromTop + model.torso + model.thigh + model.shin) * H };
  const rest = movement.start === 'top' ? 0 : 1;
  const lead = 0.6;
  const pieces: Piece[] = [];
  const truth: RepTruth[] = [];
  let t = lead;
  for (let rep = 0; rep < reps; rep += 1) {
    const timing = { ...DEFAULT_TIMING, ...(typeof options.timing === 'function' ? options.timing(rep) : options.timing) };
    const startT = t;
    const firstLeg = movement.start === 'top' ? { s: timing.eccentricS, leg: 'down' as const } : { s: timing.concentricS, leg: 'up' as const };
    const secondLeg = movement.start === 'top' ? { s: timing.concentricS, leg: 'up' as const } : { s: timing.eccentricS, leg: 'down' as const };
    pieces.push({ t0: t, t1: t + firstLeg.s, d0: rest, d1: 1 - rest, leg: firstLeg.leg, rep }); t += firstLeg.s;
    const turnT = t;
    pieces.push({ t0: t, t1: t + timing.pauseS, d0: 1 - rest, d1: 1 - rest, leg: 'hold', rep }); t += timing.pauseS;
    pieces.push({ t0: t, t1: t + secondLeg.s, d0: 1 - rest, d1: rest, leg: secondLeg.leg, rep }); t += secondLeg.s;
    const endT = t;
    const ctx = { leg: 'hold' as const, u: 0, rep, model };
    const b0 = movement.at(0, ctx).bar; const b1 = movement.at(1, ctx).bar;
    truth.push({ startT, turnT, endT, eccentricS: timing.eccentricS, pauseS: timing.pauseS, concentricS: timing.concentricS,
      barTravel: b0 && b1 ? Math.abs(b1.y - b0.y) * H : null });
    if (rep < reps - 1) t += timing.restS;
  }
  const durationS = t + lead;
  const seed = options.seed ?? (options.noisy ? 23 : 3);
  const random = seededRandom(seed);
  const barRandom = seededRandom(seed + 1000);
  const noise = options.noisy ? noisyNoise(seed) : cleanNoise(seed, 'left');
  const barOptions: BarOptions | null = options.bar === false ? null : typeof options.bar === 'object' ? options.bar : {};
  const frames: PoseFrame[] = [];
  const bar: BarTrackPoint[] = [];
  const place = (p: Pt): Pt => {
    const x = anchor.x + p.x * H;
    return { x: options.mirror ? aspect - x : x, y: anchor.y + p.y * H };
  };
  const depthTables = Array.from({ length: reps }, (_, rep) => depthForTravel(movement, rep, model));
  for (let i = 0; i <= Math.floor(durationS * fps); i += 1) {
    const time = i / fps;
    const piece = pieces.find(p => time >= p.t0 && time < p.t1);
    const d = piece ? depthTables[piece.rep]!(piece.d0 + (piece.d1 - piece.d0) * progress((time - piece.t0) / (piece.t1 - piece.t0))) : rest;
    const u = piece ? progress((time - piece.t0) / (piece.t1 - piece.t0)) : 0;
    const pose = movement.at(d, { leg: piece?.leg ?? 'hold', u, rep: piece?.rep ?? 0, model });
    const body = options.feet === false ? { ...pose.body, heel: undefined, toe: undefined } : pose.body;
    const points = Object.fromEntries(Object.entries(jointsOf(body)).map(([j, p]) => [j, place(p!)])) as Partial<Record<Joint, Pt>>;
    frames.push(toFrame(points, aspect, time, noise, random));
    if (pose.bar && barOptions) {
      const p = place(pose.bar);
      const jx = (barRandom() - 0.5) * 0.003; const jy = (barRandom() - 0.5) * 0.003;
      const outlier = barOptions.outliers?.some(o => Math.abs(o - time) < 0.5 / fps);
      const hidden = barOptions.occlusions?.some(([a, b]) => time >= a && time <= b);
      const x = outlier ? p.x + 0.15 : p.x + jx; const y = outlier ? p.y - 0.12 : p.y + jy;
      bar.push({ t: round(time), x: round(x / aspect), y: round(y), confidence: hidden ? 0.1 : round(0.88 + 0.1 * barRandom()) });
    }
  }
  return {
    frames, durationS, ...(bar.length ? { bar } : {}),
    truth: { reps: truth, metresPerFrameHeight: FIGURE_HEIGHT_M / H, aspectRatio: aspect },
  };
}

/** What a confirmed plate of this diameter would look like in a generated clip. */
export function plateCalibrationFor(clip: GeneratedClip, plateDiameterMm = 450): PlateCalibration {
  return { calibrated: true, plateDiameterMm, plateDiameterFrameHeight: plateDiameterMm / 1000 / clip.truth.metresPerFrameHeight };
}

/** Copy of a frame with every joint confidence set to one value (for gate and range tests). */
export function withConfidence(frame: PoseFrame, confidence: number): PoseFrame {
  const joints: Partial<Record<Joint, Landmark>> = {};
  for (const [joint, l] of Object.entries(frame.joints) as [Joint, Landmark][]) joints[joint] = { ...l, confidence };
  return { ...frame, joints };
}

export const FIXTURE_STILLS: Readonly<Record<FixtureStillId, () => PoseFrame>> = Object.freeze({
  front: () => frontStill(),
  side: () => sideStill(),
  noisyFront: () => frontStill(SAMPLE_FIGURE, { noisy: true }),
  noisySide: () => sideStill(SAMPLE_FIGURE, { noisy: true }),
});

/** Lowering long enough to be clear of the shortest target, so a clean clip reads clean. */
export const CLEAR_TEMPO: Readonly<Partial<RepTiming>> = Object.freeze({ eccentricS: 2.5 });

export const FIXTURE_CLIPS: Readonly<Record<FixtureClipId, (fps?: number) => GeneratedClip>> = Object.freeze({
  squat: fps => generateClip(MOVEMENTS.squat, { fps, timing: CLEAR_TEMPO }),
  hinge: fps => generateClip(MOVEMENTS.hinge, { fps, timing: CLEAR_TEMPO }),
  shallowSquat: fps => generateClip(MOVEMENTS.shallowSquat, { fps, timing: CLEAR_TEMPO }),
  hipsFirstSquat: fps => generateClip(MOVEMENTS.hipsFirstSquat, { fps, timing: CLEAR_TEMPO }),
  noisySquat: fps => generateClip(MOVEMENTS.squat, { fps, noisy: true, timing: CLEAR_TEMPO }),
});

const FIXTURE_CAPABILITIES: PoseCapabilities = Object.freeze({
  camera: { available: false, reason: 'module_missing' },
  videoImport: { available: false, reason: 'module_missing' },
  stillPose: { available: true, reason: null },
  videoPose: { available: true, reason: null },
});

/** Bundled synthetic stills and clips only; camera and import stay unavailable. No I/O of any kind. */
export function createFixturePoseProvider(): PoseProvider {
  return {
    kind: 'fixture',
    capabilities: async () => FIXTURE_CAPABILITIES,
    stillPose: async (source: StillSource) => {
      if (source.kind !== 'fixture') throw new PoseUnavailableError('module_missing');
      return FIXTURE_STILLS[source.id]();
    },
    videoPose: async (clip: ClipRef, options: { fps: number }): Promise<VideoPose> => {
      if (clip.kind !== 'fixture') throw new PoseUnavailableError('module_missing');
      const { truth: _truth, ...pose } = FIXTURE_CLIPS[clip.id](options.fps);
      return pose;
    },
    deleteClip: async () => undefined,
  };
}
