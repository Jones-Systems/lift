// FPL-04: paper figure clip quality. Planted contacts that must not drift (bridge palms, plank elbows and knees),
// headroom over a pressed lockout and the finish moment, loops that close on their first pose, pass-through keys and
// lagged joints that keep their speed, settles that never slide a planted hand or foot, and exercise-name matching for
// the one-arm dumbbell row. Pure geometry and timing: no renderer.
import { describe, expect, test } from '@jest/globals';
import {
  blendKeepsContacts, CONTACT_TOLERANCE, mixPoses, sampleClip, validateClip, type CompiledClip,
} from '../../src/features/shared/figure/clip';
import { celebrateTargetFor, exerciseClipFiles, exerciseClips, figureMovementFor, standingClip } from '../../src/features/shared/figure/exercises';
import { PAPER_HINGE_SPRING } from '../../src/features/shared/figure/PaperRigSvg';
import {
  clampAngles, contactAt, contactPoint, JOINT_LIMITS, JOINTS, RIG_BOX, RIG_HEADROOM, RIG_PARTS, solveRig, type Joint, type RigContact,
} from '../../src/features/shared/figure/rig';

type ClipFile = { id: string; keys: { id: string; holdMs: number; angles: Record<Joint, number> }[] };
const CLIPS = Object.values(exerciseClips);
const phases = (steps: number) => Array.from({ length: steps }, (_, index) => index / steps);
const solvePose = (clip: CompiledClip, pose: readonly number[]) => solveRig(clampAngles(pose), clip.anchor, clip.at);
const solve = (clip: CompiledClip, phase: number) => solvePose(clip, sampleClip(clip, phase));
const fileFor = (id: string) => JSON.parse(JSON.stringify(exerciseClipFiles.find((item) => (item as ClipFile).id === id))) as ClipFile;
const keyIndex = (clip: CompiledClip, id: string) => fileFor(clip.id).keys.findIndex((key) => key.id === id);
const joint = (name: Joint) => JOINTS.indexOf(name);
/** When key `index` starts holding, in ms from the start of the cycle. */
const keyStartMs = (clip: CompiledClip, index: number) => {
  let at = 0;
  for (let i = 0; i < index; i += 1) at += clip.holds[i] + clip.travels[i];
  return at;
};
/** Joint velocities (degrees per second) over the millisecond starting at `ms`. */
const velocityAt = (clip: CompiledClip, ms: number) => {
  const a = sampleClip(clip, ms / clip.cycleMs);
  const b = sampleClip(clip, (ms + 1) / clip.cycleMs);
  return a.map((value, index) => (b[index] - value) * 1000);
};

/** Points along a card's outline (its M/L/C/Z path) in rest-pose rig space. */
function outline(path: string): [number, number][] {
  const tokens = path.match(/[MLCZ]|-?\d*\.?\d+/g) ?? [];
  const points: [number, number][] = [];
  let index = 0;
  let command = '';
  let at: [number, number] = [0, 0];
  const read = () => Number(tokens[index++]);
  while (index < tokens.length) {
    if (/[MLCZ]/.test(tokens[index])) command = tokens[index++];
    if (command === 'Z') continue;
    if (command === 'M' || command === 'L') { at = [read(), read()]; points.push(at); continue; }
    const [c1, c2, end]: [number, number][] = [[read(), read()], [read(), read()], [read(), read()]];
    for (let step = 1; step <= 12; step += 1) {
      const u = step / 12; const v = 1 - u;
      points.push([0, 1].map((axis) => v * v * v * at[axis] + 3 * v * v * u * c1[axis] + 3 * v * u * u * c2[axis] + u * u * u * end[axis]) as [number, number]);
    }
    at = end;
  }
  return points;
}
const OUTLINES = RIG_PARTS.map((part) => outline(part.path));
/** Every drawn card point in canvas space for one solved frame. */
const cardPoints = (solved: number[]) =>
  RIG_PARTS.flatMap((part, index) => OUTLINES[index].map(([x, y]) => contactPoint(solved, index, [x - part.pivot[0], y - part.pivot[1]])));
