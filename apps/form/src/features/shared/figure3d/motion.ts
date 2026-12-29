// Turns an exercise into solved poses. Contacts are constraints, so a planted foot or a hand on the bar cannot
// slide. The three choices in a file (how the body is supported, what the hands do, joint channels) combine
// freely; there is no code here that belongs to one exercise.
import { BAR_RADIUS, SIDES, type Body, type Hold, type Side } from './body';
import { read, type Anchor, type Exercise, type HandPlace, type LegAngles, type Path } from './exercise';
import { add, clamp, cross, dot, inv, len, mix, mul, rotate, scale, sub, turn, unit, type Quat, type Vec } from './math';
import { at, centreOfMass, createEmptyHand, createGrasp, kneeDistance, measure, solveArm, solveArmAngles, solveFoot, solveHelpers, solveLeg, solveLegAngles, solveTrunk, type Angles, type Bones, type HandContact, type Trunk } from './solve';

export type Phase = 'start' | 'lower' | 'lift' | 'end';
export type Props = { /** Bar centre; the bar always runs left to right. */ bar: Vec | null; /** Left then right: centre and handle direction. */ bells: { at: Vec; dir: Vec }[]; bench: { height: number; from: number; to: number } | null; fixedBar: Vec | null };
export type Pose = { bones: Bones; props: Props; angles: Record<Side, Angles>; trunk: number; com: Vec; /** The point the body balances over. */ midfoot: Vec; depth: number; phase: Phase; effort: number };
export type Clip = { exercise: Exercise; seconds: number; pose: (t: number) => Pose };

const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/**
 * How far the load has travelled, 0 to 1, by time through one half of the rep. A heavy weight does not glide: it breaks
 * away slowly, loses speed at the sticking point where the lifter's leverage is worst, gets going again and is brought
 * to rest under control. Lowering is one steady speed with a soft start and a longer brake.
 */
const STEPS = 128, paths = new Map<string, Float64Array>();
export function travel(x: number, lifting: boolean, stick?: readonly [number, number]): number {
  const key = `${lifting}${stick}`;
  let path = paths.get(key);
  if (!path) {
    const speed = (t: number) => (lifting ? smooth(0, 0.3, t) * smooth(1, 0.66, t) : smooth(0, 0.3, t) * smooth(1, 0.6, t)) * (lifting && stick ? 1 - stick[1] * Math.exp(-(((t - stick[0]) / 0.13) ** 2)) : 1);
    path = new Float64Array(STEPS + 1);
    for (let i = 1; i <= STEPS; i += 1) path[i] = path[i - 1] + speed((i - 0.5) / STEPS);
    for (let i = 1; i <= STEPS; i += 1) path[i] /= path[STEPS];
    if (paths.size > 64) paths.clear();
    paths.set(key, path);
  }
  const f = clamp(x, 0, 1) * STEPS, i = Math.min(STEPS - 1, Math.floor(f));
  return path[i] + (path[i + 1] - path[i]) * (f - i);
}
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const NO_PROPS: Props = { bar: null, bells: [], bench: null, fixedBar: null };

export const repSeconds = (e: Exercise): number => (e.tempo.start + e.tempo.out + e.tempo.end + e.tempo.back) * (e.tempo.alternate ? 2 : 1);
export function phaseAt(e: Exercise, t: number): { phase: Phase; x: number; depth: number } {
  if (e.tempo.alternate) return phaseAt({ ...e, tempo: { ...e.tempo, alternate: false } }, t * 2);
  const { first, start, out, end, back, stick } = e.tempo;
  const second: Phase = first === 'lower' ? 'lift' : 'lower';
  let s = (((t % 1) + 1) % 1) * repSeconds(e);
  if (s < start) return { phase: 'start', x: s / start, depth: 0 };
  s -= start;
  if (s < out) return { phase: first, x: s / out, depth: travel(s / out, first === 'lift', stick) };
  s -= out;
  if (s < end) return { phase: 'end', x: s / end, depth: 1 };
  s -= end;
  return { phase: second, x: clamp(s / back, 0, 1), depth: 1 - travel(s / back, second === 'lift', stick) };
}

/** A bar that is pushed to arm's length rests on the heel of the hand. Any other bar hangs in the fingers. A hand may also hold nothing. */
export const holdOf = ({ hands: h, load }: Exercise): Hold | 'empty' => h.mode === 'placed' || (h.mode === 'free' || h.mode === 'sides') && load.kind === 'none' ? 'empty' : h.mode === 'floor' ? 'palm' : h.mode === 'bar' && (h.from === 'lockout' || h.to === 'lockout') ? 'press' : 'grip';

type Feet = Record<Side, { toe: Vec; yaw: number; ankle: Vec; toward: Vec; mid: Vec }>;
function plant(body: Body, e: Exercise): Feet {
  const feet = {} as Feet;
  for (const S of SIDES) {
    const k = S === 'L' ? 1 : -1, leg = body.leg[S];
    const yaw = k * e.feet.toeOut, spin = turn([0, 1, 0], yaw - leg.yaw), heelX = k * body.hipWidth * e.feet.width / 2;
    const place = (p: Vec): Vec => { const r = rotate(spin, sub(p, leg.heel)); return [heelX + r[0], p[1], r[2]]; };
    feet[S] = { toe: place(leg.toe), yaw, ankle: place(leg.ankle), mid: place([leg.mid[0], 0, leg.mid[2]]), toward: rotate(turn([0, 1, 0], yaw), [0, 0, 1]) };
  }
  return feet;
}

