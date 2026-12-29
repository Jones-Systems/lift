// The movements of a first plan, ready to play. Most follow the shared engine as they are. Two dumbbells, a chair, a
// counter and hands that rest on the thighs are placed here, on top of what the engine has already balanced.
import type { Body, Side } from '../../shared/figure3d/body';
import { FINGERS, SIDES } from '../../shared/figure3d/body';
import { parseExercise, read, type Exercise } from '../../shared/figure3d/exercise';
import bicepsCurl from '../../shared/figure3d/exercises/biceps-curl.json';
import calfRaise from '../../shared/figure3d/exercises/calf-raise.json';
import lateralRaise from '../../shared/figure3d/exercises/lateral-raise.json';
import pushUp from '../../shared/figure3d/exercises/push-up.json';
import reverseLunge from '../../shared/figure3d/exercises/reverse-lunge.json';
import { THIGH } from '../../shared/figure3d/audit';
import { add, clamp, cross, mix, mul, rotate, scale, sub, turn, unit, type Vec } from '../../shared/figure3d/math';
import { createClip, legFront, phaseAt, type Clip, type Pose } from '../../shared/figure3d/motion';
import { at, centreOfMass, createGrasp, measure, solveArm, solveFoot, solveHelpers, solveLeg, solveTrunk, type Bones, type HandContact } from '../../shared/figure3d/solve';
import { compileTrack, STRIDE, type Track } from '../../shared/figure3d/track';
import chairSquat from './exercises/chair-squat.json';
import counterPushUp from './exercises/counter-push-up.json';
import dumbbellPress from './exercises/dumbbell-press.json';
import dumbbellRdl from './exercises/dumbbell-rdl.json';
import dumbbellRow from './exercises/dumbbell-row.json';
import dumbbellSquat from './exercises/dumbbell-squat.json';
import hipHinge from './exercises/hip-hinge.json';

export type Furniture = { at: number[]; along: number[]; /** Half the length along `along`, half the height, half the depth. */ half: number[]; paint: 'wood' | 'metal' };
export type Bounds = { y0: number; y1: number; z0: number; z1: number; r: number };
export type Move = { id: string; track: Track; bells: number; furniture: Furniture[]; bounds: Bounds; view: { yaw: number; pitch: number }; /** The moment shown when nothing may move, as a share of the rep. */ still: number };

type Plan = { file: unknown; view: [yaw: number, pitch: number]; furniture?: Furniture[]; clip?: (body: Body, e: Exercise) => Clip };
const sideOf = (S: Side) => (S === 'L' ? 1 : -1);

/** An empty hand: fingers side by side and a little curved, the thumb at ease. */
const CURVE = [12, 30, 44];
function openHands(body: Body, bones: Bones): void {
  for (const S of SIDES) {
    const hand = bones['hand' + S].r, own = body.arm[S].hand, across = rotate(own, [1, 0, 0]), front = rotate(own, [0, 0, 1]);
    for (const f of FINGERS) { let parent = 'hand' + S; body.arm[S].fingers[f].forEach(([aside, bent], i) => { const n = f + (i + 1) + S; bones[n] = { r: mul(hand, mul(turn(across, bent - CURVE[i]), turn(front, -aside * 0.75))), p: at(body, bones, parent, body.rest[n]) }; parent = n; }); }
    let parent = 'hand' + S; for (const t of ['thA', 'thB', 'thC']) { bones[t + S] = { r: hand, p: at(body, bones, parent, body.rest[t + S]) }; parent = t + S; }
  }
}
/** Straight arms: lets the hand down from the shoulder, along `place`, until the elbow is as straight as `bend` allows. */
function hang(body: Body, bones: Bones, S: Side, place: (drop: number) => HandContact, shoulder: Parameters<typeof solveArm>[4]): Vec {
  let drop = 0.56, contact = place(drop);
  for (let i = 0; i < 14; i += 1) { const spare = solveArm(body, bones, S, contact, shoulder); if (Math.abs(spare) < 1e-6) break; drop += spare * 0.95; contact = place(drop); }
  return contact.at;
}
const poleOf = (bones: Bones, e: Exercise, S: Side, d: number): Vec => { const [a, b] = e.elbows ?? [[0.5, 0, -1], [0.5, 0, -1]], v = mix(a, b, d); return rotate(bones.thorax.r, [sideOf(S) * v[0], v[1], v[2]]); };
const shoulderOf = (bones: Bones, e: Exercise, S: Side, d: number) => ({ retract: read(e.pose.retract, d, 4), elevate: read(e.pose.elevate, d), pole: poleOf(bones, e, S, d) });

