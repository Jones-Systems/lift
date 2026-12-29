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

export type MoveId = 'squat' | 'goblet' | 'wallpush' | 'press' | 'row' | 'bridge' | 'calf' | 'deadbug' | 'hinge' | 'curl' | 'push' | 'split' | 'overhead' | 'plank' | 'breathe' | 'cheer' | 'stand';
/** Things that stand still beside the athlete. */
export type Prop = { kind: 'wall'; z: number } | { kind: 'rail'; y: number; z: number };
export type Movement = { track: Track; prop: Prop | null };

/** The movement a screen asks for, or null when there is none: 'side' and 'tpose' are measuring poses, not exercises. */
export function moveFor(movement: FigureMovement | 'cheer' | 'breathe', goblet: boolean): MoveId | null {
  if (movement === 'squat') return goblet ? 'goblet' : 'squat';
  return movement === 'side' || movement === 'tpose' ? null : movement;
}

/** The moment of each repeat that explains it best, as a share of the whole: the bottom of a squat, the top of a curl. */
export const KEY: Record<MoveId, number> = {
  squat: 0.6, goblet: 0.6, wallpush: 0.58, press: 0.6, row: 0.48, bridge: 0.5, calf: 0.5, deadbug: 0.3, hinge: 0.6, curl: 0.46, push: 0.58, split: 0.6, overhead: 0.5, plank: 0, breathe: 0, cheer: 0.5, stand: 0,
};

/** The side each movement shows first, in degrees: 0 is from the front, -90 from the person's right. */
export const FACING: Record<MoveId, number> = {
  squat: -58, goblet: -48, wallpush: -100, press: -66, row: -62, bridge: -72, calf: -118, deadbug: -72, hinge: -62, curl: -38, push: -68, split: -66, overhead: -32, plank: -70, breathe: -34, cheer: -24, stand: -30,
};

