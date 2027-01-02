import { expect, test } from '@jest/globals';
import { analyzeAngleEvidence, type AngleCapture } from '../../../src/pose/angleEvidence';
import { generateClip, MOVEMENTS } from '../../../src/pose/fixtures';
import { analyzeLiftSet, type LiftSetInput } from '../../../src/pose/liftReview';
import type { ExerciseKind, Joint, Landmark } from '../../../src/pose/types';

const movements = {
  squat: MOVEMENTS.squat, hack_squat: MOVEMENTS.hackSquat, deadlift: MOVEMENTS.deadlift,
  rdl: MOVEMENTS.hinge, bench_press: MOVEMENTS.bench, overhead_press: MOVEMENTS.overheadPress,
};
const fields = {
  kneeInteriorDeg: 'minKneeAngleDeg', trunkThighBendDeg: 'hingeHipBendDeg', trunkLeanDeg: 'bottomTorsoLeanDeg',
  elbowInteriorDeg: 'minElbowAngleDeg', thighAboveLevelDeg: 'bottomThighAngleDeg',
} as const;
const capture = { nearSide: 'right', rollDeg: 0, facing: 1 } as const;

function clip(exercise: ExerciseKind): LiftSetInput {
  const { frames, bar } = generateClip(movements[exercise], { reps: 2 });
  return { exercise, bar, protocol: { view: 'side' }, frames: frames.map(f => ({ ...f, joints: {
    ...f.joints, leftShoulder: { ...f.joints.rightShoulder!, confidence: 0.6 },
  } })) };
}

function edit(input: LiftSetInput, index: number, joint: Joint, change?: Partial<Landmark>): LiftSetInput {
  return { ...input, frames: input.frames.map((f, i) => {
    if (i !== index) return f;
    const joints = { ...f.joints };
    if (change) joints[joint] = { ...joints[joint]!, ...change };
    else delete joints[joint];
    return { ...f, joints };
  }) };
}

test.each(Object.keys(movements) as ExerciseKind[])('%s keeps exact raw values separate from delivery', exercise => {
  const input = clip(exercise);
  const expected = analyzeLiftSet(input);
  const actual = analyzeAngleEvidence(input, capture);
  expect(actual.reps).toHaveLength(2);
  actual.reps.forEach((rep, i) => {
    const original = expected.reps[i]!;
    expect(rep.index).toBe(original.index);
    for (const target of Object.keys(fields) as (keyof typeof fields)[]) {
      const a = rep[target];
      const raw = original.measures[fields[target]];
      expect(a).toMatchObject({ side: 'right', rawReviewDeg: raw, status: 'withheld', valueDeg: null,
        intervalDeg: null, confidence: null, calibrationReason: expect.stringContaining('independent reference') });
      if (raw === null) {
        expect(a).toMatchObject({ frame: null, directEvidence: false, evidenceReason: expect.any(String) });
      } else {
        expect(a.frame!.t).toBe(input.frames[a.frame!.index]!.t);
        expect(a.frame!.t).toBeGreaterThanOrEqual(original.startT);
        expect(a.frame!.t).toBeLessThanOrEqual(original.endT);
        expect(a).toMatchObject({ directEvidence: true, evidenceReason: null, measuredView: 'side', rollDeg: 0 });
        expect(a.joints.length).toBeGreaterThanOrEqual(3);
        expect(a.joints.every(j => j.source === 'observed' && j.joint.startsWith('right'))).toBe(true);
      }
    }
  });
});

test.each(['inferred', 'interpolated'] as const)('retains the %s peak instead of finding a cleaner frame', source => {
  const input = clip('deadlift');
  const before = analyzeAngleEvidence(input, capture).reps[0]!.trunkThighBendDeg;
  for (const joint of ['rightShoulder', 'rightHip', 'rightKnee', 'rightAnkle'] as const) {
    const changed = edit(input, before.frame!.index, joint, { source });
    const after = analyzeAngleEvidence(changed, capture).reps[0]!.trunkThighBendDeg;
    expect(after).toMatchObject({ frame: before.frame, rawReviewDeg: before.rawReviewDeg,
      directEvidence: false, evidenceReason: expect.stringContaining(source) });
    expect(after.joints).toContainEqual({ joint, source });
  }
});

