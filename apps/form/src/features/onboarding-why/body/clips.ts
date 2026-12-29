// From an exercise file to a solved movement. The shared engine does the solving; this adds what a movement at home needs
// and the shared file format has no word for: an open hand when nothing is held, a pull of two separate weights, and hands
// on a worktop instead of the floor. Each is an extra field in the file, so a movement is still data.
import { SIDES, type Body, type Side } from '../../shared/figure3d/body';
import { parseExercise, read, type Exercise } from '../../shared/figure3d/exercise';
import { len, mix, rotate, sub, turn, unit, type Vec } from '../../shared/figure3d/math';
import { drawn, ease, finish, leaning, oneLeg, propped, stepped, touched, type Band, type Prop, type Raise, type Stair, type Touch, type Towel } from './held';
import { createClip, phaseAt, repSeconds, type Clip, type Pose } from '../../shared/figure3d/motion';
import { at, centreOfMass, createGrasp, measure, solveArm, solveFoot, solveHelpers, solveLeg, solveTrunk, type Bones } from '../../shared/figure3d/solve';
import { compileTrack, type Track } from '../../shared/figure3d/track';

/** `pull`: how far two hanging weights travel up, back toward the hips and in toward the ribs, in metres. */
type Pull = { up: number; back: number; in: number };
/** `cup`: one weight held upright at the chest, this far up the ribs from the waist and off the skin, in metres. */
type Cup = { up: number; out: number };
type Home = Exercise & { pull?: Pull; cup?: Cup; worktop?: { height: number }; touch?: Touch; raise?: Raise; stair?: Stair; prop?: Prop; band?: Band; towel?: Towel };

/** Hands that hold nothing are open, with the easy curl of a hand at rest, instead of closed round air. */
function openHands(body: Body, clip: Clip, curl = 0.26, thumb = 0.12): Clip {
  const grasp = createGrasp(body, 'grip');
  return { ...clip, pose: (t) => {
    const p = clip.pose(t);
    for (const S of SIDES) grasp(p.bones, S, rotate(p.bones['hand' + S].r, rotate(body.arm[S].hand, [1, 0, 0])));
    for (const S of SIDES) ease(body, p.bones, S, curl, thumb);
    return p;
  } };
}

/** A row with a weight in each hand, or in the left one while the right rests on a chair. The body is held as the engine solved it; the arms bring the weights to the ribs. */
function pulled(body: Body, e: Exercise, clip: Clip, pull: Pull, prop?: Prop): Clip {
  const grasp = createGrasp(body, 'grip'), hands: readonly Side[] = prop ? ['L'] : SIDES, load = e.load.share / hands.length, lean = propped(body);
  return { ...clip, pose: (t) => {
    const p = clip.pose(t), d = p.depth, { bones } = p, v = mix(e.elbows![0], e.elbows![1], d);
    p.props.bells = hands.map((S, i) => {
      const k = S === 'L' ? 1 : -1, from = p.props.bells[i].at, to: Vec = [from[0] - k * pull.in * d, from[1] + pull.up * d, from[2] - pull.back * d ** 1.25];
      const wrist = (e.pose.wrist as number | undefined) ?? 15, bend = (e.pose.elbow as number | undefined) ?? 5;
      solveArm(body, bones, S, { at: to, bar: [0, 0, -k], wristExtension: wrist, bend, loaded: true, trail: 0.02 * d }, { retract: read(e.pose.retract, d, 4), elevate: read(e.pose.elevate, d), pole: rotate(bones.thorax.r, [k * v[0], v[1], v[2]]) });
      const dir = unit(rotate(bones['hand' + S].r, rotate(body.arm[S].hand, [1, 0, 0]))); grasp(bones, S, dir); return { at: at(body, bones, 'hand' + S, body.arm[S].grip), dir };
    });
    if (prop) lean(e, bones, d, prop);
    return finish(body, p, p.props.bells.map((b) => ({ at: b.at, share: load })));
  } };
}

