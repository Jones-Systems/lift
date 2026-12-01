// Synthetic pose fixtures and the fixture provider. Every landmark comes from the stick-figure model
// below, driven by joint angles. Nothing here is derived from photos or footage of any person.
//
// Model: segment lengths are invented, rounded shares of standing height (H). Standing, the head top is
// at 0, the nose 0.06 H below it, the shoulder line ('neck') 0.18 H, the hips 0.18 + torso, the knees
// below by the thigh, the ankles below by the shin. Side views face image right, so the right side is
// nearest the camera and the far side is partly hidden (lower confidence).
//
// Clips are side views. Three angles (degrees from vertical, positive towards the facing direction)
// drive each frame: shin s (knee forward of ankle), thigh φ (hips behind the knee; 90 is level) and
// torso τ (shoulders forward of hips). Knee bend is φ + s and hip bend is φ + τ.
import type {
  ClipRef, FixtureClipId, FixtureStillId, Joint, Landmark, PoseCapabilities, PoseFrame, PoseProvider, StillSource, VideoPose,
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

/** Hand-computed ratios for SAMPLE_FIGURE (hand allowance 0.08 H each side, as in thresholds.ts). */
export const SAMPLE_EXPECTED = Object.freeze({
  torsoToLeg: 0.28 / (0.255 + 0.245), // 0.56
  armSpanToHeight: 2 * (0.115 + 0.17 + 0.145) + 2 * 0.08, // 1.02
  upperArmToForearm: 0.17 / 0.145, // 1.1724
  shoulderToHip: 0.23 / 0.17, // 1.3529
});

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

type Pt = { x: number; y: number }; // frame-height units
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

/** Side-view joint points for one pose of the model, facing image right, ankle fixed. */
function sidePoints(model: FigureModel, angles: Angles, H: number, ankle: Pt, arms: 'down' | 'forward'): Partial<Record<Joint, Pt>> {
  const knee = { x: ankle.x + model.shin * H * Math.sin(rad(angles.s)), y: ankle.y - model.shin * H * Math.cos(rad(angles.s)) };
  const hip = { x: knee.x - model.thigh * H * Math.sin(rad(angles.phi)), y: knee.y - model.thigh * H * Math.cos(rad(angles.phi)) };
  const shoulder = { x: hip.x + model.torso * H * Math.sin(rad(angles.tau)), y: hip.y - model.torso * H * Math.cos(rad(angles.tau)) };
  const head = (model.neckFromTop - model.noseFromTop) * H;
  const nose = { x: shoulder.x + head * Math.sin(rad(angles.tau)) + 0.03 * H, y: shoulder.y - head * Math.cos(rad(angles.tau)) };
  const arm = arms === 'down' ? { x: 0, y: 1 } : { x: 1, y: 0 };
  const elbow = { x: shoulder.x + arm.x * model.upperArm * H, y: shoulder.y + arm.y * model.upperArm * H };
  const wrist = { x: elbow.x + arm.x * model.forearm * H, y: elbow.y + arm.y * model.forearm * H };
  const far = (p: Pt) => ({ x: p.x - 0.01 * H, y: p.y });
  return {
    nose, neck: shoulder, root: hip,
    rightShoulder: shoulder, rightElbow: elbow, rightWrist: wrist, rightHip: hip, rightKnee: knee, rightAnkle: ankle,
    leftShoulder: far(shoulder), leftElbow: far(elbow), leftWrist: far(wrist), leftHip: far(hip), leftKnee: far(knee), leftAnkle: far(ankle),
  };
}

/** Side still, standing, arms relaxed. */
export function sideStill(model: FigureModel = SAMPLE_FIGURE, options: { noisy?: boolean; seed?: number } = {}): PoseFrame {
  const aspect = 3 / 4; const H = 0.8; const top = 0.08;
  const ankle = { x: 0.48 * aspect, y: top + (model.neckFromTop + model.torso + model.thigh + model.shin) * H };
  const seed = options.seed ?? (options.noisy ? 12 : 2);
  const noise = options.noisy ? noisyNoise(seed) : { ...cleanNoise(seed, 'left'), jitter: 0 };
  return toFrame(sidePoints(model, { s: 0, phi: 0, tau: 0 }, H, ankle, 'down'), aspect, 0, noise, seededRandom(seed));
}

/** Joint angles at descent progress p (0 standing, 1 bottom), and on the way up at progress u (0 bottom, 1 standing). */
export type Movement = { down: (p: number) => Angles; up: (u: number) => Angles; arms: 'down' | 'forward' };

const ease = (x: number) => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, x)))) / 2;
const scaled = (bottom: Angles) => (p: number): Angles => ({ s: bottom.s * p, phi: bottom.phi * p, tau: bottom.tau * p });
const symmetric = (bottom: Angles, arms: Movement['arms']): Movement =>
  ({ down: scaled(bottom), up: u => scaled(bottom)(1 - u), arms });

