// Every movement of the turnable athlete, as poses of the shared 3D skeleton (features/shared/figure3d).
// A few are plain exercise files. The rest are posed here with the same solver, because the file format has no lying
// or hand-supported stances: feet, hands and shoulders are contacts, so whatever touches the floor stays put.
import type { FigureMovement } from '../../features/shared/illustration';
import { FINGERS, SIDES, type Body, type Side } from '../../features/shared/figure3d/body';
import { parseExercise, type Exercise } from '../../features/shared/figure3d/exercise';
import { add, cross, mix, mul, rotate, sub, turn, unit, type Vec } from '../../features/shared/figure3d/math';
import { createClip, phaseAt, repSeconds, type Clip, type Props } from '../../features/shared/figure3d/motion';
import {
  at, centreOfMass, createGrasp, measure, solveArm, solveArmAngles, solveFoot, solveHelpers, solveLeg, solveLegAngles, solveTrunk,
  type ArmAngles, type Bones, type HandContact, type Trunk,
} from '../../features/shared/figure3d/solve';
import { compileTrack, type Track } from '../../features/shared/figure3d/track';
import bicepsCurl from '../../features/shared/figure3d/exercises/biceps-curl.json';
import pushUp from '../../features/shared/figure3d/exercises/push-up.json';
import romanianDeadlift from '../../features/shared/figure3d/exercises/romanian-deadlift.json';

/** How wide the feet stand, in hip widths, and how far the toes turn out in degrees. */
const stance = (width: number, toeOut: number) => ({ width, toeOut });

export type MoveId = 'squat' | 'goblet' | 'wallpush' | 'press' | 'row' | 'bridge' | 'calf' | 'deadbug' | 'hinge' | 'curl' | 'push' | 'overhead' | 'split' | 'plank' | 'breathe' | 'cheer';
/** Things that stand still beside the athlete. */
export type Prop = { kind: 'wall'; z: number } | { kind: 'rail'; y: number; z: number };
export type Movement = { track: Track; prop: Prop | null; /** Lies on their back. */ supine: boolean };

/** The movement a workout asks for, or null when only the flat figure can show it. */
export function moveFor(movement: FigureMovement, goblet: boolean): MoveId | null {
  if (movement === 'squat') return goblet ? 'goblet' : 'squat';
  return (['wallpush', 'press', 'row', 'bridge', 'calf', 'deadbug', 'hinge', 'curl', 'push', 'overhead', 'split', 'plank'] as const).find(id => id === movement) ?? null;
}

type Tempo = Exercise['tempo'];
const file = (id: string, tempo: Tempo, rest: Partial<Exercise> = {}): Exercise => ({
  id, version: 2, name: id, group: 'Form', root: { mode: 'stand', over: 'balance' }, hands: { mode: 'sides' }, load: { kind: 'none', share: 0 },
  tempo, feet: stance(1.3, 8), pose: { knee: 4 }, muscles: { primary: ['quads'], secondary: [], stabilizer: [] }, cues: ['-'], targets: {}, sources: [], ...rest,
});
const lower = (start: number, out: number, end: number, back: number): Tempo => ({ first: 'lower', start, out, end, back });
const lift = (start: number, out: number, end: number, back: number): Tempo => ({ first: 'lift', start, out, end, back });
const bare: Props = { bar: null, bells: [], bench: null, fixedBar: null };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const side = (S: Side) => (S === 'L' ? 1 : -1);

function checked(raw: unknown): Exercise {
  const parsed = parseExercise(raw);
  if (!parsed.ok) throw new Error(parsed.errors.join('; '));
  return parsed.exercise;
}

