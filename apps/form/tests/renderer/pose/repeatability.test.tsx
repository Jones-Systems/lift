// The same lift filmed again has to get the same lines, angles and answers. Each "film" below is one generated
// set seen the way a phone sees it again: moved, turned, nearer or further, started later, with the weak hips,
// wobble, gaps and stray points measured on real side views. Nothing here is a real person's film or landmarks.
// The first two groups prove the review repeats itself. Only "close to the truth" is about being right, and it
// can't show whether the phone's own body points are right.
import { describe, expect, test } from '@jest/globals';
import { analyzeLiftSet, computeMovementCapability, critiqueLiftSet, type ExerciseKind, type Joint, type LiftSetAnalysis, type PoseFrame } from '../../../src/pose';
import { CLEAR_TEMPO, generateClip, hingeMovement, squatMovement, type Movement } from '../../../src/pose/fixtures';

type Take = {
  seed: number; rollDeg?: number; dx?: number; dy?: number; zoom?: number; startS?: number; everyOther?: boolean; flip?: boolean;
  /** Steady difference in where the near hip is placed in this take, as a share of picture height. */
  hipOffset?: number;
};

const TAKES: Readonly<Record<string, Take>> = {
  'moved a little': { seed: 2, dx: 0.04, dy: -0.03, hipOffset: 0.003 },
  'turned 2 degrees': { seed: 3, rollDeg: 2, hipOffset: -0.003 },
  'turned 4 degrees the other way': { seed: 4, rollDeg: -4 },
  'further back': { seed: 5, zoom: 0.85, hipOffset: 0.003 },
  'nearer': { seed: 6, zoom: 1.08 },
  'started later': { seed: 7, startS: 0.5, hipOffset: -0.003 },
  'half the frames': { seed: 8, everyOther: true },
  'other side': { seed: 9, flip: true },
  'moved, turned and further back': { seed: 10, dx: -0.03, dy: 0.02, rollDeg: 3, zoom: 0.9, hipOffset: 0.003 },
};
const FIRST: Take = { seed: 1 };
const ASPECT = 9 / 16;

function random(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0;
  return () => { s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0; return s / 2 ** 32; };
}

/** Where a point of the first film lands in a take. */
function place(take: Take, x: number, y: number): { x: number; y: number } {
  const zoom = take.zoom ?? 1; const a = ((take.rollDeg ?? 0) * Math.PI) / 180;
  const u = (take.flip ? 0.5 - x : x - 0.5) * ASPECT * zoom; const v = (y - 0.5) * zoom;
  return { x: (u * Math.cos(a) - v * Math.sin(a)) / ASPECT + 0.5 + (take.dx ?? 0), y: u * Math.sin(a) + v * Math.cos(a) + 0.5 + (take.dy ?? 0) };
}

/** Another film of the same set, with no bar tracked and no heel or toe, like the phone's body points. */
function film(movement: Movement, take: Take, options: { weakHips?: boolean } = {}): PoseFrame[] {
  const next = random(take.seed);
  const clip = generateClip(movement, { fps: 30, reps: 4, feet: false, bar: false, timing: CLEAR_TEMPO });
  const other = (joint: Joint) => (take.flip ? joint.replace(/^(left|right)/, side => (side === 'left' ? 'right' : 'left')) as Joint : joint);
  return clip.frames.filter((f, i) => f.t >= (take.startS ?? 0) && (!take.everyOther || i % 2 === 0)).map(frame => ({
    ...frame, joints: Object.fromEntries((Object.entries(frame.joints) as [Joint, { x: number; y: number; confidence: number }][]).flatMap(([joint, l]) => {
      if (next() < 0.03) return [];
      const stray = next() < 0.03;
      const at = place(take, l.x + (next() - 0.5) * 0.012 + (stray ? 0.2 : 0),
        l.y + (next() - 0.5) * 0.007 + (stray ? 0.12 : 0) + (joint === 'rightHip' ? take.hipOffset ?? 0 : 0));
      const weak = stray || (joint === 'rightHip' && options.weakHips !== false);
      return [[other(joint), { ...at, confidence: weak ? 0.31 + 0.18 * next() : l.confidence }]];
    })),
  }));
}

