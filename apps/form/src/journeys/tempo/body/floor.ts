// Three movements the shared engine has no support mode for: lying on the back, and resting on the forearms. The engine's
// own solvers still place every joint; this file only says where the trunk lies and where the arms and legs point.
import type { Body, Side } from '../../../features/shared/figure3d/body';
import type { Exercise } from '../../../features/shared/figure3d/exercise';
import { EXERCISE_FILES } from '../../../features/shared/figure3d/exercises';
import { dot, inv, RAD, rotate, sub, unit, type Vec } from '../../../features/shared/figure3d/math';
import { phaseAt, repSeconds, type Clip } from '../../../features/shared/figure3d/motion';
import { at, centreOfMass, createGrasp, solveArmAngles, solveFoot, solveHelpers, solveLeg, solveLegAngles, solveTrunk, type Bones } from '../../../features/shared/figure3d/solve';
import type { Track } from '../../../features/shared/figure3d/track';
import { compile } from './compile';

type Floor = 'glute-bridge' | 'dead-bug' | 'forearm-plank';
const sides = ['L', 'R'] as const;
/** How far cloth and flesh give way under the back and the seat, in metres. */
const give = 0.012, elbowPad = 0.036;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Points an upper arm along `upper` and turns it until the forearm comes closest to `fore`, both in the room. */
function pointArm(body: Body, bones: Bones, S: Side, upper: Vec, fore: Vec, elbow: number, pronation: number, wrist = 0) {
  const k = S === 'L' ? 1 : -1, d = rotate(inv(bones.thorax.r), unit(upper)), aim = unit(fore);
  const elevation = Math.acos(Math.max(-1, Math.min(1, -d[1]))) / RAD, plane = Math.atan2(d[2], k * d[0]) / RAD;
  const place = (rotation: number) => solveArmAngles(body, bones, S, { elevation, plane, rotation, elbow, pronation, wrist }, { retract: 0, elevate: 0 });
  const miss = (rotation: number) => { place(rotation); return -dot(unit(sub(bones['hand' + S].p, bones['ulna' + S].p)), aim); };
  let best = 0, least = Infinity;
  for (let r = -180; r < 180; r += 15) { const m = miss(r); if (m < least) { least = m; best = r; } }
  for (let step = 8; step > 0.05; step /= 2) for (const r of [best - step, best + step]) { const m = miss(r); if (m < least) { least = m; best = r; } }
  place(best);
}

/** The trunk on its back. `tilt` is -90 when it lies level; the shoulders stay down while the hips rise. */
function lieBack(body: Body, tilt: number, lumbar: number, neck: number): Bones {
  const back = body.rest.neckA[1] - 0.108, rest: Vec = [0, back, body.back(back)];
  const bones = solveTrunk(body, [0, 0, 0], { pelvisTilt: tilt, lumbar, neck }), p = at(body, bones, 'thorax', rest);
  return solveTrunk(body, [0, -p[1] - give, -0.42 - p[2]], { pelvisTilt: tilt, lumbar, neck });
}

