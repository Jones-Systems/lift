import { expect, test } from '@jest/globals';
import { compareWays, readReach, type ReachInput, type ReachRep, type ExerciseKind, type LiftSetInput, type PoseFrame } from '../../../src/pose';
import { generateClip, MOVEMENTS } from '../../../src/pose/fixtures';

function input(clip: LiftSetInput): ReachInput {
  return {
    exercise: clip.exercise, frames: clip.frames, protocol: { view: 'side', ...clip.protocol },
    singleSubject: true, levelCamera: true, pointError: 0.002,
    bar: clip.bar?.map(point => ({ source: 'tracked', point })),
  };
}

const read = (clip: LiftSetInput) => readReach(input(clip));

function noFoot(rep: ReachRep, reason = 'joints_not_seen') {
  for (const field of [rep.heel, rep.flatFootShin, rep.midfoot]) {
    expect(field).toEqual({ status: 'withheld', reason });
  }
}

function value(angle: ReachRep['trunkThigh'] | ReachRep['knee'] | ReachRep['thigh'] | ReachRep['trunkLean']) {
  if (angle.status !== 'experimental') throw Error(angle.reason);
  const { degrees: value, low, high } = angle.sensitivity;
  expect(low).toBeLessThan(value);
  expect(high).toBeGreaterThan(value);
  return value;
}

