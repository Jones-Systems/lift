import { describe, expect, test } from '@jest/globals';
import {
  FIXTURE_CLIPS, LIFT_CHECKS, analyzeLiftSet, checkClipSetup, createLiveLiftSession, findReps, type ExerciseKind,
  type FixtureClipId, type Landmark, type LiftSetAnalysis, type PoseFrame, type ReviewLift,
} from '../../../src/pose';
import {
  MOVEMENTS, generateClip, hackSquatMovement, overheadPressMovement, squatMovement, type GeneratedClip,
} from '../../../src/pose/fixtures';

const statuses = (review: LiftSetAnalysis) => Object.fromEntries(review.checks.map(c => [c.id, c.status]));
const analyse = (exercise: ExerciseKind, clip: GeneratedClip, extra: object = {}) =>
  analyzeLiftSet({ exercise, frames: clip.frames, bar: clip.bar, ...extra });
const mapHeels = (frame: PoseFrame, adjust: (heel: Landmark) => Landmark | undefined): PoseFrame => ({
  ...frame, joints: { ...frame.joints, leftHeel: adjust(frame.joints.leftHeel!), rightHeel: adjust(frame.joints.rightHeel!) },
});
/** Every check passes except the named ones (velocity loss is withheld without a confirmed plate). */
const onlyFlagged = (review: LiftSetAnalysis, flagged: Record<string, string>) => {
  const expected = Object.fromEntries(review.checks.map(c => [c.id, flagged[c.id] ?? (c.id === 'velocityLoss' ? 'withheld' : 'pass')]));
  expect(statuses(review)).toEqual(expected);
};

describe('rep counting', () => {
  const cases: [FixtureClipId, ReviewLift][] = [
    ['squat', 'squat'], ['hinge', 'rdl'], ['hinge', 'deadlift'], ['shallowSquat', 'squat'], ['hipsFirstSquat', 'squat'],
  ];
  test.each(cases)('%s reviewed as %s counts five reps from landmarks alone', (clip, lift) => {
    const reps = findReps(FIXTURE_CLIPS[clip]().frames, lift);
    expect(reps).toHaveLength(5);
    reps!.forEach((rep, i) => {
      expect(rep.index).toBe(i);
      expect(rep.startT).toBeLessThan(rep.turnT);
      expect(rep.turnT).toBeLessThan(rep.endT);
    });
  });

  test('counting does not depend on the frame rate', () => {
    for (const fps of [10, 15, 30]) expect(findReps(FIXTURE_CLIPS.squat(fps).frames, 'squat')).toHaveLength(5);
    expect(findReps(generateClip(MOVEMENTS.squat, { reps: 3 }).frames, 'squat')).toHaveLength(3);
  });

  test('standing still gives no reps and withholds every check', () => {
    const still = generateClip(MOVEMENTS.squat, { reps: 0 });
    const review = analyse('squat', still);
    expect(review.abstained).toBe('no_reps');
    expect(review.reps).toEqual([]);
    expect(review.checks.every(c => c.status === 'withheld' && c.reason === 'no_reps')).toBe(true);
  });

  test('phase times follow the clip: lowering, pause and lifting within a frame or two', () => {
    const clip = generateClip(MOVEMENTS.squat, { fps: 30, timing: r => ({ eccentricS: 2 + 0.2 * r, pauseS: 0.5, concentricS: 1 }) });
    const review = analyse('squat', clip);
    expect(review.reps).toHaveLength(5);
    review.reps.forEach((rep, i) => {
      const truth = clip.truth.reps[i]!;
      expect(Math.abs(rep.eccentricS - truth.eccentricS)).toBeLessThan(0.12);
      expect(Math.abs(rep.pauseS - truth.pauseS)).toBeLessThan(0.1);
      expect(Math.abs(rep.concentricS - truth.concentricS)).toBeLessThan(0.1);
      expect(rep.phases.eccentric.endT).toBeLessThanOrEqual(rep.phases.concentric.startT);
      expect(rep.turnT).toBeGreaterThanOrEqual(rep.phases.pause.startT - 0.05);
      expect(rep.turnT).toBeLessThanOrEqual(rep.phases.pause.endT + 0.05);
    });
  });

  test('lifts from the floor or the rack start at the bottom; a hinge from standing starts at the top', () => {
    const deadlift = analyse('deadlift', generateClip(MOVEMENTS.deadlift, { fps: 30 }));
    expect(deadlift.reps.map(r => r.start)).toEqual(['bottom', 'bottom', 'bottom', 'bottom', 'bottom']);
    deadlift.reps.forEach(r => expect(r.phases.concentric.startT).toBeLessThan(r.phases.eccentric.startT));
    const press = analyse('overhead_press', generateClip(MOVEMENTS.overheadPress, { fps: 30 }));
    expect(new Set(press.reps.map(r => r.start))).toEqual(new Set(['bottom']));
    const hinge = analyse('deadlift', FIXTURE_CLIPS.hinge());
    expect(new Set(hinge.reps.map(r => r.start))).toEqual(new Set(['top']));
  });
});

