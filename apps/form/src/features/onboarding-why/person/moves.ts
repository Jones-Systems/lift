// The movements of a first plan, ready to play. Most follow the shared engine as they are. Two dumbbells, a
// bench, a band and hands that rest on the thighs are placed here, on top of what the engine has already balanced.
import type { Body } from '../../shared/figure3d/body';
import { SIDES } from '../../shared/figure3d/body';
import { parseExercise, read, type Exercise } from '../../shared/figure3d/exercise';
import backSquat from '../../shared/figure3d/exercises/back-squat.json';
import bicepsCurl from '../../shared/figure3d/exercises/biceps-curl.json';
import calfRaise from '../../shared/figure3d/exercises/calf-raise.json';
import deadlift from '../../shared/figure3d/exercises/deadlift.json';
import pushUp from '../../shared/figure3d/exercises/push-up.json';
import reverseLunge from '../../shared/figure3d/exercises/reverse-lunge.json';
import { THIGH } from '../../shared/figure3d/audit';
import { add, cross, mix, rotate, scale, sub, unit, type Vec } from '../../shared/figure3d/math';
import { createClip, legFront, phaseAt, type Clip } from '../../shared/figure3d/motion';
import { at, createGrasp, measure, solveArm, solveFoot, solveLeg, solveTrunk, type Bones, type HandContact } from '../../shared/figure3d/solve';
import { compileTrack, STRIDE, type Track } from '../../shared/figure3d/track';
import { empty, finish, hang, openHands, shoulderOf, sideOf, withArms } from './arms';
import bandRow from './exercises/band-row.json';
import benchPress from './exercises/bench-press.json';
import chairSquat from './exercises/chair-squat.json';
import counterPushUp from './exercises/counter-push-up.json';
import dumbbellPress from './exercises/dumbbell-press.json';
import dumbbellRdl from './exercises/dumbbell-rdl.json';
import dumbbellRow from './exercises/dumbbell-row.json';
import dumbbellSquat from './exercises/dumbbell-squat.json';
import hipHinge from './exercises/hip-hinge.json';
import lateralRaise from './exercises/lateral-raise.json';
import march from './exercises/march.json';
import standOne from './exercises/stand-one.json';
import stepUp from './exercises/step-up.json';
import { BAND, bench, chair, COUNTER, counter, counterBeside, post, step, type Bounds, type Furniture } from './furniture';
import { marching, onOneLeg, ontoStep } from './stepping';

export type Move = { id: string; track: Track; bells: number; /** A loaded barbell. */ bar?: boolean; /** Equipment shown by itself, with no person. */ alone?: boolean; furniture: Furniture[]; /** Where a band is fixed that both hands hold, in place of dumbbells. */ band?: readonly number[]; bounds: Bounds; view: { yaw: number; pitch: number }; /** The moment shown when nothing may move, as a share of the rep. */ still: number };

type Plan = { file: unknown; view: [yaw: number, pitch: number]; furniture?: Furniture[]; band?: readonly number[]; /** The moment to hold when the far point says little. */ still?: number; clip?: (body: Body, e: Exercise) => Clip };
const larger = (a: number, b: number, round: number) => (a + b + Math.hypot(a - b, round)) / 2;
/** Room for the trousers, in metres. */
const CLOTH = 0.016;

const alongLegs = withArms((body, bones, S, d, e) => {
  const k = sideOf(S), g = at(body, bones, 'thorax', body.rest['hum' + S]);
  hang(body, bones, S, (drop) => { const y = g[1] - drop; return { at: [k * 0.2, y, larger(legFront(bones, y) + 0.032 + CLOTH, g[2] - 0.1, 0.03) + 0.014 * (1 - d)], bar: [1, 0, 0], wristExtension: 12, loaded: true }; }, shoulderOf(bones, e, S, d));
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
  // The palm slides down the outer front of the thigh as far as a slightly bent arm reaches, so the forearm stays beside the
  // belly while standing. It comes further to the front as the hips go back.
  const hip = bones['fem' + S].p, knee = bones['tib' + S].p, line = sub(knee, hip), down = unit(line), k = sideOf(S), side = unit(cross(down, rotate(bones['fem' + S].r, [0, 0, 1]))), ahead = cross(side, down), shoulder = shoulderOf(bones, e, S, d), round = (76 - 40 * d) * Math.PI / 180, out = scale(side, -k), cloth = 0.022 - 0.01 * d;
  const try1 = (t: number) => solveArm(body, bones, S, { at: add(add(hip, scale(line, t)), add(scale(ahead, (read(THIGH.front, t) + cloth) * Math.cos(round)), scale(out, (read(THIGH.side, t) + cloth) * Math.sin(round)))), bar: unit(add(scale(add(scale(out, Math.cos(round)), scale(ahead, -Math.sin(round))), k), scale(down, 0.1 * k))), wristExtension: 0, hold: 'palm', flat: scale(down, -1), bend: 20 }, shoulder);
  let lo = 0.02, hi = 0.95; for (let i = 0; i < 18; i += 1) { const m = (lo + hi) / 2; if (try1(m) > 0) lo = m; else hi = m; }
  try1(lo); return null;
});

