import { describe, expect, test } from '@jest/globals';
import {
  FIXTURE_CLIPS, LIFT_CHECKS, analyzeLiftSet, assessRepCount, smoothBarTrack, checkClipSetup, checkFilming, createLiveLiftSession, findReps, segmentReps, type ExerciseKind,
  preSetIssueText, type Film, type FixtureClipId, type Joint, type Landmark, type LiftSetAnalysis, type PoseFrame, type PreSetFrame, type PreviewPoseEvent, type ReviewLift,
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
  const unknown = { status: 'cant_tell' };
  const movements = {
    squat: MOVEMENTS.squat, hack_squat: MOVEMENTS.hackSquat, rdl: MOVEMENTS.hinge,
    deadlift: MOVEMENTS.deadlift, bench_press: MOVEMENTS.bench, overhead_press: MOVEMENTS.overheadPress,
  } satisfies Record<ExerciseKind, (typeof MOVEMENTS)['squat']>;

  function preSetFrames(exercise: ExerciseKind = 'deadlift', model?: FigureModel): PreSetFrame[] {
    const clip = generateClip(movements[exercise], { fps: 30, reps: 0, ...(model ? { model } : {}) });
    return clip.frames.map((frame, index) => {
      const bar = clip.bar?.[index];
      return {
        // A profile where the far shoulder is clear enough to estimate the view.
        frame: { ...frame, joints: { ...frame.joints, leftShoulder: { ...frame.joints.leftShoulder!, confidence: 0.6 } } },
        bar: bar ? { point: bar, source: 'tracked' } : null,
      };
    });
  }

  const edit = (sample: PreSetFrame, joint: Joint, next?: Partial<Landmark>): PreSetFrame => {
    const joints = { ...sample.frame.joints };
    if (next) joints[joint] = { ...joints[joint]!, ...next };
    else delete joints[joint];
    return { ...sample, frame: { ...sample.frame, joints } };
  };
  const atTime = ({ frame }: PreSetFrame, t: number, aspectRatio = frame.aspectRatio): PreSetFrame =>
    ({ frame: { ...frame, t, aspectRatio }, bar: null });

  const check = (frames: PreSetFrame[], exercise: ExerciseKind = 'deadlift') => checkClipSetup(frames, exercise, {});
  const film = (frames: PreSetFrame[], extra: Partial<Film> = {}): Film => ({
    frames: frames.map(({ frame }) => frame),
    bar: frames.flatMap(({ bar }) => bar === null ? [] : [bar]),
    protocol: { mode: 'live', view: 'side', nominalFps: 30 },
    previewSignals: { footPoints: true, supportPlane: true, plateTracker: true },
    support: 'flat', calibration: { calibrated: false }, singleSubject: true,
    ...extra,
  });

  test.each(Object.keys(movements) as ExerciseKind[])('%s can be ready from a stable view of its own required points', exercise => {
    const result = check(preSetFrames(exercise), exercise);
    expect(result).toMatchObject(ready);
    expect(result.measurements.rep_count).toEqual(ready);
    expect(result.measurements.trunk_angle).toEqual(ready);
    expect(result.measurements.bar_path).toEqual(exercise === 'hack_squat' ? undefined : ready);
    expect(checkFilming(film(preSetFrames(exercise)), exercise, 'side', ['reps'])).toEqual({
      status: 'ready', confidence: 'medium', measurements: [{ target: 'reps', status: 'framed', confidence: 'medium' }],
    });
  });

  test.each([LONG_THIGH_FIGURE, { ...SAMPLE_FIGURE, torso: 0.34, thigh: 0.21, shin: 0.22 }])(
    'a different segment ratio stays ready in a clear profile', model => {
      expect(check(preSetFrames('deadlift', model))).toMatchObject(ready);
    },
  );

  test('the far leg cannot stand in for a hidden near hip, knee or ankle', () => {
    const frames = preSetFrames().map(frame => {
      for (const joint of ['leftHip', 'leftKnee', 'leftAnkle'] as const) frame = edit(frame, joint, { confidence: 0.85 });
      return edit(edit(edit(frame, 'rightHip'), 'rightKnee'), 'rightAnkle');
    });
    expect(check(frames)).toMatchObject({ status: 'not_ready', reasons: [
      { code: 'joint_not_seen', part: 'hip', side: 'right' },
      { code: 'joint_not_seen', part: 'knee', side: 'right' },
      { code: 'joint_not_seen', part: 'ankle', side: 'right' },
    ] });
  });

  test('a reflected camera view keeps the warning and swaps the anatomical side', () => {
    const frames = preSetFrames().map(frame => edit(frame, 'rightKnee'));
    const mirrored = frames.map(({ frame, bar }) => ({
      frame: { ...frame, joints: Object.fromEntries(Object.entries(frame.joints).map(([name, joint]) => [
        name.replace(/^(left|right)/, side => side === 'left' ? 'right' : 'left'), { ...joint, x: 1 - joint.x },
      ])) },
      bar: bar?.source === 'tracked' ? { ...bar, point: { ...bar.point, x: 1 - bar.point.x } } : bar,
    }));
    const issue = { code: 'joint_not_seen', part: 'knee' } as const;
    expect(check(frames)).toMatchObject({ status: 'not_ready', reasons: [{ ...issue, side: 'right' }] });
    expect(check(mirrored)).toMatchObject({ status: 'not_ready', reasons: [{ ...issue, side: 'left' }] });
  });

  test('a side view tolerates far leg occlusion but a front view needs both legs', () => {
    expect(check(preSetFrames().map(frame => edit(edit(frame, 'leftKnee'), 'leftAnkle')))).toMatchObject(ready);
    const still = frontStill();
    const front = preSetFrames().map(({ frame, bar }) => ({ frame: { ...still, t: frame.t, joints: {
      ...still.joints,
      leftHeel: { ...still.joints.leftAnkle!, y: 0.82 }, leftToe: { ...still.joints.leftAnkle!, y: 0.85 },
      rightHeel: { ...still.joints.rightAnkle!, y: 0.82 }, rightToe: { ...still.joints.rightAnkle!, y: 0.85 },
    } }, bar }));
    expect(checkClipSetup(front, 'deadlift', { view: 'front' })).toMatchObject(ready);
    expect(checkClipSetup(front.map(frame => edit(frame, 'leftKnee')), 'deadlift', { view: 'front' }))
      .toMatchObject({ status: 'not_ready', reasons: [{ code: 'joint_not_seen', part: 'knee', side: 'left' }] });
    expect(check(front)).toMatchObject({ status: 'not_ready', reasons: [{ code: 'wrong_angle', view: 'side' }] });
    expect(checkClipSetup(preSetFrames(), 'deadlift', { view: 'front' }))
      .toMatchObject({ status: 'not_ready', reasons: [{ code: 'wrong_angle', view: 'front' }] });
  });

  test('a wide shoulder pair calls for a side view when the hips cannot confirm it', () => {
    const frames = preSetFrames('squat');
    const intermediate = frames.map(sample => edit(sample, 'leftShoulder', { x: sample.frame.joints.rightShoulder!.x + 0.15 }));
    expect(check(intermediate, 'squat')).toMatchObject({ status: 'not_ready', reasons: [{ code: 'wrong_angle', view: 'side' }] });
    expect(checkClipSetup(intermediate, 'squat', { view: 'oblique' })).toMatchObject({
      ...unknown, reasons: expect.arrayContaining([{ code: 'angle_uncertain' }]),
    });
    expect(check(frames.map(frame => edit(frame, 'leftShoulder')), 'squat')).toMatchObject({
      ...unknown, reasons: expect.arrayContaining([{ code: 'angle_uncertain' }, { code: 'side_unresolved' }]),
    });
  });

  test('observed hip geometry can confirm a leg profile with a weak far shoulder', () => {
    const frames = preSetFrames().map(frame => edit(edit(frame, 'leftHip', { confidence: 0.7 }), 'leftShoulder', { confidence: 0.4 }));
    expect(check(frames)).toMatchObject(ready);
    expect(check(frames.map(frame => edit(frame, 'rightKnee')))).toMatchObject({
      status: 'not_ready', reasons: [{ code: 'joint_not_seen', part: 'knee', side: 'right' }],
    });
  });

  test('points at the edge are reported ahead of occlusion, with the part and side', () => {
    const frames = preSetFrames().map(frame => ({
      ...edit(edit(edit(frame, 'rightKnee'), 'rightHeel', { y: 0.999 }), 'rightAnkle', { y: 0.999 }),
      bar: { source: 'tracked' as const, point: { t: frame.frame.t, x: 0.99, y: 1, confidence: 0.95 } },
    }));
    const core = [
      { code: 'body_cut_off', part: 'ankle', side: 'right' },
      { code: 'joint_not_seen', part: 'knee', side: 'right' },
    ] as const;
    const midfoot = [{ code: 'body_cut_off', part: 'foot', side: 'right' }, { code: 'bar_cut_off' }] as const;
    expect(check(frames)).toMatchObject({ status: 'not_ready', reasons: core, measurements: {
      midfoot_alignment: { status: 'not_ready', reasons: midfoot },
      bar_path: { status: 'not_ready', reasons: [{ code: 'bar_cut_off' }] },
    } });
    expect([...core, ...midfoot].map(preSetIssueText)).toEqual([
      'Bring your right ankle inside the frame.', 'Move the camera so it can see your right knee.',
      'Bring your right foot inside the frame.', 'Bring the bar or weight plate inside the frame.',
    ]);
  });

  test('zoom cues come from measured framing', () => {
    const frames = preSetFrames('squat');
    const close = frames.map(frame => edit(edit(frame, 'rightAnkle', { y: 0.96 }), 'rightShoulder', { y: 0.04 }));
    // Keep the shoulder pair aligned when moving both closer to the top of the frame.
    expect(check(close.map(frame => edit(frame, 'leftShoulder', { y: 0.04 })), 'squat'))
      .toMatchObject({ status: 'not_ready', reasons: [{ code: 'too_close' }] });
    const far = frames.map(({ frame, bar }) => ({
      frame: { ...frame, joints: Object.fromEntries(Object.entries(frame.joints).map(([name, joint]) => [name, {
        ...joint, x: 0.4 + joint.x * 0.3, y: 0.4 + joint.y * 0.3,
      }])) }, bar,
    }));
    expect(check(far, 'squat')).toMatchObject({ status: 'not_ready', reasons: [{ code: 'too_far' }] });
  });

  test('presses need the arm and torso, and overhead alignment also needs the foot', () => {
    const bench = preSetFrames('bench_press');
    expect(check(bench.map(frame => edit(frame, 'rightKnee')), 'bench_press')).toMatchObject(ready);
    expect(check(bench.map(frame => edit(frame, 'rightWrist')), 'bench_press'))
      .toMatchObject({ status: 'not_ready', reasons: [{ code: 'joint_not_seen', part: 'wrist', side: 'right' }] });
    const hipHidden = bench.map(frame => edit(edit(frame, 'leftHip', { confidence: 0.7 }), 'rightHip'));
    expect(check(hipHidden, 'bench_press'))
      .toMatchObject({ status: 'not_ready', reasons: [{ code: 'joint_not_seen', part: 'hip', side: 'right' }], measurements: {
        elbow_angle: ready,
      } });
    expect(check(preSetFrames('overhead_press').map(frame => edit(frame, 'rightToe', { source: 'inferred' })), 'overhead_press'))
      .toMatchObject({ ...ready, measurements: { midfoot_alignment: {
        status: 'not_ready', reasons: [{ code: 'joint_not_seen', part: 'foot', side: 'right' }],
      } } });
  });

  test('missing foot points keep heel and mid-foot uncertain and leave joint measurements ready', () => {
    const frames = preSetFrames('squat');
    const footUnknown = { ...unknown, reasons: [{ code: 'joint_uncertain', part: 'foot', side: 'right' }] };
    for (const hide of [
      (frame: PreSetFrame) => edit(edit(frame, 'rightHeel'), 'rightToe'),
      (frame: PreSetFrame) => edit(frame, 'rightToe'),
      (frame: PreSetFrame) => edit(frame, 'rightHeel', { confidence: 0.49 }),
    ]) {
      expect(check(frames.map(hide), 'squat')).toMatchObject({ ...ready, measurements: {
        hip_angle: ready, knee_angle: ready, bar_path: ready, heel_lift: footUnknown, midfoot_alignment: footUnknown,
      } });
    }
    expect(check(frames.map(frame => edit(frame, 'rightHeel', { source: 'interpolated' })), 'squat'))
      .toMatchObject({ ...ready, measurements: { heel_lift: {
        status: 'not_ready', reasons: [{ code: 'joint_not_seen', part: 'foot', side: 'right' }],
      } } });
  });

  test('low confidence is unknown and inferred or interpolated landmarks are unseen', () => {
    const frames = preSetFrames();
    const kneeUnknown = { ...unknown, reasons: [{ code: 'joint_uncertain', part: 'knee', side: 'right' }] };
    expect(check(frames.map(frame => edit(frame, 'rightKnee', { confidence: 0.49 })))).toMatchObject(kneeUnknown);
    expect(check(frames.map(frame => edit(frame, 'rightKnee', { x: Number.NaN })))).toMatchObject(kneeUnknown);
    for (const source of ['inferred', 'interpolated'] as const) {
      expect(check(frames.map(frame => edit(frame, 'rightKnee', { source, confidence: 1 }))))
        .toMatchObject({ status: 'not_ready', reasons: [{ code: 'joint_not_seen', part: 'knee', side: 'right' }] });
    }
    expect(check(frames.map(sample => ({ ...sample, frame: { ...sample.frame, joints: {} } })))).toMatchObject(unknown);
  });

  test('bar observations distinguish occlusion and interpolation from no reliable measurement', () => {
    const frames = preSetFrames();
    const point = (t: number, confidence: number) => ({ t, confidence, x: 0.5, y: 0.7 });
    const occluded = frames.map(sample => ({ ...sample, bar: { source: 'occluded' as const, t: sample.frame.t } }));
    const interpolated = frames.map(sample => ({ ...sample, bar: { source: 'interpolated' as const, point: point(sample.frame.t, 1) } }));
    for (const obscured of [occluded, interpolated]) expect(check(obscured))
      .toMatchObject({ ...ready, measurements: { bar_path: { status: 'not_ready', reasons: [{ code: 'bar_not_seen' }] } } });
    const noBar = { ...unknown, reasons: [{ code: 'bar_unavailable' }] };
    expect(check(frames.map(frame => ({ ...frame, bar: null })))).toMatchObject({
      ...ready, measurements: { hip_angle: ready, bar_path: noBar, midfoot_alignment: noBar },
    });
    expect(check(frames.map(sample => ({ ...sample, bar: { source: 'tracked', point: point(sample.frame.t, 0.1) } }))))
      .toMatchObject({ ...ready, measurements: { bar_path: { ...unknown, reasons: [{ code: 'bar_uncertain' }] } } });
    expect(check(preSetFrames('hack_squat'), 'hack_squat').measurements.bar_path).toBeUndefined();
  });

  test('brief drops and single occlusions do not flip a stable verdict', () => {
    const frames = preSetFrames();
    const thinned = frames.filter((_, i) => i % 3 !== 1);
    expect(check(thinned)).toMatchObject(ready);
    expect(check(thinned.map((frame, i) => i === thinned.length - 1 ? edit(frame, 'rightKnee') : frame))).toMatchObject(ready);
    const mostlyHidden = thinned.map((frame, i) => i === thinned.length - 1 ? frame : edit(frame, 'rightKnee'));
    expect(check(mostlyHidden)).toMatchObject({ status: 'not_ready', reasons: [{ code: 'joint_not_seen', part: 'knee', side: 'right' }] });
  });

  test('a burst of closely timed observations cannot outvote a longer clear view', () => {
    const frame = preSetFrames()[0]!;
    const clear = Array.from({ length: 10 }, (_, i) => atTime(frame, i * 0.1));
    const burst = Array.from({ length: 20 }, (_, i) => atTime(edit(frame, 'rightKnee'), 0.905 + i * 0.005));
    expect(check([...clear, ...burst])).toMatchObject(ready);
  });

  test('a short or stale window cannot report ready', () => {
    const frames = preSetFrames();
    const short = { ...unknown, reasons: [{ code: 'window_too_short' }] };
    expect(check([])).toMatchObject(short);
    expect(check(frames.slice(-5))).toMatchObject(short);
    expect(check([...frames, atTime(frames.at(-1)!, 2)])).toMatchObject(short);
    expect(check([...frames, atTime(frames.at(-1)!, 1.235, 0)])).toMatchObject({
      ...unknown, reasons: [{ code: 'frame_shape_unknown' }],
    });
    expect(check([...frames, atTime(frames.at(-1)!, 1.235, 1)])).toMatchObject(short);
  });

  test('separately visible joints do not substitute for time when the whole setup is clear', () => {
    const frames = preSetFrames().map(frame => {
      if (frame.frame.t > 0.3 && frame.frame.t < 0.5) return edit(frame, 'rightKnee');
      if (frame.frame.t > 0.85 && frame.frame.t < 1.05) return edit(frame, 'rightAnkle');
      return frame;
    });
    expect(check(frames)).toMatchObject({ ...unknown, reasons: [{ code: 'visibility_changes' }] });
  });

  test('a hidden ankle affects the knee estimate and leaves hip and trunk framing usable', () => {
    const frames = preSetFrames().map(frame => edit(frame, 'rightAnkle'));
    const ankle = { status: 'not_ready', reasons: [{ code: 'joint_not_seen', part: 'ankle', side: 'right' }] };
    expect(check(frames)).toMatchObject({ ...ankle, measurements: {
      rep_count: ready, trunk_angle: ready, hip_angle: ready, knee_angle: ankle, bar_path: ready,
    } });
  });

  test('the filming contract deduplicates in order and can frame the core without optional detectors', () => {
    const signals = { footPoints: false, supportPlane: false, plateTracker: false };
    const input = film(preSetFrames('squat'), { previewSignals: signals, bar: [] });
    expect(checkFilming(input, 'squat', 'side', ['reps', 'heel', 'kneeInteriorDeg', 'reps', 'ascent',
      'trunkThighBendDeg', 'flatFootShinDeg', 'midfootTurnShareHeight', 'pelvisThighFlexionDeg'])).toEqual({
      status: 'ready', confidence: 'medium', measurements: [
        { target: 'reps', status: 'framed', confidence: 'medium' },
        { target: 'heel', status: 'unavailable', reason: 'unsupported' },
        { target: 'kneeInteriorDeg', status: 'framed', confidence: 'medium' },
        { target: 'ascent', status: 'unavailable', reason: 'unsupported' },
        { target: 'trunkThighBendDeg', status: 'framed', confidence: 'medium' },
        { target: 'flatFootShinDeg', status: 'unavailable', reason: 'unsupported' },
        { target: 'midfootTurnShareHeight', status: 'unavailable', reason: 'unsupported' },
        { target: 'pelvisThighFlexionDeg', status: 'unavailable', reason: 'unsupported' },
      ],
    });
  });

  test('foot, support and plate evidence are distinct from calibration and the core frame', () => {
    const input = film(preSetFrames('squat'));
    const targets = ['heel', 'flatFootShinDeg', 'midfootMaxShareHeight', 'ascent', 'speed'] as const;
    const readyFoot = { status: 'framed', confidence: 'medium' };
    const checkTargets = (changes: Partial<Film>) => checkFilming({ ...input, ...changes }, 'squat', 'side', targets);
    expect(checkTargets({})).toMatchObject({ status: 'ready', measurements: [
      { target: 'heel', ...readyFoot }, { target: 'flatFootShinDeg', ...readyFoot },
      { target: 'midfootMaxShareHeight', ...readyFoot }, { target: 'ascent', ...readyFoot },
      { target: 'speed', status: 'not_sure', reason: 'not_calibrated' },
    ] });
    expect(checkTargets({ calibration: { calibrated: true, plateDiameterMm: 450, plateDiameterFrameHeight: 0.3 } })
      .measurements.at(-1)).toEqual({ target: 'speed', ...readyFoot });
    for (const support of ['unknown', 'raised'] as const) {
      expect(checkTargets({ support }).measurements.slice(0, 3)).toEqual(targets.slice(0, 3).map(target =>
        ({ target, status: 'not_sure', reason: 'uncertain_contact' })));
    }
    expect(checkTargets({ bar: [] })).toMatchObject({ status: 'ready', measurements: [
      { target: 'heel', ...readyFoot }, { target: 'flatFootShinDeg', ...readyFoot },
      { target: 'midfootMaxShareHeight', status: 'not_sure', reason: 'bar_not_seen' },
      { target: 'ascent', status: 'not_sure', reason: 'bar_not_seen' },
      { target: 'speed', status: 'not_sure', reason: 'not_calibrated' },
    ] });
  });

  test('fixes identify a hidden foot or plate when the corresponding detector is running', () => {
    const frames = preSetFrames('squat').map(frame => edit(frame, 'rightToe'));
    const input = film(frames, { bar: frames.map(({ frame }) => ({ source: 'occluded', t: frame.t })) });
    expect(checkFilming(input, 'squat', 'side', ['reps', 'heel', 'ascent'])).toEqual({
      status: 'ready', confidence: 'medium', measurements: [
        { target: 'reps', status: 'framed', confidence: 'medium' },
        { target: 'heel', status: 'unavailable', reason: 'joints_not_seen', fix: {
          code: 'foot_hidden', side: 'right', message: 'Move the camera so it can see your right foot.',
        } },
        { target: 'ascent', status: 'unavailable', reason: 'bar_not_seen', fix: {
          code: 'plate_hidden', message: 'Move the camera so it can see the bar or weight plate.',
        } },
      ],
    });
  });

  test('a failed core exposes certain fixes but cannot advertise framed measurements', () => {
    const frames = preSetFrames('squat').map(frame => edit(frame, 'rightKnee'));
    const kneeFix = { code: 'joint_hidden', side: 'right', joint: 'rightKnee', message: 'Move the camera so it can see your right knee.' };
    expect(checkFilming(film(frames), 'squat', 'side', ['reps', 'kneeInteriorDeg', 'trunkLeanDeg', 'ascent'])).toEqual({
      status: 'not_ready', confidence: 'medium', fixes: [kneeFix], measurements: [
        { target: 'reps', status: 'not_sure', reason: 'setup' },
        { target: 'kneeInteriorDeg', status: 'unavailable', reason: 'joints_not_seen', fix: kneeFix },
        { target: 'trunkLeanDeg', status: 'not_sure', reason: 'setup' },
        { target: 'ascent', status: 'not_sure', reason: 'setup' },
      ],
    });
  });

  test('the requested angle or an uncertain identity cannot stand in for verified live observations', () => {
    const frames = preSetFrames();
    const uncertainAngle = frames.map(frame => edit(edit(frame, 'leftShoulder', { confidence: 0.4 }), 'leftHip', { confidence: 0.4 }));
    expect(checkFilming(film(uncertainAngle), 'deadlift', 'side', ['reps']))
      .toEqual({ status: 'not_sure', confidence: 'low', reason: 'unknown_view', measurements: [
        { target: 'reps', status: 'not_sure', reason: 'unknown_view' },
      ] });
    for (const singleSubject of [null, false]) {
      expect(checkFilming(film(frames, { singleSubject }), 'deadlift', 'side', ['reps']))
        .toMatchObject({ status: 'not_sure', confidence: 'low', reason: 'identity_uncertain' });
    }
    const front = frames.map(({ frame }) => ({ frame: { ...frontStill(), t: frame.t }, bar: null }));
    expect(checkFilming(film(front), 'deadlift', 'side', ['reps'])).toMatchObject({
      status: 'not_ready', fixes: [{ code: 'not_side_on' }], measurements: [{ target: 'reps', status: 'not_sure', reason: 'setup' }],
    });
  });

  test('the filming contract rejects invalid pose clocks and holds only plate targets for a bad plate clock', () => {
    const frames = preSetFrames();
    const input = film(frames);
    expect(checkFilming({ ...input, frames: [...input.frames, input.frames[0]!] }, 'deadlift', 'side', ['reps']))
      .toMatchObject({ status: 'not_sure', reason: 'invalid_input' });
    expect(checkFilming({ ...input, bar: [{ source: 'occluded', t: 0.051 }] }, 'deadlift', 'side', ['reps', 'ascent']))
      .toMatchObject({ status: 'ready', measurements: [
        { target: 'reps', status: 'framed' }, { target: 'ascent', status: 'not_sure', reason: 'invalid_input' },
      ] });
  });

  test('preview-shaped samples at 5 Hz survive jitter and restart on clock or sequence gaps', () => {
    const sample = preSetFrames()[0]!;
    const signals = { footPoints: false, supportPlane: false, plateTracker: false };
    const frames: PreviewPoseEvent[] = [0, 0.205, 0.411, 0.604, 0.81, 1.016].map((t, i) => ({
      ...atTime(sample, t), schema: 'movement.preview-pose/v1', sessionId: 'preview', sequence: i + 1,
      singleSubject: true, view: 'side', signals, actualFps: 5,
    }));
    expect(check(frames)).toMatchObject(ready);
    expect(check(frames.map(frame => ({ ...frame, view: 'unknown' })))).toMatchObject({
      status: 'cant_tell', reasons: [{ code: 'angle_uncertain' }],
    });
    expect(checkFilming(film(frames, { previewSignals: signals, protocol: { ...film(frames).protocol, view: 'unknown' } }),
      'deadlift', 'side', ['reps', 'ascent', 'heel'])).toEqual({
      status: 'not_sure', confidence: 'low', reason: 'unknown_view', measurements: [
        { target: 'reps', status: 'not_sure', reason: 'unknown_view' },
        { target: 'ascent', status: 'unavailable', reason: 'unsupported' },
        { target: 'heel', status: 'unavailable', reason: 'unsupported' },
      ],
    });
    const latest = frames.at(-1)!;
    const next = { ...latest, ...atTime(latest, 1.22), sequence: latest.sequence + 1 };
    expect(check([...frames, next])).toMatchObject(ready);
    const unknown = { status: 'cant_tell', reasons: [{ code: 'window_too_short' }] };
    expect(check([...frames, { ...next, sequence: next.sequence + 1 }])).toMatchObject(unknown);
    expect(check([...frames, { ...next, ...atTime(latest, 1.516) }])).toMatchObject(unknown);
    expect(check([...frames, { ...next, ...atTime(latest, 0.9) }])).toMatchObject(unknown);
    expect(check([...frames, { ...next, sessionId: 'new-preview' }])).toMatchObject(unknown);
  });

  test('widely spaced detections cannot fill unsampled time', () => {
    const frame = preSetFrames()[0]!;
    expect(check([0, 0.39, 0.8].map(t => atTime(frame, t)))).toMatchObject({ status: 'cant_tell' });
  });
});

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

  test.each([15, 30])('times paused turns from arrival at %i fps, including uneven sets and dropped frames', fps => {
    for (const exercise of ['squat', 'bench_press', 'deadlift', 'overhead_press'] as const) {
      const movement = { squat: MOVEMENTS.squat, bench_press: MOVEMENTS.bench,
        deadlift: MOVEMENTS.deadlift, overhead_press: MOVEMENTS.overheadPress }[exercise];
      for (const count of [1, 3, 7]) {
        const clip = generateClip(movement, { fps, reps: count, timing: i => ({
          pauseS: 0.8, eccentricS: i % 2 ? 1.2 : 1.7, concentricS: i % 2 ? 1.5 : 1,
        }) });
        const frames = clip.frames.filter((_, i) => i % 6 !== 2);
        const reps = findReps(frames, exercise)!;
        expect(reps).toHaveLength(count);
        reps.forEach((rep, i) => expect(Math.abs(rep.turnT - clip.truth.reps[i]!.turnT)).toBeLessThanOrEqual(0.2));
      }
    }
  });

  test.each(['top', 'bottom'] as const)('requires departure and return at the %s and ignores a shorter attempt', start => {
    const read = (heights: number[]) => segmentReps({
      t: heights.map((_, i) => i / 5), y: heights.map(h => start === 'top' ? h : 1 - h),
    }, start, 0.2);
    expect(read([0, 0, 0, 0.4, 1, 0.6, 0.25])).toEqual([]);
    expect(read([0.4, 0.4, 0.4, 0.8, 1, 0.6, 0])).toEqual([]);
    const reps = read([0, 0, 0, 0.4, 1, 0.6, 0, 0.4, 0.7, 0.4, 0, 0.4, 1, 0.6, 0]);
    expect(reps.map(r => r.turnT)).toEqual([0.8, 2.4]);
  });

  test('a stationary deadlift tap cannot supply bar measures for shoulder-based reps', () => {
    const clip = generateClip(MOVEMENTS.deadlift, { fps: 30, reps: 3 });
    const bar = clip.bar!.map(p => ({ ...p, y: clip.bar![0]!.y }));
    const review = analyse('deadlift', clip, { bar });
    expect(review.reps).toHaveLength(3);
    expect(review.bar.source).toBeNull();
    expect(review.reps.every(rep => rep.bar === null && rep.velocity.status === 'withheld')).toBe(true);
  });

  test('a lost tap or a top-first hinge cannot establish a stationary-bar deadlift', () => {
    const pull = generateClip(MOVEMENTS.deadlift, { fps: 30, reps: 3 });
    expect(analyse('deadlift', pull, { bar: pull.bar!.slice(0, 5) }).reps).toEqual([]);
    const hinge = generateClip(MOVEMENTS.hinge, { fps: 30, reps: 3 });
    const bar = hinge.bar!.map(p => ({ ...p, y: hinge.bar![0]!.y }));
    expect(analyse('deadlift', hinge, { bar }).reps).toEqual([]);
  });

  test('a near miss at either end of a repeat withholds the total and keeps replay available', () => {
    for (const fps of [15, 30]) for (const exercise of ['squat', 'bench_press', 'deadlift', 'overhead_press'] as const) {
      const top = exercise === 'squat' || exercise === 'bench_press';
      const frames: PoseFrame[] = [];
      const bar: { t: number; x: number; y: number; confidence: number }[] = [];
      function move(from: number, to: number) {
        for (let i = 1; i <= fps; i += 1) {
          const t = frames.length / fps;
          const u = from + (to - from) * (1 - Math.cos(Math.PI * i / fps)) / 2;
          const y = top ? 0.25 + 0.32 * u : 0.75 - 0.32 * u;
          const joint = (v: number) => ({ x: 0.5, y: v, confidence: 1 });
          frames.push({ t, aspectRatio: 1, joints: { leftShoulder: joint(0.2), leftHip: joint(0.4), leftKnee: joint(0.6) } });
          bar.push({ t, x: 0.5, y, confidence: 1 });
        }
      }
      const options = () => ({ bar: smoothBarTrack(bar, { aspectRatio: 1 }) });
      move(0, 0);
      for (let i = 1; i <= 15; i += 1) {
        move(0, 1);
        move(1, 0);
        if ([2, 5, 6, 15].includes(i)) expect(assessRepCount(frames, exercise, options()).count).toBe(i);
      }
      const height = top ? 1 : 0.84;
      move(0, height);
      move(height, top ? 0.12 : 0);
      expect(findReps(frames, exercise, options())).toHaveLength(16);
      expect(assessRepCount(frames, exercise, options())).toMatchObject({
        count: null, reason: 'incomplete_cycles', wholeSetSeen: 'not_sure', turnaroundsSec: [],
      });
    }
  });

  test('brackets a slow grind, a hold and a touch-and-go using the observed frame times', () => {
    for (const fps of [15, 30]) for (const exercise of ['squat', 'bench_press', 'deadlift', 'overhead_press'] as const) {
      const top = exercise === 'squat' || exercise === 'bench_press';
      const frames: PoseFrame[] = [];
      const bar = [];
      for (let i = 0; i <= 9 * fps; i += 1) {
        if (i % 7 === 3) continue;
        const t = i / fps;
        const u = t < 1 ? 0 : t < 4 ? (t - 1) / 3 : t < 5 ? 1 : t < 6 ? 6 - t : t < 7 ? 0 : t < 8 ? t - 7 : 9 - t;
        const y = (top ? 0.3 : 0.7) + (top ? 1 : -1) * 0.16 * (1 - Math.cos(u * Math.PI));
        const joint = (v: number) => ({ x: 0.5, y: v, confidence: 1 });
        frames.push({ t, aspectRatio: 1, joints: { leftHip: joint(0.4), leftShoulder: joint(0.2), leftKnee: joint(0.6) } });
        bar.push({ t, x: 0.5, y, vx: 0, vy: 0, status: 'measured' as const });
      }
      const decision = assessRepCount(frames, exercise, { bar });
      expect(decision.count).toBe(2);
      if (decision.count === null) throw Error('missing count');
      const [held, touch] = decision.timing!;
      // At 15 Hz the combined boundary uncertainty on the grind exceeds
      // the duration budget. The independently bracketed turns survive.
      if (fps === 15) expect(held).toEqual({ turn: expect.any(Object) });
      const phases = [[held?.pause, 1], [held?.lifting, top ? 1 : 3], [held?.lowering, top ? 3 : 1]] as const;
      for (const [range, expected] of [[held?.turn, 4], [touch?.turn, 8], ...(fps === 30 ? phases : [])] as const) {
        expect(range).toBeDefined();
        expect(Math.abs(range!.estimate - expected)).toBeLessThanOrEqual(0.200001);
        expect(range!.upper - range!.lower).toBeLessThanOrEqual(0.400001);
      }
      // No observed return to rest after the second turn.
      expect(touch?.pause).toBeUndefined();
      const gap = bar.map(p => ({ ...p, interpolated: p.t > 2 && p.t < 2.3 }));
      const blocked = assessRepCount(frames, exercise, { bar: gap });
      expect(blocked.count).toBe(2);
      if (blocked.count !== null) expect(blocked.timing?.[0]?.lifting).toBeUndefined();
      const duplicate = assessRepCount(frames, exercise, { bar: [bar[0]!, ...bar] });
      expect(duplicate).toMatchObject({ count: 2, timing: [null, null] });
    }
  });

  test('the whole-set count chooses one timeline and withholds a disagreement', () => {
    const clip = generateClip(MOVEMENTS.deadlift, { reps: 3, fps: 30 });
    const { frames, truth } = clip;
    const bar = clip.bar!;
    const decide = (points: typeof bar, poses = frames) => assessRepCount(poses, 'deadlift', {
      bar: smoothBarTrack(points, { aspectRatio: truth.aspectRatio }),
    });
    expect(decide(bar)).toMatchObject({ count: 3, confidence: 'high', reason: 'agreement', wholeSetSeen: 'yes' });
    const still = bar.map(p => ({ ...p, y: bar[0]!.y }));
    const body = assessRepCount(frames, 'deadlift');
    expect(body).toMatchObject({ count: 3, source: 'body', timing: [null, null, null] });
    expect(decide(still)).toEqual({ ...body, reason: 'bar_still' });
    expect(decide(bar.slice(0, 12))).toEqual({ ...body, reason: 'bar_lost' });
    const mid = truth.reps[1]!;
    const hide = (p: { t: number }) => p.t < mid.startT || p.t > mid.endT;
    expect(decide(bar.filter(hide))).toEqual({ ...body, reason: 'bar_lost' });
    expect(decide(bar.filter(hide), frames.filter(hide))).toEqual({
      count: null, source: null, turnaroundsSec: [], wholeSetSeen: 'no', confidence: 'low', reason: 'hidden_interval',
    });
    const two = bar.map(p => hide(p) ? p : { ...p, y: bar[0]!.y });
    expect(decide(two)).toMatchObject({ count: null, reason: 'disagreement', confidence: 'low', wholeSetSeen: 'not_sure' });
    expect(analyse('deadlift', clip, { bar: two }).countAssessment).toEqual(decide(two));
  });

  test('a cut edge makes the count uncertain even with complete cycles elsewhere', () => {
    const clip = generateClip(MOVEMENTS.squat, { reps: 3, fps: 30 });
    const { frames, truth } = clip;
    expect(assessRepCount(frames.filter(f => f.t >= truth.reps[0]!.turnT), 'squat'))
      .toMatchObject({ count: null, reason: 'start_cut', wholeSetSeen: 'no' });
    expect(assessRepCount(frames.filter(f => f.t <= truth.reps[2]!.turnT), 'squat'))
      .toMatchObject({ count: null, reason: 'end_cut', wholeSetSeen: 'no' });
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

test.each(['deadlift', 'squat'] as const)('only direct evidence of stillness contradicts a moving %s signal', exercise => {
  const clip = generateClip(MOVEMENTS[exercise], { reps: 3, fps: 30 });
  const initial = clip.frames[0]!.joints;
  const still = clip.bar!.map(({ t }) => ({ ...clip.bar![0]!, t }));
  const frozen = clip.frames.map(f => ({ ...f, joints: initial }));
  const wrist = (hand?: Landmark) => clip.frames.map(f => ({
    ...f, joints: { ...f.joints, leftWrist: undefined, rightWrist: hand },
  }));
  const fixed = initial.rightWrist!;
  const decide = (frames: PoseFrame[], bar = still) => analyse(exercise, clip, { frames, bar }).countAssessment;
  expect(decide(frozen, [...clip.bar!])).toMatchObject({ count: null, reason: 'disagreement' });
  expect(decide(wrist(fixed))).toMatchObject({ count: null, reason: 'disagreement' });
  for (const hand of [undefined, { ...fixed, confidence: 0.5 }, { ...fixed, source: 'inferred' as const }]) {
    expect(decide(wrist(hand))).toMatchObject({ count: 3, reason: 'bar_still' });
  }
  const interrupted = wrist(fixed).map((f, i) => i < 60 || i > 80 ? f : { ...f, joints: { ...f.joints, rightWrist: undefined } });
  expect(interrupted.filter(f => f.joints.rightWrist).length).toBeGreaterThan(0.9 * clip.frames.length);
  expect(decide(interrupted).count).toBe(3);
  expect(decide(wrist(fixed), still.map(p => ({ ...p, confidence: 0.6 }))).count).toBe(3);
});

describe('complete attempts and final approaches', () => {
  function challenge(exercise: ExerciseKind, fps: number, mode: string, position = 0, height = 1, hold = 0) {
    const frames: PoseFrame[] = [];
    const bar: { t: number; x: number; y: number; confidence: number }[] = [];
    const turns: number[] = [];
    const top = exercise !== 'deadlift';
    const quick = mode === 'quickTouch';
    const joint = (y: number) => ({ x: 0.5, y, confidence: 1 });
    function move(seconds: number, from: number, to: number) {
      const count = Math.round(seconds * fps);
      for (let i = 1; i <= count; i += 1) {
        const t = frames.length / fps;
        const u = from + (to - from) * (1 - Math.cos(Math.PI * i / count)) / 2;
        const y = top ? 0.29 + 0.32 * u : 0.74 - 0.32 * u;
        const hip = exercise === 'squat' ? 0.45 + 0.27 * u : 0.56 - 0.1 * u;
        const shoulder = exercise === 'squat' ? hip - 0.2 : 0.43 - 0.23 * u;
        frames.push({ t, aspectRatio: 1, joints: { leftHip: joint(hip), leftShoulder: joint(shoulder),
          leftKnee: joint(mode === 'variable' && turns.length === 1 ? 0.83 : 0.68), leftWrist: joint(y), leftElbow: joint(0.44) } });
        bar.push({ t, ...joint(y) });
      }
    }
    move(0.7, 0, 0);
    for (let rep = 0; rep < (mode === 'short' ? 3 : 2); rep += 1) {
      const target = rep === position;
      const h = target ? height : 1;
      if (target && mode === 'dip') { move(1, 0, 0.99); move(0.35, 0.99, 0.72); move(0.6, 0.72, 1); }
      else if (target && (mode === 'stall' || mode === 'creep')) {
        const stalled = mode === 'stall' ? 0.985 : 0.999;
        move(1, 0, stalled); move(1.5, stalled, stalled); move(0.5, stalled, 1);
      }
      else if (target && mode === 'rise') { move(0.6, 0, 0.5); move(hold, 0.5, 0.5); move(0.6, 0.5, 1); }
      else move(quick ? 0.38 : mode === 'slow' ? 6 : 1.2, 0, h);
      if (h === 1) turns.push((frames.length - 1) / fps);
      if (!quick) move(target && mode === 'peak' ? hold : 0.25, h, h);
      if (target && mode === 'return') { move(0.5, 1, 0.5); move(hold, 0.5, 0.5); move(0.5, 0.5, 0); }
      else move(quick ? 0.38 : mode === 'slow' ? 5 : 1, h, 0);
      if (!quick) move(target && mode === 'rest' ? hold : 0.4, 0, 0);
    }
    move(0.7, 0, 0);
    const decision = assessRepCount(frames, exercise, { bar: smoothBarTrack(bar, { aspectRatio: 1 }) });
    if (decision.count !== null) {
      expect(decision.count).toBe(turns.length);
      decision.timing?.forEach((item, i) => {
        if (!item) return;
        expect(item.turn.lower).toBeLessThanOrEqual(turns[i]! + 1e-9);
        expect(item.turn.upper).toBeGreaterThanOrEqual(turns[i]! - 1e-9);
      });
    }
    return decision;
  }

  test.each(['deadlift', 'squat', 'rdl', 'bench_press'] as const)('%s checks before, inside and after a repeat', exercise => {
    for (const fps of [15, 30]) {
      for (const position of [0, 1]) for (const mode of ['peak', 'rise', 'return', 'rest']) for (const hold of [13, 25]) {
        expect(challenge(exercise, fps, mode, position, 1, hold).count).toBe(2);
      }
      for (const position of [0, 1]) expect(challenge(exercise, fps, 'pair', position, 0.78).count).toBeNull();
      for (const mode of ['dip', 'stall', 'creep', 'slow', 'variable', 'quickTouch']) {
        const decision = challenge(exercise, fps, mode);
        expect(decision.count).toBe(2);
        if (decision.count !== null && ['dip', 'stall', 'creep'].includes(mode)) expect(decision.timing?.[0]).toBeNull();
      }
      for (const position of [0, 1, 2]) for (const h of [0.7, 0.78, 0.84, 0.9, 0.95, 0.99, 0.999]) {
        expect(challenge(exercise, fps, 'short', position, h).count).toBeNull();
      }
    }
  });
});

describe('gaps that can hide cycles', () => {
  function presses(fps: number, missing = 0, fast?: number, shortReturn = 0) {
    const frames: PoseFrame[] = [];
    const bar: { t: number; x: number; y: number; confidence: number }[] = [];
    const joint = (y: number) => ({ x: 0.5, y, confidence: 1 });
    let frame = 0; let centre = -1;
    function move(seconds: number, from: number, to: number) {
      const n = Math.round(seconds * fps);
      for (let i = 1; i <= n; i += 1) {
        const t = frame++ / fps;
        if (Math.abs(t - centre) < missing / 2) continue;
        const u = from + (to - from) * (1 - Math.cos(Math.PI * i / n)) / 2;
        const wrist = joint(0.25 + 0.32 * u);
        frames.push({ t, aspectRatio: 1, joints: { leftHip: joint(0.4), leftShoulder: joint(0.2),
          leftElbow: joint(0.4), leftWrist: wrist } });
        bar.push({ t, ...wrist });
      }
    }
    move(0.7, 0, 0);
    for (let i = 0; i < (fast === undefined ? 2 : 3); i += 1) {
      if (fast === i) centre = (frame - 1) / fps + 0.2;
      if (fast === undefined && !i) centre = (frame - 1) / fps + 1;
      const seconds = fast === i ? 0.2 : fast === undefined ? 0.4 : 1.1;
      move(seconds, i === 1 ? shortReturn : 0, 1);
      if (fast !== i) move(0.2, 1, 1);
      move(seconds, 1, !i ? shortReturn : 0);
      if (fast !== undefined) move(0.45, 0, 0);
      if (shortReturn && !i) move(0.45, shortReturn, shortReturn);
    }
    move(0.75, 0, 0);
    return assessRepCount(frames, 'bench_press', { bar: smoothBarTrack(bar, { aspectRatio: 1 }) });
  }

  test.each([15, 30])('checks a hidden return and a missing fast cycle at %i fps', fps => {
    expect(presses(fps).count).toBe(2);
    expect(presses(fps, 0, undefined, 0.09).count).toBe(2);
    // At 30 fps the 0.23 s mask drops exactly frames 47 through 53.
    expect(presses(fps, 0.23)).toMatchObject({ count: null, reason: 'hidden_interval', wholeSetSeen: 'no' });
    for (const i of [0, 1, 2]) expect(presses(fps, 0.37, i).count).toBeNull();
  });
});
