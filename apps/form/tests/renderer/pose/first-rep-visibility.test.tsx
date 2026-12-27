import { expect, test } from '@jest/globals';
import { assessFirstRepVisibility, firstRepVisibility, type FirstRepBoundary } from '../../../src/pose/firstRepVisibility';
import type { BarSample, Film, FramingTarget, Side } from '../../../src/pose/movementAssessment';
import type { ExerciseKind, Joint, PoseFrame } from '../../../src/pose/types';

const squat: FirstRepBoundary = { start: 'top', startT: 0, turnT: 1.2, endT: 2.4 };
const deadlift: FirstRepBoundary = { ...squat, start: 'bottom' };
const angles = ['kneeInteriorDeg', 'trunkThighBendDeg'] as const;
const point = (x: number, y: number, confidence = 0.95) => ({ x, y, confidence });

function filmOf(fps = 20, endT = squat.endT, near: Side = 'left'): Film {
  const frames = Array.from({ length: Math.round(endT * fps) + 1 }, (_, i): PoseFrame => ({
    t: i / fps, aspectRatio: 4 / 3,
    joints: {
      leftShoulder: point(0.50, 0.25, near === 'left' ? 0.96 : 0.61),
      rightShoulder: point(0.51, 0.25, near === 'right' ? 0.96 : 0.61),
      leftHip: point(0.49, 0.48), rightHip: point(0.50, 0.48),
      leftKnee: point(0.50, 0.65), rightKnee: point(0.51, 0.65),
      leftAnkle: point(0.49, 0.84), rightAnkle: point(0.50, 0.84),
      leftElbow: point(0.52, 0.38), rightElbow: point(0.53, 0.38),
      leftWrist: point(0.55, 0.45), rightWrist: point(0.56, 0.45),
    },
  }));
  const bar = frames.map(({ t }): BarSample => ({ source: 'tracked', point: { ...point(0.55, 0.44), t } }));
  return { frames, bar, protocol: { view: 'side', mode: 'offline', nominalFps: fps }, calibration: { calibrated: false },
    singleSubject: true, support: 'unknown', previewSignals: { footPoints: false, supportPlane: false, plateTracker: true } };
}

function omit(film: Film, joint: Joint, from: number, to: number) {
  for (const frame of film.frames) if (frame.t >= from && frame.t <= to) delete frame.joints[joint];
}

function measurement(film: Film, target: FramingTarget, rep = squat, exercise: ExerciseKind = 'squat') {
  return assessFirstRepVisibility(film, exercise, [target], rep).measurements[0]!;
}

test('has no enabled entry point and requires a completed boundary', () => {
  expect(firstRepVisibility).toBeUndefined();
  expect(assessFirstRepVisibility(filmOf(), 'squat', [...angles, angles[0]], null)).toEqual({
    status: 'not_sure', reason: 'no_reps', side: null,
    measurements: angles.map(target => ({ target, status: 'uncertain', phases: [] })),
  });
  expect(assessFirstRepVisibility(filmOf(), 'squat', angles, { ...squat, endT: squat.turnT })).toMatchObject({
    status: 'not_sure', reason: 'invalid_input',
  });
  expect(assessFirstRepVisibility(filmOf(), 'squat', angles, { ...squat, endT: 3 })).toMatchObject({
    status: 'not_sure', reason: 'insufficient_evidence',
  });
});

test.each(['left', 'right'] as const)('reports the %s knee hidden only at the squat bottom', side => {
  const film = filmOf(20, squat.endT, side);
  omit(film, `${side}Knee`, 1, 1.4);
  const result = assessFirstRepVisibility(film, 'squat', [...angles, 'ascent'], squat);
  expect(result).toMatchObject({ status: 'not_seen', side, phase: 'turnaround', fix: { code: 'joint_hidden', joint: `${side}Knee` } });
  expect(result.measurements[0]!.phases.map(phase => [phase.phase, phase.status])).toEqual([
    ['start', 'seen'], ['lowering', 'seen'], ['turnaround', 'not_seen'], ['lifting', 'seen'], ['return', 'seen'],
  ]);
  expect(result.measurements[0]!.phases[2]!.inputs).toEqual(expect.arrayContaining([
    expect.objectContaining({ signal: `${side}Hip`, status: 'seen' }),
    expect.objectContaining({ signal: `${side}Knee`, status: 'not_seen' }),
    expect.objectContaining({ signal: `${side}Ankle`, status: 'seen' }),
  ]));
  expect(result.measurements[2]).toMatchObject({ status: 'seen' });
});