describe('clean clips', () => {
  test('clean squat passes setup and every check, at high confidence', () => {
    const review = analyse('squat', FIXTURE_CLIPS.squat(30));
    expect(review.setup).toEqual([]);
    expect(review.abstained).toBeNull();
    onlyFlagged(review, {});
    for (const check of review.checks.filter(c => c.status !== 'withheld')) {
      expect(check.confidence).toBe('high');
      expect(check.reps).toEqual([0, 1, 2, 3, 4]);
    }
  });

  test('clean hinge passes as a Romanian deadlift and as a deadlift', () => {
    onlyFlagged(analyse('rdl', FIXTURE_CLIPS.hinge(30)), {});
    onlyFlagged(analyse('deadlift', FIXTURE_CLIPS.hinge(30)), {});
    onlyFlagged(analyse('deadlift', generateClip(MOVEMENTS.deadlift, { fps: 30 })), {});
  });

  test('clean presses pass', () => {
    onlyFlagged(analyse('bench_press', generateClip(MOVEMENTS.bench, { fps: 30 })), {});
    onlyFlagged(analyse('overhead_press', generateClip(MOVEMENTS.overheadPress, { fps: 30 })), {});
  });

  test('each lift reports its own checks, in order', () => {
    expect(LIFT_CHECKS.squat).toEqual(['depth', 'eccentricTempo', 'torsoLean', 'hipsFirst', 'heelLift', 'barOverMidfoot', 'lockout', 'tempoConsistency', 'velocityLoss']);
    expect(LIFT_CHECKS.hack_squat).toEqual(['depth', 'eccentricTempo', 'heelLift', 'lockout', 'tempoConsistency', 'velocityLoss']);
    expect(LIFT_CHECKS.rdl).toEqual(['hingeKnees', 'eccentricTempo', 'barOverMidfoot', 'lockout', 'tempoConsistency', 'velocityLoss']);
    expect(LIFT_CHECKS.deadlift).toEqual(['hingeKnees', 'hipsFirst', 'barOverMidfoot', 'lockout', 'tempoConsistency', 'velocityLoss']);
    expect(LIFT_CHECKS.bench_press).toEqual(['pressDepth', 'eccentricTempo', 'barPath', 'lockout', 'tempoConsistency', 'velocityLoss']);
    expect(analyse('deadlift', generateClip(MOVEMENTS.deadlift)).checks.map(c => c.id)).toEqual(LIFT_CHECKS.deadlift);
  });

  test('a clip filmed from the other side gives the same verdicts and angles', () => {
    const right = analyse('squat', generateClip(MOVEMENTS.squat, { fps: 30 }));
    const left = analyse('squat', generateClip(MOVEMENTS.squat, { fps: 30, mirror: true }));
    expect(left.facing).toBe(-1);
    expect(right.facing).toBe(1);
    expect(statuses(left)).toEqual(statuses(right));
    left.reps.forEach((rep, i) => {
      expect(rep.measures.bottomThighAngleDeg!).toBeCloseTo(right.reps[i]!.measures.bottomThighAngleDeg!, 0);
      expect(Math.abs(rep.bar!.midfootOffsetMaxShareOfHeight!)).toBeLessThan(0.01);
    });
  });
});