const review = (exercise: ExerciseKind, movement: Movement, take: Take): LiftSetAnalysis =>
  analyzeLiftSet({ exercise, frames: film(movement, take), rollDeg: take.rollDeg ?? 0 });
const flagged = (status: string) => status === 'unsized' || status === 'warn' || status === 'issue';

/** Every pair of answers where one film says good and the other says not. */
function opposites(a: LiftSetAnalysis, b: LiftSetAnalysis): string[] {
  return a.reps.flatMap((rep, i) => rep.checks.flatMap((check, k) => {
    const again = b.reps[i]!.checks[k]!;
    return (check.status === 'pass' && flagged(again.status)) || (again.status === 'pass' && flagged(check.status))
      ? [`rep ${i + 1} ${check.id}: ${check.status} then ${again.status}`] : [];
  }));
}

const SQUAT = squatMovement({ thighAboveLevel: -12, bottomLean: 38 });
const DEADLIFT = hingeMovement({ bottom: { s: 20, phi: 60, tau: 60 }, start: 'bottom' });
const LIFTS: [ExerciseKind, Movement][] = [['squat', SQUAT], ['deadlift', DEADLIFT]];

describe('the same film read twice', () => {
  test.each(LIFTS)('%s gives exactly the same review', (exercise, movement) => {
    expect(review(exercise, movement, FIRST)).toEqual(review(exercise, movement, FIRST));
  });
});