/** One dumbbell held upright at the chest, a palm on each side of its upper end and the elbows hanging below it. */
function cupped(body: Body, e: Exercise, clip: Clip, cup: Cup): Clip {
  return { ...clip, pose: (t) => {
    const p = clip.pose(t), d = p.depth, { bones } = p, y = body.rest.thorax[1] + cup.up, bell = at(body, bones, 'thorax', [0, y, body.front(y) + cup.out]);
    for (const S of SIDES) {
      const k = S === 'L' ? 1 : -1, v = mix(e.elbows![0], e.elbows![1], d);
      solveArm(body, bones, S, { at: [k * 0.054, bell[1] + 0.085, bell[2]], bar: [0, 0, k], wristExtension: 0, hold: 'palm', flat: unit([k * 0.3, -1, -0.3]) }, { retract: read(e.pose.retract, d, 4), elevate: read(e.pose.elevate, d), pole: rotate(bones.thorax.r, [k * v[0], v[1], v[2]]) });
    }
    p.props.bells = [{ at: bell, dir: [0, 1, 0] }]; return finish(body, p, [{ at: bell, share: e.load.share }]);
  } };
}

/** The part of a hand that lies on the front of a worktop is this far behind its edge. */
export const EDGE = 0.035;
/**
 * A push-up with the hands on a worktop. The shared plank keeps its hands on the floor, so the straight body is built here
 * the same way, up from the toes, and leans in until the elbows have the bend the file asks for. Hands and toes never move.
 */
export function worktopClip(body: Body, e: Exercise, height: number): Clip & { edge: number } {
  const h = e.hands as Extract<Exercise['hands'], { mode: 'floor' }>, half = h.grip * body.biacromial / 2, hipX = body.hipWidth * e.feet.width / 2, length = body.leg.L.thigh + body.leg.L.shank - 0.0012, grasp = createGrasp(body, 'palm');
  const ch = (n: keyof Exercise['pose'], d: number, other = 0) => read(e.pose[n], d, other);
  const feet = Object.fromEntries(SIDES.map((S) => { const k = S === 'L' ? 1 : -1, leg = body.leg[S], r = rotate(turn([0, 1, 0], k * e.feet.toeOut - leg.yaw), sub(leg.toe, leg.heel)); return [S, { toe: [k * hipX + r[0], leg.toe[1], r[2]] as Vec, yaw: k * e.feet.toeOut }]; }));
  const build = (lean: number, d: number, palm: number | null): { bones: Bones; palm: number } => {
    const a = lean * Math.PI / 180, raise = Math.max(0, lean - 4), spare: Bones = {}, ankle = solveFoot(body, spare, 'L', { ...feet.L, heelRaise: raise });
    const bones = solveTrunk(body, [0, ankle[1] + Math.cos(a) * length, ankle[2] + Math.sin(a) * length], { pelvisTilt: lean + ch('pelvis', d), lumbar: ch('lumbar', d), neck: ch('neck', d), chin: 0 });
    for (const S of SIDES) solveLeg(body, bones, S, solveFoot(body, bones, S, { ...feet[S], heelRaise: raise }), [0, -1 + Math.cos(a), 1]);
    const g = at(body, bones, 'thorax', body.rest.humL), z = palm ?? g[2] + Math.sqrt(Math.max(0.01, REACH ** 2 - (g[1] - height) ** 2));
    for (const S of SIDES) {
      const k = S === 'L' ? 1 : -1, v = mix(e.elbows![0], e.elbows![1], d);
      solveArm(body, bones, S, { at: [k * half, height, z], bar: unit([1, 0, k * 0.1]), wristExtension: 0, hold: 'palm', flat: unit([-k * 0.1, 0.14, -1]) }, { retract: ch('retract', d, 4), elevate: ch('elevate', d), pole: rotate(bones.thorax.r, [k * v[0], v[1], v[2]]) });
    }
    return { bones, palm: z };
  };
  const REACH = len(sub(body.arm.L.elbow, body.arm.L.gh)) + len(sub(body.arm.L.wrist, body.arm.L.elbow)) + 0.035;
  const leanAt = (d: number, palm: number | null) => { let lo = 8, hi = 60; for (let i = 0; i < 24; i += 1) { const m = (lo + hi) / 2; if (measure(body, build(m, d, palm).bones, 'L').elbow < ch('elbow', d)) lo = m; else hi = m; } return (lo + hi) / 2; };
  const palm = build(TOP_LEAN, 0, null).palm, rise0 = unit(sub(body.rest.neckA, body.rest.thorax));
  const pose = (t: number): Pose => {
    const { phase, x, depth } = phaseAt(e, t), { bones } = build(leanAt(depth, palm), depth, palm); for (const S of SIDES) grasp(bones, S, [1, 0, 0]); solveHelpers(body, bones);
    const rise = rotate(bones.thorax.r, rise0), com = centreOfMass(body, bones);
    return { bones, props: { bar: null, bells: [], bench: null, fixedBar: null }, angles: { L: measure(body, bones, 'L'), R: measure(body, bones, 'R') }, trunk: (Math.atan2(rise[2], rise[1]) - Math.atan2(rise0[2], rise0[1])) * 180 / Math.PI, com, midfoot: feet.L.toe, depth, phase, effort: Math.sin(Math.PI * x) };
  };
  return { exercise: e, seconds: repSeconds(e), pose, edge: palm - EDGE };
}
/** How far the straight body leans at arm's length, in degrees from upright. */
const TOP_LEAN = 27;

