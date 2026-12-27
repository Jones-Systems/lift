import { describe, expect, test } from '@jest/globals';
import { MOVEMENTS, generateClip, hingeMovement, squatMovement, type Movement } from '../../../src/pose/fixtures';
import type { Film } from '../../../src/pose/movementAssessment';
import type { PoseFrame } from '../../../src/pose/types';
import { currentGuess, movementRecognition, movementRecognitionEnabled, recognize } from '../../../src/pose/recognition';

function film(frames: Film['frames'], bar: Film['bar'] = []): Film {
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
      { ...mark(0.4, 0.5), source: 'inferred' as const }]) {
      broken({ frames: f.frames.map(s => ({ ...s, joints: { ...s.joints, rightKnee } })) });
    }
  });

  test.each<[string, string, Movement]>([
    ['squat', 'squat', squatMovement({ thighAboveLevel: 49, bottomLean: 20 })],
    ['rdl', 'hinge', hingeMovement({ bottom: { s: 9, phi: 19, tau: 41 } })],
  ])('a short complete %s path still needs a real load for an exact name', (exercise, pattern, movement) => {
    for (const fps of [15, 30]) {
      const f = lift(movement, fps, fps === 30, 2);
      expect(recognize(f)).toMatchObject({ status: 'identified', exercise, pattern });
      expect(recognize(film(f.frames))).toMatchObject({ status: 'pattern_only', pattern });
      const still = f.bar.map(b => b.source === 'tracked' ? { ...b, point: { ...b.point, y: 0.45 } } : b);
      expect(recognize(film(f.frames, still))).toMatchObject({ status: 'pattern_only', pattern });
      expect(recognize(film(f.frames.slice(0, Math.floor(fps * 2)))).status).toBe('not_sure');
    }
  });

  test.each<[string, Movement]>([['bench_press', MOVEMENTS.bench], ['overhead_press', MOVEMENTS.overheadPress]])(
    '%s can match a wrist path with intermittent elbow evidence', (exercise, movement) => {
      const f = lift(movement, 30, true, 2);
      const frames = f.frames.map(frame => {
        const joints = { ...frame.joints };
        if (frame.t > 1 && frame.t < 1.8) delete joints.rightElbow;
        return { ...frame, joints };
      });
      expect(recognize(film(frames, f.bar))).toMatchObject({ status: 'identified', exercise });
      expect(recognize(film(frames.map(frame => {
        const joints = { ...frame.joints };
        delete joints.rightElbow;
        return { ...frame, joints };
      }))).status).toBe('not_sure');
    });

  test('a press midway between flat and upright stays uncertain even with a tracked load', () => {
    const f = lift(MOVEMENTS.bench, 30, false, 2);
    const frames = f.frames.map(frame => {
      const { rightShoulder: shoulder, rightHip: hip } = frame.joints;
      const aspect = frame.aspectRatio;
      const offset = Math.hypot((shoulder!.x - hip!.x) * aspect, shoulder!.y - hip!.y) / Math.SQRT2;
      const joints = { ...frame.joints, rightHip: mark(shoulder!.x - offset / aspect, shoulder!.y + offset) };
      if (frame.t > 1 && frame.t < 1.8) delete joints.rightElbow;
      return { ...frame, joints };
    });
    expect(recognize(film(frames, f.bar)).status).toBe('not_sure');
  });

  test('walking, setting up and an empty field give no guess', () => {
    const f = lift(MOVEMENTS.squat);
    const still = f.frames[0].joints;
    const walk = f.frames.map(({ t, aspectRatio }) => ({
      t, aspectRatio, joints: Object.fromEntries(Object.entries(still).map(([key, p]) => [key, {
        ...p, x: p.x + 0.04 * t - 0.1 + (key.endsWith('Ankle') ? 0.08 * Math.sin(t * 7) : 0),
        y: p.y + 0.015 * Math.sin(t * 7),
      }])),
    }));
    const setup = lift(MOVEMENTS.hinge).frames.filter(s => s.t < 1.2);
    for (const frames of [walk, setup, f.frames.map(s => ({ ...s, joints: {} }))]) {
      expect(recognize(film(frames)).status).toBe('not_sure');
    }
  });

  test.each([false, true])('a low pull behind a plate supports only a pattern (mirror %s)', mirror => {
    function obscured(movement: Movement) {
      const f = lift(movement, 15, mirror);
      const frames = f.frames.map(frame => {
        const joints = { ...frame.joints };
        delete joints.leftHip;
        delete joints.rightHip;
        delete joints.leftKnee;
        delete joints.rightKnee;
        delete joints.root;
        return { ...frame, joints };
      });
      return film(frames, f.bar);
    }
    const f = obscured(hingeMovement({ start: 'bottom', bottom: { s: 24, phi: 70, tau: 67 } }));
    expect(recognize(f)).toMatchObject({ status: 'pattern_only', pattern: 'hinge' });
    const refuse = (input: Film) => expect(recognize(input).status).toBe('not_sure');
    refuse({ ...f, singleSubject: false });
    refuse({ ...f, protocol: { ...f.protocol, view: 'oblique' } });
    refuse(film(f.frames));
    refuse(film(f.frames, f.bar.slice(1)));
    for (const source of ['occluded', 'interpolated', 'untrusted']) {
      refuse(film(f.frames, f.bar.map((b, i) => {
        if (i !== 10 || b.source !== 'tracked') return b;
        if (source === 'occluded') return { source, t: b.point.t };
        if (source === 'interpolated') return { source, point: b.point };
        return { source: 'tracked', point: { ...b.point, confidence: 0.1 } };
      })));
    }
    // A track can drift gradually while keeping the correct vertical motion.
    const drift = f.bar.map((b, i) => b.source !== 'tracked' ? b : {
      ...b, point: { ...b.point, x: b.point.x + 0.19 * Math.sin(Math.PI * i / (f.bar.length - 1)) },
    });
    refuse(film(f.frames, drift));
    for (const movement of [MOVEMENTS.squat, MOVEMENTS.hinge, MOVEMENTS.overheadPress, MOVEMENTS.bench,
      hingeMovement({ start: 'bottom', bottom: { s: 20, phi: 58, tau: 62 } })]) {
      refuse(obscured(movement));
    }
  });

  test('a correction invalidates the old guess without conditioning a new one', () => {
    const f = lift(MOVEMENTS.squat), guess = recognize(f);
    expect(currentGuess(guess, 7, 7)).toEqual(guess);
    expect(currentGuess(guess, 7, 8)).toBeNull();
    const corrected = { ...f, confirmed: 'rdl' };
    expect(recognize(corrected)).toEqual(guess);
  });

  test('intermittent observations can cover a motion, an extended gap cannot', () => {
    const input = lift(MOVEMENTS.squat, 30);
    const dropout = (missing: (frame: PoseFrame, index: number) => boolean) =>
      recognize(film(input.frames.map((frame, i) => missing(frame, i) ? { ...frame, joints: {} } : frame)));
    expect(dropout((_, i) => i % 2 === 0)).toMatchObject({ status: 'pattern_only', pattern: 'squat' });
    expect(dropout(f => f.t > 1 && f.t < 2)).toMatchObject({ status: 'not_sure' });
  });

  test('a single hip spike can recover, a sustained subject shift cannot', () => {
    const input = lift(MOVEMENTS.deadlift);
    const oneSpike = input.frames.map((f, i) => i !== 10 ? f :
      { ...f, joints: { ...f.joints, rightHip: mark(0.95, 0.2) } });
    expect(recognize(film(oneSpike, input.bar))).toMatchObject({ exercise: 'deadlift' });
    const shifted = input.frames.map((f, i) => i < 10 ? f : {
      ...f, joints: Object.fromEntries(Object.entries(f.joints).map(([k, p]) => [k, { ...p, y: p.y - 0.16 }])),
    });
    expect(recognize(film(shifted))).toMatchObject({ status: 'not_sure', reason: 'identity_uncertain' });
  });

  test('an offset plate must rise and return with the hand', () => {
    const input = lift(MOVEMENTS.deadlift);
    const track = (height: (y: number, t: number) => number) => input.bar.map(b => b.source !== 'tracked' ? b :
      { ...b, point: { ...b.point, y: height(b.point.y, b.point.t) } });
    expect(recognize(film(input.frames, track(y => y + 0.08)))).toMatchObject({ exercise: 'deadlift' });
    for (const bar of [track(() => 0.7), track((y, t) => t > 2 ? 0.5 : y + 0.08)]) {
      expect(recognize(film(input.frames, bar))).toMatchObject({ status: 'pattern_only', pattern: 'hinge' });
    }
  });

  test.each(Array.from({ length: 12 }, (_, i) => i))('look-alikes and incomplete cycles, variation %i', i => {
    const fps = 12 + i * 2;
    const options = { fps, reps: 1, mirror: i % 2 === 0, seed: 21 + i,
      timing: { eccentricS: 1.6 + i * 0.08, concentricS: 1.2 + i * 0.04 } };
    const generate = (movement: Movement) => generateClip(movement, options);
    const refuse = (frames: PoseFrame[]) => expect(recognize(film(frames)).status).toBe('not_sure');
    const squat = generate(MOVEMENTS.squat);
    const seated = Math.round(squat.truth.reps[0].turnT * fps);
    refuse(squat.frames.slice(0, seated));
    refuse(squat.frames.slice(seated));
    const pull = generate(MOVEMENTS.deadlift);
    refuse(pull.frames.slice(0, Math.round(pull.truth.reps[0].turnT * fps) + 1));
    const step = generate({ ...MOVEMENTS.squat, start: 'bottom' });
    refuse(step.frames.map(f => {
      const y = f.joints.rightHip!.y;
      return { ...f, joints: { ...f.joints, leftKnee: mark(0.52, y + 0.1), leftAnkle: mark(0.5, Math.min(0.98, y + 0.34)) } };
    }));
    for (const kind of ['swing', 'good morning']) {
      const clip = generate({
        ...MOVEMENTS.hinge, anchorX: 0.31,
        at(d, context) {
          const { body } = MOVEMENTS.hinge.at(d, context);
          const { x, y } = body.shoulder;
          const angle = (1 - d) * Math.PI / 2;
          if (kind === 'swing') {
            body.wrist = { x: x + 0.29 * Math.sin(angle), y: y + 0.29 * Math.cos(angle) };
            body.elbow = { x: (body.wrist.x + x) / 2, y: (body.wrist.y + y) / 2 };
          } else {
            body.wrist = { x: x + 0.02, y: y + 0.04 };
            body.elbow = { x: x - 0.08, y: y + 0.12 };
          }
          return { body, bar: null };
        },
      });
      refuse(clip.frames);
    }
  });
});