describe('the same lift filmed again', () => {
  const first = review('squat', SQUAT, FIRST);

  test('a side view with weak hips is reviewed, not refused', () => {
    expect(first).toMatchObject({ abstained: null, side: 'right', facing: 1 });
    expect(first.reps).toHaveLength(4);
  });

  test.each(Object.entries(TAKES))('%s: the same side, reps, moments, angles and centre line', (_name, take) => {
    const again = review('squat', SQUAT, take);
    expect(again).toMatchObject({ abstained: null, side: take.flip ? 'left' : 'right', facing: take.flip ? -1 : 1 });
    expect(again.reps).toHaveLength(first.reps.length);
    again.reps.forEach((rep, i) => {
      const before = first.reps[i]!;
      const moved = (key: 'bottomThighAngleDeg' | 'minKneeAngleDeg' | 'bottomTorsoLeanDeg') => Math.abs(rep.measures[key]! - before.measures[key]!);
      expect(moved('bottomThighAngleDeg')).toBeLessThan(3);
      expect(moved('minKneeAngleDeg')).toBeLessThan(4);
      expect(moved('bottomTorsoLeanDeg')).toBeLessThan(3);
      expect(Math.abs(rep.eccentricS - before.eccentricS)).toBeLessThan(0.2);
      expect(Math.abs(rep.measures.bottomT - before.measures.bottomT)).toBeLessThan(0.3);
    });
    // The line is found in the levelled picture, so undo only the move, the zoom and the flip.
    const a = (-(take.rollDeg ?? 0) * Math.PI) / 180;
    again.reps.forEach((rep, i) => {
      const moved = place(take, first.reps[i]!.centreLineX!, 0.85);
      const expected = ((moved.x - 0.5) * ASPECT * Math.cos(a) - (moved.y - 0.5) * Math.sin(a)) / ASPECT + 0.5;
      expect(Math.abs(rep.centreLineX! - expected)).toBeLessThan(0.012);
    });
    expect(opposites(first, again)).toEqual([]);
  });

  test('the centre line stays on the foot while a hand-held camera drifts', () => {
    const still = film(SQUAT, FIRST); const end = still[still.length - 1]!.t;
    const drift = (t: number) => (0.08 * t) / end;
    const again = analyzeLiftSet({ exercise: 'squat', rollDeg: 0, frames: still.map(f => ({ ...f, joints: Object.fromEntries(
      Object.entries(f.joints).map(([joint, l]) => [joint, { ...l!, x: l!.x + drift(f.t) }])) })) });
    again.reps.forEach((rep, i) => {
      const middle = (rep.startT + rep.endT) / 2;
      expect(Math.abs(rep.centreLineX! - drift(middle) - first.reps[i]!.centreLineX!)).toBeLessThan(0.01);
    });
  });

  test('a film started partway through a rep leaves that rep out instead of judging a bottom it never saw', () => {
    const squat = SQUAT;
    const whole = review('squat', squat, FIRST);
    for (const into of [0.6, 0.9, 1]) {
      const first = whole.reps[0]!;
      const cut = review('squat', squat, { seed: 11, startS: first.startT + into * (first.turnT - first.startT) + (into === 1 ? 0.3 : 0) });
      expect(cut.reps).toHaveLength(whole.reps.length - 1);
      cut.reps.forEach((rep, i) => expect(Math.abs(rep.turnT - whole.reps[i + 1]!.turnT)).toBeLessThan(0.25));
      expect(opposites({ ...whole, reps: whole.reps.slice(1) }, cut)).toEqual([]);
    }
  });

  test('no depth turns from good to not good between two films, wherever the lifter stops', () => {
    const seen = new Set<string>();
    for (let thigh = -16; thigh <= 24; thigh += 2) {
      const movement = squatMovement({ thighAboveLevel: thigh, bottomLean: 36 });
      const all = [FIRST, ...Object.values(TAKES)].map(take => review('squat', movement, take));
      all.forEach(r => r.reps.forEach(rep => seen.add(rep.checks.find(c => c.id === 'depth')!.status)));
      for (const a of all) for (const b of all) expect([thigh, opposites(a, b)]).toEqual([thigh, []]);
    }
    // The zone in the middle must not swallow the answer: clear reps still get one.
    expect([...seen].sort()).toEqual(['close', 'issue', 'pass', 'warn']);
  });

  test.each(Object.entries(TAKES))('a deadlift, %s: the same reps and no opposite answer', (_name, take) => {
    const before = review('deadlift', DEADLIFT, FIRST); const again = review('deadlift', DEADLIFT, take);
    expect(before.abstained).toBeNull();
    expect(again.reps).toHaveLength(before.reps.length);
    again.reps.forEach((rep, i) => expect(Math.abs(rep.measures.hingeHipBendDeg! - before.reps[i]!.measures.hingeHipBendDeg!)).toBeLessThan(4));
    expect(opposites(before, again)).toEqual([]);
  });

  test('with both sides seen alike, the way the lifter faces picks the side every time', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const even = film(SQUAT, { seed }, { weakHips: false }).map(f => ({ ...f, joints: Object.fromEntries(
        Object.entries(f.joints).map(([joint, l]) => [joint, { ...l!, confidence: 0.8 + (seed % 2 === (joint.startsWith('left') ? 0 : 1) ? 0.05 : 0) }])) }));
      expect(analyzeLiftSet({ exercise: 'squat', frames: even }).side).toBe('right');
    }
  });
});