type Feet = Record<Side, { toe: Vec; yaw: number }>;
/** Feet flat on the floor: half the distance between the heels, toes turned out, and how far each heel is ahead. */
function plant(body: Body, half: number, toeOut: number, ahead: Record<Side, number>): Feet {
  const foot = (S: Side) => {
    const leg = body.leg[S], yaw = side(S) * toeOut, r = rotate(turn([0, 1, 0], yaw - leg.yaw), sub(leg.toe, leg.heel));
    return { toe: [side(S) * half + r[0], leg.toe[1], ahead[S] + r[2]] as Vec, yaw };
  };
  return { L: foot('L'), R: foot('R') };
}
function legs(body: Body, bones: Bones, feet: Feet, knees: Vec): void {
  for (const S of SIDES) {
    const ankle = solveFoot(body, bones, S, { toe: feet[S].toe, yaw: feet[S].yaw, heelRaise: 0 });
    solveLeg(body, bones, S, ankle, add(rotate(turn([0, 1, 0], feet[S].yaw), [0, 0, 1]), knees));
  }
}

export function createMovement(body: Body, id: MoveId): Movement {
  const closed = createGrasp(body, 'grip'), pressed = createGrasp(body, 'press'), flat = createGrasp(body, 'palm');
  /** A hand that holds nothing: fingers together, each a little more bent than the one before it. */
  const loose = (bones: Bones, S: Side, curl = 13) => {
    const own = body.arm[S].hand, hand = bones['hand' + S];
    flat(bones, S, [1, 0, 0]);
    FINGERS.forEach((f, order) => {
      let parent = 'hand' + S;
      body.arm[S].fingers[f].forEach(([aside, bent], i) => {
        const name = f + (i + 1) + S, r = mul(hand.r, mul(turn(rotate(own, [1, 0, 0]), bent - curl * (0.6 + i * 0.75 + order * 0.12)), turn(rotate(own, [0, 0, 1]), -aside * 0.85)));
        bones[name] = { r, p: at(body, bones, parent, body.rest[name]) }; parent = name;
      });
    });
  };
  const handle = (bones: Bones, S: Side, hold: 'grip' | 'press' = 'grip') => ({
    at: at(body, bones, 'hand' + S, body.arm[S][hold]), dir: unit(rotate(bones['hand' + S].r, rotate(body.arm[S].hand, [1, 0, 0]))),
  });
  const reach = (bones: Bones, S: Side, hand: HandContact, pole: Vec, retract = 4) => {
    solveArm(body, bones, S, hand, { retract, pole });
    (hand.hold === 'palm' ? flat : hand.hold === 'press' ? pressed : closed)(bones, S, hand.bar);
  };
  const swing = (bones: Bones, S: Side, a: ArmAngles, retract = 4, elevate = 0) => {
    solveArmAngles(body, bones, S, a, { retract, elevate });
    loose(bones, S);
  };
  const made = (exercise: Exercise, pose: (depth: number, t: number) => { bones: Bones; props?: Props }, prop: Prop | null = null, supine = false): Movement => {
    const clip: Clip = {
      exercise, seconds: repSeconds(exercise),
      pose: t => {
        const { depth, phase } = phaseAt(exercise, t), s = pose(depth, t), bones = solveHelpers(body, s.bones);
        return { bones, props: s.props ?? bare, angles: { L: measure(body, bones, 'L'), R: measure(body, bones, 'R') }, trunk: 0, com: centreOfMass(body, bones), midfoot: [0, 0, 0], depth, phase, effort: 0 };
      },
    };
    return { track: compileTrack(body, exercise, clip), prop, supine };
  };
  /** Takes a standing exercise file and changes only what the hands do. */
  const restaged = (exercise: Exercise, hands: (bones: Bones, props: Props, depth: number, t: number) => Props, prop: Prop | null = null): Movement => {
    const clip = createClip(body, exercise);
    return made(exercise, (depth, t) => { const p = clip.pose(t); return { bones: p.bones, props: hands(p.bones, p.props, depth, t) }; }, prop);
  };

  // Lying on the back. The upper back touches the floor at the origin; `tilt` turns the trunk about it.
  const backAt: Vec = [0, body.rest.neckA[1] - 0.108, body.back(body.rest.neckA[1] - 0.108)], seatY = body.rest.femL[1] + 0.012, seat: Vec = [0, seatY, body.back(seatY)];
  const lie = (tilt: number, t: Omit<Trunk, 'pelvisTilt'>): Bones => {
    const trunk = { ...t, pelvisTilt: tilt }, touch = at(body, solveTrunk(body, [0, 0, 0], trunk), 'thorax', backAt);
    return solveTrunk(body, [0, -touch[1] - 0.006, -touch[2]], trunk);
  };
  // Flat: the seat rests on the floor too.
  let level = -90;
  { let lo = -105, hi = -70; for (let i = 0; i < 20; i += 1) { level = (lo + hi) / 2; if (at(body, lie(level, { lumbar: -4, neck: 0 }), 'pelvis', seat)[1] > -0.012) lo = level; else hi = level; } }
  const flatTrunk = { lumbar: -4, neck: 6, chin: 8 };
  const hipsAt = lie(level, flatTrunk).pelvis.p[2];

  switch (id) {
    case 'squat': {
      const e = file(id, lower(0.5, 1.5, 0.2, 1.2), {
        hands: { mode: 'free', elevation: [[0, 5], [0.35, 56], [1, 124]], plane: 84, rotation: 0, bend: [12, 8], pronation: [70, 104] },
        feet: stance(1.65, 14), pose: { knee: [4, 114], pelvis: [2, 31], lumbar: [0, 10], neck: [-3, -30], chin: [2, 6], retract: [4, -8] },
      });
      return restaged(e, bones => { SIDES.forEach(S => loose(bones, S)); return bare; });
    }
    case 'goblet': {
      const e = file(id, lower(0.5, 1.6, 0.25, 1.3), {
        hands: { mode: 'free', elevation: [22, 26], plane: 66, rotation: -34, bend: 137, pronation: 74 },
        feet: stance(1.75, 18), pose: { knee: [4, 116], pelvis: [0, 24], lumbar: [0, 8], neck: [-2, -22], chin: [2, 6], retract: 2, wrist: 24 },
      });
      return restaged(e, bones => {
        const palms = SIDES.map(S => at(body, bones, 'hand' + S, body.arm[S].palm)), up = rotate(bones.thorax.r, [0, 1, 0]);
        return { ...bare, bells: [{ at: add(mix(palms[0], palms[1], 0.5), [0, -0.055, 0]), dir: up }] };
      });
    }
    case 'hinge': {
      const e = checked({ ...romanianDeadlift, tempo: lower(0.4, 1.7, 0.25, 1.3) });
      return restaged(e, bones => ({ ...bare, bells: SIDES.map(S => ({ at: handle(bones, S).at, dir: [1, 0, 0] as Vec })) }));
    }
    case 'curl': return { track: compileTrack(body, checked({ ...bicepsCurl, tempo: lift(0.4, 0.95, 0.3, 1.25) })), prop: null, supine: false };
    case 'push': return { track: compileTrack(body, checked({ ...pushUp, tempo: lower(0.35, 1.2, 0.15, 1) })), prop: null, supine: false };
    case 'calf': {
      const rail: Prop = { kind: 'rail', y: 1, z: 0.36 };
      const e = file(id, lift(0.4, 0.9, 0.6, 1.2), { feet: { ...stance(1.2, 6), heel: [0, 33] }, pose: { knee: 4, pelvis: 2, lumbar: 0, neck: -4, retract: 4 } });
      return restaged(e, bones => {
        for (const S of SIDES) reach(bones, S, { at: [side(S) * 0.2, rail.y, rail.z], bar: [1, 0, 0], wristExtension: 18, hold: 'grip' }, [side(S) * 0.5, -1, -0.35]);
        return bare;
      }, rail);
    }
    case 'wallpush': {
      const feet = plant(body, 0.1, 4, { L: 0, R: 0 }), length = body.leg.L.thigh + body.leg.L.shank - 0.002;
      const lean = (tilt: number) => {
        const spare: Bones = {}, ankle = solveFoot(body, spare, 'L', { ...feet.L, heelRaise: 0 }), a = tilt * Math.PI / 180;
        const bones = solveTrunk(body, [0, ankle[1] + Math.cos(a) * length, ankle[2] + Math.sin(a) * length], { pelvisTilt: tilt, lumbar: 0, neck: -4, chin: 6 });
        legs(body, bones, feet, [0, 0, 0]);
        return bones;
      };
      const shoulder = at(body, lean(11), 'thorax', body.rest.humL);
      const wall: Prop = { kind: 'wall', z: shoulder[2] + 0.53 };
      return made(file(id, lower(0.35, 1.2, 0.15, 1)), depth => {
        const bones = lean(lerp(11, 25, depth));
        for (const S of SIDES) {
          const k = side(S);
          reach(bones, S, { at: [k * 0.25, shoulder[1] - 0.05, wall.z], bar: [1, 0, 0], wristExtension: 0, hold: 'palm', flat: unit([-k * 0.1, -1, 0]) }, [k * 0.8, -1, -0.1], lerp(-6, 12, depth));
        }
        return { bones };
      }, wall);
    }
    case 'row': {
      // One foot ahead, that side's hand on the thigh, the other arm pulls the weight to the hip.
      const feet = plant(body, 0.11, 7, { L: 0.27, R: -0.3 });
      return made(file(id, lift(0.4, 0.8, 0.35, 1.15)), depth => {
        const bones = solveTrunk(body, [0, 0.735, -0.05], { pelvisTilt: 47, lumbar: 6, neck: -26, chin: 10 });
        legs(body, bones, feet, [0, 0, 0]);
        const hip = bones.femL.p, knee = bones.tibL.p, thigh = unit(sub(knee, hip)), out = unit([0.12, -thigh[2], thigh[1]].map(x => -x) as Vec);
        const rest = add(mix(hip, knee, 0.74), [0, out[1] * 0.082, out[2] * 0.082]);
        reach(bones, 'L', { at: rest, bar: unit([1, 0, -0.25]), wristExtension: 0, hold: 'palm', flat: unit(sub([0.1, 0, 0], thigh)) }, [1, 0.1, -0.35], 0);
        const shoulder = at(body, bones, 'thorax', body.rest.humR), pocket = at(body, bones, 'L3', [-0.215, body.rest.L3[1], 0.055]);
        const hang: Vec = [shoulder[0] - 0.02, shoulder[1] - 0.585, shoulder[2] + 0.02];
        reach(bones, 'R', { at: mix(hang, pocket, depth), bar: [0, 0, 1], wristExtension: 6, hold: 'grip' }, [-0.22, 0.75, -1], lerp(-6, 20, depth));
        return { bones, props: { ...bare, bells: [handle(bones, 'R')] } };
      });
    }
    case 'overhead': {
      const e = file(id, lift(0.4, 1.0, 0.4, 1.3), { feet: stance(1.3, 8), pose: { knee: 4, pelvis: 2, lumbar: [0, -3], neck: [-2, -4], retract: 4 } });
      return restaged(e, (bones, _, depth) => {
        for (const S of SIDES) {
          const k = side(S), g = at(body, bones, 'thorax', body.rest['hum' + S]);
          const low: Vec = [k * 0.27, g[1] + 0.09, g[2] + 0.07], top: Vec = [k * 0.19, g[1] + 0.56, g[2] + 0.02];
          reach(bones, S, { at: [lerp(low[0], top[0], depth), lerp(low[1], top[1], depth), lerp(low[2], top[2], depth)], bar: unit([1, 0, -k * 0.3]), wristExtension: 14, hold: 'press' }, [k * 0.9, -1, 0.35], lerp(4, 10, depth));
        }
        return { ...bare, bells: SIDES.map(S => handle(bones, S, 'press')) };
      });
    }
    case 'split': {
      // A long step, the back heel up, straight down between the feet.
      const front = plant(body, 0.1, 4, { L: 0.34, R: -0.62 });
      return made(file(id, lower(0.4, 1.4, 0.3, 1.2)), depth => {
        const bones = solveTrunk(body, [0, lerp(0.79, 0.5, depth), lerp(-0.02, 0.0, depth)], { pelvisTilt: lerp(3, 9, depth), lumbar: 0, neck: -4, chin: 4 });
        for (const S of SIDES) {
          const ankle = solveFoot(body, bones, S, { toe: front[S].toe, yaw: front[S].yaw, heelRaise: S === 'R' ? lerp(40, 58, depth) : 0 });
          solveLeg(body, bones, S, ankle, S === 'R' ? [0, -0.6, 1] : [0, 0, 1]);
          swing(bones, S, { elevation: 12, plane: 60, rotation: 0, elbow: 14, pronation: 90 }, 4);
        }
        return { bones };
      });
    }
    case 'plank': {
      // On the forearms and toes, one line from head to heel. Only the breath moves.
      const line = (tilt: number, up = 0) => solveTrunk(body, [0, 0.225 + up, -0.32], { pelvisTilt: tilt, lumbar: -2, neck: -16, chin: 6 });
      let low = 60, high = 100;
      for (let i = 0; i < 20; i += 1) { const tilt = (low + high) / 2; if (at(body, line(tilt), 'thorax', body.rest.humL)[1] > body.arm.L.upper + 0.035) low = tilt; else high = tilt; }
      return made(file(id, lift(0, 3, 0, 3)), depth => {
        const bones = line(low, depth * 0.005);
        for (const S of SIDES) {
          const k = side(S), ankle = solveFoot(body, bones, S, { toe: [k * 0.1, body.leg[S].toe[1], -1.2], yaw: 0, heelRaise: 62 });
          solveLeg(body, bones, S, ankle, [0, -1, 0]);
          const g = at(body, bones, 'thorax', body.rest['hum' + S]);
          reach(bones, S, { at: [k * 0.17, 0.0, g[2] + 0.3], bar: unit([1, 0, k * 0.1]), wristExtension: 0, hold: 'palm', flat: unit([k * 0.1, 0, 1].map(x => -x) as Vec) }, [k * 0.12, -1, -0.8], 6);
        }
        return { bones };
      });
    }
    case 'bridge': {
      const feet = plant(body, 0.13, 6, { L: hipsAt + 0.36, R: hipsAt + 0.36 });
      return made(file(id, lift(0.4, 0.9, 0.5, 1.2)), depth => {
        const raise = lerp(0, -27, depth), bones = lie(level + raise, { lumbar: lerp(-4, 0, depth), neck: 6 - raise * 0.82, chin: 8 });
        legs(body, bones, feet, [0, 1.6, 0]);
        for (const S of SIDES) {
          const k = side(S);
          reach(bones, S, { at: [k * 0.33, 0, 0.36], bar: unit([1, 0, k * 0.1]), wristExtension: 0, hold: 'palm', flat: unit([-k * 0.1, 0.05, -1]) }, [k, -0.5, 0], 2);
        }
        return { bones };
      }, null, true);
    }
    case 'press': {
      const feet = plant(body, 0.14, 8, { L: hipsAt + 0.36, R: hipsAt + 0.36 });
      return made(file(id, lower(0.35, 1.3, 0.35, 1)), depth => {
        const bones = lie(level, flatTrunk);
        legs(body, bones, feet, [0, 1.6, 0]);
        for (const S of SIDES) {
          const k = side(S), g = at(body, bones, 'thorax', body.rest['hum' + S]);
          const top: Vec = [k * 0.17, g[1] + 0.565, g[2] + 0.05], low: Vec = [k * 0.395, 0.345, g[2] + 0.2];
          reach(bones, S, { at: [lerp(top[0], low[0], depth ** 0.8), lerp(top[1], low[1], depth), lerp(top[2], low[2], depth ** 0.8)], bar: unit([1, 0, -k * 0.25]), wristExtension: 14, hold: 'press' }, [k, -0.9, 0.75], 10);
        }
        return { bones, props: { ...bare, bells: SIDES.map(S => handle(bones, S, 'press')) } };
      }, null, true);
    }
    case 'deadbug': {
      // Two halves: one arm and the opposite leg reach away, then the other two.
      const e = file(id, lower(0.3, 0.95, 0.4, 0.85)), pair = { ...e, tempo: { ...e.tempo, start: 0.6, out: 1.9, end: 0.8, back: 1.7 } };
      return made(pair, (_, t) => {
        const half = (t * 2) % 1, { depth } = phaseAt(e, half), far: Side = t < 0.5 ? 'R' : 'L';
        const bones = lie(level, flatTrunk);
        for (const S of SIDES) {
          const arm = S === far ? depth : 0, leg = S === far ? 0 : depth;
          swing(bones, S, { elevation: lerp(88, 162, arm), plane: 86, rotation: 0, elbow: lerp(6, 4, arm), pronation: 90 }, 0);
          solveLegAngles(body, bones, S, lerp(90, 20, leg), 5, lerp(90, 8, leg), lerp(4, -12, leg));
        }
        return { bones };
      }, null, true);
    }
    case 'breathe': {
      // Standing easy between sets: two slow breaths, the weight moving from one foot to the other.
      const feet = plant(body, 0.115, 10, { L: 0.02, R: 0 });
      return made(file(id, lift(0, 8, 0, 8)), (_, t) => {
        const air = 0.5 - 0.5 * Math.cos(4 * Math.PI * t), sway = Math.sin(2 * Math.PI * t);
        const bones = solveTrunk(body, [sway * 0.022, 0.842 + air * 0.002, -0.03], { pelvisTilt: 2, roll: -sway * 1.4, lumbar: lerp(4, -3, air), neck: lerp(3, -5, air), chin: 2 });
        legs(body, bones, feet, [0, 0, 0]);
        // Hands on the hips, elbows wide: the way people stand when they get their breath back.
        for (const S of SIDES) {
          const k = side(S), toWrist = unit([k * 0.62, 0.34, -0.72]), across = unit(cross(toWrist, unit([-k, 0, -0.86])));
          reach(bones, S, { at: at(body, bones, 'L5', [k * 0.158, 0.99, 0.062]), bar: [-across[0], -across[1], -across[2]], wristExtension: 0, hold: 'palm', flat: toWrist }, [k, -0.15, -0.55], lerp(2, 12, air));
        }
        return { bones };
      });
    }
    case 'cheer': {
      // A small bend, then up on the toes with both arms in the air, twice.
      const e = file(id, lift(0.25, 0.55, 0.7, 0.75), {
        hands: { mode: 'free', elevation: [[0, 30], [0.4, 92], [1, 146]], plane: [40, 12], rotation: [10, 24], bend: [[0, 95], [0.5, 80], [1, 18]], pronation: [90, 60] },
        feet: { ...stance(1.5, 12), heel: [[0, 0], [0.55, 4], [1, 26]] },
        pose: { knee: [[0, 34], [0.6, 10], [1, 4]], pelvis: [[0, 14], [1, 0]], lumbar: [4, -8], neck: [-8, -10], retract: [4, 14], elevate: [0, 14] },
      });
      return restaged(e, bones => { SIDES.forEach(S => closed(bones, S, rotate(bones['hand' + S].r, rotate(body.arm[S].hand, [1, 0, 0])))); return bare; });
    }
  }
}