test('a brief opposite-side vote leaves uncertain time instead of switching knees', () => {
  const film = filmOf();
  for (const frame of film.frames.filter(({ t }) => t >= 1 && t <= 1.4)) {
    frame.joints.leftShoulder!.confidence = 0.61;
    frame.joints.rightShoulder!.confidence = 0.96;
    delete frame.joints.leftKnee;
  }
  const result = assessFirstRepVisibility(film, 'squat', angles, squat);
  expect(result).toMatchObject({ status: 'not_sure', side: 'left' });
  expect(result.measurements[0]!.phases[2]!.inputs.find(input => input.signal === 'leftKnee')).toMatchObject({ status: 'uncertain' });
});

test('unresolved side requires both chains without issuing a one-sided fix', () => {
  const film = filmOf();
  for (const frame of film.frames.filter(({ t }) => t >= 1.2)) {
    frame.joints.leftShoulder!.confidence = 0.61;
    frame.joints.rightShoulder!.confidence = 0.96;
  }
  omit(film, 'leftKnee', 0.9, 1.5);
  expect(assessFirstRepVisibility(film, 'squat', angles, squat)).toMatchObject({ status: 'not_sure', side: 'both' });
  omit(film, 'rightKnee', 0.9, 1.5);
  expect(assessFirstRepVisibility(film, 'squat', angles, squat)).toMatchObject({
    status: 'not_seen', side: 'both', phase: 'turnaround', fix: { code: 'joint_hidden', joint: 'leftKnee' },
  });
});

test('a single dropout at 5 Hz cannot cause a warning', () => {
  const film = filmOf(5);
  omit(film, 'leftKnee', 0.6, 0.6);
  const result = assessFirstRepVisibility(film, 'squat', angles, squat);
  expect(result.status).not.toBe('not_seen');
  expect(result.measurements[0]!.phases.find(phase => phase.phase === 'lowering')?.directShare).toBeLessThan(1);
});

test('a long unobserved hole gives no joint or plate vote', () => {
  const film = filmOf();
  const available = (t: number) => t <= 0.45 || t >= 1.95;
  const partial = { ...film, frames: film.frames.filter(({ t }) => available(t)), bar: film.bar.filter(sample =>
    available(sample.source === 'occluded' ? sample.t : sample.point.t)) };
  const result = assessFirstRepVisibility(partial, 'squat', ['kneeInteriorDeg', 'ascent'], squat);
  expect(result.status).toBe('not_sure');
  for (const measure of result.measurements) {
    expect(measure.phases.find(phase => phase.phase === 'turnaround')).toMatchObject({ status: 'uncertain', directShare: 0 });
  }
});

test('individually visible joints must coincide for the measurement', () => {
  const film = filmOf();
  for (const frame of film.frames) {
    if (frame.t >= 0.35 && frame.t <= 0.45) frame.joints.leftHip!.confidence = 0.4;
    if (frame.t >= 0.60 && frame.t <= 0.70) frame.joints.leftKnee!.confidence = 0.4;
  }
  const lowering = measurement(film, 'kneeInteriorDeg').phases.find(phase => phase.phase === 'lowering')!;
  expect(lowering.status).toBe('uncertain');
  expect(lowering.inputs.map(input => input.status)).toEqual(['seen', 'seen', 'seen']);
});