type Tempo = Exercise['tempo'];
const file = (id: string, tempo: Tempo, rest: Partial<Exercise> = {}): Exercise => ({
  id, version: 2, name: id, group: 'Form', root: { mode: 'stand', over: 'balance' }, hands: { mode: 'sides' }, load: { kind: 'none', share: 0 },
  tempo, feet: stance(1.3, 8), pose: { knee: 4 }, muscles: { primary: ['quads'], secondary: [], stabilizer: [] }, cues: ['-'], targets: {}, sources: [], ...rest,
});
const lower = (start: number, out: number, end: number, back: number): Tempo => ({ first: 'lower', start, out, end, back });
const lift = (start: number, out: number, end: number, back: number): Tempo => ({ first: 'lift', start, out, end, back });
const bare: Props = { bar: null, bells: [], bench: null, fixedBar: null };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** An arm that hangs at ease beside the hip, in degrees. */
const hanging: ArmAngles = (([elevation, plane, rotation, elbow, pronation]) => ({ elevation, plane, rotation, elbow, pronation }))([9, 20, 0, 14, 82]);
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
  const loose = (bones: Bones, S: Side, curl = 19) => {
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
  const made = (exercise: Exercise, pose: (depth: number, t: number) => { bones: Bones; props?: Props }, prop: Prop | null = null): Movement => {
    const clip: Clip = {
      exercise, seconds: repSeconds(exercise),
      pose: t => {
        const { depth, phase } = phaseAt(exercise, t), s = pose(depth, t), bones = solveHelpers(body, s.bones);
        return { bones, props: s.props ?? bare, angles: { L: measure(body, bones, 'L'), R: measure(body, bones, 'R') }, trunk: 0, com: centreOfMass(body, bones), midfoot: [0, 0, 0], depth, phase, effort: 0 };
      },
    };
    return { track: compileTrack(body, exercise, clip), prop };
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
    case 'curl': return { track: compileTrack(body, checked({ ...bicepsCurl, tempo: lift(0.4, 0.95, 0.3, 1.25) })), prop: null };
    case 'push': return { track: compileTrack(body, checked({ ...pushUp, tempo: lower(0.35, 1.2, 0.15, 1) })), prop: null };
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
      });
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
      });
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
      });
    }
    case 'breathe': {
      // Standing easy between sets: two slow breaths, the weight moving from one foot to the other.
      const feet = plant(body, 0.115, 10, { L: 0.02, R: 0 });
      return made(file(id, lift(0, 8, 0, 8)), (_, t) => {
        const air = 0.5 - 0.5 * Math.cos(4 * Math.PI * t), sway = Math.sin(2 * Math.PI * t);
        const bones = solveTrunk(body, [sway * 0.022, 0.864 + air * 0.002, -0.022], { pelvisTilt: 2, roll: -sway * 1.4, lumbar: lerp(4, -3, air), neck: lerp(3, -5, air), chin: 2 });
        legs(body, bones, feet, [0, 0, 0]);
        // Hands on the hips, elbows wide: the way people stand when they get their breath back.
        for (const S of SIDES) {
          const k = side(S), toWrist = unit([k * 0.62, 0.34, -0.72]), across = unit(cross(toWrist, unit([-k, 0, -0.86])));
          reach(bones, S, { at: at(body, bones, 'L5', [k * 0.158, 0.99, 0.062]), bar: [-across[0], -across[1], -across[2]], wristExtension: 0, hold: 'palm', flat: toWrist }, [k, -0.15, -0.55], lerp(2, 12, air));
        }
        return { bones };
      });
    }
    case 'split': {
      // A long stance that stays put: the back knee goes straight down and the weight stays between the feet.
      const feet = plant(body, 0.085, 3, { L: 0.36, R: -0.44 });
      return made(file(id, lower(0.4, 1.4, 0.3, 1.2)), depth => {
        const bones = solveTrunk(body, [0, lerp(0.755, 0.452, depth), lerp(-0.045, -0.035, depth)], { pelvisTilt: lerp(2, 5, depth), lumbar: 0, neck: lerp(-1, -4, depth), chin: 2 });
        for (const S of SIDES) {
          const ankle = solveFoot(body, bones, S, { ...feet[S], heelRaise: S === 'L' ? 0 : lerp(34, 52, depth) });
          solveLeg(body, bones, S, ankle, rotate(turn([0, 1, 0], feet[S].yaw), [0, 0, 1]));
        }
        SIDES.forEach(S => swing(bones, S, { ...hanging, elbow: 16 }));
        return { bones };
      });
    }
    case 'overhead': {
      const e = file(id, lift(0.4, 1.1, 0.4, 1.4), { feet: stance(1.35, 9), pose: { knee: 4, pelvis: 0, lumbar: [-2, -5], neck: [-2, -3], chin: 4 } });
      return restaged(e, (bones, _, depth) => {
        for (const S of SIDES) {
          const k = side(S), g = at(body, bones, 'thorax', body.rest['hum' + S]), bent = Math.sin(depth * Math.PI);
          const low: Vec = [k * 0.272, g[1] + 0.055, g[2] + 0.075], high: Vec = [k * 0.215, g[1] + 0.66, g[2] - 0.005], hand = mix(low, high, depth);
          solveArm(body, bones, S, { at: [hand[0] + k * bent * 0.035, hand[1], hand[2]], bar: unit([1, 0, -k * lerp(0.45, 0.2, depth)]), wristExtension: 12, hold: 'press' }, { retract: lerp(4, 0, depth), elevate: lerp(2, 16, depth), pole: [k, -1, 0.35] });
          pressed(bones, S, unit([1, 0, -k * lerp(0.45, 0.2, depth)]));
        }
        return { ...bare, bells: SIDES.map(S => handle(bones, S, 'press')) };
      });
    }
    case 'plank': {
      // On forearms and toes, shoulders over elbows. Only the breath moves.
      const feet = plant(body, 0.09, 2, { L: 0, R: 0 }), length = body.leg.L.thigh + body.leg.L.shank - 0.003;
      const board = (tilt: number, air: number) => {
        const spare: Bones = {}, ankle = solveFoot(body, spare, 'L', { ...feet.L, heelRaise: 72 }), a = tilt * Math.PI / 180;
        const bones = solveTrunk(body, [0, ankle[1] + Math.cos(a) * length, ankle[2] + Math.sin(a) * length], { pelvisTilt: tilt, lumbar: lerp(2, -1, air), neck: -5, chin: 4 });
        for (const S of SIDES) solveLeg(body, bones, S, solveFoot(body, bones, S, { ...feet[S], heelRaise: 72 }), [0, -1, 0]);
        return bones;
      };
      const tall = body.arm.L.upper + 0.052; let tilt = 82;
      { let lo = 70, hi = 92; for (let i = 0; i < 24; i += 1) { tilt = (lo + hi) / 2; if (at(body, board(tilt, 0), 'thorax', body.rest.humL)[1] > tall) lo = tilt; else hi = tilt; } }
      const still = at(body, board(tilt, 0), 'thorax', body.rest.humL);
      return made(file(id, lift(0, 2.4, 0, 2.4)), depth => {
        const bones = board(tilt, depth);
        for (const S of SIDES) { const k = side(S); reach(bones, S, { at: [k * 0.15, 0.002, still[2] + 0.335], bar: [1, 0, 0], wristExtension: 0, hold: 'palm', flat: unit([k * 0.12, 0, -1]) }, [k * 0.12, -1, -0.12], lerp(-6, -9, depth)); }
        return { bones };
      });
    }
    case 'stand': {
      // At ease: arms down, weight even, breathing.
      const feet = plant(body, 0.1, 9, { L: 0.01, R: 0 });
      return made(file(id, lift(0, 6, 0, 6)), (_, t) => {
        const air = 0.5 - 0.5 * Math.cos(6 * Math.PI * t), sway = Math.sin(2 * Math.PI * t);
        const bones = solveTrunk(body, [sway * 0.01, 0.866 + air * 0.001, -0.014], { pelvisTilt: 1, roll: -sway * 0.6, lumbar: lerp(2, -1, air), neck: lerp(1, -2, air), chin: 2 });
        legs(body, bones, feet, [0, 0, 0]);
        SIDES.forEach(S => swing(bones, S, { elevation: 7 + air * 1.2, plane: 24, rotation: -8, elbow: 13, pronation: 118 }, lerp(2, 6, air), air));
        return { bones };
      });
    }
    case 'cheer': {
      // The end of a workout: standing tall, one full breath, the arms opening a little and coming back.
      const feet = plant(body, 0.105, 9, { L: 0, R: 0 });
      return made(file(id, lift(0.5, 2.1, 0.8, 2.3)), depth => {
        const bones = solveTrunk(body, [0, 0.865 + depth * 0.003, lerp(-0.014, -0.01, depth)], { pelvisTilt: lerp(2, 0, depth), lumbar: lerp(4, -4, depth), neck: lerp(5, -7, depth), chin: lerp(0, 3, depth) });
        legs(body, bones, feet, [0, 0, 0]);
        SIDES.forEach(S => swing(bones, S, { elevation: lerp(7, 31, depth), plane: lerp(24, 16, depth), rotation: lerp(-8, 10, depth), elbow: lerp(13, 17, depth), pronation: lerp(118, 62, depth) }, lerp(0, 13, depth), lerp(0, 2, depth)));
        return { bones };
      });
    }
  }
}