const topOf = (solved: number[]) => Math.min(...cardPoints(solved).map(([, y]) => y));

describe('canvas and headroom', () => {
  test('every card of every clip stays on the canvas, with headroom above the head and hands, at every phase', () => {
    for (const clip of CLIPS) {
      for (const phase of phases(240)) {
        const points = cardPoints(solve(clip, phase));
        const xs = points.map(([x]) => x);
        const ys = points.map(([, y]) => y);
        expect([clip.id, phase, Math.min(...ys) >= RIG_HEADROOM]).toEqual([clip.id, phase, true]);
        expect([clip.id, Math.max(...ys) <= RIG_BOX.height, Math.min(...xs) >= 0, Math.max(...xs) <= RIG_BOX.width])
          .toEqual([clip.id, true, true, true]);
      }
    }
  });

  test('the overhead press locks out with both hands above the head, still clear of the top of the canvas', () => {
    const clip = exerciseClips['overhead-press'];
    const lockout = solvePose(clip, clip.keys[keyIndex(clip, 'lockout')]);
    const [, head] = contactAt(lockout, 'headTop');
    for (const tip of ['nearFingertip', 'farFingertip'] as const) {
      const [, y] = contactAt(lockout, tip);
      expect(y).toBeLessThan(head - 20);
      expect(y).toBeGreaterThanOrEqual(RIG_HEADROOM);
    }
    expect(clip.keys[keyIndex(clip, 'lockout')][joint('elbowNear')]).toBeLessThanOrEqual(10);
  });

  test('the standing finish moment keeps its hands clear of the top through the spring overshoot', () => {
    const zeta = PAPER_HINGE_SPRING.damping / (2 * Math.sqrt(PAPER_HINGE_SPRING.stiffness * PAPER_HINGE_SPRING.mass));
    const overshoot = Math.exp((-zeta * Math.PI) / Math.sqrt(1 - zeta * zeta));
    const still = standingClip.keys[standingClip.stillIndex];
    const finish = celebrateTargetFor(still);
    for (let amount = 0; amount <= 1 + overshoot + 0.01; amount += 0.01) {
      expect([amount, topOf(solvePose(standingClip, mixPoses(still, finish, amount))) >= RIG_HEADROOM]).toEqual([amount, true]);
    }
  });

  test('the validator rejects a lockout that crowds the top of the canvas', () => {
    const file = fileFor('overhead-press');
    const lockout = file.keys.find((key) => key.id === 'lockout');
    if (!lockout) throw new Error('overhead press has no lockout key');
    lockout.angles.shoulderNear = JOINT_LIMITS.shoulderNear[1];
    lockout.angles.elbowNear = 0;
    lockout.angles.wristNear = 0;
    expect(validateClip(file).join('\n')).toMatch(/nearFingertip is .* from the top of the canvas \(needs 4\)/);
    expect(exerciseClipFiles.flatMap((raw) => validateClip(raw))).toEqual([]);
  });
});

