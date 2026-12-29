// Movements with a hand on something steady: fingertips on a counter, a hand on a stair rail, a palm on a chair. The hand
// that holds never slides, and the body over the feet is solved the same way the shared engine does it. Everything that
// differs between two movements is a number in their files.
import { SIDES, type Body, type Side } from '../../shared/figure3d/body';
import { read, type Channel, type Exercise } from '../../shared/figure3d/exercise';
import { add, mix, reject, rotate, scale, slerp, sub, turn, unit, type Vec } from '../../shared/figure3d/math';
import { phaseAt, repSeconds, type Clip, type Pose } from '../../shared/figure3d/motion';
import { at, centreOfMass, createGrasp, kneeDistance, measure, solveArm, solveArmAngles, solveFoot, solveHelpers, solveLeg, solveTrunk, type Bones, type FootContact } from '../../shared/figure3d/solve';

/** Fingertips on a surface, in metres: how far out from the middle, how high and how far ahead of the heels. */
export type Touch = { x: number; y: number; z: number };
/** The right foot leaves the floor: how high, how far back, how far its heel leads, and how far the hips move over the other foot. */
export type Raise = { up: Channel; back: Channel; heel: Channel; shift: Channel };
/** The bottom of a staircase. The left foot stays on the first step; the right one comes up to it and goes back down. */
export type Stair = { rise: number; run: number; /** Height of the rail above the front edges of the steps, how far out it runs and where the hand holds it. */ rail: { above: number; x: number; hand: number }; /** Hips at the start and end, ahead of the heel on the step. */ hips: [number, number]; heel: Channel; shift: Channel };
/** A palm on the seat of a chair, in metres from the middle and ahead of the heels. */
export type Prop = { seat: number; x: number; z: number };

/** A band with a handle in each hand: where the left hand holds it at the start and end, and whether the palms face in or forward. */
export type Band = { from: Vec; to: Vec; palms: 'in' | 'forward' };

const DIGITS = [['thA', 'thB', 'thC'], ...['i', 'm', 'r', 'l'].map((f) => [1, 2, 3].map((n) => f + n))];
const smooth = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Eases the fingers of a solved hand part of the way back to straight, thumb and fingers by their own share. */
export function ease(body: Body, bones: Bones, S: Side, curl: number, thumb: number): void {
  for (const digit of DIGITS) { let parent = 'hand' + S; for (const d of digit) { const n = d + S; bones[n] = { r: slerp(bones['hand' + S].r, bones[n].r, d[0] === 't' ? thumb : curl), p: at(body, bones, parent, body.rest[n]) }; parent = n; } }
}
/** Bones, loads and what is measured from them, once every contact is in place. */
export function finish(body: Body, p: Pose, loads: { at: Vec; share: number }[]): Pose { solveHelpers(body, p.bones); return { ...p, angles: { L: measure(body, p.bones, 'L'), R: measure(body, p.bones, 'R') }, com: centreOfMass(body, p.bones, loads) }; }

const pole = (e: Exercise, bones: Bones, S: Side, d: number): Vec => { const v = mix(e.elbows![0], e.elbows![1], d); return rotate(bones.thorax.r, [(S === 'L' ? 1 : -1) * v[0], v[1], v[2]]); };
const shoulder = (e: Exercise, bones: Bones, S: Side, d: number) => ({ retract: read(e.pose.retract, d, 4), elevate: read(e.pose.elevate, d), pole: pole(e, bones, S, d) });

/** The three joints of one finger, each bent on by the same part of what it is bent already, or straightened when `q` is negative. */
function bent(body: Body, bones: Bones, S: Side, f: string, q: number): Bones {
  const out: Bones = { ['hand' + S]: bones['hand' + S] }; let parent = 'hand' + S;
  for (const d of [f + '1' + S, f + '2' + S, f + '3' + S]) { const a = bones['hand' + S].r, b = bones[d].r; out[d] = { r: slerp(a, b, 1 + q), p: at(body, out, parent, body.rest[d]) }; parent = d; }
  return out;
}