export const MOVEMENTS = Object.freeze({
  /** Thighs just below level at the bottom (φ 100), torso leaning 40, chest and hips rising together. */
  squat: symmetric({ s: 35, phi: 100, tau: 40 }, 'forward'),
  /** Stops with the thighs 30 degrees above level. */
  shallowSquat: symmetric({ s: 21, phi: 60, tau: 24 }, 'forward'),
  /** Same way down as the squat; on the way up the torso tips further forward before the chest rises. */
  hipsFirstSquat: {
    down: scaled({ s: 35, phi: 100, tau: 40 }),
    up: u => ({ s: 35 * (1 - u), phi: 100 * (1 - u), tau: 40 * (1 - u) + 30 * Math.sin(Math.PI * u) }),
    arms: 'forward',
  } satisfies Movement,
  /** Romanian-deadlift-style hinge: knee bend 25, hip bend 95 at the bottom. */
  hinge: symmetric({ s: 10, phi: 15, tau: 80 }, 'down'),
  /** A hinge that bends the knees a lot: knee bend 75, hip bend 95. */
  kneeHeavyHinge: symmetric({ s: 30, phi: 45, tau: 50 }, 'down'),
});

export type ClipOptions = { fps?: number; reps?: number; noisy?: boolean; seed?: number; model?: FigureModel };

/** A side-view clip: 0.6 s standing, then reps of 1.2 s down and 1.2 s up, then 0.6 s standing. */
export function generateClip(movement: Movement, options: ClipOptions = {}): VideoPose {
  const fps = Math.max(1, Math.min(60, Math.round(options.fps ?? 15)));
  const reps = options.reps ?? 5; const model = options.model ?? SAMPLE_FIGURE;
  const lead = 0.6; const half = 1.2; const durationS = lead * 2 + reps * half * 2;
  const aspect = 9 / 16; const H = 0.75; const top = 0.12;
  const ankle = { x: 0.4 * aspect, y: top + (model.neckFromTop + model.torso + model.thigh + model.shin) * H };
  const seed = options.seed ?? (options.noisy ? 23 : 3);
  const random = seededRandom(seed);
  const noise = options.noisy ? noisyNoise(seed) : cleanNoise(seed, 'left');
  const frames: PoseFrame[] = [];
  for (let i = 0; i <= Math.floor(durationS * fps); i += 1) {
    const t = i / fps; const inSet = t - lead;
    let angles: Angles = { s: 0, phi: 0, tau: 0 };
    if (inSet > 0 && inSet < reps * half * 2) {
      const phase = inSet % (half * 2);
      angles = phase < half ? movement.down(ease(phase / half)) : movement.up(ease((phase - half) / half));
    }
    frames.push(toFrame(sidePoints(model, angles, H, ankle, movement.arms), aspect, t, noise, random));
  }
  return { frames, durationS };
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

export const FIXTURE_CLIPS: Readonly<Record<FixtureClipId, (fps?: number) => VideoPose>> = Object.freeze({
  squat: fps => generateClip(MOVEMENTS.squat, { fps }),
  hinge: fps => generateClip(MOVEMENTS.hinge, { fps }),
  shallowSquat: fps => generateClip(MOVEMENTS.shallowSquat, { fps }),
  hipsFirstSquat: fps => generateClip(MOVEMENTS.hipsFirstSquat, { fps }),
  noisySquat: fps => generateClip(MOVEMENTS.squat, { fps, noisy: true }),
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
    videoPose: async (clip: ClipRef, options: { fps: number }) => {
      if (clip.kind !== 'fixture') throw new PoseUnavailableError('module_missing');
      return FIXTURE_CLIPS[clip.id](options.fps);
    },
    deleteClip: async () => undefined,
  };
}