describe('planted contacts', () => {
  test('glute bridge: both palms stay planted beside the hips, with the shoulders and feet, through the whole rep', () => {
    const clip = exerciseClips['glute-bridge'];
    expect(clip.contacts).toEqual(expect.arrayContaining(['nearPalm', 'farPalm', 'shoulders', 'nearToe', 'nearHeel']));
    const start = solve(clip, 0);
    for (const phase of phases(120)) {
      const frame = solve(clip, phase);
      for (const palm of ['nearPalm', 'farPalm'] as const) {
        const [x, y] = contactAt(frame, palm);
        expect([palm, phase, Math.abs(y - RIG_BOX.ground) <= CONTACT_TOLERANCE]).toEqual([palm, phase, true]);
        expect([palm, phase, Math.abs(x - contactAt(start, palm)[0]) <= CONTACT_TOLERANCE]).toEqual([palm, phase, true]);
      }
    }
  });

  test('forearm plank: the upper arm stays vertical over the elbow, and the knees touch down only at knees-down', () => {
    const clip = exerciseClips['forearm-plank'];
    for (const phase of phases(120)) {
      const frame = solve(clip, phase);
      // Shoulder (upper-arm pivot) straight above the elbow (forearm pivot), on both sides.
      for (const [upper, fore] of [[3, 4], [6, 7]] as const) {
        const dx = frame[fore * 3] - frame[upper * 3];
        const dy = frame[fore * 3 + 1] - frame[upper * 3 + 1];
        expect([phase, Math.abs((Math.atan2(dx, dy) * 180) / Math.PI) <= 1]).toEqual([phase, true]);
      }
    }
    const kneesDown = solvePose(clip, clip.keys[keyIndex(clip, 'knees-down')]);
    const hold = solvePose(clip, clip.keys[keyIndex(clip, 'hold')]);
    for (const knee of ['nearKnee', 'farKnee'] as const) {
      expect(Math.abs(contactAt(kneesDown, knee)[1] - RIG_BOX.ground)).toBeLessThanOrEqual(CONTACT_TOLERANCE);
      expect(RIG_BOX.ground - contactAt(hold, knee)[1]).toBeGreaterThan(3 * CONTACT_TOLERANCE);
    }
  });
});

describe('loop timing', () => {
  test('every loop starts and ends on its first pose, so a demo that ends on a cycle boundary shows the rest pose', () => {
    for (const clip of CLIPS) {
      const first = clip.keys[0];
      expect(sampleClip(clip, 0)).toEqual([...first]);
      expect(sampleClip(clip, 1)).toEqual([...first]);
      sampleClip(clip, 1 - 1e-9).forEach((value, index) => expect([clip.id, Math.abs(value - first[index]) < 0.01]).toEqual([clip.id, true]));
      expect(clip.stillIndex).toBe(0);
    }
  });

  test('no joint changes speed abruptly anywhere in any loop (seams, pass-through keys and lagged joints)', () => {
    for (const clip of CLIPS) {
      let worst = 0;
      let before = velocityAt(clip, 0);
      for (let ms = 1; ms <= clip.cycleMs; ms += 1) {
        const after = velocityAt(clip, ms);
        for (let j = 0; j < after.length; j += 1) worst = Math.max(worst, Math.abs(after[j] - before[j]));
        before = after;
      }
      expect([clip.id, Math.round(worst) <= 120]).toEqual([clip.id, true]);
    }
  });

  test('a lagged joint keeps moving through a pass-through key instead of stopping dead and restarting', () => {
    const cases = [['overhead-press', 'pressing', 'shoulderFar'], ['bicep-curl', 'curling', 'elbowFar'], ['floor-press', 'lowering', 'elbowFar'],
      ['squat', 'descent', 'shoulderFar']] as const;
    for (const [id, key, lagged] of cases) {
      const clip = exerciseClips[id];
      const index = keyIndex(clip, key);
      expect([id, clip.holds[index], clip.lag[joint(lagged)] > 0]).toEqual([id, 0, true]);
      const at = keyStartMs(clip, index);
      const into = velocityAt(clip, at - 2)[joint(lagged)];
      const out = velocityAt(clip, at + 1)[joint(lagged)];
      expect([id, Math.abs(out) > 0.5 * Math.abs(into), Math.sign(out) === Math.sign(into)]).toEqual([id, true, true]);
    }
  });

  test('a lagged joint still starts late when the body leaves a held pose', () => {
    const clip = exerciseClips['overhead-press'];
    const at = keyStartMs(clip, 0) + clip.holds[0];
    const shortly = sampleClip(clip, (at + 0.02 * clip.travels[0]) / clip.cycleMs);
    expect(shortly[joint('shoulderFar')]).toBe(clip.keys[0][joint('shoulderFar')]);
    expect(shortly[joint('shoulderNear')]).not.toBe(clip.keys[0][joint('shoulderNear')]);
  });
});