test('substituted landmarks and interpolated plate samples supply zero sightings', () => {
  const film = filmOf();
  film.frames.forEach((frame, i) => { frame.joints.leftKnee!.source = i % 2 ? 'inferred' : 'interpolated'; });
  const filled = { ...film, bar: film.frames.map(({ t }) => ({ source: 'interpolated', point: { ...point(0.55, 0.44), t } } as const)) };
  const result = assessFirstRepVisibility(filled, 'squat', ['kneeInteriorDeg', 'ascent'], squat);
  expect(result.status).toBe('not_sure');
  for (const measure of result.measurements) {
    expect(measure.phases.every(phase => phase.status === 'uncertain' && phase.directShare === 0)).toBe(true);
  }
});

test('explicit plate loss can raise one fix and cannot veto a separate visible joint measurement', () => {
  const film = filmOf();
  const hidden = { ...film, bar: film.frames.map(({ t }) => ({ source: 'occluded', t } as const)) };
  const result = assessFirstRepVisibility(hidden, 'deadlift', ['kneeInteriorDeg', 'ascent'], deadlift);
  expect(result).toMatchObject({ status: 'not_seen', phase: 'start', fix: { code: 'plate_hidden' },
    measurements: [{ status: 'seen' }, { status: 'not_seen' }] });
  const unsupported = { ...hidden, previewSignals: { footPoints: false, supportPlane: false, plateTracker: false } };
  expect(assessFirstRepVisibility(unsupported, 'deadlift', ['ascent'], deadlift)).toMatchObject({ status: 'not_sure' });
});

test('a plate loss confined to lowering does not make the ascent invisible', () => {
  const film = filmOf();
  const bar = film.bar.map((sample, i): BarSample => {
    const t = film.frames[i]!.t;
    return t >= 0.4 && t <= 0.85 ? { source: 'occluded', t } : sample;
  });
  const ascent = measurement({ ...film, bar }, 'ascent');
  expect(ascent.status).toBe('seen');
  expect(ascent.phases.find(phase => phase.phase === 'lowering')).toMatchObject({ status: 'not_seen', required: false });
});

test('unknown view and unconfirmed subject explicitly abstain', () => {
  const film = filmOf();
  expect(assessFirstRepVisibility({ ...film, protocol: { ...film.protocol, view: 'unknown' } }, 'squat', angles, squat))
    .toMatchObject({ status: 'not_sure', reason: 'unknown_view', measurements: [{ status: 'uncertain' }, { status: 'uncertain' }] });
  expect(assessFirstRepVisibility({ ...film, singleSubject: null }, 'squat', angles, squat))
    .toMatchObject({ status: 'not_sure', reason: 'identity_uncertain' });
});

test('a requested front target reports both chains and a press uses its elbow and wrist', () => {
  const film = filmOf();
  const front = { ...film, protocol: { ...film.protocol, view: 'front' as const } };
  const turn = measurement(front, 'kneeOffsetShins').phases.find(phase => phase.phase === 'turnaround');
  expect(turn?.inputs.map(input => input.signal)).toEqual(['leftHip', 'leftKnee', 'leftAnkle', 'rightHip', 'rightKnee', 'rightAnkle']);
  expect(measurement(film, 'elbowInteriorDeg', squat, 'bench_press').phases[0]!.inputs.map(input => input.signal))
    .toEqual(['leftShoulder', 'leftElbow', 'leftWrist']);
  expect(measurement(film, 'heel').status).toBe('uncertain');
  expect(measurement(film, 'pelvisThighFlexionDeg')).toEqual({ target: 'pelvisThighFlexionDeg', status: 'uncertain', phases: [] });
});

test('observations after rep one cannot change its result', () => {
  const set = filmOf(20, 4.8);
  const before = assessFirstRepVisibility(set, 'squat', angles, squat);
  omit(set, 'leftKnee', 2.5, 4.8);
  expect(before.status).toBe('seen');
  expect(assessFirstRepVisibility(set, 'squat', angles, squat)).toEqual(before);
  // If the caller misses rep one and supplies a later well-formed window the function cannot tell.
  expect(assessFirstRepVisibility(set, 'squat', angles, { start: 'top', startT: 2.5, turnT: 3.7, endT: 4.8 }))
    .toMatchObject({ status: 'not_seen', fix: { joint: 'leftKnee' } });
});
