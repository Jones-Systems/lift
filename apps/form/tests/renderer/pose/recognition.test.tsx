import { describe, expect, test } from '@jest/globals';
import { MOVEMENTS, generateClip, type Movement } from '../../../src/pose/fixtures';
import type { Film } from '../../../src/pose/movementAssessment';
import type { PoseFrame } from '../../../src/pose/types';
import { currentGuess, movementRecognition, movementRecognitionEnabled, recognize } from '../../../src/pose/recognition';

function film(frames: PoseFrame[], bar: Film['bar'] = []): Film {
  return {
    frames, bar, singleSubject: true, protocol: { view: 'side', nominalFps: 15, mode: 'offline' },
    support: 'unknown', calibration: { calibrated: false },
  };
}

function lift(movement: Movement, fps = 15, mirror = false, reps = 1) {
  const clip = generateClip(movement, { fps, mirror, reps });
  return film(clip.frames, clip.bar?.map(point => ({ source: 'tracked', point })));
}

// Independent load observation for a rigid diagonal slide. The ordinary hack fixture lacks one.
const sled: Movement = {
  ...MOVEMENTS.hackSquat,
  at(depth, context) {
    const { body } = MOVEMENTS.hackSquat.at(depth, context);
    const top = MOVEMENTS.hackSquat.at(0, context).body.shoulder;
    const dx = top.x - 0.55 * (body.shoulder.y - top.y) - body.shoulder.x;
    for (const joint of [body.shoulder, body.hip, body.wrist, body.elbow, body.nose]) joint.x += dx;
    return { body, bar: body.shoulder };
  },
};

const mark = (x: number, y: number) => ({ x, y, confidence: 0.95 });
function upperBody(kind: 'push-up' | 'row' | 'pull-up' | 'curl', mirror = false) {
  return film(Array.from({ length: 61 }, (_, i) => {
    const bend = (1 - Math.cos(i * Math.PI / 30)) / 2;
    const upright = kind === 'pull-up' || kind === 'curl';
    const x = mirror ? 0.35 : 0.65;
    const y = kind === 'push-up' ? 0.4 + 0.15 * bend : kind === 'pull-up' ? 0.45 - 0.15 * bend : 0.4;
    const wristY = kind === 'pull-up' ? 0.15 : kind === 'push-up' ? 0.7 : 0.7 - 0.15 * bend;
    const joint = (dx: number, h: number) => mark(x + (mirror ? -dx : dx), h);
    return {
      t: i / 15, aspectRatio: 1, joints: {
        rightShoulder: joint(0, y), rightHip: joint(upright ? 0 : -0.3, y + (upright ? 0.3 : 0.03)),
        rightWrist: joint(0, wristY), rightElbow: joint(-0.13 * bend, (y + wristY) / 2),
      },
    };
  }));
}