describe('each faulty clip raises exactly its check', () => {
  test('shallow squat raises depth only, on every rep, as a clear issue', () => {
    const review = analyse('squat', FIXTURE_CLIPS.shallowSquat(30));
    onlyFlagged(review, { depth: 'issue' });
    const depth = review.checks.find(c => c.id === 'depth')!;
    expect(depth.reps).toEqual([0, 1, 2, 3, 4]);
    expect(depth.min!).toBeGreaterThan(28);
  });

  test('hips-first squat raises hips first only', () => {
    onlyFlagged(analyse('squat', FIXTURE_CLIPS.hipsFirstSquat(30)), { hipsFirst: 'issue' });
  });

  test('heels rising raises heels only; standing short of lockout raises lockout only', () => {
    onlyFlagged(analyse('squat', generateClip(squatMovement({ thighAboveLevel: -10, bottomLean: 40, heelRise: 0.04 }), { fps: 30 })), { heelLift: 'issue' });
    onlyFlagged(analyse('squat', generateClip(squatMovement({ thighAboveLevel: -10, bottomLean: 40, topThigh: 30 }), { fps: 30 })), { lockout: 'issue' });
  });

  test.each(['observed', 'inferred', 'interpolated', 'missing'] as const)('heel rise requires direct observations when the heels are %s', source => {
    const clip = FIXTURE_CLIPS.squat();
    const frames = clip.frames.map(frame => mapHeels(frame, heel => source === 'missing' ? undefined : { ...heel, source }));
    const review = analyse('squat', { ...clip, frames });
    expect(review.reps).toHaveLength(5);
    if (source === 'observed') {
      expect(statuses(review).heelLift).toBe('pass');
      expect(review.reps.every(rep => rep.measures.heelRiseShareOfShin !== null)).toBe(true);
    } else {
      expect(review.checks.find(check => check.id === 'heelLift')).toMatchObject({ status: 'withheld', reason: 'joints_not_seen' });
      expect(review.reps.every(rep => rep.measures.heelRiseShareOfShin === null)).toBe(true);
    }
  });

  test('substituted peaks contribute neither heel rise nor confidence', () => {
    const clip = FIXTURE_CLIPS.squat();
    const frames = clip.frames.map((frame, i) => i % 5 === 0
      ? mapHeels(frame, heel => ({ ...heel, y: 0.1, source: 'interpolated' })) : frame);
    const gaps = clip.frames.map((frame, i) => i % 5 === 0 ? mapHeels(frame, () => undefined) : frame);
    const review = analyse('squat', { ...clip, frames });
    expect(review.checks.find(check => check.id === 'heelLift')).toMatchObject({ status: 'pass', confidence: 'medium' });
    expect(review.reps.map(rep => rep.measures.heelRiseShareOfShin)).toEqual(
      analyse('squat', { ...clip, frames: gaps }).reps.map(rep => rep.measures.heelRiseShareOfShin));
  });

  test('a substituted starting heel withholds the measurement even when the rep is observed', () => {
    const clip = FIXTURE_CLIPS.squat();
    const first = analyse('squat', clip).reps[0]!;
    const frames = clip.frames.map(frame => frame.t <= first.startT
      ? mapHeels(frame, heel => ({ ...heel, source: 'inferred' })) : frame);
    const review = analyse('squat', { ...clip, frames });
    expect(review.reps[0]!.measures.heelRiseShareOfShin).toBeNull();
    expect(review.reps[1]!.measures.heelRiseShareOfShin).not.toBeNull();
  });

  test('a knee-heavy hinge raises hips back for a Romanian deadlift but not a deadlift', () => {
    const clip = generateClip(MOVEMENTS.kneeHeavyHinge, { fps: 30 });
    onlyFlagged(analyse('rdl', clip), { hingeKnees: 'issue' });
    onlyFlagged(analyse('deadlift', clip), {});
    const ratio = analyse('rdl', clip).reps[0]!.measures.hingeKneeToHipRatio!;
    expect(ratio).toBeGreaterThan(0.7);
    expect(ratio).toBeLessThan(0.9);
  });

  test('an overhead press that never comes down to the shoulders is short of range', () => {
    onlyFlagged(analyse('overhead_press', generateClip(overheadPressMovement({ stopShort: 0.1 }), { fps: 30 })), { pressDepth: 'warn' });
  });
});