/** Changes only the arms of a movement. `arm` places one hand and says where its dumbbell points, or null for an empty hand. */
function withArms(arm: (body: Body, bones: Bones, S: Side, d: number, e: Exercise) => Vec | null) {
  return (body: Body, e: Exercise): Clip => {
    const base = createClip(body, e), grasp = createGrasp(body, 'grip');
    return { ...base, pose: (t) => {
      const p = base.pose(t), bells: Pose['props']['bells'] = []; let empty = false;
      for (const S of SIDES) {
        const dir = arm(body, p.bones, S, p.depth, e); if (!dir) { empty = true; continue; }
        grasp(p.bones, S, dir); bells.push({ at: at(body, p.bones, 'hand' + S, body.arm[S].grip), dir: unit(rotate(p.bones['hand' + S].r, rotate(body.arm[S].hand, [1, 0, 0]))) });
      }
      if (empty) openHands(body, p.bones);
      return finish(body, e, { ...p, props: { ...p.props, bar: null, bells } });
    } };
  };
}
function finish(body: Body, e: Exercise, p: Pose): Pose {
  solveHelpers(body, p.bones); const load = p.props.bells.map((b) => ({ at: b.at, share: e.load.share / 2 }));
  return { ...p, angles: { L: measure(body, p.bones, 'L'), R: measure(body, p.bones, 'R') }, com: centreOfMass(body, p.bones, load) };
}
/** The engine's own arms, but hands that hold nothing are open. */
const empty = (body: Body, e: Exercise): Clip => { const base = createClip(body, e); return { ...base, pose: (t) => { const p = base.pose(t); openHands(body, p.bones); return finish(body, e, p); } }; };

const larger = (a: number, b: number, round: number) => (a + b + Math.hypot(a - b, round)) / 2;
/** Room for the trousers, in metres. */
const CLOTH = 0.016;

const alongLegs = withArms((body, bones, S, d, e) => {
  const k = sideOf(S), g = at(body, bones, 'thorax', body.rest['hum' + S]);
  hang(body, bones, S, (drop) => { const y = g[1] - drop; return { at: [k * 0.185, y, larger(legFront(bones, y) + 0.012 + CLOTH, g[2] - 0.1, 0.03)], bar: [1, 0, 0], wristExtension: 12, loaded: true }; }, shoulderOf(bones, e, S, d));
  return [1, 0, 0];
});
/** Arms that hang plumb at the sides with a dumbbell in each hand, clear of the trousers. */
const atTheSides = withArms((body, bones, S, d, e) => {
  const k = sideOf(S), g = at(body, bones, 'thorax', body.rest['hum' + S]), bar: Vec = [0, 0, -k];
  hang(body, bones, S, (drop) => ({ at: [g[0] + k * 0.118, g[1] - drop, g[2] + 0.012], bar, wristExtension: 12, bend: 8 }), shoulderOf(bones, e, S, d)); return bar;
});
const toTheRibs = withArms((body, bones, S, d, e) => {
  const k = sideOf(S), g = at(body, bones, 'thorax', body.rest['hum' + S]), shoulder = shoulderOf(bones, e, S, d), bar: Vec = unit([-0.12 * k, 0, -k]);
  const low = hang(body, bones, S, (drop) => ({ at: [k * 0.225, g[1] - drop, g[2] + 0.005], bar, wristExtension: 6, loaded: true, bend: 9 }), { ...shoulder, retract: read(e.pose.retract, 0) });
  const high: Vec = [k * 0.262, g[1] - 0.35, g[2] - 0.165], u = d;
  solveArm(body, bones, S, { at: add(mix(low, high, u), [0, 0, 0.02 * Math.sin(Math.PI * u)]), bar, wristExtension: 6, loaded: true, bend: 9, trail: 0.02 * u }, shoulder);
  return bar;
});
const overhead = withArms((body, bones, S, d, e) => {
  const k = sideOf(S), g = at(body, bones, 'thorax', body.rest['hum' + S]), shoulder = shoulderOf(bones, e, S, d), bar: Vec = unit([1, 0, -0.35 * k * (1 - d)]);
  const low: Vec = [k * 0.285, g[1] + 0.105, g[2] + 0.09]; let up = 0.6;
  const place = (y: number): HandContact => ({ at: mix(low, [k * 0.205, g[1] + y, g[2] + 0.012], d), bar, wristExtension: 14, loaded: true, bend: 9 });
  for (let i = 0; i < 14; i += 1) { const spare = solveArm(body, bones, S, { ...place(up), at: [k * 0.205, g[1] + up, g[2] + 0.012] }, shoulderOf(bones, e, S, 1)); up += spare * 0.95; }
  solveArm(body, bones, S, place(up), shoulder); return bar;
});
const onTheThighs = withArms((body, bones, S, d, e) => {
  // The palm slides down the thigh as far as a slightly bent arm reaches.
  const hip = bones['fem' + S].p, knee = bones['tib' + S].p, line = sub(knee, hip), down = unit(line), k = sideOf(S), side = unit(cross(down, rotate(bones['fem' + S].r, [0, 0, 1]))), ahead = cross(side, down), shoulder = shoulderOf(bones, e, S, d);
  const try1 = (t: number) => solveArm(body, bones, S, { at: add(add(hip, scale(line, t)), add(scale(ahead, (read(THIGH.front, t) + 0.006) * 0.97), [k * 0.026, 0, 0])), bar: unit(add(scale(side, -1), scale(down, 0.1 * k))), wristExtension: 0, hold: 'palm', flat: scale(down, -1), bend: 20 }, shoulder);
  let lo = 0.02, hi = 0.95; for (let i = 0; i < 18; i += 1) { const m = (lo + hi) / 2; if (try1(m) > 0) lo = m; else hi = m; }
  try1(lo); return null;
});