/** Lying down: from straight arms above the shoulders to beside the chest, each forearm upright under its dumbbell. */
const besideTheChest = withArms((body, bones, S, d, e) => {
  const k = sideOf(S), g = at(body, bones, 'thorax', body.rest['hum' + S]), shoulder = shoulderOf(bones, e, S, d), bar: Vec = unit([1, 0, k * (0.12 + 0.2 * d)]); let up = 0.6;
  const place = (y: number): HandContact => ({ at: [k * 0.2, g[1] + y, g[2] + 0.04], bar, wristExtension: 25, loaded: true, bend: 9 });
  for (let i = 0; i < 14; i += 1) { const spare = solveArm(body, bones, S, place(up), shoulderOf(bones, e, S, 0)); up += spare * 0.95; }
  const high = place(up).at, low: Vec = [k * 0.375, g[1] + 0.2, g[2] + 0.15];
  solveArm(body, bones, S, { ...place(up), at: add(mix(high, low, d), [k * 0.03 * Math.sin(Math.PI * d), 0, 0]) }, shoulder); return bar;
});
/** Standing: the hands go from straight ahead, on the line to where the band is fixed, to beside the ribs. */
const alongTheBand = withArms((body, bones, S, d, e) => {
  const k = sideOf(S), g = at(body, bones, 'thorax', body.rest['hum' + S]), shoulder = shoulderOf(bones, e, S, d), bar: Vec = [0, -k, 0]; let far = 0.56;
  const place = (z: number): HandContact => ({ at: [k * 0.13, g[1] - 0.13, g[2] + z], bar, wristExtension: 6, bend: 12 });
  for (let i = 0; i < 14; i += 1) { const spare = solveArm(body, bones, S, place(far), shoulderOf(bones, e, S, 0)); far += spare * 0.95; }
  solveArm(body, bones, S, { ...place(far), at: mix(place(far).at, [k * 0.235, g[1] - 0.27, g[2] + 0.1], d) }, shoulder); return bar;
});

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
  march: { file: march, view: [0.8, 0.06], still: 0.75, clip: marching },
  'stand-one': { file: standOne, view: [-0.75, 0.08], furniture: counterBeside(0.34, 0.1), clip: onOneLeg },
  'bench-press': { file: benchPress, view: [1.05, 0.22], furniture: bench(0.42), clip: besideTheChest },
  'step-up': { file: stepUp, view: [1.05, 0.1], furniture: step(), still: 0.26, clip: ontoStep },
  'band-row': { file: bandRow, view: [1.0, 0.08], furniture: post(), band: BAND, clip: alongTheBand },
  'lateral-raise': { file: lateralRaise, view: [0.35, 0.06] },
  'back-squat': { file: backSquat, view: [1.12, 0.08] },
  deadlift: { file: deadlift, view: [1.12, 0.08] },
};
export const planIds = Object.keys(PLANS);

/** The parsed exercise and its poses, for the checks. */
export function clipOf(body: Body, id: string): { exercise: Exercise; clip: Clip } | null {
  const plan = PLANS[id]; if (!plan) return null;
  const parsed = parseExercise(plan.file); if (!parsed.ok) throw new Error(`${id}: ${parsed.errors.join('; ')}`);
  return { exercise: parsed.exercise, clip: (plan.clip ?? createClip)(body, parsed.exercise) };
}
/** How far to the side the picture makes room for when there is a barbell. Its ends may run out of the picture. */
const BAR_ROOM = 0.72;
/** `bare` leaves out the dumbbells and opens the hands, for the same movement with body weight only. */
export function compileMove(body: Body, id: string, bare = false): Move | null {
  const made = clipOf(body, id), plan = PLANS[id]; if (!made) return null;
  const { exercise: e } = made, clip: Clip = bare && !plan.band ? { ...made.clip, pose: (t) => { const p = made.clip.pose(t); openHands(body, p.bones); return { ...p, props: { ...p.props, bells: [] } }; } } : made.clip, track = compileTrack(body, e, clip), furniture = plan.furniture ?? [], b: Bounds = { y0: 0, y1: 0, z0: 9, z1: -9, r: 0 };
  for (let s = 0; s < track.samples; s += 4) {
    for (let n = 0; n < track.bones; n += 1) { const o = s * track.row + n * STRIDE + 4, [x, y, z] = [track.data[o], track.data[o + 1], track.data[o + 2]]; b.y1 = Math.max(b.y1, y); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); b.r = Math.max(b.r, Math.abs(x)); }
  }
  // Joints sit inside the body: leave room for the skull, the hands and what they hold.
  b.y1 += 0.19; b.z0 -= 0.11; b.z1 += 0.11; b.r += track.bells ? 0.15 : 0.1;
  for (const f of furniture) { b.z0 = Math.min(b.z0, f.at[2] - f.half[2]); b.z1 = Math.max(b.z1, Math.min(f.at[2] + f.half[2], b.z1 + 0.2)); b.y1 = Math.max(b.y1, f.at[1] + f.half[1]); }
  const { start, out, end } = e.tempo, seconds = track.seconds;
  const bar = track.hasBar && !bare; if (bar) b.r = BAR_ROOM;
  return { id, track, bells: track.bells, bar, furniture, band: plan.band, bounds: b, view: { yaw: plan.view[0], pitch: plan.view[1] }, still: plan.still ?? (start + out + end / 2) / seconds };
}