/** From the last joint of a finger to its tip, and how far below that point the skin of each finger touches down, in metres. */
const TIP = 0.021, PAD: Record<string, number> = { i: 0.001, m: 0.007, r: 0.002, l: 0 };
/** Rests the fingertips of a hand on a surface with the wrist a little higher, and keeps them on that spot. */
export function tips(body: Body, grasp: ReturnType<typeof createGrasp>): (e: Exercise, bones: Bones, S: Side, d: number, t: Touch) => void {
  const share: Record<string, number> = {}, beyond = (f: string, S: Side): Vec => scale(unit(sub(body.rest[`${f}3${S}`], body.rest[`${f}2${S}`])), TIP), tipOf = (bones: Bones, f: string, S: Side): Vec => { const b = bones[`${f}3${S}`]; return add(b.p, rotate(b.r, beyond(f, S))); };
  return (e, bones, S, d, t) => {
    const k = S === 'L' ? 1 : -1, want: Vec = [k * t.x, t.y + PAD.m, t.z], bar = unit([1, 0, k * -0.2]), flat = unit([k * 0.2, 0.42, -1]);
    let palm: Vec = add(want, [0, 0.05, -0.1]);
    // The hand keeps one slant, so the way from the palm to the fingertip is the same wherever the arm puts it.
    for (let i = 0; i < 2; i += 1) {
      solveArm(body, bones, S, { at: palm, bar, wristExtension: 0, hold: 'palm', flat }, shoulder(e, bones, S, d));
      grasp(bones, S, rotate(bones['hand' + S].r, rotate(body.arm[S].hand, [1, 0, 0]))); ease(body, bones, S, 0.15, 0.16);
      palm = add(palm, sub(want, tipOf(bones, 'm', S)));
    }
    // Fingers differ in length, so each of the others bends by its own share until its tip meets the surface too. The hand never changes its slant, so one search is enough.
    for (const f of ['i', 'r', 'l']) {
      const key = f + S; let best = 0, miss = Infinity;
      if (!(key in share)) for (let q = -0.6; q <= 1.2; q += 0.03) { const trial = bent(body, bones, S, f, q), off = Math.abs(tipOf(trial, f, S)[1] - t.y - PAD[f]) + 0.0005 * Math.abs(q); if (off < miss) { miss = off; best = q; } }
      Object.assign(bones, bent(body, bones, S, f, share[key] ??= best));
    }
  };
}

/** Fingertips of both hands on a counter while the shared engine moves the body over the feet. */
export function touched(body: Body, e: Exercise, clip: Clip, touch: Touch): Clip {
  const rest = tips(body, createGrasp(body, 'grip'));
  return { ...clip, pose: (t) => { const p = clip.pose(t); for (const S of SIDES) rest(e, p.bones, S, p.depth, touch); return finish(body, p, []); } };
}

/** Both hands draw the handles of a band along a line in space while the shared engine holds the body. */
export function drawn(body: Body, e: Exercise, clip: Clip, band: Band): Clip {
  const hold = band.palms === 'in' ? 'grip' : 'press', grasp = createGrasp(body, hold);
  return { ...clip, pose: (t) => {
    const p = clip.pose(t), d = p.depth, to = mix(band.from, band.to, d);
    p.props.bells = SIDES.map((S) => {
      const k = S === 'L' ? 1 : -1, dir: Vec = band.palms === 'in' ? [0, -k, 0] : [1, 0, 0], spot: Vec = [k * to[0], to[1], to[2]];
      solveArm(body, p.bones, S, { at: spot, bar: dir, wristExtension: read(e.pose.wrist, d, 12), hold }, shoulder(e, p.bones, S, d)); grasp(p.bones, S, dir); return { at: spot, dir };
    });
    return finish(body, p, []);
  } };
}

