import { expect, test } from '@jest/globals';
import { compareWays, readReach, type ExerciseKind, type LiftSetInput, type PoseFrame } from '../../../src/pose';
import { generateClip, MOVEMENTS } from '../../../src/pose/fixtures';

// Two descents to a chosen angle, a pause, then a return. With no heel or toe points the
// only sign of the foot rolling forward is the ankle lifting past 20 degrees of shin lean.
function squat({ bend = 30, rises = 0, pan = 0, scale = 1 } = {}): LiftSetInput {
  const frames: PoseFrame[] = [];
  for (let i = 0; i <= 300; i++) {
    const t = i / 30; const phase = t % 5;
    const d = Math.max(0, Math.min(1, (phase - 0.3) / 2, (4.5 - phase) / 1.6));
    const radians = Math.PI / 180;
    const shin = bend * d;
    const thigh = 3 * shin;
    const lift = t < 5 * rises ? Math.max(0, shin - 20) * 0.002 : 0;
    const point = (x: number, y: number) => ({ x: 0.5 + x * scale / 0.8, y: 0.5 + scale * (y - lift) + pan * t, confidence: 1 });
    const x = 0.2 * Math.sin(shin * radians); const y = 0.3 - 0.2 * Math.cos(shin * radians);
    const hx = x - 0.2 * Math.sin(thigh * radians); const hy = y - 0.2 * Math.cos(thigh * radians);
    frames.push({ t, aspectRatio: 0.8, joints: {
      rightAnkle: point(0, 0.3), rightKnee: point(x, y), rightHip: point(hx, hy),
      rightShoulder: point(hx + x, hy - 0.2 * Math.cos(shin * radians)),
    } });
  }
  return { exercise: 'squat', frames };
}

test('a high stop, camera pan or a single raised heel in a set never establishes a limit', () => {
  for (const clip of [squat({ bend: 17 }), squat({ pan: -0.007 }), squat({ rises: 1 })]) {
    const { have } = readReach(clip);
    expect(have.ankle?.atLeast).toBeGreaterThan(12);
    expect(have.ankle?.stoppedAt).toBeUndefined();
  }
});

test('repeated rise on descent bounds the ankle and excludes deeper, lifted frames for both joints', () => {
  const clip = squat({ rises: 2 });
  const result = readReach(clip);
  expect(result).toEqual(readReach(clip));
  const { ankle, hip } = result.have;
  expect(Math.abs(ankle!.stoppedAt! - 20)).toBeLessThan(3);
  expect(ankle!.atLeast).toBeLessThanOrEqual(22);
  expect(hip!.atLeast).toBeLessThan(90);
  expect(ankle!.error).toBeGreaterThan(0);
  expect(hip!.error).toBeGreaterThan(0);
  expect(hip!.stoppedAt).toBeUndefined();
});

test('the deepest flat bend survives a pause, a mirror image and a few joint swaps', () => {
  const clip = squat();
  const frames = clip.frames.map((f, i) => {
    const joints = Object.fromEntries(Object.entries(f.joints).map(([key, p]) =>
      [i > 72 && i < 76 ? key.replace('right', 'left') : key, { ...p, x: 1 - p.x }]));
    return { ...f, joints };
  });
  const result = readReach({ ...clip, frames });
  expect(Math.abs(result.have.ankle!.atLeast! - 30)).toBeLessThan(3);
  expect(Math.abs(result.have.hip!.atLeast! - 120)).toBeLessThan(5);
  expect(result.slowest).toBeNull();
});

test('compare depth in leg lengths across framing changes, only for the same lift', () => {
  const high = squat({ bend: 23 });
  expect(compareWays(high, squat({ scale: 0.8 })).verdict).toBe('ankles or balance');
  expect(compareWays(high, squat({ bend: 23, scale: 0.8 })).verdict).toBe('no difference');
  expect(compareWays(high, { ...high, exercise: 'rdl' }).verdict).toBe('cannot tell');
});

test('cut-off descents, the wrong camera view and hidden joints have reasons', () => {
  const clip = squat();
  expect(readReach({ ...clip, frames: clip.frames.slice(0, 65) }).abstained).toBe('no_reps');
  expect(readReach({ ...clip, protocol: { view: 'front' } }).abstained).toBe('camera_angle');
  expect(readReach({ ...clip, frames: clip.frames.map(f => ({ ...f, joints: {} })) }).abstained).toBeTruthy();
});