const COUNTER = 0.9;
/** A push-up with the hands on a counter: one straight line from the toes, and the elbows say how far it has leaned in. */
function againstCounter(body: Body, e: Exercise): Clip {
  const flat = createClip(body, e), half = (e.hands as { grip: number }).grip * body.biacromial / 2, length = body.leg.L.thigh + body.leg.L.shank - 0.0012, first = flat.pose(0);
  const toe = { L: first.bones.toeL.p, R: first.bones.toeR.p }, yaw = { L: e.feet.toeOut, R: -e.feet.toeOut };
  const build = (lean: number, d: number, palm: number | null): { bones: Bones; palm: number } => {
    const p = lean * Math.PI / 180, raise = 14 + lean * 0.72, spare: Bones = {}, ankle = solveFoot(body, spare, 'L', { toe: toe.L, yaw: yaw.L, heelRaise: raise });
    const bones = solveTrunk(body, [0, ankle[1] + Math.cos(p) * length, ankle[2] + Math.sin(p) * length], { pelvisTilt: lean + read(e.pose.pelvis, d), lumbar: read(e.pose.lumbar, d), neck: read(e.pose.neck, d) });
    for (const S of SIDES) solveLeg(body, bones, S, solveFoot(body, bones, S, { toe: toe[S], yaw: yaw[S], heelRaise: raise }), [0, -1, 0.6]);
    const z = palm ?? at(body, bones, 'thorax', body.rest.humL)[2] + 0.4;
    for (const S of SIDES) { const k = sideOf(S); solveArm(body, bones, S, { at: [k * half, COUNTER, z], bar: unit([1, 0, k * 0.1]), wristExtension: 0, hold: 'palm', flat: unit([-k * 0.1, 0.14, -1]) }, shoulderOf(bones, e, S, d)); }
    return { bones, palm: z };
  };
  const solve = (d: number, palm: number) => { let lo = 18, hi = 60; for (let i = 0; i < 20; i += 1) { const m = (lo + hi) / 2; if (measure(body, build(m, d, palm).bones, 'L').elbow < read(e.pose.elbow, d)) lo = m; else hi = m; } return build((lo + hi) / 2, d, palm).bones; };
  const grasp = createGrasp(body, 'palm');
  return { ...flat, pose: (t) => {
    const { depth, phase } = phaseAt(e, t), bones = solve(depth, COUNTER_AT); for (const S of SIDES) grasp(bones, S, [1, 0, 0]);
    return finish(body, e, { ...first, bones, depth, phase, trunk: 0, props: { bar: null, bells: [], bench: null, fixedBar: null } });
  } };
}
/** How far in front of the toes the palms press, in metres. */
const COUNTER_AT = 0.97;

