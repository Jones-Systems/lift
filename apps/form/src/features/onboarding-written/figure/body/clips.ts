// Work the shared motion engine has no support for: lying on the floor, and a hand or the hips on a chair. It is built from
// the engine's own solvers, so contacts are exact here too, and its audit judges these like any other movement.
import { SIDES, type Body, type Hold, type Side } from '../../../shared/figure3d/body';
import { parseExercise, read, type Channel, type Exercise } from '../../../shared/figure3d/exercise';
import { RAD, add, len, rotate, scale, sub, turn, unit, type Vec } from '../../../shared/figure3d/math';
import { createClip, phaseAt, repSeconds, type Clip, type Pose, type Props } from '../../../shared/figure3d/motion';
import { at, centreOfMass, createGrasp, kneeDistance, measure, solveArm, solveFoot, solveHelpers, solveLeg, solveTrunk, type Bones, type HandContact } from '../../../shared/figure3d/solve';
import { compileTrack, type Track } from '../../../shared/figure3d/track';

/** A plain wooden chair, in metres. `turn` is the way its open side faces: 0 is the way the person faces. */
export type Chair = { seat: number; /** Middle of the front edge of the seat. */ at: [x: number, z: number]; turn: number };
/** What an exercise file may say beyond the shared format. */
type Setting =
  | { kind: 'chair'; chair: Chair }
  /** On the back, knees bent. `heels` is how far the heels stand from the hips. */
  | { kind: 'floor'; heels: number; arms: { do: 'press'; /** Degrees the upper arms stand out from the ribs, and lean from upright at the top. */ tuck: number; from: number } | { do: 'rest'; out: number } }
  /** Bent over with the left hand on the chair, pulling with the right. */
  | { kind: 'propped'; chair: Chair; /** Where the left hand lies, and how far the right foot stands behind the left. */ hand: [x: number, z: number]; stagger: number; swing: Channel; /** How far out from the hips the elbow travels. */ out: number };
export type Staged = { track: Track; chair: Chair | null };

const UP: Vec = [0, 1, 0];
const SPINE = ['pelvis', 'L5', 'L4', 'L3', 'L2', 'L1', 'thorax', 'neckA'];
/** Height of an elbow joint that rests on the floor. */
const ELBOW_RESTS = 0.052;
/** From the wrist to the middle of a dumbbell in the hand. */
const TO_BELL = 0.078;

/** Skin of the back at a rest height, dressed: the buttocks stand out further than the outline down the middle says. */
const behind = (body: Body, y: number): number => body.back(y) - 0.014 * Math.min(1, Math.max(0, (1.04 - y) / 0.1));
/** The back, then the back of the head: rest height, depth and the bone each point goes with. */
const SPOTS = (body: Body): [string, Vec][] => SPINE.slice(0, -1).flatMap((name, i) => Array.from({ length: 10 }, (_, k): [string, Vec] => { const y = Math.max(0.8, body.rest[name][1] + (body.rest[SPINE[i + 1]][1] - body.rest[name][1]) * k / 10); return [name, [0, y, behind(body, y)]]; }));
const NAPE: Vec[] = [[0, 1.575, -0.045], [0, 1.6, -0.06], [0, 1.625, -0.056], [0, 1.645, -0.045], [0, 1.66, -0.036]];
/** The lowest of several heights, rounded where one takes over from the next, so a body rolls and never ticks. */
const lowest = (heights: number[]): number => { const low = Math.min(...heights); return low - 0.003 * Math.log(heights.reduce((n, y) => n + Math.exp((low - y) / 0.003), 0) / 4); };
/** Turns `x` until `f` is zero. `f` must fall or rise all the way. */
function settle(f: (x: number) => number, lo: number, hi: number): number { const up = f(hi) > f(lo); for (let i = 0; i < 24; i += 1) { const m = (lo + hi) / 2; if ((f(m) < 0) === up) lo = m; else hi = m; } return (lo + hi) / 2; }
/** A foot flat on the floor with its heel at x and z. */
function flatFoot(body: Body, bones: Bones, S: Side, x: number, z: number, out: number): Vec {
  const leg = body.leg[S], yaw = (S === 'L' ? 1 : -1) * out, r = rotate(turn(UP, yaw - leg.yaw), sub(leg.toe, leg.heel));
  return solveFoot(body, bones, S, { toe: [x + r[0], leg.toe[1], z + r[2]], yaw, heelRaise: 0 });
}
/**
 * An arm whose forearm stands plumb under or over the weight, as it does when the weight is heavy. The upper arm swings by
 * `swing` degrees from straight up or straight down toward `aside`.
 */