test('the hinge measures thigh against trunk and does not suggest an ankle limit', () => {
  const result = readReach({ exercise: 'rdl', ...generateClip(MOVEMENTS.hinge, { reps: 2 }) });
  expect(Math.abs(result.have.hip!.atLeast! - 95)).toBeLessThan(5);
  expect(result.have.ankle).toBeUndefined();
});

const lifts: [ExerciseKind, keyof typeof MOVEMENTS][] = [
  ['squat', 'squat'], ['hack_squat', 'hackSquat'], ['rdl', 'hinge'], ['deadlift', 'deadlift'],
  ['bench_press', 'bench'], ['overhead_press', 'overheadPress'],
];

test.each(lifts)('%s locates a recovered dip in upward travel without a plate', (exercise, movement) => {
  const { frames, truth } = generateClip(MOVEMENTS[movement], { fps: 30, reps: 2, timing: { concentricS: 1.6 } });
  const fromFloor = MOVEMENTS[movement].start === 'bottom';
  const track = (dip: number) => frames.map(({ t }) => {
    const rep = truth.reps.find(r => t >= r.startT && t <= r.endT);
    let up = fromFloor ? 0 : 1;
    if (rep) {
      const start = fromFloor ? rep.startT : rep.endT - rep.concentricS;
      const x = (t - start) / rep.concentricS;
      up = x < 0 ? Math.max(0, 1 - (t - rep.startT) / rep.eccentricS)
        : x <= 1 ? x + dip * Math.sin(2 * Math.PI * x) / (2 * Math.PI)
          : Math.min(1, (rep.endT - t) / rep.eccentricS);
    }
    return { t, y: 0.75 - 0.35 * up, x: 0.45, confidence: 1 };
  });
  expect(readReach({ exercise, frames, bar: track(0) }).slowest).toBeNull();
  const dip = readReach({ exercise, frames, bar: track(0.3) }).slowest!;
  expect(Math.abs(dip.at - 0.5)).toBeLessThan(0.08);
  expect(Math.abs(dip.slowdown - 0.6 / 1.3)).toBeLessThan(0.1);
  expect(dip.reps).toBe(2);
});

test('a missing bar can fall back to the wrist, even when the lift starts at the bottom', () => {
  const { frames, truth } = generateClip(MOVEMENTS.overheadPress, { fps: 30, reps: 2, timing: { concentricS: 2 } });
  const dip = frames.map(f => {
    const rep = truth.reps.find(r => f.t >= r.startT && f.t <= r.turnT);
    if (!rep) return f;
    const x = (f.t - rep.startT) / rep.concentricS;
    const lift = Math.sin(2 * Math.PI * x) * 0.016;
    const wrist = f.joints.rightWrist!;
    return { ...f, joints: { ...f.joints, rightWrist: { ...wrist, y: wrist.y - lift } } };
  });
  const result = readReach({ exercise: 'overhead_press', frames: dip, bar: frames.map(({ t }) => ({ t, x: 0, y: 0, confidence: 0 })) });
  expect(result.have).toEqual({});
  expect(Math.abs(result.slowest!.at - 0.5)).toBeLessThan(0.08);
});

test('a low camera and knees moving out of the side plane do not establish an ankle stop', () => {
  const clip = squat();
  // Project the visible leg from a phone at floor level, tilted up. The plate hides the other leg.
  const tilt = Math.PI / 9;
  const frames = clip.frames.map(f => {
    const out = 0.8 - f.joints.rightKnee!.y;
    const joints = Object.fromEntries(Object.entries(f.joints).map(([name, p]) => {
      const z = name === 'rightKnee' ? 1.2 - out / 3 : 1.2;
      const y = 0.84 - p.y;
      const distance = z * Math.cos(tilt) + y * Math.sin(tilt);
      return [name, { x: 0.5 + (p.x - 0.5) / distance, y: 0.5 - (y * Math.cos(tilt) - z * Math.sin(tilt)) / distance, confidence: 1 }];
    }));
    return { ...f, joints };
  });
  const result = readReach({ ...clip, frames });
  expect(result.have.ankle?.atLeast).toBeDefined();
  expect(result.have.ankle?.stoppedAt).toBeUndefined();
});