/** The body hangs back from a door on a towel round its handles: where the towel comes from, ahead of the heels, and how long each half of it is, in metres. */
export type Towel = { y: number; z: number; long: number; apart: number };
export function leaning(body: Body, e: Exercise, towel: Towel): Clip {
  const feet = { L: planted(body, e, 'L'), R: planted(body, e, 'R') }, spare: Bones = {}, ankle = solveFoot(body, spare, 'L', feet.L.contact), length = body.leg.L.thigh + body.leg.L.shank - 0.0012, grasp = createGrasp(body, 'grip');
  // One straight line from the ankles to the head. The towel does not stretch, so the hands stay at its length from the door and lie on the line from there to the ribs.
  const build = (back: number, d: number): Bones => {
    const a = back * Math.PI / 180, bones = solveTrunk(body, [0, ankle[1] + Math.cos(a) * length, ankle[2] - Math.sin(a) * length], { ...trunkOf(e, d), pelvisTilt: read(e.pose.pelvis, d) - back });
    for (const S of SIDES) solveLeg(body, bones, S, solveFoot(body, bones, S, feet[S].contact), feet[S].toward);
    const y = body.rest.thorax[1] + 0.1, ribs = at(body, bones, 'thorax', [0, y, body.front(y)]), way = unit([0, ribs[1] - towel.y, ribs[2] - towel.z]);
    for (const S of SIDES) { const k = S === 'L' ? 1 : -1, dir: Vec = [0, -k, 0]; solveArm(body, bones, S, { at: [k * towel.apart, towel.y + way[1] * towel.long, towel.z + way[2] * towel.long], bar: reject(dir, way), wristExtension: read(e.pose.wrist, d, 5) }, shoulder(e, bones, S, d)); }
    return bones;
  };
  const pose = (t: number): Pose => {
    const { phase, x, depth: d } = phaseAt(e, t), miss = (b: Bones) => measure(body, b, 'L').elbow - read(e.pose.elbow, d); let lo = 2, hi = 45, f = miss(build(lo, d)), g = miss(build(hi, d)), bones: Bones = {};
    // How far back the body hangs follows from how far the arms are bent. The more it leans, the straighter they are.
    for (let i = 0, side = 0; i < 24; i += 1) {
      const a = (lo * g - hi * f) / (g - f), m = miss(bones = build(a, d)); if (Math.abs(m) < 0.002) break;
      if (m > 0) { lo = a; f = m; if (side === 1) g /= 2; side = 1; } else { hi = a; g = m; if (side === 2) f /= 2; side = 2; }
    }
    const bells = SIDES.map((S) => { const dir = unit(rotate(bones['hand' + S].r, rotate(body.arm[S].hand, [1, 0, 0]))); grasp(bones, S, dir); return { at: at(body, bones, 'hand' + S, body.arm[S].grip), dir }; });
    return finish(body, { bones, props: { ...EMPTY, bells }, trunk: lean(body, bones), midfoot: mix(feet.L.mid, feet.R.mid, 0.5), depth: d, phase, effort: 0.6 + 0.3 * Math.sin(Math.PI * x), com: feet.L.mid, angles: {} as Pose['angles'] }, []);
  };
  return { exercise: e, seconds: repSeconds(e), pose };
}

/** Where a foot stands: its heel this far out and ahead, turned out by the file's angle. */
function planted(body: Body, e: Exercise, S: Side, z = 0, y = 0): { contact: FootContact; toward: Vec; mid: Vec } {
  const k = S === 'L' ? 1 : -1, leg = body.leg[S], yaw = k * e.feet.toeOut, spin = turn([0, 1, 0], yaw - leg.yaw), heel: Vec = [k * body.hipWidth * e.feet.width / 2, y, z];
  const put = (p: Vec): Vec => { const r = rotate(spin, sub(p, leg.heel)); return [heel[0] + r[0], y + p[1], z + r[2]]; };
  return { contact: { toe: put(leg.toe), yaw, heelRaise: 0 }, toward: rotate(turn([0, 1, 0], yaw), [0, 0, 1]), mid: put([leg.mid[0], 0, leg.mid[2]]) };
}
const trunkOf = (e: Exercise, d: number) => ({ pelvisTilt: read(e.pose.pelvis, d), lumbar: read(e.pose.lumbar, d), neck: read(e.pose.neck, d), chin: read(e.pose.chin, d) });
/** Trunk angle as the shared engine counts it: 0 standing upright. */
function lean(body: Body, bones: Bones): number { const r0 = unit(sub(body.rest.neckA, body.rest.thorax)), r = rotate(bones.thorax.r, r0); return (Math.atan2(r[2], r[1]) - Math.atan2(r0[2], r0[1])) * 180 / Math.PI; }
const EMPTY: Pose['props'] = { bar: null, bells: [], bench: null, fixedBar: null };
function hang(body: Body, e: Exercise, bones: Bones, S: Side, d: number): void {
  const h = e.hands as Extract<Exercise['hands'], { mode: 'free' }>;
  solveArmAngles(body, bones, S, { elevation: read(h.elevation, d), plane: read(h.plane, d), rotation: read(h.rotation, d), elbow: read(h.bend, d), pronation: read(h.pronation, d) }, { retract: read(e.pose.retract, d, 4), elevate: read(e.pose.elevate, d) });
}