/** The larger of two lengths, rounded where they cross, so a bar never kinks when what holds it in front changes. */
const larger = (a: number, b: number, round = 0.012): number => (a + b + Math.hypot(a - b, round)) / 2;

/**
 * Skin of the leg seen from the side, in metres: how far it stands in front of the line from hip to knee, and from knee to
 * ankle, by share of the way down. The kneecap between them is a circle just in front of the joint, so it fits a knee bent
 * by any amount. Measured on the Athletic build; a test compares it with the mesh.
 */
export const LEG_OUTLINE = {
  thigh: [[0, 0.096], [0.2, 0.115], [0.4, 0.121], [0.6, 0.106], [0.8, 0.088], [1, -0.02]] as [number, number][],
  shin: [[0, 0.055], [0.25, 0.0425], [0.5, 0.0365], [0.75, 0.0225], [1, 0.035]] as [number, number][],
  knee: { radius: 0.069, up: 0.037 },
};
/** How far forward the centre of a bar at height `y` lies when it touches the front of the legs. */
export function legFront(bones: Bones, y: number): number {
  const hip = bones.femL.p, knee = bones.tibL.p, ankle = bones.footL.p, { thigh, shin, knee: cap } = LEG_OUTLINE;
  const along = (a: Vec, b: Vec, skin: [number, number][]): number => {
    const down = a[1] - b[1] || 1e-6, ahead = b[2] - a[2], long = Math.hypot(down, ahead);
    // A round bar touches a sloping leg a little above or below its own height, so the place is found by repeating.
    let t = (a[1] - y) / down, off = 0;
    for (let i = 0; i < 5; i += 1) { off = read(skin, clamp(t, 0, 1)) + BAR_RADIUS; t = clamp((a[1] - y + off * ahead / long) / down, -0.3, 1.3); }
    return a[2] + ahead * t + off * down / long;
  };
  // Past the knee neither the thigh nor the shin holds the bar any more, so each falls away behind the kneecap. Above the hips the legs end.
  const over = along(hip, knee, thigh) - 2 * Math.max(0, knee[1] - 0.03 - y, y - hip[1]), under = along(knee, ankle, shin) - 2 * Math.max(0, y - knee[1] - 0.03);
  const reach = cap.radius + BAR_RADIUS, rise = y - knee[1] - cap.up;
  return larger(larger(over, under), knee[2] + Math.sqrt(Math.max(0, reach * reach - rise * rise)) - 3 * Math.max(0, Math.abs(rise) - reach), 0.006);
}

/** Metres. At the bottom of a Romanian deadlift tracked lifters hold their knuckles 10 to 17 cm behind the shoulder, and the bar lies a little further back. */
const PULLED_IN = 0.16;

/** The bar's path may bend toward the lifter no tighter than this, per metre: a circle of 40 cm. */
const TIGHTEST = 2.5;
/** How far apart, in metres, two heights of the bar's path are taken, and over how much of it a bend is spread. */
const PATH_STEP = 0.01, PATH_SPREAD = 0.025;
/**
 * The line a hanging bar travels along, as its place forward by its height. `touching` lists where the bar would lie at each
 * height if it followed the legs exactly, over kneecap and all. A lifter does not do that: a heavy bar goes nearly straight,
 * and the knees make way. So this is the line stretched tight in front of those places, with no sharp bend in it. The hips
 * balance the bar, so every centimetre it wanders moves them by three, and a corner here would throw the whole body.
 */
export function straightPath(touching: readonly (readonly [number, number])[]): (y: number) => number {
  const bent = (y: number): number => TIGHTEST / 2 * y * y, points = touching.map(([y, z]): [number, number] => [y, z - bent(y)]).sort((a, b) => a[0] - b[0]);
  // Upper hull: a point behind the line between its neighbours holds nothing.
  const hull: [number, number][] = [];
  for (const p of points) {
    while (hull.length > 1) {
      const a = hull[hull.length - 2], b = hull[hull.length - 1];
      if ((b[1] - a[1]) * (p[0] - a[0]) > (p[1] - a[1]) * (b[0] - a[0])) break;
      hull.pop();
    }
    hull.push(p);
  }
  const low = hull[0][0], high = hull[hull.length - 1][0];
  if (high - low < 1e-4) return () => hull[0][1] + bent(low);
  const tight = (y: number): number => {
    const i = Math.max(1, hull.findIndex((h) => h[0] >= y)), a = hull[i - 1], b = hull[i] ?? a;
    return b[0] - a[0] < 1e-9 ? a[1] : a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]);
  };
  // Past either end the line goes on as it was heading, so the ends are not pulled in by the smoothing.
  const reflect = (y: number): number => y < low ? 2 * tight(low) - tight(Math.min(high, 2 * low - y)) : y > high ? 2 * tight(high) - tight(Math.max(low, 2 * high - y)) : tight(y);
  const n = Math.max(2, Math.ceil((high - low) / PATH_STEP)), path = Array.from({ length: n + 1 }, (_, i): [number, number] => {
    const y = low + (high - low) * i / n;
    let sum = 0, all = 0;
    for (let k = -12; k <= 12; k += 1) { const w = Math.exp(-((k / 4) ** 2) / 2); sum += w * reflect(y + k / 4 * PATH_SPREAD); all += w; }
    return [y, sum / all + bent(y)];
  });
  return (y) => read(path, y);
}

