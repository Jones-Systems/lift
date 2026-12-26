import { describe, expect, test } from '@jest/globals';
import {
  FIXTURE_CLIPS, LIFT_CHECKS, analyzeLiftSet, checkClipSetup, createLiveLiftSession, findReps, type ExerciseKind,
  preSetIssueText, type FixtureClipId, type Joint, type Landmark, type LiftSetAnalysis, type PoseFrame, type PreSetFrame, type ReviewLift,
} from '../../../src/pose';
import {
  LONG_THIGH_FIGURE, MOVEMENTS, SAMPLE_FIGURE, frontStill, generateClip, hackSquatMovement, overheadPressMovement, squatMovement,
  type FigureModel, type GeneratedClip,
} from '../../../src/pose/fixtures';

const statuses = (review: LiftSetAnalysis) => Object.fromEntries(review.checks.map(c => [c.id, c.status]));
const analyse = (exercise: ExerciseKind, clip: GeneratedClip, extra: object = {}) =>
  analyzeLiftSet({ exercise, frames: clip.frames, bar: clip.bar, ...extra });

describe('pre-set clip setup', () => {
  const ready = { status: 'ready', reasons: [] };
  const unknown = { status: 'cant_tell', reasons: [] };
  const movements = {
    squat: MOVEMENTS.squat, hack_squat: MOVEMENTS.hackSquat, rdl: MOVEMENTS.hinge,
    deadlift: MOVEMENTS.deadlift, bench_press: MOVEMENTS.bench, overhead_press: MOVEMENTS.overheadPress,
  } satisfies Record<ExerciseKind, (typeof MOVEMENTS)['squat']>;

  function preSetFrames(exercise: ExerciseKind = 'deadlift', model?: FigureModel): PreSetFrame[] {
    const clip = generateClip(movements[exercise], { fps: 30, reps: 0, ...(model ? { model } : {}) });
    return clip.frames.map((frame, index) => {
      const bar = clip.bar?.[index];
      return {
        ...frame,
        // A profile where the far shoulder is clear enough to estimate the view.
        joints: { ...frame.joints, leftShoulder: { ...frame.joints.leftShoulder!, confidence: 0.6 } },
        ...(bar ? { bar: { ...bar, source: 'tracked' as const } } : {}),
      };
    });
  }

  const edit = (frame: PreSetFrame, joint: Joint, next?: Partial<Landmark>): PreSetFrame => {
    const joints = { ...frame.joints };
    if (next) joints[joint] = { ...joints[joint]!, ...next };
    else delete joints[joint];
    return { ...frame, joints };
  };

  const check = (frames: PreSetFrame[], exercise: ExerciseKind = 'deadlift') => checkClipSetup(frames, exercise, {});

  test.each(Object.keys(movements) as ExerciseKind[])('%s can be ready from a stable view of its own required points', exercise => {
    expect(check(preSetFrames(exercise), exercise)).toEqual(ready);
  });

  test.each([LONG_THIGH_FIGURE, { ...SAMPLE_FIGURE, torso: 0.34, thigh: 0.21, shin: 0.22 }])(
    'a different segment ratio stays ready in a clear profile', model => {
      expect(check(preSetFrames('deadlift', model))).toEqual(ready);
    },
  );

  test('the far leg cannot stand in for a hidden near hip, knee or ankle', () => {
    const frames = preSetFrames().map(frame => {
      for (const joint of ['leftHip', 'leftKnee', 'leftAnkle'] as const) frame = edit(frame, joint, { confidence: 0.85 });
      return edit(edit(edit(frame, 'rightHip'), 'rightKnee'), 'rightAnkle');
    });
    expect(check(frames)).toEqual({ status: 'not_ready', reasons: [
      { code: 'joint_not_seen', part: 'hip', side: 'right' },
      { code: 'joint_not_seen', part: 'knee', side: 'right' },
      { code: 'joint_not_seen', part: 'ankle', side: 'right' },
    ] });
  });

  test('a reflected camera view keeps the warning and swaps the anatomical side', () => {
    const frames = preSetFrames().map(frame => edit(frame, 'rightKnee'));
    const mirrored = frames.map(frame => ({
      ...frame,
      joints: Object.fromEntries(Object.entries(frame.joints).map(([name, joint]) => [
        name.replace(/^(left|right)/, side => side === 'left' ? 'right' : 'left'), { ...joint, x: 1 - joint.x },
      ])),
      bar: frame.bar?.source === 'tracked' ? { ...frame.bar, x: 1 - frame.bar.x } : frame.bar,
    }));
    const issue = { code: 'joint_not_seen', part: 'knee' } as const;
    expect(check(frames)).toEqual({ status: 'not_ready', reasons: [{ ...issue, side: 'right' }] });
    expect(check(mirrored)).toEqual({ status: 'not_ready', reasons: [{ ...issue, side: 'left' }] });
  });

  test('a side view tolerates far leg occlusion but a front view needs both legs', () => {
    expect(check(preSetFrames().map(frame => edit(edit(frame, 'leftKnee'), 'leftAnkle')))).toEqual(ready);
    const still = frontStill();
    const front = preSetFrames().map(frame => ({ ...still, t: frame.t, bar: frame.bar, joints: {
      ...still.joints,
      leftHeel: { ...still.joints.leftAnkle!, y: 0.82 }, leftToe: { ...still.joints.leftAnkle!, y: 0.85 },
      rightHeel: { ...still.joints.rightAnkle!, y: 0.82 }, rightToe: { ...still.joints.rightAnkle!, y: 0.85 },
    } }));
    expect(checkClipSetup(front, 'deadlift', { view: 'front' })).toEqual(ready);
    expect(checkClipSetup(front.map(frame => edit(frame, 'leftKnee')), 'deadlift', { view: 'front' }))
      .toEqual({ status: 'not_ready', reasons: [{ code: 'joint_not_seen', part: 'knee', side: 'left' }] });
    expect(check(front)).toEqual({ status: 'not_ready', reasons: [{ code: 'wrong_angle', view: 'side' }] });
    expect(checkClipSetup(preSetFrames(), 'deadlift', { view: 'front' }))
      .toEqual({ status: 'not_ready', reasons: [{ code: 'wrong_angle', view: 'front' }] });
  });

  test('intermediate width or an unseen comparison shoulder cannot verify the angle', () => {
    const frames = preSetFrames('squat');
    const intermediate = frames.map(frame => edit(frame, 'leftShoulder', { x: frame.joints.rightShoulder!.x + 0.15 }));
    expect(check(intermediate, 'squat')).toEqual(unknown);
    expect(checkClipSetup(intermediate, 'squat', { view: 'oblique' })).toEqual(unknown);
    expect(check(frames.map(frame => edit(frame, 'leftShoulder')), 'squat')).toEqual(unknown);
  });

  test('points at the edge are reported ahead of occlusion, with the part and side', () => {
    const frames = preSetFrames().map(frame => ({
      ...edit(edit(frame, 'rightKnee'), 'rightHeel', { y: 0.999 }),
      bar: { source: 'tracked' as const, x: 0.99, y: 1.01, confidence: 0.95 },
    }));
    const expected = [
      { code: 'body_cut_off', part: 'foot', side: 'right' }, { code: 'bar_cut_off' },
      { code: 'joint_not_seen', part: 'knee', side: 'right' },
    ] as const;
    expect(check(frames)).toEqual({ status: 'not_ready', reasons: expected });
    expect(expected.map(preSetIssueText)).toEqual([
      'Bring your right foot inside the frame.', 'Bring the bar or weight plate inside the frame.',
      'Move the camera so it can see your right knee.',
    ]);
  });

  test('zoom cues come from measured framing', () => {
    const frames = preSetFrames('squat');
    const close = frames.map(frame => edit(edit(frame, 'rightAnkle', { y: 0.96 }), 'rightShoulder', { y: 0.04 }));
    // Keep the shoulder pair aligned when moving both closer to the top of the frame.
    expect(check(close.map(frame => edit(frame, 'leftShoulder', { y: 0.04 })), 'squat'))
      .toEqual({ status: 'not_ready', reasons: [{ code: 'too_close' }] });
    const far = frames.map(frame => ({
      ...frame,
      joints: Object.fromEntries(Object.entries(frame.joints).map(([name, joint]) => [name, {
        ...joint, x: 0.4 + joint.x * 0.3, y: 0.4 + joint.y * 0.3,
      }])),
    }));
    expect(check(far, 'squat')).toEqual({ status: 'not_ready', reasons: [{ code: 'too_far' }] });
  });

  test('presses need the arm and torso, and overhead alignment also needs the foot', () => {
    const bench = preSetFrames('bench_press');
    expect(check(bench.map(frame => edit(frame, 'rightKnee')), 'bench_press')).toEqual(ready);
    expect(check(bench.map(frame => edit(frame, 'rightWrist')), 'bench_press'))
      .toEqual({ status: 'not_ready', reasons: [{ code: 'joint_not_seen', part: 'wrist', side: 'right' }] });
    const hipHidden = bench.map(frame => edit(edit(frame, 'leftHip', { confidence: 0.7 }), 'rightHip'));
    expect(check(hipHidden, 'bench_press'))
      .toEqual({ status: 'not_ready', reasons: [{ code: 'joint_not_seen', part: 'hip', side: 'right' }] });
    expect(check(preSetFrames('overhead_press').map(frame => edit(frame, 'rightToe', { source: 'inferred' })), 'overhead_press'))
      .toEqual({ status: 'not_ready', reasons: [{ code: 'joint_not_seen', part: 'foot', side: 'right' }] });
  });

  test('an ankle alone cannot clear foot visibility', () => {
    const frames = preSetFrames();
    expect(check(frames.map(frame => edit(edit(frame, 'rightHeel'), 'rightToe')))).toEqual(unknown);
    expect(check(frames.map(frame => edit(frame, 'rightToe')))).toEqual(unknown);
    expect(check(frames.map(frame => edit(frame, 'rightHeel', { confidence: 0.49 })))).toEqual(unknown);
    expect(check(frames.map(frame => edit(frame, 'rightHeel', { source: 'interpolated' }))))
      .toEqual({ status: 'not_ready', reasons: [{ code: 'joint_not_seen', part: 'foot', side: 'right' }] });
  });

  test('low confidence is unknown and inferred or interpolated landmarks are unseen', () => {
    const frames = preSetFrames();
    expect(check(frames.map(frame => edit(frame, 'rightKnee', { confidence: 0.49 })))).toEqual(unknown);
    expect(check(frames.map(frame => edit(frame, 'rightKnee', { x: Number.NaN })))).toEqual(unknown);
    for (const source of ['inferred', 'interpolated'] as const) {
      expect(check(frames.map(frame => edit(frame, 'rightKnee', { source, confidence: 1 }))))
        .toEqual({ status: 'not_ready', reasons: [{ code: 'joint_not_seen', part: 'knee', side: 'right' }] });
    }
    expect(check(frames.map(frame => ({ ...frame, joints: {} })))).toEqual(unknown);
  });

  test('bar observations distinguish occlusion and interpolation from no reliable measurement', () => {
    const frames = preSetFrames();
    for (const source of ['occluded', 'interpolated'] as const) {
      expect(check(frames.map(frame => ({ ...frame, bar: { source } }))))
        .toEqual({ status: 'not_ready', reasons: [{ code: 'bar_not_seen' }] });
    }
    expect(check(frames.map(frame => ({ ...frame, bar: undefined })))).toEqual(unknown);
    expect(check(frames.map(frame => ({ ...frame, bar: { source: 'pose_proxy' } })))).toEqual(unknown);
    expect(check(frames.map(frame => ({ ...frame, bar: { source: 'tracked', confidence: 0.1, x: 0.5, y: 0.7 } }))))
      .toEqual(unknown);
    expect(check(preSetFrames('hack_squat'), 'hack_squat')).toEqual(ready);
  });

  test('brief drops and single occlusions do not flip a stable verdict', () => {
    const frames = preSetFrames();
    const thinned = frames.filter((_, i) => i % 3 !== 1);
    expect(check(thinned)).toEqual(ready);
    expect(check(thinned.map((frame, i) => i === thinned.length - 1 ? edit(frame, 'rightKnee') : frame))).toEqual(ready);
    const mostlyHidden = thinned.map((frame, i) => i === thinned.length - 1 ? frame : edit(frame, 'rightKnee'));
    expect(check(mostlyHidden)).toEqual({ status: 'not_ready', reasons: [{ code: 'joint_not_seen', part: 'knee', side: 'right' }] });
  });

  test('a burst of closely timed observations cannot outvote a longer clear view', () => {
    const frame = preSetFrames()[0]!;
    const clear = Array.from({ length: 10 }, (_, i) => ({ ...frame, t: i * 0.1 }));
    const burst = Array.from({ length: 20 }, (_, i) => ({ ...edit(frame, 'rightKnee'), t: 0.905 + i * 0.005 }));
    expect(check([...clear, ...burst])).toEqual(ready);
  });

  test('a short or stale window cannot report ready', () => {
    const frames = preSetFrames();
    expect(check([])).toEqual(unknown);
    expect(check(frames.slice(-5))).toEqual(unknown);
    expect(check([...frames, { ...frames.at(-1)!, t: 2 }])).toEqual(unknown);
    expect(check([...frames, { ...frames.at(-1)!, t: 1.235, aspectRatio: 0 }])).toEqual(unknown);
    expect(check([...frames, { ...frames.at(-1)!, t: 1.235, aspectRatio: 1 }])).toEqual(unknown);
  });

  test('separately visible joints do not substitute for time when the whole setup is clear', () => {
    const frames = preSetFrames().map(frame => {
      if (frame.t > 0.3 && frame.t < 0.5) return edit(frame, 'rightKnee');
      if (frame.t > 0.85 && frame.t < 1.05) return edit(frame, 'rightAnkle');
      return frame;
    });
    expect(check(frames)).toEqual(unknown);
  });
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