describe('what the camera did not see', () => {
  test('with no tracked bar and no heel or toe, the bar over mid-foot and the heels are not judged', () => {
    for (const [exercise, movement] of LIFTS) {
      const checks = review(exercise, movement, FIRST).checks;
      expect(checks.find(c => c.id === 'barOverMidfoot')).toMatchObject({ status: 'withheld', reason: 'bar_not_seen' });
      if (exercise === 'squat') expect(checks.find(c => c.id === 'heelLift')).toMatchObject({ status: 'withheld', reason: 'foot_not_seen' });
    }
  });

  /** The film with the hips and knees gone for `s` seconds either side of one rep's bottom. */
  const losing = (whole: PoseFrame[], bottom: number, s: number) => whole.map(f => (Math.abs(f.t - bottom) < s
    ? { ...f, joints: Object.fromEntries(Object.entries(f.joints).filter(([joint]) => !/Hip|Knee/.test(joint))) } : f));

  test('a shallow rep whose bottom the camera lost stays shallow, with no degrees and no size', () => {
    const whole = film(squatMovement({ thighAboveLevel: 25, bottomLean: 36 }), FIRST);
    const read = analyzeLiftSet({ exercise: 'squat', frames: whole, rollDeg: 0 });
    expect(read.reps.map(r => r.checks.find(c => c.id === 'depth')!.status)).toEqual(['issue', 'issue', 'issue', 'issue']);
    const result = analyzeLiftSet({ exercise: 'squat', frames: losing(whole, read.reps[1]!.turnT, 0.3), rollDeg: 0 });
    expect(result.reps[1]!.measures).toMatchObject({ bottomThighAngleDeg: null, minKneeAngleDeg: null, bottomTorsoLeanDeg: null });
    expect(result.reps[1]!.checks.find(c => c.id === 'depth')).toEqual({ id: 'depth', status: 'unsized', value: null, reason: null });
    [0, 2, 3].forEach(i => expect(result.reps[i]!.checks.find(c => c.id === 'depth')!.status).toBe('issue'));
    const critique = critiqueLiftSet(result); const depth = critique.issues.find(i => i.id === 'depth')!;
    expect(critique.rows[1]).toMatchObject({ depth: null, kneeAngle: null, torsoLean: null });
    expect(depth.reps).toEqual([1, 2, 3, 4]);
    expect(depth.seen).toMatch(/reps 1 and 3–4 stopped well above parallel \(.*\); rep 2 stopped above parallel, but the camera missed the lowest point, so how far isn’t shown/);
    // Points for depth rest on the same lost angle.
    expect(computeMovementCapability(result)).toMatchObject({ scores: { depthConsistency: null, romScore: null }, overallScore: null });
  });

  test('a good rep whose bottom the camera lost is still good, and no range is quoted for the set', () => {
    const whole = film(squatMovement({ thighAboveLevel: -25, bottomLean: 38 }), FIRST);
    const bottom = analyzeLiftSet({ exercise: 'squat', frames: whole, rollDeg: 0 }).reps[1]!.measures.bottomT;
    const result = analyzeLiftSet({ exercise: 'squat', frames: losing(whole, bottom, 0.12), rollDeg: 0 });
    expect(result.reps[1]!.checks.find(c => c.id === 'depth')).toMatchObject({ status: 'pass', value: null });
    expect(critiqueLiftSet(result).wentWell).toContain('All 4 reps hit full depth (thighs at or below parallel).');
  });

  test('a frame or two missing at the bottom hides nothing', () => {
    const whole = film(SQUAT, FIRST); const read = analyzeLiftSet({ exercise: 'squat', frames: whole, rollDeg: 0 }).reps[1]!.measures;
    const again = analyzeLiftSet({ exercise: 'squat', frames: losing(whole, read.bottomT, 0.03), rollDeg: 0 }).reps[1]!.measures;
    expect(Math.abs(again.bottomThighAngleDeg! - read.bottomThighAngleDeg!)).toBeLessThan(3);
  });

  test('a long gap is never counted as seen', () => {
    const frames = film(SQUAT, FIRST).map((f, i) => {
      if (i % 20 >= 7) return f;
      const { rightKnee: _knee, ...joints } = f.joints;
      return { ...f, joints };
    });
    const result = analyzeLiftSet({ exercise: 'squat', frames });
    expect(result.coverage).toBeLessThan(0.7);
    expect(result.abstained).not.toBeNull();
  });
});

describe('close to the truth of the generated lift', () => {
  test.each([[-14], [0], [14], [25]])('a thigh stopping %d degrees from level is read within 3 degrees in every film', thigh => {
    const movement = squatMovement({ thighAboveLevel: thigh, bottomLean: 36 });
    for (const take of [FIRST, ...Object.values(TAKES)]) {
      for (const rep of review('squat', movement, take).reps) {
        expect(Math.abs(rep.measures.bottomThighAngleDeg! - thigh)).toBeLessThan(3);
        expect(Math.abs(rep.measures.bottomTorsoLeanDeg! - 36)).toBeLessThan(4);
      }
    }
  });
});