describe('whole-film movement recognition', () => {
  test('no product entry point while disabled', () => {
    expect(movementRecognitionEnabled).toBe(false);
    expect(movementRecognition).toBeUndefined();
  });

  test.each<[string, string, Movement]>([
    ['squat', 'squat', MOVEMENTS.squat], ['hack_squat', 'squat', sled],
    ['deadlift', 'hinge', MOVEMENTS.deadlift], ['rdl', 'hinge', MOVEMENTS.hinge],
    ['bench_press', 'push', MOVEMENTS.bench], ['overhead_press', 'overhead', MOVEMENTS.overheadPress],
  ])('%s, including mirrored multi-rep and different sampling rates', (exercise, pattern, movement) => {
    for (const fps of [10, 15, 30]) {
      const input = lift(movement, fps, fps !== 15, fps === 10 ? 3 : 1);
      expect(recognize(input)).toMatchObject({ status: 'identified', exercise, pattern });
      const misleading = {
        ...input, selectedLift: 'hack_squat', fileName: 'deadlift.mov', label: 'row', workout: 'pull',
        nativeSummary: { exerciseKind: 'bench_press', repCount: 0 }, previousAnswer: 'pull',
      };
      expect(recognize(misleading)).toEqual(recognize(input));
    }
  });

  test('no machine guess from posture, no free bar from a proxy, no lift from an ambiguous hinge', () => {
    for (const movement of [MOVEMENTS.hackSquat, MOVEMENTS.squat, MOVEMENTS.hinge, MOVEMENTS.deadlift]) {
      const f = lift(movement);
      const bar = f.bar.map(b => b.source === 'tracked' ? { ...b, source: 'interpolated' as const } : b);
      const pattern = [MOVEMENTS.hinge, MOVEMENTS.deadlift].includes(movement) ? 'hinge' : 'squat';
      for (const samples of [[], bar]) {
        const result = recognize({ ...f, bar: samples });
        expect(result).toMatchObject({ status: 'pattern_only', pattern });
        expect(result).not.toHaveProperty('exercise');
      }
    }
  });

  test('split stance plus a knee bend supports the single-leg family', () => {
    const f = lift(MOVEMENTS.squat);
    const frames = f.frames.map(frame => ({
      ...frame, joints: { ...frame.joints, leftAnkle: mark(0.99, 0.84), leftKnee: mark(0.7, 0.66) },
    }));
    expect(recognize(film(frames))).toMatchObject({ status: 'pattern_only', pattern: 'lunge_single_leg' });
  });

  test('a lifted second leg is distinct from a bilateral squat', () => {
    const frames = lift(MOVEMENTS.squat).frames.map(f => ({
      ...f, joints: { ...f.joints, leftAnkle: mark(0.52, 0.61), leftKnee: mark(0.62, 0.52) },
    }));
    expect(recognize(film(frames))).toMatchObject({ status: 'pattern_only', pattern: 'lunge_single_leg' });
  });

  test.each<[Parameters<typeof upperBody>[0], string]>([['push-up', 'push'], ['row', 'pull'], ['pull-up', 'pull']])(
    '%s only supplies a pattern', (kind, pattern) => {
      for (const mirror of [false, true]) {
        expect(recognize(upperBody(kind, mirror))).toMatchObject({ status: 'pattern_only', pattern });
      }
    });

  test('a straight-arm reach, curl, still and incomplete return cannot select a family', () => {
    const press = lift(MOVEMENTS.overheadPress);
    const reach = press.frames.map(({ joints, ...frame }) => {
      const a = joints.rightShoulder!, b = joints.rightWrist!;
      return { ...frame, joints: { ...joints, rightElbow: mark((a.x + b.x) / 2, (a.y + b.y) / 2) } };
    });
    for (const input of [film(reach), upperBody('curl'), lift(MOVEMENTS.squat, 15, false, 0),
      film([]), film(press.frames.slice(0, 32)), lift(MOVEMENTS.kneeHeavyHinge)]) {
      expect(recognize(input).status).toBe('not_sure');
    }
  });

  test('conflicting sides and a change of movement in one recording are ambiguous', () => {
    const row = upperBody('row'), push = upperBody('push-up');
    const both = row.frames.map((frame, i) => ({
      ...frame, joints: { ...frame.joints, ...Object.fromEntries(Object.entries(push.frames[i].joints)
        .map(([k, p]) => [k.replace('right', 'left'), p])) },
    }));
    expect(recognize(film(both))).toMatchObject({ status: 'not_sure', reason: 'ambiguous' });
    const mixed = [...lift(MOVEMENTS.squat).frames, ...lift(MOVEMENTS.hinge).frames];
    expect(recognize(film(mixed.map((frame, i) => ({ ...frame, t: i / 15 })))).status).toBe('not_sure');
  });

  test('time, occlusion, calibration, identity and direct evidence are checked before classification', () => {
    const f = lift(MOVEMENTS.squat);
    const broken = (patch: Partial<Film>) => expect(recognize({ ...f, ...patch }).status).toBe('not_sure');
    broken({ singleSubject: false });
    broken({ singleSubject: null });
    broken({ protocol: { ...f.protocol, view: 'unknown' } });
    broken({ calibration: { calibrated: true, plateDiameterMm: NaN, plateDiameterFrameHeight: 0.2 } });
    broken({ bar: [{ source: 'occluded', t: 0.013 }] });
    broken({ frames: f.frames.slice().reverse(), bar: [] });
    broken({ frames: f.frames.filter(s => s.t < 2 || s.t > 3), bar: [] });
    broken({ frames: f.frames.map((s, i) => i ? s : { ...s, aspectRatio: 0 }) });
    for (const rightKnee of [mark(1.2, 0), mark(NaN, 0), { ...mark(0.4, 0.5), confidence: 0.05 },
      { ...mark(0.4, 0.5), source: 'inferred' }]) {
      broken({ frames: f.frames.map(s => ({ ...s, joints: { ...s.joints, rightKnee } })) });
    }
  });

  test('a correction invalidates the old guess without conditioning a new one', () => {
    const f = lift(MOVEMENTS.squat), guess = recognize(f);
    expect(currentGuess(guess, 7, 7)).toEqual(guess);
    expect(currentGuess(guess, 7, 8)).toBeNull();
    const corrected = { ...f, confirmed: 'rdl' };
    expect(recognize(corrected)).toEqual(guess);
  });
});