/** Standing on the left leg with the fingertips on a counter. The body balances over that foot before the other one leaves the floor. */
export function oneLeg(body: Body, e: Exercise, touch: Touch, raise: Raise): Clip {
  const L = planted(body, e, 'L'), R = planted(body, e, 'R'), rest = tips(body, createGrasp(body, 'grip'));
  const pose = (t: number): Pose => {
    const { phase, x, depth: d } = phaseAt(e, t), trunk = trunkOf(e, d), aside = read(raise.shift, d), reach = kneeDistance(body, 'L', read(e.pose.knee, d));
    const build = (z: number): Bones => {
      const probe = solveTrunk(body, [aside, 0, z], trunk), hip = at(body, probe, 'pelvis', body.leg.L.hip), contact: Bones = {}, ankle = solveFoot(body, contact, 'L', L.contact);
      const y = ankle[1] + Math.sqrt(Math.max(0.01, reach ** 2 - (hip[0] - ankle[0]) ** 2 - (hip[2] - ankle[2]) ** 2)) - hip[1], bones = solveTrunk(body, [aside, y, z], trunk);
      solveLeg(body, bones, 'L', solveFoot(body, bones, 'L', L.contact), L.toward);
      const heel = read(raise.heel, d), up = read(raise.up, d);
      solveLeg(body, bones, 'R', solveFoot(body, bones, 'R', { ...R.contact, toe: add(R.contact.toe, [0, up, -read(raise.back, d)]), heelRaise: heel, hang: heel * 0.7 * smooth(0, 0.06, up) }), R.toward);
      for (const S of SIDES) rest(e, bones, S, d, touch); return bones;
    };
    let z0 = 0.05, z1 = 0.08, f0 = centreOfMass(body, build(z0))[2] - L.mid[2], bones = build(z1), f1 = centreOfMass(body, bones)[2] - L.mid[2];
    for (let i = 0; i < 8 && Math.abs(f1) > 1e-5; i += 1) { const z2 = z1 - f1 * (z1 - z0) / (Math.abs(f1 - f0) < 1e-9 ? 1e-9 : f1 - f0); z0 = z1; f0 = f1; z1 = z2; bones = build(z1); f1 = centreOfMass(body, bones)[2] - L.mid[2]; }
    return finish(body, { bones, props: EMPTY, trunk: lean(body, bones), midfoot: L.mid, depth: d, phase, effort: 0.6 + 0.3 * d, com: L.mid, angles: {} as Pose['angles'] }, []);
  };
  return { exercise: e, seconds: repSeconds(e), pose };
}