test('filled inputs also block the press, knee and both readings selected by squat depth', () => {
  const press = clip('bench_press');
  const elbow = analyzeAngleEvidence(press, capture).reps[0]!.elbowInteriorDeg;
  const filled = edit(press, elbow.frame!.index, 'rightWrist', { source: 'interpolated' });
  expect(analyzeAngleEvidence(filled, capture).reps[0]!.elbowInteriorDeg).toMatchObject({
    rawReviewDeg: elbow.rawReviewDeg, directEvidence: false, evidenceReason: expect.stringContaining('rightWrist'),
  });
  const squat = clip('squat');
  const rep = analyzeAngleEvidence(squat, capture).reps[0]!;
  for (const key of ['kneeInteriorDeg', 'trunkLeanDeg', 'thighAboveLevelDeg'] as const) {
    const changed = edit(squat, rep[key].frame!.index, 'rightAnkle', { source: 'inferred' });
    expect(analyzeAngleEvidence(changed, capture).reps[0]![key]).toMatchObject({
      rawReviewDeg: rep[key].rawReviewDeg, directEvidence: false, evidenceReason: expect.stringContaining('rightAnkle'),
    });
  }
});

test('the near side, measured view and level must each be verified at the selected frame', () => {
  const input = clip('squat');
  const read = (x: LiftSetInput, meta: AngleCapture = capture) => analyzeAngleEvidence(x, meta).reps[0]!.kneeInteriorDeg;
  const i = read(input).frame!.index;
  const left = input.frames[i]!.joints.leftShoulder!;
  const wrongSide = edit(edit(input, i, 'rightShoulder', { confidence: 0.6 }), i, 'leftShoulder', { confidence: 1 });
  expect(read(wrongSide)).toMatchObject({ side: 'right', sideAtFrame: 'left', directEvidence: false });
  for (const nearSide of [null, 'left'] as const) {
    expect(read(input, { ...capture, nearSide })).toMatchObject({ directEvidence: false });
  }
  // One stray frame is dropped as a jump, which leaves the view unknown. A turn that lasts is seen for what it is.
  const away = { x: left.x > 0.5 ? 0.1 : 0.9 };
  expect(read(edit(input, i, 'leftShoulder', away))).toMatchObject({ measuredView: 'unknown', directEvidence: false });
  const turned = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].reduce((x, k) => edit(x, i + k, 'leftShoulder', away), input);
  expect(read(turned)).toMatchObject({ measuredView: 'unsuitable', directEvidence: false });
  expect(read(edit(input, i, 'leftShoulder', { source: 'inferred' })))
    .toMatchObject({ measuredView: 'unknown', directEvidence: false });
  expect(read({ ...input, protocol: {} }).directEvidence).toBe(false);
  for (const rollDeg of [null, Number.NaN, 4]) {
    for (const angle of analyzeAngleEvidence(input, { ...capture, rollDeg }).reps) {
      for (const field of [angle.kneeInteriorDeg, angle.trunkLeanDeg, angle.thighAboveLevelDeg]) {
        expect(field).toMatchObject({ directEvidence: false, evidenceReason: expect.any(String) });
      }
      expect(angle.trunkLeanDeg.signedLeanDeg).toBeNull();
    }
  }
});

test('lean uses the first tied bottom, even if its shoulder is missing or weak', () => {
  const input = clip('squat');
  const rep = analyzeAngleEvidence(input, capture).reps[0]!;
  const i = rep.thighAboveLevelDeg.frame!.index;
  const tied = { ...input, frames: input.frames.map((f, j) => j === i - 1 ? { ...input.frames[i]!, t: f.t } : f) };
  const result = analyzeAngleEvidence(tied, capture).reps[0]!;
  expect(result.thighAboveLevelDeg.frame!.index).toBe(i - 1);
  expect(result.trunkLeanDeg.frame).toEqual(result.thighAboveLevelDeg.frame);
  for (const change of [undefined, { confidence: 0.1 }]) {
    const lean = analyzeAngleEvidence(edit(tied, i - 1, 'rightShoulder', change), capture).reps[0]!.trunkLeanDeg;
    // The gap is bridged, so there is a number, and it is never passed off as seen.
    expect(lean).toMatchObject({ frame: result.thighAboveLevelDeg.frame, directEvidence: false });
    expect(lean.joints).toContainEqual({ joint: 'rightShoulder', source: 'interpolated' });
  }
});

test('trunk sign requires a facing direction and never replaces the raw magnitude', () => {
  const input = clip('squat');
  const lean = (facing: AngleCapture['facing']) => analyzeAngleEvidence(input, { ...capture, facing }).reps[0]!.trunkLeanDeg;
  const forward = lean(1);
  expect(forward.signedLeanDeg).toBe(forward.rawReviewDeg);
  expect(lean(-1)).toMatchObject({ rawReviewDeg: forward.rawReviewDeg, signedLeanDeg: -forward.rawReviewDeg! });
  expect(lean(null)).toMatchObject({ directEvidence: false, signedLeanDeg: null });
  expect(analyzeAngleEvidence({ ...input, protocol: { view: 'front' } }, capture))
    .toMatchObject({ abstained: 'camera_angle', reps: [] });
});