describe('settling into the rest pose', () => {
  const offBy = (clip: CompiledClip, solved: number[], rest: number[], name: RigContact) => {
    const [x, y] = contactAt(solved, name);
    const [rx, ry] = contactAt(rest, name);
    return Math.max(Math.abs(x - rx), Math.abs(y - ry));
  };

  test('a blend the gate allows keeps every planted contact in place all the way to the rest pose', () => {
    for (const clip of CLIPS) {
      const restPose = clip.keys[clip.stillIndex];
      const rest = solvePose(clip, restPose);
      for (const phase of phases(48)) {
        const frame = clampAngles(sampleClip(clip, phase));
        if (!blendKeepsContacts(clip, frame, restPose)) continue;
        for (let step = 1; step < 40; step += 1) {
          const solved = solvePose(clip, mixPoses(restPose, frame, step / 40));
          for (const name of clip.contacts) {
            expect([clip.id, phase, name, offBy(clip, solved, rest, name) <= CONTACT_TOLERANCE + 0.1]).toEqual([clip.id, phase, name, true]);
          }
        }
      }
    }
  });

  test('standing clips always settle; a push-up stopped at the bottom of a rep changes pose at once instead', () => {
    for (const id of ['squat', 'romanian-deadlift', 'bicep-curl', 'overhead-press', 'calf-raise', 'supported-row', 'dead-bug']) {
      const clip = exerciseClips[id];
      for (const phase of phases(48)) {
        expect([id, phase, blendKeepsContacts(clip, clampAngles(sampleClip(clip, phase)), clip.keys[clip.stillIndex])]).toEqual([id, phase, true]);
      }
    }
    const push = exerciseClips['push-up'];
    expect(blendKeepsContacts(push, push.keys[keyIndex(push, 'bottom')], push.keys[push.stillIndex])).toBe(false);
    expect(blendKeepsContacts({ ...push, contacts: [] }, push.keys[keyIndex(push, 'bottom')], push.keys[push.stillIndex])).toBe(true);
  });

  test('the finish moment settles back onto planted feet', () => {
    const still = standingClip.keys[standingClip.stillIndex];
    expect(standingClip.contacts).toEqual(['nearToe', 'nearHeel', 'farToe', 'farHeel']);
    expect(blendKeepsContacts(standingClip, celebrateTargetFor(still), still)).toBe(true);
    const calf = exerciseClips['calf-raise'];
    expect(blendKeepsContacts(calf, celebrateTargetFor(calf.keys[calf.stillIndex]), calf.keys[calf.stillIndex])).toBe(true);
  });
});

describe('exercise matching', () => {
  test('one-arm dumbbell row names match the row clip however they are written', () => {
    for (const name of ['One-arm DB row', 'Single arm dumbbell row', '1-arm dumbbell row', '1 Arm DB Row', 'Dumbbell row (single arm)',
      'Dumbbell Row – One Arm', 'dumbbell_one_arm_row', '  DB row  ', 'Supported dumbbell row', 'ONE ARM DUMBBELL ROW']) {
      expect([name, figureMovementFor(name)]).toEqual([name, 'row']);
    }
    expect(figureMovementFor({ exerciseId: 'unknown-id', name: '1-arm DB row' })).toBe('row');
  });

  test('look-alikes, empty names and object-prototype keys never match', () => {
    for (const name of ['Bird dog', 'Bench press', 'chest-supported-machine-row', 'Barbell row', 'Seated cable row', 'Upright row', 'curl',
      'constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf', '', '   ', '---']) {
      expect([name, figureMovementFor(name)]).toEqual([name, null]);
    }
    expect(figureMovementFor({ exerciseId: null, name: null })).toBeNull();
    expect(figureMovementFor(undefined)).toBeNull();
  });
});