/** The front edge of the first step stands this far behind the heel on it, and the shoe on the floor this far before the step, in metres. */
export const NOSE = 0.045; const BEFORE = 0.03, SHOE = 0.24;
/** The height of a stair rail over a place ahead of the heel on the step. */
export const railAt = (s: Stair, z: number): number => s.rise + (z + NOSE) * s.rise / s.run + s.rail.above;
/** Up one low step and back down, the left foot on the step throughout and the right hand on the rail. */
export function stepped(body: Body, e: Exercise, s: Stair): Clip {
  const L = planted(body, e, 'L', 0, s.rise), low = planted(body, e, 'R', -(NOSE + BEFORE + SHOE)), high = planted(body, e, 'R', 0, s.rise), grasp = createGrasp(body, 'grip', 0.019), loose = createGrasp(body, 'grip');
  const slope = unit([0, s.rise, s.run]), hold: Vec = [-s.rail.x, railAt(s, s.rail.hand), s.rail.hand], bar: Vec = slope;
  const hipHeight = (foot: ReturnType<typeof planted>, S: Side, z: number, aside: number, d: number, knee: number) => {
    const spare: Bones = {}, ankle = solveFoot(body, spare, S, foot.contact), hip = at(body, solveTrunk(body, [aside, 0, z], trunkOf(e, d)), 'pelvis', body.leg[S].hip);
    return ankle[1] + Math.sqrt(kneeDistance(body, S, knee) ** 2 - (hip[0] - ankle[0]) ** 2 - (hip[2] - ankle[2]) ** 2) - hip[1];
  };
  const y0 = hipHeight(low, 'R', s.hips[0], read(s.shift, 0), 0, 9), y1 = hipHeight(L, 'L', s.hips[1], read(s.shift, 1), 1, read(e.pose.knee, 1));
  const pose = (t: number): Pose => {
    const { phase, x, depth: d } = phaseAt(e, t), aside = read(s.shift, d);
    // The hips come forward over the foot on the step first and rise from there, so the leg on the step does the work.
    const z = s.hips[0] + (s.hips[1] - s.hips[0]) * smooth(0, 0.78, d), y = y0 + (y1 - y0) * (0.35 * d + 0.65 * smooth(0.12, 1, d)), bones = solveTrunk(body, [aside, y, z], trunkOf(e, d));
    solveLeg(body, bones, 'L', solveFoot(body, bones, 'L', L.contact), L.toward);
    // The other foot rolls onto its toes, comes straight up in front of the step and then forward onto it.
    const w = smooth(0.34, 1, d), up = smooth(0.02, 0.6, w) * (s.rise + 0.035) - 0.035 * smooth(0.8, 1, w), toe = mix(low.contact.toe, high.contact.toe, smooth(0.3, 0.98, w)), heel = read(s.heel, d);
    solveLeg(body, bones, 'R', solveFoot(body, bones, 'R', { toe: [toe[0], low.contact.toe[1] + up, toe[2]], yaw: low.contact.yaw, heelRaise: heel, hang: heel * 0.5 * smooth(0, 0.25, w) }), low.toward);
    hang(body, e, bones, 'L', d); loose(bones, 'L', rotate(bones.handL.r, rotate(body.arm.L.hand, [1, 0, 0]))); ease(body, bones, 'L', 0.3, 0.12);
    solveArm(body, bones, 'R', { at: hold, bar, wristExtension: read(e.pose.wrist, d, 35) }, shoulder(e, bones, 'R', d)); grasp(bones, 'R', bar);
    return finish(body, { bones, props: EMPTY, trunk: lean(body, bones), midfoot: mix(low.mid, L.mid, smooth(0, 0.4, d)), depth: d, phase, effort: 0.6 + 0.3 * Math.sin(Math.PI * x), com: L.mid, angles: {} as Pose['angles'] }, []);
  };
  return { exercise: e, seconds: repSeconds(e), pose };
}

/** The right palm on a chair. The left arm is left as it was. */
export function propped(body: Body): (e: Exercise, bones: Bones, d: number, c: Prop) => void {
  const grasp = createGrasp(body, 'palm');
  return (e, bones, d, c) => { solveArm(body, bones, 'R', { at: [c.x, c.seat, c.z], bar: unit([1, 0, -0.1]), wristExtension: 0, hold: 'palm', flat: unit([0.1, 0.14, -1]) }, { ...shoulder(e, bones, 'R', d), retract: read(e.pose.retract, 0, 4), pole: rotate(bones.thorax.r, [-1, -0.9, -0.05]) }); grasp(bones, 'R', [1, 0, 0]); };
}