const box = (x: number, y: number, z: number, w: number, h: number, d: number, paint: Furniture['paint'] = 'wood'): Furniture => ({ at: [x, y, z], along: [1, 0, 0], half: [w / 2, h / 2, d / 2], paint });
const SEAT = 0.45;
/** A plain wooden chair. It stands where the hips come down. */
const chair = (z: number): Furniture[] => [
  box(0, SEAT - 0.016, z, 0.43, 0.032, 0.42), box(0, SEAT - 0.055, z + 0.17, 0.36, 0.045, 0.022), box(0, SEAT - 0.055, z - 0.17, 0.36, 0.045, 0.022),
  ...[-1, 1].flatMap((k) => [box(k * 0.185, (SEAT - 0.03) / 2, z + 0.18, 0.034, SEAT - 0.03, 0.034), box(k * 0.185, 0.43, z - 0.2, 0.034, 0.86, 0.03), box(k * 0.185, SEAT - 0.055, z, 0.022, 0.045, 0.34)]),
  box(0, 0.8, z - 0.2, 0.36, 0.11, 0.022), box(0, 0.635, z - 0.2, 0.36, 0.05, 0.018),
];
const counter = (z: number): Furniture[] => [box(0, COUNTER - 0.02, z + 0.25, 1.1, 0.04, 0.5), box(0, COUNTER - 0.075, z + 0.27, 0.98, 0.07, 0.42), ...[-1, 1].flatMap((k) => [0.09, 0.44].map((d) => box(k * 0.47, (COUNTER - 0.04) / 2, z + d, 0.055, COUNTER - 0.04, 0.055)))];

const PLANS: Record<string, Plan> = {
  'chair-squat': { file: chairSquat, view: [0.95, 0.1], furniture: chair(-0.44), clip: empty },
  'dumbbell-squat': { file: dumbbellSquat, view: [0.72, 0.1], clip: atTheSides },
  'hip-hinge': { file: hipHinge, view: [1.0, 0.08], clip: onTheThighs },
  'dumbbell-rdl': { file: dumbbellRdl, view: [0.95, 0.08], clip: alongLegs },
  'reverse-lunge': { file: reverseLunge, view: [0.9, 0.1], clip: atTheSides },
  'calf-raise': { file: calfRaise, view: [0.85, 0.06], clip: atTheSides },
  'push-up': { file: pushUp, view: [1.0, 0.16] },
  'counter-push-up': { file: counterPushUp, view: [1.1, 0.1], furniture: counter(COUNTER_AT - 0.07), clip: againstCounter },
  'dumbbell-row': { file: dumbbellRow, view: [0.95, 0.08], clip: toTheRibs },
  'overhead-press': { file: dumbbellPress, view: [0.5, 0.05], clip: overhead },
  'biceps-curl': { file: bicepsCurl, view: [0.62, 0.06] },
  'lateral-raise': { file: lateralRaise, view: [0.35, 0.06] },
};
export const planIds = Object.keys(PLANS);

/** The parsed exercise and its poses, for the checks. */
export function clipOf(body: Body, id: string): { exercise: Exercise; clip: Clip } | null {
  const plan = PLANS[id]; if (!plan) return null;
  const parsed = parseExercise(plan.file); if (!parsed.ok) throw new Error(`${id}: ${parsed.errors.join('; ')}`);
  return { exercise: parsed.exercise, clip: (plan.clip ?? createClip)(body, parsed.exercise) };
}
/** `bare` leaves out the dumbbells and opens the hands, for the same movement with body weight only. */
export function compileMove(body: Body, id: string, bare = false): Move | null {
  const made = clipOf(body, id), plan = PLANS[id]; if (!made) return null;
  const { exercise: e } = made, clip: Clip = bare ? { ...made.clip, pose: (t) => { const p = made.clip.pose(t); openHands(body, p.bones); return { ...p, props: { ...p.props, bells: [] } }; } } : made.clip, track = compileTrack(body, e, clip), furniture = plan.furniture ?? [], b: Bounds = { y0: 0, y1: 0, z0: 9, z1: -9, r: 0 };
  for (let s = 0; s < track.samples; s += 4) {
    for (let n = 0; n < track.bones; n += 1) { const o = s * track.row + n * STRIDE + 4, [x, y, z] = [track.data[o], track.data[o + 1], track.data[o + 2]]; b.y1 = Math.max(b.y1, y); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); b.r = Math.max(b.r, Math.abs(x)); }
  }
  // Joints sit inside the body: leave room for the skull, the hands and what they hold.
  b.y1 += 0.19; b.z0 -= 0.11; b.z1 += 0.11; b.r += track.bells ? 0.15 : 0.1;
  for (const f of furniture) { b.z0 = Math.min(b.z0, f.at[2] - f.half[2]); b.z1 = Math.max(b.z1, Math.min(f.at[2] + f.half[2], b.z1 + 0.2)); b.y1 = Math.max(b.y1, f.at[1] + f.half[1]); }
  const { start, out, end } = e.tempo, seconds = track.seconds;
  return { id, track, bells: track.bells, furniture, bounds: b, view: { yaw: plan.view[0], pitch: plan.view[1] }, still: (start + out + end / 2) / seconds };
}