// Two controlled descents with a pause. Ankle motion alone cannot show a heel lift.
function squat({ bend = 30, standing = 0, rises = 0, pivot = 0.002, pan = 0, scale = 1 } = {}): LiftSetInput {
  const frames: PoseFrame[] = [];
  for (let i = 0; i <= 300; i++) {
    const t = i / 30; const phase = t % 5;
    const d = Math.max(0, Math.min(1, (phase - 0.3) / 2, (4.5 - phase) / 1.6));
    const radians = Math.PI / 180;
    const shin = standing + (bend - standing) * d;
    const thigh = 3 * bend * d;
    const lift = t < 5 * rises ? Math.max(0, shin - 20) * pivot : 0;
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

test('asked-for raised heels hide ankle evidence but keep hip, depth and tracked speed', () => {
  const clip = squat();
  const bar = clip.frames.map(f => ({ t: f.t, ...f.joints.rightShoulder! }));
  const raised: LiftSetInput = { ...clip, bar, protocol: { heels: 'raised' } };
  const plain = read({ ...clip, bar });
  const result = read(raised);
  noFoot(result.reps[0]!);
  expect(result.reps).toEqual(plain.reps);
  expect(value(result.reps[0]!.trunkThigh)).toBeGreaterThan(110);
  expect(result.speed).toEqual(plain.speed);
  expect(compareWays(squat({ bend: 23 }), raised).deeper).toBe('yes');
});

test('a little ankle jitter at the bottom does not erase a deep flat squat', () => {
  const clip = squat();
  const frames = clip.frames.map(f => {
    const ankle = f.joints.rightAnkle!;
    const bias = f.joints.rightKnee!.x > 0.59 ? 0.0035 + 0.0005 * Math.sin(10 * f.t) : 0;
    return { ...f, joints: { ...f.joints, rightAnkle: { ...ankle, y: ankle.y - bias } } };
  });
  const rep = read({ ...clip, frames }).reps[0]!;
  noFoot(rep);
  // Moving the ankle up by 0.004 changes the known interior angle too.
  const shinAngle = Math.atan2(0.1, Math.sqrt(0.03) - 0.004) * 180 / Math.PI;
  expect(value(rep.knee)).toBeCloseTo(90 - shinAngle, 2);
  expect(value(rep.trunkThigh)).toBeCloseTo(120);
});

test('angles belong to distinct reps and respect the image aspect ratio and signed horizontal', () => {
  const clip = squat({ bend: 26, rises: 2, pivot: 0.0011, pan: 0.004 });
  const frames = clip.frames.slice(0, 150).concat(squat({ bend: 32 }).frames.slice(150));
  const reps = read({ ...clip, frames }).reps;
  expect(reps.map(r => r.rep)).toEqual([0, 1]);
  for (const [i, bend] of [26, 32].entries()) {
    const rep = reps[i]!;
    noFoot(rep);
    expect(value(rep.knee)).toBeCloseTo(180 - 4 * bend);
    expect(value(rep.trunkThigh)).toBeCloseTo(4 * bend);
    expect(value(rep.trunkLean)).toBeCloseTo(bend, 0);
    expect(value(rep.thigh)).toBeCloseTo(90 - 3 * bend, 0);
    expect(rep.trunkThigh).toMatchObject({ metric: 'trunkThighBendDeg' });
    expect(rep).not.toHaveProperty('hip');
    expect(rep).not.toHaveProperty('pelvisThighFlexionDeg');
  }
});

test('a deeper unfinished descent does not change the completed rep', () => {
  const shallow = squat({ bend: 25 });
  const first = shallow.frames.filter(f => f.t < 5);
  const partial = squat().frames.filter(f => f.t >= 5 && f.t < 7.5);
  const result = read({ ...shallow, frames: first.concat(partial) });
  const completed = read({ ...shallow, frames: first });
  expect(value(completed.reps[0]!.trunkThigh)).toBeCloseTo(100);
  expect(result.reps).toEqual(completed.reps);
});

test('visible legs still show a repeated depth gain when the head reaches the frame edge', () => {
  const clip = squat({ scale: 0.85 });
  const frames = clip.frames.map(f => ({
    ...f, joints: { ...f.joints, nose: { x: 0.5, y: 0.005, confidence: 1 } },
  }));
  const deeper = { ...clip, frames };
  expect(compareWays(squat({ bend: 28 }), deeper).deeper).toBe('yes');
  expect(compareWays(squat(), deeper).deeper).toBe('no');
  expect(compareWays(squat(), { ...deeper, protocol: { view: 'front' } }).deeper).toBe('cannot tell');
});

test('a consistent hip drop survives a noisy knee track in both films', () => {
  function noisy(bend: number): LiftSetInput {
    const clip = squat({ bend });
    const frames = clip.frames.map(f => {
      const knee = f.joints.rightKnee!;
      const x = knee.x + 0.022 * Math.sin(f.t * 2 * Math.PI);
      return { ...f, joints: { ...f.joints, rightKnee: { ...knee, x } } };
    });
    return { ...clip, frames };
  }
  const ways = compareWays(noisy(28), noisy(30));
  expect(ways.deeper).toBe('yes');
  expect(Math.abs(ways.by! - 0.061)).toBeLessThan(0.01);
});

test('a high stop, camera pan or a single raised heel in a set do not establish repeated heel rise', () => {
  for (const clip of [squat({ bend: 17 }), squat({ pan: -0.007 }), squat({ rises: 1 })]) {
    const rep = read(clip).reps[0]!;
    expect(value(rep.trunkThigh)).toBeGreaterThan(60);
    noFoot(rep);
  }
});

test('repeated ankle rise cannot supply contact or clip the trunk-thigh peak', () => {
  const clip = squat({ rises: 2 });
  const result = read(clip);
  expect(result).toEqual(read(clip));
  expect(result.abstained).toBeNull();
  expect(result.speed).toEqual({ status: 'withheld', reason: 'bar_not_seen' });
  for (const rep of result.reps) {
    noFoot(rep);
    expect(value(rep.trunkThigh)).toBeCloseTo(120);
  }
});

test('the deepest flat bend survives a pause, a mirror image and a few joint swaps', () => {
  const clip = squat();
  const frames = clip.frames.map((f, i) => {
    const joints = Object.fromEntries(Object.entries(f.joints).map(([key, p]) =>
      [i > 72 && i < 76 ? key.replace('right', 'left') : key, { ...p, x: 1 - p.x }]));
    return { ...f, joints };
  });
  const result = read({ ...clip, frames });
  expect(value(result.reps[0]!.trunkThigh)).toBeCloseTo(120);
  noFoot(result.reps[0]!);
});

test('a single misplaced knee cannot set either squat peak', () => {
  const clip = squat();
  const frames = clip.frames.map((f, i) => {
    if (i !== 78) return f;
    const knee = { ...f.joints.rightKnee!, y: f.joints.rightKnee!.y - 0.1 };
    return { ...f, joints: { ...f.joints, rightKnee: knee } };
  });
  const rep = read({ ...clip, frames }).reps[0]!;
  expect(value(rep.knee)).toBeCloseTo(60);
  expect(value(rep.trunkThigh)).toBeCloseTo(120);
});

test('direct observations near the turn count even when the knee disappears elsewhere', () => {
  const clip = squat();
  const frames = clip.frames.map(f => {
    const joints = { ...f.joints };
    if (f.t % 5 < 2 || f.t % 5 > 3.3) delete joints.rightKnee;
    return { ...f, joints };
  });
  const reps = read({ ...clip, frames }).reps;
  expect(reps).toHaveLength(2);
  for (const rep of reps) {
    expect(value(rep.knee)).toBeCloseTo(60);
    expect(value(rep.trunkThigh)).toBeCloseTo(120);
  }
});

test('a lone observed knee in a long gap across the turn cannot establish a peak', () => {
  const clip = squat();
  const frames = clip.frames.map((f, i) => {
    const joints = { ...f.joints };
    if (f.t > 2 && f.t < 3.3 && i !== 78) delete joints.rightKnee;
    return { ...f, joints };
  });
  const rep = read({ ...clip, frames }).reps[0]!;
  expect(rep.knee).toEqual({ status: 'withheld', reason: 'joints_not_seen' });
  expect(rep.trunkThigh).toEqual(rep.knee);
  expect(value(rep.trunkLean)).toBeCloseTo(30, 0);
});

test('compare depth in leg lengths across framing changes, only for the same lift', () => {
  const high = squat({ bend: 23 });
  expect(compareWays(high, squat({ scale: 0.8 })).deeper).toBe('yes');
  expect(compareWays(high, squat({ bend: 23, scale: 0.8 })).deeper).toBe('no');
  expect(compareWays(high, { ...high, exercise: 'rdl' }).deeper).toBe('cannot tell');
});

test('cut-off descents, the wrong camera view and hidden joints have reasons', () => {
  const clip = squat();
  expect(read({ ...clip, frames: clip.frames.slice(0, 65) }).abstained).toBe('no_reps');
  expect(read({ ...clip, protocol: { view: 'front' } }).abstained).toBe('camera_angle');
  expect(read({ ...clip, frames: clip.frames.map(f => ({ ...f, joints: {} })) }).abstained).toBeTruthy();
});

test('the hinge measures thigh against trunk and does not suggest heel rise', () => {
  const result = read({ exercise: 'rdl', ...generateClip(MOVEMENTS.hinge, { reps: 2 }) });
  expect(Math.abs(value(result.reps[0]!.trunkThigh) - 95)).toBeLessThan(5);
  expect(result.reps[0]!.heel.status).toBe('withheld');
});

const lifts: [ExerciseKind, keyof typeof MOVEMENTS][] = [
  ['squat', 'squat'], ['hack_squat', 'hackSquat'], ['rdl', 'hinge'], ['deadlift', 'deadlift'],
  ['bench_press', 'bench'], ['overhead_press', 'overheadPress'],
];

test.each(lifts)('%s distinguishes a smooth ascent from a recovered dip without releasing a location', (exercise, movement) => {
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
  const smooth = read({ exercise, frames, bar: track(0) });
  expect(smooth.speed).toEqual({ status: 'experimental', result: 'smooth' });
  const dip = read({ exercise, frames, bar: track(0.3) });
  expect(dip.speed).toEqual({ status: 'withheld', reason: 'ambiguous' });
  expect(dip.slowest).toEqual({ status: 'withheld', reason: 'not_calibrated' });
});

test('a wrist dip in an overhead press needs confirmation from a tracked bar', () => {
  const { frames, truth } = generateClip(MOVEMENTS.overheadPress, { fps: 30, reps: 2, timing: { concentricS: 2 } });
  const dip = frames.map(f => {
    const rep = truth.reps.find(r => f.t >= r.startT && f.t <= r.turnT);
    if (!rep) return f;
    const x = (f.t - rep.startT) / rep.concentricS;
    const lift = Math.sin(2 * Math.PI * x) * 0.016;
    const wrist = f.joints.rightWrist!;
    return { ...f, joints: { ...f.joints, rightWrist: { ...wrist, y: wrist.y - lift } } };
  });
  const result = read({ exercise: 'overhead_press', frames: dip, bar: frames.map(({ t }) => ({ t, x: 0, y: 0, confidence: 0 })) });
  expect(result.speed).toEqual({ status: 'withheld', reason: 'bar_not_seen' });
  expect(result.abstained).toBe('bar_not_seen');
  // Supply a separate track that follows the same motion.
  const tracked = dip.map(f => ({ t: f.t, ...f.joints.rightWrist! }));
  const confirmed = read({ exercise: 'overhead_press', frames: dip, bar: tracked });
  expect(confirmed.slowest.status).toBe('withheld');
  expect(confirmed.speed).toEqual({ status: 'withheld', reason: 'ambiguous' });
});

test('a low camera and knees moving out of the side plane do not establish heel rise', () => {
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
  const result = read({ ...clip, frames });
  noFoot(result.reps[0]!);
});

test.each(['brief swap', 'lift during the pause', 'lift on ascent'])('%s is not heel rise on the way down', fault => {
  const { frames, truth } = generateClip(MOVEMENTS.squat, { fps: 30, reps: 2, feet: false, timing: { pauseS: 1 } });
  const changed = frames.map(f => {
    const rep = truth.reps.find(r => f.t >= r.startT && f.t <= r.endT);
    if (!rep) return f;
    const t = f.t - rep.turnT;
    const joints = { ...f.joints };
    if (fault === 'brief swap' && t < -0.4 && t >= -0.5) {
      const ankle = joints.rightAnkle!;
      joints.rightAnkle = { ...joints.leftAnkle!, confidence: 1, y: ankle.y - 0.03 };
      joints.leftAnkle = ankle;
    }
    const from = fault === 'lift during the pause' ? 0.25 : 1.05;
    const rise = fault === 'brief swap' ? 0 : Math.max(0, Math.min(0.025, (t - from) * 0.1, (from + 0.7 - t) * 0.1));
    return { ...f, joints: Object.fromEntries(Object.entries(joints).map(([key, p]) => [key, { ...p, y: p.y - rise }])) };
  });
  noFoot(read({ exercise: 'squat', frames: changed }).reps[0]!);
});

test('neither agreeing nor split dips release a location', () => {
  const group = (spots: number[]) => {
    const { frames, truth } = generateClip(MOVEMENTS.squat, { fps: 30, reps: spots.length, timing: { concentricS: 2 } });
    const bar = frames.map(({ t }) => {
      const index = truth.reps.findIndex(r => t >= r.startT && t <= r.endT);
      const rep = truth.reps[index];
      let down = 0;
      if (rep) {
        const x = 1 - (rep.endT - t) / rep.concentricS;
        // Integrate a single rectangular speed drop with constant travel on both sides.
        const slowPart = Math.min(0.2, Math.max(0, x - spots[index]! + 0.1));
        down = x < 0 ? Math.min(1, (t - rep.startT) / rep.eccentricS) : 1 - (x - 0.6 * slowPart) / 0.88;
      }
      return { t, x: 0.5, y: 0.22 + down * 0.4, confidence: 1 };
    });
    return read({ exercise: 'squat', frames, bar });
  };
  for (const result of [group([0.3, 0.7, 0.3]), group([0.3, 0.7])]) {
    expect(result.slowest.status).toBe('withheld');
    expect(result.speed.status).toBe('withheld');
  }
});

test('a failed rep that stalls and never recovers gives no dip and explains why', () => {
  const clip = squat();
  const frames = clip.frames.slice(0, 108);
  const last = frames[frames.length - 1]!;
  for (let i = 1; i <= 20; i++) frames.push({ ...last, t: last.t + i / 30 });
  const result = read({ ...clip, frames });
  expect(result.slowest.status).toBe('withheld');
  expect(result.abstained).toBe('no_reps');
  expect(result.speed).toMatchObject({ reason: 'no_reps' });
});

test('a visible sloping shoe cannot establish contact or the support normal', () => {
  const clip = squat();
  const frames = clip.frames.map(f => {
    const ankle = f.joints.rightAnkle!;
    const heel = { ...ankle, y: ankle.y + 0.02 };
    const toe = { ...heel, x: heel.x + 0.1, y: heel.y + 0.1 * f.aspectRatio * Math.tan(8 * Math.PI / 180) };
    return { ...f, joints: { ...f.joints, rightHeel: heel, rightToe: toe } };
  });
  const rep = read({ ...clip, frames }).reps[0]!;
  expect(rep.heel).toEqual({ status: 'withheld', reason: 'uncertain_contact' });
  expect(rep.flatFootShin).toEqual(rep.heel);
  expect(rep.midfoot.status).toBe('withheld');
  for (const changed of [
    frames.map(f => ({ ...f, joints: { ...f.joints, rightToe: { ...f.joints.rightToe!, confidence: 0 } } })),
    frames.map(f => ({ ...f, joints: { ...f.joints, leftToe: f.joints.rightToe!, rightToe: { ...f.joints.rightToe!, confidence: 0 } } })),
    frames.map(f => f.t === 2 ? clip.frames[60]! : f),
  ]) noFoot(read({ ...clip, frames: changed }).reps[0]!);
});

test('a bar recorded outside the clip cannot supply a rep or a dip', () => {
  const clip = squat();
  const bar = clip.frames.map(f => ({ t: 20 + f.t, x: 0.5, y: 0.5, confidence: 1 }));
  expect(read({ ...clip, bar })).toEqual(read(clip));
});

test('an obscured ankle is not filled across the entire descent', () => {
  const clip = squat({ rises: 2 });
  const frames = clip.frames.map(f => {
    const joints = { ...f.joints };
    if (f.t % 5 > 0.7 && f.t % 5 < 3.7) delete joints.rightAnkle;
    return { ...f, joints };
  });
  const result = read({ ...clip, frames });
  expect(result.reps[0]!.knee).toEqual({ status: 'withheld', reason: 'joints_not_seen' });
  expect(value(result.reps[0]!.trunkThigh)).toBeCloseTo(120);
});

test('a few bar samples cannot establish a dip or hide demonstrated motion', () => {
  const clip = squat();
  const bar = clip.frames.filter((_, i) => i % 50 === 0).map(f => ({
    t: f.t, x: 0.5, y: f.joints.rightShoulder!.y, confidence: 1,
  }));
  const result = read({ ...clip, bar });
  expect(result.slowest.status).toBe('withheld');
  expect(result.speed).toMatchObject({ reason: 'bar_not_seen' });
  expect(result.reps).toEqual(read(clip).reps);
});

test('standing offsets are not corrections for ankle bend', () => {
  for (const clip of [squat({ standing: 8, bend: 30 }), squat({ standing: 14, bend: 36 })]) noFoot(read(clip).reps[0]!);
});

test('a single sighting does not replace a full set of joint measurements', () => {
  const clip = squat({ rises: 2 });
  const bar = [{ t: 3, x: 0.5, y: 0.4, confidence: 1 }];
  expect(read({ ...clip, bar })).toEqual(read(clip));
});

// A pull from the floor with an optional real dip halfway up. The tracker shakes from frame to frame.
function pull({ dip = 0, shake = 0, step = 1 } = {}): LiftSetInput {
  const { frames, truth } = generateClip(MOVEMENTS.deadlift, { fps: 30, reps: 1, timing: { concentricS: 1.6 } });
  const rep = truth.reps[0]!;
  const bar = frames.map(({ t }, i) => {
    const x = (t - rep.startT) / rep.concentricS;
    const up = x < 0 ? 0 : x <= 1 ? x + dip * Math.sin(2 * Math.PI * x) / (2 * Math.PI)
      : Math.max(0, Math.min(1, (rep.endT - t) / rep.eccentricS));
    // Fixed, uneven errors of a fraction of a percent of the frame height.
    return { t, x: 0.45, y: 0.75 - 0.35 * up + shake * Math.sin(i * i * 1.7), confidence: 1 };
  });
  const keep = <T,>(all: T[]) => all.filter((_, i) => i % step === 0);
  return { exercise: 'deadlift', frames: keep(frames), bar: keep(bar) };
}

test.each([[1, 0.003], [2, 0.002]])('at frame step %s, tracker shake on a steady pull is not a slow place', (step, most) => {
  for (const shake of [0.001, most]) expect(read(pull({ shake, step })).slowest.status).toBe('withheld');
  const real = read(pull({ dip: 0.5, shake: 0.002, step }));
  expect(real.speed.status).toBe('withheld');
  expect(real.slowest.status).toBe('withheld');
});

test('a slowdown lost in heavy shake is left unread instead of called smooth', () => {
  expect(read(pull()).speed.status).toBe('experimental');
  expect(read(pull({ shake: 0.008 })).speed.status).toBe('withheld');
});

test('joints find the rep when the tracker slides off the plate, but a load left on the floor is no rep', () => {
  const clip = pull();
  const top = Math.min(...clip.bar!.map(p => p.y));
  const peak = clip.bar!.findIndex(p => p.y === top);
  const lost = read({ ...clip, bar: clip.bar!.map((p, i) => i > peak ? { ...p, y: top } : p) });
  expect(lost.abstained).toBeNull();
  expect(Math.abs(value(lost.reps[0]!.trunkThigh) - value(read(clip).reps[0]!.trunkThigh))).toBeLessThan(2);
  expect(lost.speed).toMatchObject({ reason: 'bar_not_seen' });
  const still = read({ ...clip, bar: clip.bar!.map(p => ({ ...p, y: 0.75 })) });
  expect(still.abstained).toBe('no_reps');
});

test('an unknown camera level withholds vertical measures only, and bad input fails closed', () => {
  const clip = input(squat());
  const rep = readReach({ ...clip, levelCamera: null }).reps[0]!;
  expect(value(rep.trunkThigh)).toBeCloseTo(120);
  expect(value(rep.knee)).toBeCloseTo(60);
  expect(rep.trunkLean).toEqual({ status: 'withheld', reason: 'camera_angle' });
  expect(rep.thigh).toEqual(rep.trunkLean);
  for (const change of [
    { protocol: {} }, { singleSubject: null }, { singleSubject: false }, { pointError: 0 }, { pointError: NaN },
    { frames: [clip.frames[0]!, ...clip.frames] },
    { frames: clip.frames.map((f, i) => i === 10 ? { ...f, aspectRatio: 1 } : f) },
    { frames: clip.frames.map(f => ({ ...f, joints: { rightKnee: { x: -1, y: 0.4, confidence: 1 } } })) },
  ]) {
    expect(readReach({ ...clip, ...change }).reps).toEqual([]);
  }
});

test('missing shoulder at the bottom withholds lean without losing the knee', () => {
  const clip = squat();
  const frames = clip.frames.map(f => {
    const joints = { ...f.joints };
    if (f.t > 2 && f.t < 3.3) delete joints.rightShoulder;
    return { ...f, joints };
  });
  const result = read({ ...clip, frames });
  expect(result.reps[0]!.trunkThigh).toEqual({ status: 'withheld', reason: 'joints_not_seen' });
  expect(result.reps[0]!.trunkLean).toEqual({ status: 'withheld', reason: 'joints_not_seen' });
  expect(value(result.reps[0]!.knee)).toBeCloseTo(60);
  expect(value(result.reps[1]!.trunkLean)).toBeCloseTo(30, 0);
});

test('interpolation cannot supply direct coverage, and an occlusion differs from a short fill', () => {
  const clip = input(pull());
  const bar = clip.bar!;
  expect(readReach(clip).speed.status).toBe('experimental');
  const replace = (source: 'occluded' | 'interpolated', all: boolean) => bar.map((sample, i) => {
    if ((!all && i !== 30) || sample.source === 'occluded') return sample;
    return source === 'occluded' ? { source, t: sample.point.t } : { source, point: sample.point };
  });
  expect(readReach({ ...clip, bar: replace('interpolated', false) }).speed.status).toBe('experimental');
  for (const changed of [replace('occluded', false), replace('interpolated', true), bar.slice(1)]) {
    const result = readReach({ ...clip, bar: changed });
    expect(result.speed).toEqual({ status: 'withheld', reason: 'bar_not_seen' });
    expect(result.slowest).toEqual({ status: 'withheld', reason: 'not_calibrated' });
  }
});