function plumbArm(body: Body, bones: Bones, S: Side, way: 1 | -1, swing: number, aside: Vec, retract: number, wrist: number, hold: Hold): void {
  const arm = body.arm[S], k = S === 'L' ? 1 : -1, fore = len(sub(arm.elbow, arm.wrist)); let gh = at(body, bones, 'thorax', body.rest['hum' + S]);
  for (let i = 0; i < 6; i += 1) {
    const elbow = add(gh, scale(add(scale(UP, way * Math.cos(swing * RAD)), scale(aside, Math.sin(swing * RAD))), arm.upper));
    solveArm(body, bones, S, { at: add(elbow, scale(UP, way * (fore + TO_BELL))), bar: [0, 0, way * k], wristExtension: wrist, hold }, { retract, pole: aside });
    const next = bones['hum' + S].p; if (len(sub(next, gh)) < 1e-5) break; gh = next;
  }
}

function clipOf(body: Body, e: Exercise, s: Setting): Clip {
  if (s.kind === 'chair') return createClip(body, e);
  const ch = (name: keyof Exercise['pose'], d: number, fallback = 0) => read(e.pose[name], d, fallback), wide = (S: Side) => (S === 'L' ? 1 : -1) * body.hipWidth * e.feet.width / 2;
  const hold: Hold = s.kind === 'floor' && s.arms.do === 'press' ? 'press' : 'grip', grip = createGrasp(body, hold), palm = createGrasp(body, 'palm');
  const bellOf = (bones: Bones, S: Side): Props['bells'][number] => ({ at: at(body, bones, 'hand' + S, body.arm[S][hold]), dir: unit(rotate(bones['hand' + S].r, rotate(body.arm[S].hand, [1, 0, 0]))) });
  /** A hand laid flat with the fingers pointing the way the person faces, or toward the feet of one who lies. */
  const laid = (S: Side, x: number, y: number, z: number): HandContact => { const k = S === 'L' ? 1 : -1; return { at: [x, y, z], bar: unit([1, 0, k * 0.08]), wristExtension: 0, hold: 'palm', flat: unit([-k * 0.08, 0.14, -1]) }; };
  const spots = SPOTS(body), low = (bones: Bones, from: number, to: number) => lowest(spots.filter(([, p]) => p[1] >= from && p[1] < to).map(([n, p]) => at(body, bones, n, p)[1]));
  // Lying down, the hips and the upper back both touch the floor.
  const rest = s.kind === 'floor' ? settle((x) => { const b = solveTrunk(body, [0, 0, 0], { pelvisTilt: x, lumbar: ch('lumbar', 0), neck: 0 }); return low(b, 0.8, 1) - low(b, 1.2, 1.41); }, -115, -65) : 0;
  const pin: Vec = [0, 1.3, body.back(1.3)];
  let feetAt: number | null = null, handZ: number | null = null;

  const lie = (d: number, arms: Extract<Setting, { kind: 'floor' }>['arms'], heels: number): { bones: Bones; props: Props } => {
    const turned = { pelvisTilt: rest + ch('pelvis', d), lumbar: ch('lumbar', d), chin: ch('chin', d) };
    // The back of the head stays down with the shoulders, so the neck bends by as much as that takes.
    const ground = low(solveTrunk(body, [0, 0, 0], { ...turned, neck: 0 }), 0.8, 1.41), t = { ...turned, neck: settle((x) => { const b = solveTrunk(body, [0, 0, 0], { ...turned, neck: x }); return lowest(NAPE.map((p) => at(body, b, 'head', p)[1])) - ground; }, -30, 60) };
    // The shoulder blades keep their place on the floor; the hips rise from there.
    const free = solveTrunk(body, [0, 0, 0], t), held = at(body, free, 'thorax', pin), bones = solveTrunk(body, [0, -ground, -0.55 - held[2]], t);
    feetAt ??= at(body, bones, 'pelvis', body.leg.L.hip)[2];
    for (const S of SIDES) solveLeg(body, bones, S, flatFoot(body, bones, S, wide(S), feetAt + heels, e.feet.toeOut), rotate(turn(UP, (S === 'L' ? 1 : -1) * e.feet.toeOut), [0, 1, 0.3]));
    const bells: Props['bells'] = [];
    for (const S of SIDES) {
      const k = S === 'L' ? 1 : -1;
      if (arms.do === 'press') {
        const aside: Vec = [k * Math.sin(arms.tuck * RAD), 0, Math.cos(arms.tuck * RAD)], retract = ch('retract', d, 6), bend = ch('wrist', d, 14);
        // The floor stops the upper arm, so the way down ends where the elbow comes to rest.
        for (let i = 0, end = 105; i < 3; i += 1) { plumbArm(body, bones, S, 1, arms.from + (end - arms.from) * d, aside, retract, bend, hold); end = 90 + Math.asin((bones['hum' + S].p[1] - ELBOW_RESTS) / body.arm[S].upper) / RAD; }
        grip(bones, S, [0, 0, k]); bells.push(bellOf(bones, S));
      } else {
        handZ ??= at(body, bones, 'thorax', body.rest.humL)[2] + 0.54;
        const c = laid(S, k * arms.out, 0, handZ); solveArm(body, bones, S, c, { retract: ch('retract', d, 2), pole: [k, -0.7, 0] }); palm(bones, S, c.bar);
      }
    }
    return { bones, props: { bar: null, bells, bench: null, fixedBar: null } };
  };

  const prop = (d: number, q: Extract<Setting, { kind: 'propped' }>): { bones: Bones; props: Props } => {
    const t = { pelvisTilt: ch('pelvis', d), lumbar: ch('lumbar', d), neck: ch('neck', d) }, feet: Bones = {}, probe = solveTrunk(body, [0, 0, 0], t), hip = at(body, probe, 'pelvis', body.leg.L.hip);
    const front = flatFoot(body, feet, 'L', wide('L'), 0, e.feet.toeOut), back = flatFoot(body, feet, 'R', wide('R'), -q.stagger, e.feet.toeOut), reach = kneeDistance(body, 'L', ch('knee', d)), z = -0.2 - hip[2], dx = hip[0] - front[0], dz = z + hip[2] - front[2];
    const bones = solveTrunk(body, [0, front[1] + Math.sqrt(Math.max(0.01, reach * reach - dx * dx - dz * dz)) - hip[1], z], t); Object.assign(bones, feet);
    solveLeg(body, bones, 'L', front, [0.05, 0, 1]); solveLeg(body, bones, 'R', back, [-0.05, 0, 1]);
    const c = laid('L', q.hand[0], q.chair.seat, q.hand[1]); solveArm(body, bones, 'L', c, { retract: 0, elevate: 2, pole: [0.5, 0, -1] }); palm(bones, 'L', c.bar);
    plumbArm(body, bones, 'R', -1, read(q.swing, d), unit([-q.out, 0, -1]), ch('retract', d), ch('wrist', d, 10), hold); grip(bones, 'R', [0, 0, 1]);
    return { bones, props: { bar: null, bells: [bellOf(bones, 'R')], bench: null, fixedBar: null } };
  };

  const solve = (d: number) => (s.kind === 'floor' ? lie(d, s.arms, s.heels) : prop(d, s));
  // The load, or the body where there is none, keeps an even pace along its own path, as in the shared engine.
  const along: [number, number][] = []; let last: Vec | null = null, far = 0; const placeOf = (x: ReturnType<typeof solve>): Vec => x.props.bells[0]?.at ?? x.bones.pelvis.p;
  for (let i = 0; i <= 32; i += 1) { const p = placeOf(solve(i / 32)); far += last ? len(sub(p, last)) + 1e-5 : 0; along.push([far, i / 32]); last = p; }
  for (const a of along) a[0] /= far;
  const up0 = unit(sub(body.rest.neckA, body.rest.thorax));
  const pose = (time: number): Pose => {
    const { phase, x, depth } = phaseAt(e, time), { bones, props } = solve(Math.min(1, Math.max(0, read(along, depth)))); solveHelpers(body, bones);
    const rise = rotate(bones.thorax.r, up0), share = props.bells.map((b) => ({ at: b.at, share: e.load.share / props.bells.length })), com = centreOfMass(body, bones, share);
    return { bones, props, angles: { L: measure(body, bones, 'L'), R: measure(body, bones, 'R') }, trunk: (Math.atan2(rise[2], rise[1]) - Math.atan2(up0[2], up0[1])) / RAD, com, midfoot: [0, 0, com[2]], depth, phase, effort: phase === 'lift' ? 0.8 + 0.2 * Math.sin(Math.PI * x) : 0.62 };
  };
  return { exercise: e, seconds: repSeconds(e), pose };
}

export type Read = { exercise: Exercise; clip: Clip; chair: Chair | null };
/** Reads and checks an exercise file, with or without a setting. Null when it is not a sound one. */
export function readMovement(body: Body, raw: unknown): Read | null {
  const parsed = parseExercise(raw); if (!parsed.ok) return null;
  const s = (raw as { setting?: Setting }).setting;
  return { exercise: parsed.exercise, clip: s ? clipOf(body, parsed.exercise, s) : createClip(body, parsed.exercise), chair: s && 'chair' in s ? s.chair : null };
}
export function stage(body: Body, raw: unknown): Staged | null {
  const r = readMovement(body, raw); return r && { track: compileTrack(body, r.exercise, r.clip), chair: r.chair };
}