function bridge(body: Body) {
  const top = lieBack(body, -113, 0, 22), hip = at(body, top, 'pelvis', body.leg.L.hip), toe: Record<Side, Vec> = { L: [0, 0, 0], R: [0, 0, 0] };
  const reach = body.leg.L.toe[2] - body.leg.L.ankle[2];
  // With the hips up the shins stand straight, so the feet are placed from there and never move.
  const knee = hip[2] + Math.cos(23 * RAD) * body.leg.L.thigh;
  for (const S of sides) toe[S] = [(S === 'L' ? 1 : -1) * 0.13, body.leg.L.toe[1], knee + reach - 0.03];
  return (k: number) => {
    const bones = lieBack(body, mix(-88, -113, k), mix(4, 0, k), mix(6, 22, k));
    for (const S of sides) {
      const out = S === 'L' ? 1 : -1;
      solveLeg(body, bones, S, solveFoot(body, bones, S, { toe: toe[S], yaw: out * 6, heelRaise: 0 }), [out * 0.12, 1, 0.1]);
      pointArm(body, bones, S, [out * 0.34, -0.05, 1], [out * 0.2, -0.06, 1], 8, 168);
    }
    return bones;
  };
}
/** `k` runs from -1 to 1: one side reaches out, then the other. */
function bug(body: Body) {
  return (k: number) => {
    const bones = lieBack(body, -90, 5, 6);
    for (const S of sides) {
      const out = S === 'L' ? 1 : -1, leg = Math.max(0, out * k), arm = Math.max(0, -out * k);
      solveLegAngles(body, bones, S, mix(88, 22, leg), 3, mix(88, 14, leg), mix(4, -14, leg));
      const high = mix(88, 24, arm) * RAD;
      pointArm(body, bones, S, [out * 0.06, Math.sin(high), -Math.cos(high)], [0, Math.sin(high), -Math.cos(high)], 6, 90);
    }
    return bones;
  };
}
function plank(body: Body) {
  const foot = (bones: Bones, S: Side) => solveFoot(body, bones, S, { toe: [(S === 'L' ? 1 : -1) * 0.1, body.leg.L.toe[1], -0.9], yaw: 0, heelRaise: 72 });
  const legs = body.leg.L.thigh + body.leg.L.shank - 0.0012;
  const build = (pitch: number, sway: number) => {
    const p = pitch * RAD, ankle = foot({}, 'L'), bones = solveTrunk(body, [0, ankle[1] + Math.cos(p) * legs, ankle[2] + Math.sin(p) * legs], { pelvisTilt: pitch + 4 + sway, lumbar: 2, neck: -4 });
    for (const S of sides) {
      const out = S === 'L' ? 1 : -1; solveLeg(body, bones, S, foot(bones, S), [0, -1, 0.2]);
      pointArm(body, bones, S, [0, -1, 0.02], [-out * 0.12, 0, 1], 90, 140);
    }
    return bones;
  };
  // The one unknown is how far the body has pitched when the elbows meet the floor.
  let low = 60, high = 92;
  for (let i = 0; i < 24; i += 1) { const m = (low + high) / 2; if (build(m, 0).ulnaL.p[1] > elbowPad) low = m; else high = m; }
  return (k: number) => build(low, k * 0.6);
}

const tempo: Record<Floor, Exercise['tempo']> = {
  'glute-bridge': { first: 'lift', start: 0.6, out: 1.4, end: 1, back: 1.7 },
  // The far end is one side reaching out; the other side follows in what the engine calls the way back.
  'dead-bug': { first: 'lower', start: 0.4, out: 1.5, end: 0.5, back: 4.3 },
  'forearm-plank': { first: 'lift', start: 0.2, out: 3, end: 0.2, back: 3 },
};
const smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
/** Out and back on one side, then the same on the other, with a pause at every turn. */
const alternate = (t: number) => { const h = (t % 0.5) * 2, k = smooth((h - 0.1) / 0.32) * (1 - smooth((h - 0.6) / 0.34)); return t < 0.5 ? k : -k; };

export function compileFloor(body: Body, id: Floor): Promise<Track> {
  const exercise = { ...EXERCISE_FILES['push-up'] as unknown as Exercise, id, load: { kind: 'none', share: 0 }, tempo: tempo[id] } as Exercise;
  const place = { 'glute-bridge': bridge, 'dead-bug': bug, 'forearm-plank': plank }[id](body), hold = createGrasp(body, 'palm');
  const base = place(0);
  const clip: Clip = { exercise, seconds: repSeconds(exercise), pose: (t) => {
    const { phase, depth } = phaseAt(exercise, t), bones = place(id === 'dead-bug' ? alternate(t) : depth);
    for (const S of sides) hold(bones, S, [1, 0, 0]);
    solveHelpers(body, bones);
    const nothing = { hip: 0, knee: 0, ankle: 0, hipAbduction: 0, shoulder: 0, shoulderPlane: 0, elbow: 0, wrist: 0, deviation: 0, pronation: 0, scapula: 0, rotation: 0 };
    return { bones, props: { bar: null, bells: [], bench: null, fixedBar: null }, angles: { L: nothing, R: nothing }, trunk: 90, com: centreOfMass(body, bones), midfoot: base.pelvis.p, depth, phase, effort: 0 };
  } };
  return compile(body, exercise, clip);
}