export function exerciseOf(file: unknown): Exercise { const p = parseExercise(file); if (!p.ok) throw new Error(p.errors.join('; ')); return p.exercise; }
export function clipOf(body: Body, exercise: Exercise): Clip {
  const e = exercise as Home; if (e.worktop) return worktopClip(body, e, e.worktop.height);
  if (e.towel) return leaning(body, e, e.towel); if (e.stair) return stepped(body, e, e.stair); if (e.touch && e.raise) return oneLeg(body, e, e.touch, e.raise);
  const clip = createClip(body, e); if (e.cup) return openHands(body, cupped(body, e, clip, e.cup), 0.3, 0.1);
  if (e.touch) return touched(body, e, clip, e.touch); if (e.band) return drawn(body, e, clip, e.band);
  return e.pull ? pulled(body, e, clip, e.pull, e.prop) : e.hands.mode === 'free' && e.load.kind === 'none' ? openHands(body, clip) : clip;
}
export const trackOf = (body: Body, file: unknown): Track => { const e = exerciseOf(file); return compileTrack(body, e, clipOf(body, e)); };

/** The same track, worked out a little at a time, so a movement that plays meanwhile does not stutter. */
export async function trackSoon(body: Body, file: unknown, rest: () => Promise<void>): Promise<Track> {
  const e = exerciseOf(file), clip = clipOf(body, e), samples = Math.min(360, Math.max(60, Math.ceil(clip.seconds * 30))), poses: Pose[] = []; await rest();
  for (let i = 0, from = performance.now(); i < samples; i += 1) { poses.push(clip.pose(i / samples)); if (performance.now() - from > 8) { await rest(); from = performance.now(); } }
  return compileTrack(body, e, { ...clip, pose: (t) => { const i = t * samples, n = Math.round(i); return Math.abs(i - n) < 1e-9 && poses[n] ? poses[n] : clip.pose(t); } });
}

/** Audit checks that cannot apply to a movement, with the reason. */
export const waived: Partial<Record<string, readonly string[]>> = {
  // `load-line` asks for a forearm that stands upright on the floor. On a worktop the whole body leans, and the forearm with it.
  'counter-push-up': ['load-line'],
  // `balance` asks for the body over its feet. Here it leans back on purpose and hangs from the towel, which carries the rest.
  'towel-row': ['balance'],
};