describe('hack squat', () => {
  test('a machine lift has no bar: depth and tempo come from the hips, and bar checks are not run', () => {
    const review = analyse('hack_squat', generateClip(hackSquatMovement({ thighAboveLevel: -10 }), { fps: 30, reps: 6 }));
    expect(review.reps).toHaveLength(6);
    expect(review.bar.source).toBeNull();
    expect(review.checks.map(c => c.id)).toEqual(LIFT_CHECKS.hack_squat);
    expect(statuses(review)).toMatchObject({ depth: 'pass', heelLift: 'pass', lockout: 'pass' });
    expect(review.velocity).toMatchObject({ status: 'withheld', reason: 'not_calibrated' });
  });
});

describe('noisy and badly filmed clips', () => {
  test('noisy clip abstains for every lift, with a reason and no rep count', () => {
    for (const lift of ['squat', 'rdl', 'deadlift', 'hack_squat'] as const) {
      const review = analyzeLiftSet({ exercise: lift, frames: FIXTURE_CLIPS.noisySquat().frames });
      expect(review.abstained).not.toBeNull();
      expect(review.reps).toEqual([]);
      expect(review.checks).toHaveLength(LIFT_CHECKS[lift].length);
      for (const check of review.checks) expect(check).toMatchObject({ status: 'withheld', confidence: 'low', min: null, max: null });
    }
    expect(checkClipSetup(FIXTURE_CLIPS.noisySquat().frames)).toContain('hard_to_see');
  });

  test('a clip where the legs are hidden in 40 percent of frames is not reviewed', () => {
    const frames: PoseFrame[] = FIXTURE_CLIPS.squat().frames.map((frame, i) => (i % 5 < 2
      ? { ...frame, joints: { ...frame.joints, rightKnee: { ...frame.joints.rightKnee!, confidence: 0.1 }, rightAnkle: { ...frame.joints.rightAnkle!, confidence: 0.1 } } }
      : frame));
    const review = analyzeLiftSet({ exercise: 'squat', frames });
    expect(review.coverage).toBeLessThan(0.7);
    expect(review.abstained).not.toBeNull();
  });

  test('a front-on clip, or one declared as filmed from the front, abstains for the camera angle', () => {
    const frames = FIXTURE_CLIPS.squat().frames.map(frame => ({
      ...frame,
      joints: { ...frame.joints, leftShoulder: { ...frame.joints.rightShoulder!, x: frame.joints.rightShoulder!.x - 0.2 } },
    }));
    const review = analyzeLiftSet({ exercise: 'squat', frames });
    expect(review.setup).toContain('not_side_on');
    expect(review.abstained).toBe('camera_angle');
    expect(review.checks.every(c => c.status === 'withheld' && c.reason === 'camera_angle')).toBe(true);
    const declared = analyzeLiftSet({ exercise: 'squat', frames: FIXTURE_CLIPS.squat().frames, protocol: { view: 'front' } });
    expect(declared.abstained).toBe('camera_angle');
  });

  test('too short a clip asks for a full rep', () => {
    expect(checkClipSetup(FIXTURE_CLIPS.squat().frames.slice(0, 5))).toEqual(['too_short']);
    expect(analyzeLiftSet({ exercise: 'squat', frames: FIXTURE_CLIPS.squat().frames.slice(0, 5) }).abstained).toBe('setup');
  });
});

describe('live sessions', () => {
  test('frames pushed one at a time count reps as they finish and end with the offline result', () => {
    const clip = generateClip(MOVEMENTS.squat, { fps: 15, reps: 3 });
    const session = createLiveLiftSession({ exercise: 'squat' });
    const counts: number[] = [];
    clip.frames.forEach((frame, i) => counts.push(session.push(frame, clip.bar![i]).reps));
    expect(counts[counts.length - 1]).toBe(3);
    counts.slice(1).forEach((count, i) => expect(count).toBeGreaterThanOrEqual(counts[i]! - 1));
    const live = session.finish();
    const offline = analyzeLiftSet({ exercise: 'squat', frames: clip.frames, bar: clip.bar });
    expect(live.protocol.mode).toBe('live');
    expect(live.reps.map(r => r.turnT)).toEqual(offline.reps.map(r => r.turnT));
    expect(statuses(live)).toEqual(statuses(offline));
  });

  test('out-of-order frames are ignored', () => {
    const clip = generateClip(MOVEMENTS.squat, { fps: 15, reps: 1 });
    const session = createLiveLiftSession({ exercise: 'squat' });
    session.push(clip.frames[3]!);
    expect(session.push(clip.frames[2]!)).toEqual({ bar: null, reps: 0 });
  });
});