/** Root of a rising or falling function on [lo, hi] by bisection. Always lands in range, even if no root exists. */
function solve1(f: (x: number) => number, lo: number, hi: number, steps = 22): number {
  const up = f(hi) > f(lo);
  for (let i = 0; i < steps; i += 1) { const m = (lo + hi) / 2; if ((f(m) < 0) === up) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/**
 * Finds the drop from shoulder to hold that leaves an arm just short of locked. `spare` falls as it grows, but
 * very steeply near straight, so plain correction steps overshoot forever. This keeps the answer bracketed.
 */
function straighten(guess: number, spare: (drop: number) => number): number {
  let x = guess, f = spare(x), lo = NaN, hi = NaN, fl = 0, fh = 0;
  for (let i = 0; i < 24 && Math.abs(f) > 4e-6; i += 1) {
    if (f > 0) { lo = x; fl = f; } else { hi = x; fh = f; }
    if (Number.isNaN(lo) || Number.isNaN(hi)) x += f;
    else { const s = i % 3 === 2 ? 0.5 : clamp(fl / (fl - fh), 0.08, 0.92); x = lo + (hi - lo) * s; }
    f = spare(x);
  }
  return x;
}

/**
 * How far a lying body sinks into a bench, in metres: the buttocks flatten more than the upper back. With one figure for
 * both, the shoulders lie 7 cm lower than the hips; in tracked athletes it is 5 cm at most. The depths are Form's estimate.
 */
const SINK = { buttocks: 0.025, back: 0.008 };
/** On a bench the bar stops this many metres toward the feet from the shoulders. All four tracked athletes stop there or further. */
const BENCH_LOCKOUT = 0.04;

/** A step takes time while the load hardly moves, so a metre that the stepping foot travels counts as this many metres of the load's path. */
const STEP_PACE = 0.15;
/** The same for each hand, elbow and foot of a body whose hands are empty. */
const PLACED_PACE = [0.25, 0.6, 0.25];

/** On a hard floor the flesh gives way less than on a bench, in metres. */
const FLOOR_SINK = { buttocks: 0.016, back: 0.006 };
/** Skin of the back of the head at rest: metres up and metres forward. A test compares it with the mesh. */
export const SKULL_BACK: readonly (readonly [number, number])[] = [[1.55, -0.043], [1.58, -0.054], [1.61, -0.056], [1.64, -0.048], [1.67, -0.028]];
/** Height of the elbow joint above the floor when the forearm lies on it, in metres. */
const ELBOW_DOWN = 0.046;
/** Metres over which an arm slows as it comes to its full length, so a hand never stops dead there. */
const ARM_GIVE = 0.012;

export function createClip(body: Body, e: Exercise): Clip {
  const feet = plant(body, e);
  const mid = mix(feet.L.mid, feet.R.mid, 0.5);
  const h = e.hands, held = holdOf(e), hold: Hold = held === 'empty' ? 'grip' : held, trail = 'trail' in h ? h.trail : undefined;
  const half = ('grip' in h ? h.grip : 1) * body.biacromial / 2;
  // Between two hangs the bar goes along one line in space, found below from where the legs leave room for it.
  let line: ((y: number) => number) | null = null;
  const straight = body.arm.L.upper + len(sub(body.arm.L.elbow, body.arm.L.grip)) - 0.003;
  // Last straight-arm drops, reused only as a first guess within one pose.
  const reach: Record<number, number | undefined> = {};
  const barDir: Vec = 'underhand' in h && h.underhand ? [-1, 0, 0] : [1, 0, 0];
  const grasp = held === 'empty' ? null : createGrasp(body, hold);
  const placeOf = (S: Side): HandPlace | null => h.mode !== 'placed' ? null : S === 'R' ? h.right ?? h.left : h.left;
  const look = (S: Side) => placeOf(S)?.grasp ?? ('grasp' in h && h.grasp ? h.grasp : 'relaxed');
  const empty = held === 'empty' ? { L: createEmptyHand(body, look('L')), R: createEmptyHand(body, look('R')) } : null;
  /** Set while the second half of an alternating rep plays: each side then does what the other did. */
  let swapped = false;
  const partOf = (S: Side): Side => swapped ? (S === 'L' ? 'R' : 'L') : S;
  const elbows = e.elbows ?? [[0.5, 0, -1], [0.5, 0, -1]];
  const ch = (name: keyof Exercise['pose'], d: number, fallback = 0) => read(e.pose[name], d, fallback);
  const trunkAt = (d: number): Trunk => ({ pelvisTilt: ch('pelvis', d), lumbar: ch('lumbar', d), neck: ch('neck', d), chin: ch('chin', d) });
  const shoulderAt = (bones: Bones, S: Side, d: number) => {
    const k = S === 'L' ? 1 : -1, v = mix(elbows[0], elbows[1], d);
    return { retract: ch('retract', d, 4), elevate: ch('elevate', d), pole: rotate(bones.thorax.r, [k * v[0], v[1], v[2]]) };
  };
  const grab = (bones: Bones, bar: Vec, d: number): number => {
    let spare = Infinity;
    for (const S of SIDES) {
      const c: HandContact = { at: [(S === 'L' ? 1 : -1) * half, bar[1], bar[2]], bar: barDir, wristExtension: ch('wrist', d, hold === 'press' ? 32 : 0), hold, loaded: !('from' in h && h.from === 'back'), trail: read(trail, d) };
      spare = Math.min(spare, solveArm(body, bones, S, c, shoulderAt(bones, S, d)));
    }
    return spare;
  };
  const along3 = (p: Path, d: number): Vec => [read(p[0], d), read(p[1], d), read(p[2], d)];
  /** Puts an empty hand where its file says, or as near as the arm reaches. */
  const settle = (bones: Bones, S: Side, d: number, own?: { at: Vec; pole: Vec }): void => {
    const p = placeOf(partOf(S))!, k = S === 'L' ? 1 : -1, still: Quat = [0, 0, 0, 1];
    const shoulders = mix(at(body, bones, 'thorax', body.rest.humL), at(body, bones, 'thorax', body.rest.humR), 0.5);
    let axes: Quat = still, from: Vec = [0, 0, 0];
    if (p.on === 'shoulders') from = shoulders;
    else if (p.on === 'chest') { axes = bones.thorax.r; from = shoulders; }
    else if (p.on === 'thigh') { const { r, p: hip } = bones['fem' + S]; axes = mul(r, body.leg[S].femur); from = hip; }
    const world = (v: Path): Vec => { const [x, y, z] = along3(v, d); return rotate(axes, [k * x, y, z]); };
    const flat = p.grasp === 'flat' || (h.mode === 'placed' && !p.grasp && h.grasp === 'flat'), thumb = unit(world(p.thumb));
    const contact: HandContact = { at: own?.at ?? add(from, world(p.at)), bar: scale(thumb, -k), wristExtension: read(p.wrist, d), hold: flat ? 'palm' : 'grip', flat: p.fingers && scale(unit(world(p.fingers)), -1) };
    const e3 = along3(p.elbow, d), shoulder = { retract: read(p.retract, d, ch('retract', d, 4)), elevate: read(p.elevate, d, ch('elevate', d)), pole: own?.pole ?? rotate(bones.thorax.r, [k * e3[0], e3[1], e3[2]]) };
    const first = solveArm(body, bones, S, contact, shoulder);
    if (own) return;
    const goal = (first + Math.hypot(first, ARM_GIVE)) / 2;
    for (let i = 0, spare = first; i < 16 && Math.abs(goal - spare) > 2e-6; i += 1) {
      contact.at = add(contact.at, scale(unit(sub(bones['hum' + S].p, contact.at)), goal - spare));
      spare = solveArm(body, bones, S, contact, shoulder);
    }
  };
  const share = (p: Props) => p.bar ? [{ at: p.bar, share: e.load.share }] : p.bells.map((b) => ({ at: b.at, share: e.load.share / 2 }));

  const anchor = (bones: Bones, a: Anchor, d: number): Vec => {
    // High-bar shelf: on top of the trapezius, at the base of the neck.
    if (a === 'back') return at(body, bones, 'thorax', [0, body.rest.neckA[1] + 0.002, body.rest.neckA[2] - 0.092]);
    if (typeof a === 'object') { const y = body.rest.thorax[1] + a.chest[0]; return at(body, bones, 'thorax', [0, y, body.front(y) + BAR_RADIUS + a.chest[1]]); }
    // Straight arms. The shoulder blade moves the socket, so the length is measured from where it ends up.
    const up = a === 'lockout' ? 1 : -1;
    const g = at(body, bones, 'thorax', body.rest.humL);
    // The unknown is only how far below or above the shoulder the bar is; everything else follows from that. The back
    // muscles hold a hanging bar in against the legs, up to `PULLED_IN` behind the shoulders of a lifter who leans over it.
    const place = (drop: number): Vec => {
      const y = g[1] + up * drop;
      return [0, y, up > 0 ? (e.root.mode === 'stand' ? mid[2] - 0.012 : g[2] + BENCH_LOCKOUT) : line ? line(y) : larger(larger(legFront(bones, y), g[2] - PULLED_IN), mid[2] - 0.03)];
    };
    const drop = straighten(reach[up] ?? straight * 0.97, (x) => grab(bones, place(x), d));
    reach[up] = drop;
    return place(drop);
  };

  const hands = (bones: Bones, d: number): Props => {
    if (h.mode === 'bar') {
      const a = anchor(bones, h.from, d), b = h.to === h.from ? a : anchor(bones, h.to, d);
      const late = h.late ?? 0, back = clamp((d - late) / (1 - late), 0, 1);
      let bar: Vec = [0, lerp(a[1], b[1], d), lerp(a[2], b[2], back) + (h.bow ?? 0) * Math.sin(Math.PI * d) ** 2];
      // On its way up from a hang the bar slides along the thighs, not through them.
      if ((h.from === 'hang' || h.to === 'hang') && h.from !== h.to) bar[2] = larger(bar[2], legFront(bones, bar[1]), 0.004);
      // Mid-path the shoulder blades move, which can leave a near-straight arm short. Bring the bar in, never stretch.
      for (let i = 0; i < 8; i += 1) {
        const spare = grab(bones, bar, d);
        if (spare > -1e-5) break;
        const toward = unit(sub([0, bones.humL.p[1], bones.humL.p[2]], bar));
        bar = add(bar, [0, toward[1] * -spare, toward[2] * -spare]);
      }
      return { ...NO_PROPS, bar };
    }
    if (h.mode === 'placed') { for (const S of SIDES) settle(bones, S, d); return NO_PROPS; }
    const bells: Props['bells'] = [];
    for (const S of SIDES) {
      const k = S === 'L' ? 1 : -1;
      if (h.mode === 'free') {
        solveArmAngles(body, bones, S, { elevation: read(h.elevation, d), plane: read(h.plane, d), rotation: read(h.rotation, d), elbow: read(h.bend, d), pronation: read(h.pronation, d), wrist: ch('wrist', d) }, { retract: ch('retract', d, 4), elevate: ch('elevate', d) });
      } else {
        // Arms hang plumb at the sides, clear of the hips. A weight in the fingers is in line with the forearm when the
        // wrist is bent back 15 degrees.
        const g = at(body, bones, 'thorax', body.rest['hum' + S]), x = g[0] + k * 0.085;
        straighten(straight * 0.97, (drop) => solveArm(body, bones, S, { at: [x, g[1] - drop, g[2] + 0.012], bar: [0, 0, -k], wristExtension: ch('wrist', d, 15), bend: ch('elbow', d, 5) }, shoulderAt(bones, S, d)));
      }
      bells.push({ at: at(body, bones, 'hand' + S, body.arm[S].grip), dir: unit(rotate(bones['hand' + S].r, rotate(body.arm[S].hand, [1, 0, 0]))) });
    }
    return { ...NO_PROPS, bells: e.load.kind === 'dumbbells' ? bells : [] };
  };

  const stand = (d: number): Solvedish => {
    const t = trunkAt(d), knee = ch('knee', d);
    const probe = solveTrunk(body, [0, 0, 0], t);
    const hip = at(body, probe, 'pelvis', body.leg.L.hip);
    const reach = kneeDistance(body, 'L', knee);
    // The feet do not depend on the pelvis, so they are placed first and the pelvis is hung from them.
    const contact: Bones = {};
    const heel = read(e.feet.heel, d);
    const front = solveFoot(body, contact, 'L', { toe: feet.L.toe, yaw: feet.L.yaw, heelRaise: heel });
    const rear = e.feet.rear;
    const legLength = body.leg.L.thigh + body.leg.L.shank;
    const aside = rear ? read(rear.shift, d) : 0, back = rear ? read(rear.back, d) : 0, full = rear ? Math.max(read(rear.back, 1), read(rear.back, 0)) : 0;
    // A foot that travels is lifted between its two contacts; one that never moves is never lifted.
    const travels = rear && typeof rear.back !== 'number' ? Math.sin(Math.PI * clamp(back / (full || 1), 0, 1)) : 0;
    const other = solveFoot(body, contact, 'R', rear
      ? { toe: add(feet.R.toe, [0, rear.lift * travels, -back * legLength]), yaw: feet.R.yaw * (1 - clamp(back, 0, 1)), heelRaise: read(rear.heel, d), hang: 0.4 * read(rear.heel, d) * travels }
      : { toe: feet.R.toe, yaw: feet.R.yaw, heelRaise: heel });
    // The body balances over the middle of the foot, and over the ball of the foot once both heels are clear of the floor.
    // In a lunge it balances over the front foot until the rear foot has landed and takes its share.
    const support = rear ? lerp(mid[2], contact.toeR.p[2], read(rear.weight, d)) : lerp(mid[2], (feet.L.toe[2] + feet.R.toe[2]) / 2, smooth(0, 30, heel));
    const build = (z: number, withHands: boolean): Solvedish => {
      const dx = aside + hip[0] - front[0], dz = z + hip[2] - front[2];
      const y = front[1] + Math.sqrt(Math.max(0.01, reach * reach - dx * dx - dz * dz)) - hip[1];
      const bones = solveTrunk(body, [aside, y, z], t);
      Object.assign(bones, { footL: contact.footL, toeL: contact.toeL, footR: contact.footR, toeR: contact.toeR });
      solveLeg(body, bones, 'L', front, feet.L.toward);
      solveLeg(body, bones, 'R', other, rear ? mix(feet.R.toward, [-0.04, -0.25, 1], clamp(back, 0, 1)) : feet.R.toward);
      return { bones, props: withHands ? hands(bones, d) : NO_PROPS, support };
    };
    const { over } = e.root as Extract<Exercise['root'], { mode: 'stand' }>;
    if (typeof over !== 'string') return build(mid[2] - 0.045 + (typeof over === 'number' ? over * d : read(over, d)), true);
    if (over === 'load' && h.mode === 'bar' && h.from === 'back') return build(support - anchor(probe, 'back', d)[2], true);
    // Hips move until body plus load balances over that point. Under a bar held in the hands, a lifter also
    // sways a little to keep the bar travelling straight up, just in front of the middle of the foot.
    const miss = (z: number) => {
      const s = build(z, true), sway = centreOfMass(body, s.bones, share(s.props))[2] - support;
      return over === 'load' && s.props.bar ? 0.4 * sway + 0.6 * (s.props.bar[2] - support - 0.03) : sway;
    };
    let z0 = -0.02, z1 = -0.08, f0 = miss(z0), f1 = miss(z1);
    for (let i = 0; i < 16 && Math.abs(f1) > 1e-6; i += 1) {
      const z2 = clamp(z1 - f1 * (z1 - z0) / (Math.abs(f1 - f0) < 1e-7 ? 1e-7 : f1 - f0), -0.5, 0.25);
      z0 = z1; f0 = f1; z1 = z2; f1 = miss(z1);
    }
    return build(z1, true);
  };

  // Plank: built up from the toes with straight legs; the one unknown is how far the body has pitched.
  const plank = () => {
    const length = body.leg.L.thigh + body.leg.L.shank - 0.0012;
    const build = (pitch: number, d: number, palm: number | null): { bones: Bones; palm: number } => {
      const p = pitch * Math.PI / 180, raise = 74 + (pitch - 76) * 0.8, spare: Bones = {};
      const ankle = solveFoot(body, spare, 'L', { toe: feet.L.toe, yaw: feet.L.yaw, heelRaise: raise });
      const t = trunkAt(d);
      const bones = solveTrunk(body, [0, ankle[1] + Math.cos(p) * length, ankle[2] + Math.sin(p) * length], { ...t, pelvisTilt: pitch + t.pelvisTilt });
      for (const S of SIDES) solveLeg(body, bones, S, solveFoot(body, bones, S, { toe: feet[S].toe, yaw: feet[S].yaw, heelRaise: raise }), [0, -1, 0.2]);
      // At arm's length the wrist is within 3 cm of straight below the shoulder, which puts the middle of the palm ahead of it.
      const z = palm ?? at(body, bones, 'thorax', body.rest.humL)[2] + 0.045;
      // The heel of the hand is thicker than the fingers, so on a flat palm the wrist stands higher than the knuckles.
      for (const S of SIDES) {
        const k = S === 'L' ? 1 : -1;
        solveArm(body, bones, S, { at: [k * half, 0, z], bar: unit([1, 0, k * 0.08]), wristExtension: 0, hold, flat: unit([-k * 0.08, 0.14, -1]), loaded: true, trail: read(trail, d) }, shoulderAt(bones, S, d));
      }
      return { bones, palm: z };
    };
    const pitch = (d: number, palm: number | null) => solve1((x) => measure(body, build(x, d, palm).bones, 'L').elbow - ch('elbow', d), 58, 94, 18);
    const palm = build(pitch(0, null), 0, null).palm;
    return (d: number): Solvedish => ({ bones: build(pitch(d, palm), d, palm).bones, props: NO_PROPS });
  };

  // Hanging: hands fixed on the bar, body raised until the elbows reach their channel.
  const hanging = () => {
    const bar: Vec = [0, body.rest.humL[1] + straight + 0.16, 0.12];
    // Nothing but the hands holds the body up, so it hangs with its weight straight below the bar.
    let z = bar[2] - 0.1;
    const build = (y: number, d: number): Bones => {
      for (let i = 0; ; i += 1) {
        const bones = solveTrunk(body, [0, y, z], trunkAt(d));
        for (const S of SIDES) solveLegAngles(body, bones, S, ch('hip', d), ch('abduction', d), ch('knee', d), ch('ankle', d, -20));
        grab(bones, bar, d);
        const off = centreOfMass(body, bones)[2] - bar[2];
        if (i > 5 || Math.abs(off) < 1e-5) return bones;
        z -= off;
      }
    };
    return (d: number): Solvedish => {
      const y = solve1((v) => measure(body, build(v, d), 'L').elbow - ch('elbow', d), body.rest.pelvis[1] - 0.05, body.rest.pelvis[1] + bar[1] - body.rest.humL[1] - 0.05);
      return { bones: build(y, d), props: { ...NO_PROPS, fixedBar: bar } };
    };
  };

  const bench = (height: number) => (d: number): Solvedish => {
    // Buttocks and upper back rest on the pad; the lumbar channel sets the arch between them.
    const t = trunkAt(d), low = body.rest.femL[1] + 0.012, high = body.rest.neckA[1] - 0.108, seat: Vec = [0, low, body.back(low)], shoulders: Vec = [0, high, body.back(high)];
    const lie = (tilt: number, y: number) => solveTrunk(body, [0, y, -0.26], { ...t, pelvisTilt: tilt });
    const tilt = solve1((x) => { const b = lie(x, 0); return at(body, b, 'pelvis', seat)[1] + SINK.buttocks - at(body, b, 'thorax', shoulders)[1] - SINK.back; }, -115, -65);
    const bones = lie(tilt, height - at(body, lie(tilt, 0), 'pelvis', seat)[1] - SINK.buttocks);
    for (const S of SIDES) solveLeg(body, bones, S, solveFoot(body, bones, S, { toe: feet[S].toe, yaw: feet[S].yaw, heelRaise: read(e.feet.heel, d) }), add(feet[S].toward, [0, 1.2, 0]));
    return { bones, props: { ...hands(bones, d), bench: { height, from: -1.14, to: -0.18 } } };
  };

  // Face up on the floor: the upper back stays where it is, and the hips may be tilted up over it. The back is round, so
  // it rolls: whatever part of it is lowest, between the shoulder blades and the neck, rests on the floor.
  const lying = () => {
    const { heels, lift, legs } = e.root as Extract<Exercise['root'], { mode: 'lie' }>;
    const low = body.rest.femL[1] + 0.012, high = body.rest.neckA[1] - 0.108, seat: Vec = [0, low, body.back(low)], shoulders: Vec = [0, high, body.back(high)];
    const back = Array.from({ length: 6 }, (_, i): Vec => { const y = high + i * 0.018; return [0, y, body.back(y)]; });
    const put = (t: Trunk, tilt: number, [, y, z]: Vec): Bones => {
      const free = solveTrunk(body, [0, 0, 0], { ...t, pelvisTilt: tilt }), spots = back.map((v) => at(body, free, 'thorax', v)[1]), floor = Math.min(...spots);
      // A soft lowest point, so the weight passes from one part of the back to the next without a step.
      const share = spots.map((v) => Math.exp(-(v - floor) / 0.004)), all = share.reduce((a, b) => a + b), rest = spots.reduce((n, v, i) => n + v * share[i], 0) / all;
      return solveTrunk(body, [0, y - rest, z - at(body, free, 'thorax', shoulders)[2]], { ...t, pelvisTilt: tilt });
    };
    const flatTilt = (t: Trunk) => solve1((x) => at(body, put(t, x, [0, -FLOOR_SINK.back, 0]), 'pelvis', seat)[1] + FLOOR_SINK.buttocks, -115, -65);
    const rested = (t: Trunk, up: number, spot: Vec): Bones => {
      // The face keeps looking up while the neck bends just enough for the back of the head to stay on the floor.
      const tilt = flatTilt(t) - up, held = (chin: number): Bones => put({ ...t, neck: t.neck + up, chin }, tilt, spot);
      return held(solve1((chin) => { const b = held(chin); return Math.min(...SKULL_BACK.map(([y, z]) => at(body, b, 'head', [0, y, z])[1])); }, -45, 30, 16));
    };
    const t0 = trunkAt(0), start = rested(t0, 0, [0, -FLOOR_SINK.back, 0]);
    // The feet stand at the origin, so the body lies `heels` metres behind them.
    const spot: Vec = [0, -FLOOR_SINK.back, -heels - at(body, start, 'pelvis', mix(body.leg.L.hip, body.leg.R.hip, 0.5))[2]];
    return (d: number): Solvedish => {
      const t = trunkAt(d), up = read(lift, d), bones = rested(t, up, spot);
      for (const S of SIDES) {
        if (legs) { const a: LegAngles = partOf(S) === 'L' ? legs.left : legs.right; solveLegAngles(body, bones, S, read(a.hip, d), ch('abduction', d), read(a.knee, d), read(a.ankle, d)); }
        else solveLeg(body, bones, S, solveFoot(body, bones, S, { toe: feet[S].toe, yaw: feet[S].yaw, heelRaise: read(e.feet.heel, d) }), add(scale(feet[S].toward, 0.6), [0, 1, 0]));
      }
      return { bones, props: hands(bones, d) };
    };
  };

  // Straight body on flat feet, tipped forward from the ankles until the hands on the surface have bent the elbows.
  const leaning = () => {
    const { away, height } = e.root as Extract<Exercise['root'], { mode: 'lean' }>, length = body.leg.L.thigh + body.leg.L.shank - 0.0012, p = h.mode === 'placed' ? h.left : null;
    const build = (lean: number, d: number): Bones => {
      const spare: Bones = {}, ankle = solveFoot(body, spare, 'L', { toe: feet.L.toe, yaw: feet.L.yaw, heelRaise: 0 }), t = trunkAt(d), a = lean * Math.PI / 180;
      const hipX = body.leg.L.hip[0] - ankle[0], tall = Math.sqrt(length * length - hipX * hipX), hip = sub(at(body, solveTrunk(body, [0, 0, 0], { ...t, pelvisTilt: lean + t.pelvisTilt }), 'pelvis', body.leg.L.hip), [body.leg.L.hip[0], 0, 0]);
      const bones = solveTrunk(body, sub([0, ankle[1] + Math.cos(a) * tall, ankle[2] + Math.sin(a) * tall], hip), { ...t, pelvisTilt: lean + t.pelvisTilt });
      for (const S of SIDES) {
        solveLeg(body, bones, S, solveFoot(body, bones, S, { toe: feet[S].toe, yaw: feet[S].yaw, heelRaise: 0 }), feet[S].toward);
        const k = S === 'L' ? 1 : -1, v = along3(p!.elbow, d);
        settle(bones, S, d, { at: [k * read(p!.at[0], d), height, ankle[2] + away], pole: rotate(bones.thorax.r, [k * v[0], v[1], v[2]]) });
      }
      return bones;
    };
    return (d: number): Solvedish => ({ bones: build(solve1((x) => measure(body, build(x, d), 'L').elbow - ch('elbow', d), 0, 45, 20), d), props: NO_PROPS });
  };

  // Held on toes and forearms. The elbows stay on one spot of the floor and the upper arms stand over them.
  const forearms = () => {
    const length = body.leg.L.thigh + body.leg.L.shank - 0.0012, p = h.mode === 'placed' ? h.left : null;
    const build = (pitch: number, d: number): Bones => {
      const spare: Bones = {}, raise = read(e.feet.heel, d), a = pitch * Math.PI / 180, ankle = solveFoot(body, spare, 'L', { toe: feet.L.toe, yaw: feet.L.yaw, heelRaise: raise }), t = trunkAt(d);
      const bones = solveTrunk(body, [0, ankle[1] + Math.cos(a) * length, ankle[2] + Math.sin(a) * length], { ...t, pelvisTilt: pitch + t.pelvisTilt });
      for (const S of SIDES) solveLeg(body, bones, S, solveFoot(body, bones, S, { toe: feet[S].toe, yaw: feet[S].yaw, heelRaise: raise }), [0, -1, 0.2]);
      return bones;
    };
    const wide = p ? read(p.at[0], 0) : 0.18, fore = len(sub(body.arm.L.elbow, body.arm.L.wrist));
    // How much longer the way from shoulder to elbow is than the upper arm. The shoulder blade moves the socket, so it is read off a solved arm.
    const rest = (pitch: number, d: number, spot: number | null): { bones: Bones; miss: number; spot: number } => {
      const bones = build(pitch, d), z = spot ?? at(body, bones, 'thorax', body.rest.humL)[2] + 0.01;
      let miss = 0;
      for (const S of SIDES) {
        const k = S === 'L' ? 1 : -1, elbow: Vec = [k * wide, ELBOW_DOWN, z], inward = p ? read(p.at[1], 0) : 0, wrist = add(elbow, scale(unit([-k * inward, -0.03, 1]), fore));
        // The palm lies this far beyond the wrist and below it.
        const fingers: Vec = unit([-k * inward, -0.05, 1]), thumb: Vec = [-k, 0, 0], y = scale(fingers, -1), x = scale(thumb, k), side = unit(sub(x, scale(y, dot(x, y)))), palm = cross(side, y), local = rotate(inv(body.arm[S].hand), sub(body.arm[S].palm, body.arm[S].wrist));
        const palmAt = add(wrist, add(add(scale(side, local[0]), scale(y, local[1])), scale(palm, local[2])));
        const gh = bones['hum' + S]?.p ?? at(body, bones, 'thorax', body.rest['hum' + S]), middle = mix(gh, wrist, 0.5);
        settle(bones, S, d, { at: palmAt, pole: sub(elbow, middle) });
        miss = bones['ulna' + S].p[1] - ELBOW_DOWN;
      }
      return { bones, miss, spot: z };
    };
    const solve = (d: number, spot: number | null) => { const pitch = solve1((x) => rest(x, d, spot).miss, 70, 96, 18); return rest(pitch, d, spot); };
    const spot = solve(0, null).spot;
    return (d: number): Solvedish => ({ bones: solve(d, spot).bones, props: NO_PROPS });
  };

  const at0 = e.root.mode === 'lie' ? lying() : e.root.mode === 'lean' ? leaning() : e.root.mode === 'forearms' ? forearms() : e.root.mode === 'stand' ? stand : e.root.mode === 'plank' ? plank() : e.root.mode === 'hang' ? hanging() : bench(e.root.height);
  const rise0 = unit(sub(body.rest.neckA, body.rest.thorax));
  // A file says which positions the body passes through; the load says when. Joint channels are read by distance along
  // the load's own path, so the weight keeps an even, heavy pace and the joints fit themselves to it, not the reverse.
  // Empty hands carry no load, so there the pace is set by how far the body, the hands, the elbows and the feet move. An elbow
  // that opens the last few degrees travels far while the hand hardly does, and would snap straight if only the hand counted.
  const loadAt = (d: number): [load: Vec, foot: Vec, hands: Vec[]] => {
    reach[1] = reach[-1] = undefined;
    const s = at0(d);
    return [s.props.bar ?? (s.props.bells.length ? s.props.bells[0].at : centreOfMass(body, s.bones)), s.bones.toeR.p, h.mode === 'placed' ? [s.bones.handL.p, s.bones.handR.p, s.bones.ulnaL.p, s.bones.ulnaR.p, s.bones.footL.p, s.bones.footR.p] : []];
  };
  if (h.mode === 'bar' && h.from === 'hang' && h.to === 'hang') {
    const places = Array.from({ length: 65 }, (_, i) => loadAt(i / 64)[0]);
    line = straightPath(places.map((p) => [p[1], p[2]]));
  }
  const along: [number, number][] = [];
  // Where a bar slides off the kneecap its path turns within a centimetre, so it is measured in finer steps or it jolts there.
  const steps = h.mode === 'bar' && h.from === 'hang' && !line ? 96 : 32;
  let last = loadAt(0), far = 0;
  for (let i = 0; i <= steps; i += 1) { const p = loadAt(i / steps); far += len(sub(p[0], last[0])) + (e.feet.rear ? STEP_PACE * len(sub(p[1], last[1])) : 0) + p[2].reduce((n, v, j) => n + len(sub(v, last[2][j])) * PLACED_PACE[j >> 1], 0) + 1e-5; along.push([far, i / steps]); last = p; }
  for (const a of along) a[0] = (a[0] - 1e-5) / (far - 1e-5);
  const pose = (t: number): Pose => {
    const { phase, x, depth } = phaseAt(e, t);
    reach[1] = reach[-1] = undefined;
    swapped = !!e.tempo.alternate && ((t % 1) + 1) % 1 >= 0.5;
    const s = at0(clamp(read(along, depth), 0, 1));
    SIDES.forEach((S, i) => grasp ? grasp(s.bones, S, s.props.bells[i]?.dir ?? barDir) : empty![S](s.bones, S));
    solveHelpers(body, s.bones);
    const rise = rotate(s.bones.thorax.r, rise0);
    const speed = Math.sin(Math.PI * x);
    return {
      ...s, angles: { L: measure(body, s.bones, 'L'), R: measure(body, s.bones, 'R') },
      trunk: (Math.atan2(rise[2], rise[1]) - Math.atan2(rise0[2], rise0[1])) * 180 / Math.PI,
      com: centreOfMass(body, s.bones, share(s.props)), midfoot: [mid[0], mid[1], s.support ?? mid[2]], depth, phase,
      // How brightly working muscles show: lifting above lowering above holding. A teaching cue, not measured EMG.
      effort: phase === 'lift' ? 0.78 + 0.22 * speed : phase === 'lower' ? 0.62 + 0.08 * speed : phase === 'end' ? 0.74 : 0.55,
    };
  };
  return { exercise: e, seconds: repSeconds(e), pose };
}
type Solvedish = { bones: Bones; props: Props; support?: number };
