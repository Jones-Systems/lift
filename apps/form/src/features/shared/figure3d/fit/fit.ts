// Fits an exercise to a body. A file shows a lift on the figure as it was scanned. What a lift has to do stays the same for
// everyone: feet flat, plates on the floor, bar over the middle of the foot, chin over the bar. The joints that get it there
// do not. So each lift below lists what must hold, and which numbers of its file may move to keep it.
//
// Size, limb lengths and stiff joints are never looked up one by one. They meet in the same solve, which is why stiff ankles
// ask something else of a tall lifter with long thighs than of a short one.
import { headRest, loadGap, SIDEWAYS } from '../audit';
import type { Body } from '../body';
import { read, type Channel, type Exercise, type Hands, type PoseChannel } from '../exercise';
import { clamp, inv, len, rotate, sub, type Vec } from '../math';
import { carried, createStills, type Still } from '../motion';
import { at, centreOfMass, measure } from '../solve';
import { PLATE } from '../track';

/** How far a person's joints go, in degrees, where that can stop a lift. Leave one out if it is not known. */
export type Limits = { /** Shin forward over a flat foot, under load. */ ankle?: number; /** Thigh toward the trunk with the knees a little bent, before the back rounds. */ hinge?: number };
/** Choices a lifter makes. The fit never makes them by itself. */
export type Setup = { /** Metres under the heels. */ wedge?: number; /** Between the feet, in hip widths. */ stance?: number; toeOut?: number; /** Metres the plates stand on. */ blocks?: number; /** Goes all the way down whatever that takes. Only for asking how much is missing. */ anyway?: true };
/** What had to give, in the order it gave. */
export type Gave = 'ankle' | 'lean' | 'depth' | 'knees' | 'step' | 'grip' | 'reach' | 'height';
/** With `failed` set, no fit was found that holds, and `exercise` is the file untouched: draw it on the figure as scanned, never on this body. */
export type Fitted = { exercise: Exercise; gave: Gave[]; failed?: string };

/** Bends no loaded ankle in the studies passed, so nobody is shown more without having been measured. */
export const USUAL_ANKLE = 35;
/** Standing already bends the figure's ankle 5 to 9 degrees, so a limit below this one says nothing about a lift. */
export const LEAST_ANKLE = 10;
/** Degrees from hip to shoulder that a squat may lean. Past it the squat stops higher. */
export const LEAN_LIMIT = 45;
/** Metres that lifter and bar together may lie behind the middle of the foot, for the figure's size. Past it a lifter tips backward. */
const TIPS = 0.066;
/** Share of a squat's change that ankle and knee take, and the trunk's lean takes the rest. Fifty lifters moved the knee 0.40 to 1.07 cm for a centimetre of thigh; see BODY-PROPORTIONS.md. */
export const SHARED = 0.6;
/** Metres that must stay between the plates and the floor in a lift that hangs. */
const OFF_FLOOR = 0.03;

const DEG = 180 / Math.PI;
const tilt = (from: Vec, to: Vec): number => Math.atan2(to[2] - from[2], to[1] - from[1]) * DEG;
/** What a pose measures, in degrees and metres. */
export function readStill(body: Body, s: Pick<Still, 'bones' | 'props' | 'support'>) {
  const b = s.bones, { femL: hip, tibL: knee, footL: ankle, humL: shoulder, ulnaL: elbow, handL: wrist } = b, a = measure(body, b, 'L'), hold = s.props.bar ?? s.props.fixedBar;
  return {
    ankle: a.ankle, knee: a.knee, hip: a.hip, elbow: a.elbow,
    /** Hip to shoulder, from upright. This is what studies and pose trackers measure. */
    lean: tilt(hip.p, shoulder.p),
    /** Thigh above level. */
    thigh: Math.atan2(hip.p[1] - knee.p[1], Math.hypot(hip.p[0] - knee.p[0], hip.p[2] - knee.p[2])) * DEG,
    /** Knee ahead of ankle. */
    travel: Math.hypot(knee.p[0] - ankle.p[0], knee.p[2] - ankle.p[2]),
    /** How far the hands lie outside the elbows, in degrees from upright. */
    splay: Math.atan2(wrist.p[0] - elbow.p[0], Math.hypot(wrist.p[1] - elbow.p[1], wrist.p[2] - elbow.p[2])) * DEG,
    /** Shoulder ahead of the hands, in degrees from upright. */
    over: hold ? Math.atan2(shoulder.p[2] - hold[2], Math.abs(shoulder.p[1] - hold[1])) * DEG : 0,
    bar: hold ? hold[1] : 0,
    /** Hip to ankle of the leg that steps back, as a share of that leg at full length. */
    rearReach: len(sub(b.femR.p, b.footR.p)) / (body.leg.R.thigh + body.leg.R.shank),
    rearKnee: b.tibR.p[1],
    /** Back of the head above the pad of a bench. */
    rest: s.props.bench ? headRest(body, b, s.props.bench.height) : 0,
    /** Lowest skin of the front of the trunk. */
    chest: Math.min(...[1.12, 1.2, 1.28, 1.34].map((y) => { const up = body.grown.skin(y, 0)[0]; return at(body, b, up > body.rest.thorax[1] ? 'thorax' : 'L1', [0, up, body.front(up)])[1]; })),
    chin: at(body, b, 'head', [0, ...body.grown.skin(1.515, 0.12)] as Vec)[1],
  };
}
export type Reading = ReturnType<typeof readStill>;
type Key = keyof Reading;

/** Newton's method with measured slopes, for as many numbers as there are goals. Short steps keep a far-off body from throwing it. */
function meet(miss: (x: number[]) => number[], from: number[], reach: number[], refine = false): number[] | null {
  const close = refine ? 0.0001 : 0.01;
  let x = [...from], slopes: number[][] | undefined, previous = 0;
  for (let tries = 0; tries < 24; tries += 1) {
    const m = miss(x); if (m.every((v) => Math.abs(v) < close)) return x;
    if (!m.every(Number.isFinite)) return null;
    // When refining contact, keep the slopes while each step takes away most of the miss.
    const error = Math.max(...m.map(Math.abs));
    if (!refine || !slopes || error > previous / 3) {
      const rows: number[][] = m.map(() => []);
      x.forEach((_, i) => { const h = reach[i] / 20, next = miss(x.map((v, k) => k === i ? v + h : v)); next.forEach((v, r) => rows[r].push((v - m[r]) / h)); });
      slopes = rows;
    }
    previous = error;
    const step = solveLinear(slopes.map((r) => r.slice()), m.map((v) => -v)); if (!step) return null;
    const most = Math.max(1, ...step.map((s, i) => Math.abs(s) / reach[i])); x = x.map((v, i) => v + step[i] / most);
  }
  return null;
}
function solveLinear(a: number[][], b: number[]): number[] | null {
  const n = b.length;
  for (let c = 0; c < n; c += 1) {
    let p = c; for (let r = c + 1; r < n; r += 1) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    if (Math.abs(a[p][c]) < 1e-9) return null;
    [a[c], a[p]] = [a[p], a[c]]; [b[c], b[p]] = [b[p], b[c]];
    for (let r = 0; r < n; r += 1) if (r !== c) { const k = a[r][c] / a[c][c]; for (let i = c; i < n; i += 1) a[r][i] -= k * a[c][i]; b[r] -= k * b[c]; }
  }
  return b.map((v, i) => v / a[i][i]);
}

const withPose = (e: Exercise, pose: Partial<Record<PoseChannel, Channel>>): Exercise => ({ ...e, pose: { ...e.pose, ...pose } });
const withHands = (e: Exercise, hands: Partial<Extract<Hands, { mode: 'bar' }>>): Exercise => ({ ...e, hands: { ...e.hands, ...hands } as Hands });
const look = (body: Body, e: Exercise, d: number): Reading => readStill(body, createStills(body, e, true)(d));
const points = (c: Channel | undefined): [number, number][] => typeof c === 'object' && typeof c[0] === 'object' ? c as [number, number][] : [[0, read(c, 0)], [1, read(c, 1)]];
/** The same course from new ends: every point keeps its share of the way between them. */
function between(c: Channel | undefined, from: number, to: number): Channel {
  const p = points(c), a = p[0][1], b = p[p.length - 1][1];
  return p.map(([d, v]): [number, number] => [d, Math.abs(b - a) < 1e-6 ? v + from - a : from + (v - a) * (to - from) / (b - a)]);
}
/** The smaller of a wish and a limit, eased over the last three degrees so nothing stops dead. Below that it is the wish itself. */
export const easeTo = (wish: number, limit: number): number => { const over = wish - limit + 3; return over <= 0 ? wish : over >= 6 ? limit : wish - over * over / 12; };
const moved = (a: number, b: number, by: number): boolean => Math.abs(a - b) > by;

/** Trials the same body can reuse when only the ankle limit changes. Discarded after one lift. */
type Trials = {
  starts?: { knee: number; pelvis: number; r: Reading }[];
  free?: number[][];
  goals?: Reading[];
};
/** `was` is the figure as scanned, on which the file was made. */
type Job = { file: Exercise; was: Body; body: Body; limits: Limits; setup: Setup; trials: Trials };
type Fit = (job: Job) => Fitted;
const same = (e: Exercise): Fitted => ({ exercise: e, gave: [] });

/** How far lifter and load together lie behind the middle of the foot, in metres for the figure's size. */
const behind = (body: Body, e: Exercise, s: Still): number => ((s.support ?? 0) - centreOfMass(body, s.bones, carried(e, s.props))[2]) / body.grown.size;
type Placed = { knee: number; pelvis: number; /** Neither too far over nor so far back that the load no longer keeps the lifter on their feet. */ holds: boolean };

/** Depths of the squat at which it is solved. Between them the angles follow a smooth curve. */
const DEPTHS = [0, 0.18, 0.3, 0.45, 0.6, 0.75, 0.88, 1];
/**
 * Feet flat, bar over the middle of the foot, thighs as deep as the file has them. Bones that need more reach get it from
 * ankle and trunk together. An ankle bends as anyone's would until it runs out, and only then does the trunk take over:
 * solved at every depth, since an ankle is bent furthest before the bottom.
 */
const squat: Fit = ({ file, was, body, limits, setup, trials }) => {
  const e: Exercise = { ...file, feet: { ...file.feet, ...(setup.wedge ? { wedge: setup.wedge } : {}), width: setup.stance ?? file.feet.width, toeOut: setup.toeOut ?? file.feet.toeOut } };
  const limit = limits.ankle ?? USUAL_ANKLE, goals = trials.goals ??= DEPTHS.map((d) => look(was, file, d)), set = (knee: number, pelvis: number) => withPose(e, { knee, pelvis }), gave = new Set<Gave>();
  // The first solve at full depth is independent of the ankle limit, but changes with the feet.
  const loose = setup.wedge || setup.stance !== undefined || setup.toeOut !== undefined ? [] : trials.free ??= [];
  // On a slope a shin leans by the slope less than the ankle has room for, so the same lean costs the ankle less.
  const slope = setup.wedge ? look(body, { ...file, feet: { ...file.feet, width: e.feet.width, toeOut: e.feet.toeOut } }, 0).ankle - look(body, e, 0).ankle : 0;
  // Each solve ends by looking at the winning pose. The next one starts from that very pose.
  let last: { d: number; knee: number; pelvis: number; s: Still; r: Reading } | undefined;
  const see = (d: number, knee: number, pelvis: number) => {
    if (last && d === last.d && knee === last.knee && pelvis === last.pelvis) return last;
    const s = createStills(body, set(knee, pelvis), true)(d);
    return last = { d, knee, pelvis, s, r: readStill(body, s) };
  };
  const solve = (d: number, want: Partial<Reading>, from: number[]): number[] => {
    const keys = Object.keys(want) as Key[], found = meet(([knee, pelvis]) => { const { r } = see(d, knee, pelvis); return keys.map((k) => r[k] - want[k]!); }, from, [8, 8]);
    if (!found) throw new Error(`No squat found at ${Math.round(d * 100)}% depth`); return found;
  };
  /** One depth of a rep that goes `share` of the way down. */
  const place = (i: number, share: number): Placed => {
    const d = DEPTHS[i], g = goals[i], thigh = goals[0].thigh + (g.thigh - goals[0].thigh) * share, start = [read(file.pose.knee, d), read(file.pose.pelvis, d)];
    // Standing is standing, for anyone.
    if (!d) return { knee: start[0], pelvis: start[1], holds: true };
    // First let the ankle do it all, with the trunk leaning as it always did. That is the whole of the change to share out.
    const free = share === 1 && loose[i] ? loose[i] : solve(d, { thigh, lean: g.lean }, start);
    if (share === 1) loose[i] = free;
    const most = see(d, free[0], free[1]).r.ankle, own = g.ankle - slope, ankle = easeTo(own + SHARED * (most - own), limit);
    const [knee, pelvis] = solve(d, { thigh, ankle }, free), { s, r } = see(d, knee, pelvis);
    if (moved(ankle, own, 1)) gave.add('ankle'); if (moved(r.lean, g.lean, 1)) gave.add('lean');
    return { knee, pelvis, holds: r.lean <= LEAN_LIMIT && behind(body, e, s) <= TIPS };
  };
  /** The deepest share of the way down at which these depths hold. */
  const stop = (depths: number[], from: number): number => { let lo = 0.4, hi = from; for (let n = 0; n < 7; n += 1) { const m = (lo + hi) / 2; if (depths.every((i) => place(i, m).holds)) lo = m; else hi = m; } gave.clear(); gave.add('depth'); return lo; };
  // The bottom is nearly always the hardest place, so it is tried alone first. Every other depth has to hold as well.
  const every = DEPTHS.map((_, i) => i), bottom = every.length - 1, full = setup.anyway ? undefined : place(bottom, 1);
  let share = full && !full.holds ? stop([bottom], 1) : 1;
  let all = every.map((i) => i === bottom && full?.holds ? full : place(i, share));
  if (!setup.anyway && !all.every((p) => p.holds)) { share = stop(every, share); all = every.map((i) => place(i, share)); }
  // Eyes stay where they were: the neck gives back most of what the trunk leans further.
  const course = (f: (p: typeof all[number], d: number) => number): Channel => all.map((p, i): [number, number] => [DEPTHS[i], f(p, DEPTHS[i])]);
  return { exercise: withPose(e, { knee: course((p) => p.knee), pelvis: course((p) => p.pelvis), neck: course((p, d) => clamp(read(file.pose.neck, d) - 0.6 * (p.pelvis - read(file.pose.pelvis, d)), -52, 20)) }), gave: [...gave] };
};

/** Plates on the floor, arms straight, bar against the shins, and the shoulders as far ahead of the bar as the file has them. */
const deadlift: Fit = ({ file, was, body, limits, setup, trials }) => {
  const [g] = trials.goals ??= [look(was, file, 0)], bar = PLATE + (setup.blocks ?? 0), start = [read(file.pose.knee, 0), read(file.pose.pelvis, 0)], ends = [read(file.pose.knee, 1), read(file.pose.pelvis, 1)];
  // The first trials are the same for different ankle limits and block heights.
  const starts = trials.starts ??= [];
  const at0 = ([knee, pelvis]: number[]) => {
    const seen = starts.find((p) => p.knee === knee && p.pelvis === pelvis);
    if (seen) return seen.r;
    const r = look(body, withPose(file, { knee, pelvis }), 0);
    starts.push({ knee, pelvis, r });
    return r;
  };
  const gave: Gave[] = [];
  let found = meet((x) => { const r = at0(x); return [(r.bar - bar) * 200, r.over - g.over]; }, start, [8, 8]);
  // An ankle that cannot follow the shin leaves the hips higher and the shoulders further ahead.
  const limit = limits.ankle ?? USUAL_ANKLE;
  if (!found || at0(found).ankle > limit) {
    // A tiny error in foot and plate contact can move the knee several times as far. Refine both together.
    found = meet((x) => { const r = at0(x); return [(r.bar - bar) * 200, r.ankle - limit]; }, found ?? start, [8, 8], true);
    gave.push('ankle');
  }
  if (!found) throw new Error('No start found with the plates on the floor');
  if (moved(found[0], start[0], 2) || moved(found[1], start[1], 2)) gave.push('height');
  return { exercise: withHands(withPose(file, { knee: between(file.pose.knee, found[0], ends[0]), pelvis: between(file.pose.pelvis, found[1], ends[1]) }), { stands: setup.blocks ?? 0 }), gave };
};

/** A hinge goes as far as the hips fold, and stops before the plates reach the floor. A row is held with the knees bent, which leaves the hips room. */
const hinge: (d: 0 | 1) => Fit = (d) => ({ file, body, limits }) => {
  const own = read(file.pose.pelvis, d), r = look(body, file, d), gave: Gave[] = [], set = (pelvis: number) => withPose(file, { pelvis: d ? between(file.pose.pelvis, read(file.pose.pelvis, 0), pelvis) : pelvis });
  let pelvis = own;
  const stop = (key: Key, value: number, unit: number) => { const found = meet(([x]) => [(look(body, set(x), d)[key] - value) * unit], [pelvis], [8]); if (found && found[0] < pelvis) { pelvis = found[0]; gave.push('depth'); } };
  if (d && limits.hinge !== undefined && r.hip > limits.hinge) stop('hip', limits.hinge, 1);
  if ((pelvis === own ? r : look(body, set(pelvis), d)).bar < PLATE + OFF_FLOOR) stop('bar', PLATE + OFF_FLOOR, 200);
  return { exercise: pelvis === own ? file : set(pelvis), gave: [...new Set(gave)] };
};

/** Hands stand over the elbows from the front, so the bar rests on the bones of the forearm. With two ends the narrower grip wins, or the wrist bends at the other end. */
const grip: (...ends: (0 | 1)[]) => Fit = (...ends) => ({ file, was, body }) => {
  const own = (file.hands as { grip: number }).grip, found = ends.map((d) => { const want = look(was, file, d).splay; return meet(([x]) => [look(body, withHands(file, { grip: x }), d).splay - want], [own], [0.1])?.[0] ?? own; }), best = clamp(Math.min(...found), 0.8, 2.4);
  return moved(best, own, 0.02) ? { exercise: withHands(file, { grip: best }), gave: ['grip'] } : same(file);
};
/** Give the wrist and shoulder a little room at the places a grip is hardest to hold. */
const hold: Fit = ({ file, body }) => {
  if (file.hands.mode !== 'bar') return same(file);
  const own = file.hands.grip, pose = (grip: number, d: number) => measure(body, createStills(body, withHands(file, { grip }), true)(d).bones, 'L');
  const room = (a: ReturnType<typeof measure>) => 100.5 + 20 * Math.min(1, a.shoulder / 90) - a.rotation;
  let miss: ((grip: number) => number) | undefined;
  if (file.hands.from === 'back') {
    // Elbows lie furthest back at the start. Leave half a degree of outward turn at this shoulder height.
    const start = pose(own, 0);
    if (room(start) < 0) miss = (g) => room(pose(g, 0));
    else if (start.deviation > 9.5) miss = (g) => pose(g, 0).deviation - 9.5;
  } else {
    // A grip that stacks the forearm at the chest can bend the wrist inward past the face or outward at lockout.
    const high = (g: number) => { const a = pose(g, 1); return Math.max(a.deviation - SIDEWAYS.press - 9.5, (file.targets.shoulder?.range[0] ?? 0) + 0.5 - a.shoulder); };
    const middle = (g: number) => pose(g, 0.45).deviation - SIDEWAYS.press + 9.5;
    if (high(own) > 0) miss = high;
    else if (middle(own) < 0) miss = middle;
  }
  if (!miss) return same(file);
  const found = meet(([g]) => [miss(g)], [own], [0.08]);
  if (!found) return same(file);
  let exercise = withHands(file, { grip: clamp(found[0], 0.8, 2.4) });
  // A wider squat grip frees the shoulder but can bend the wrist. Bring the elbows forward when grip alone cannot do both.
  if (file.hands.from === 'back' && file.elbows) {
    const [[out, up, back], end] = file.elbows;
    const set = (z: number): Exercise => ({ ...exercise, elbows: [[out, up, z], end] });
    const off = (z: number) => {
      const a = measure(body, createStills(body, set(z), true)(0).bones, 'L');
      return Math.max(a.deviation - 9.5, -room(a));
    };
    if (off(back) > 0.01) {
      const fit = meet(([z]) => [off(z)], [back], [0.1]);
      if (fit) exercise = set(clamp(fit[0], back, 0));
    }
  }
  return { exercise, gave: ['grip'] };
};

/** With the forearms upright the place the bar meets the chest sets how far the upper arms lie from the ribs. */
const touch: Fit = ({ file, body }) => {
  if (file.hands.mode !== 'bar' || typeof file.hands.to !== 'object' || !file.targets.tuck) return same(file);
  const [own, out] = file.hands.to.chest, set = (y: number) => withHands(file, { to: { chest: [y, out] } });
  const miss = (y: number) => {
    const b = createStills(body, set(y), true)(1).bones, arm = rotate(inv(b.thorax.r), sub(b.ulnaL.p, b.humL.p));
    const tuck = Math.atan2(arm[0], -arm[1]) * DEG, fore = sub(b.handL.p, b.ulnaL.p);
    const lean = Math.atan2(Math.hypot(fore[0], fore[2]), fore[1]) * DEG;
    return [file.targets.tuck.range[0] + 0.5 - tuck, lean - (file.targets.lean?.range[1] ?? 90) + 0.5];
  };
  const [tuck, lean] = miss(own), goal = tuck > 0 ? 0 : 1;
  if (Math.max(tuck, lean) <= 0) return same(file);
  const found = meet(([y]) => [miss(y)[goal]], [own], [0.01]);
  return found ? { exercise: set(found[0]), gave: ['reach'] } : same(file);
};

/** As the bar leaves the knees the elbow can trail it further than the forearm allows. Bring it under the load sooner. */
const row: Fit = ({ file, body }) => {
  if (file.hands.mode !== 'bar' || !file.hands.trail) return same(file);
  const { trail } = file.hands, start = read(trail, 0), end = read(trail, 1);
  const set = (x: number, y: number) => withHands(file, { trail: between(trail, x, y) });
  const tilt = (s: Still) => { const v = sub(s.bones.handL.p, s.bones.ulnaL.p); return Math.atan2(v[2], Math.abs(v[1])) * DEG; };
  // Stack the forearm at the chest first. Moving either end can move the peak on the way up.
  const above = (y: number) => tilt(createStills(body, set(start, y), true)(1)) - 9.6;
  const y = above(end) > 0 ? clamp(meet(([v]) => [above(v)], [end], [0.01])?.[0] ?? end, 0, end) : end;
  const peak = (x: number) => {
    const still = createStills(body, set(x, y), true);
    return Math.max(...[1 / 6, 0.2, 1 / 4, 1 / 3].map((d) => tilt(still(d)))) - 9.6;
  };
  const x = peak(start) > 0 ? clamp(meet(([v]) => [peak(v)], [start], [0.01])?.[0] ?? start, 0, start) : start;
  return x === start && y === end ? same(file) : { exercise: set(x, y), gave: ['reach'] };
};

/** Move the hands with the weight. A hanging bar comes closest near standing, a dumbbell during the step or at the bottom. */
const clearThigh: Fit = ({ file, body }) => {
  const hands = file.hands;
  if (hands.mode !== 'bar' && hands.mode !== 'sides') return same(file);
  const still = createStills(body, file, true);
  const depths = hands.mode === 'sides' ? (file.feet.rear ? [0, 0.28, 1] : [0]) : file.id === 'deadlift' ? [1, 0.97] : [0, 0.03];
  const gap = Math.min(...depths.map((d) => { const s = still(d); return loadGap(body, s.bones, s.props).thigh; }));
  if (gap >= -0.002) return same(file);
  const space = clamp((hands.space ?? 0) + 0.002 - gap, 0, 0.08);
  return { exercise: { ...file, hands: { ...hands, space } }, gave: ['reach'] };
};

/** The head lies on the pad as deep as the file has it. */
const pillow: Fit = ({ file, was, body }) => {
  const own = read(file.pose.neck, 0), want = look(was, file, 0).rest * body.grown.size, found = meet(([x]) => [(look(body, withPose(file, { neck: x }), 0).rest - want) * 500], [own], [4]);
  return found && moved(found[0], own, 0.5) ? { exercise: withPose(file, { neck: found[0] }), gave: [] } : same(file);
};
/** The elbows bend until the chest is as close to the floor, or the chin as far over the bar, as the file has it. */
const reach: (gap: (r: Reading) => number) => Fit = (gap) => ({ file, was, body }) => {
  const own = read(file.pose.elbow, 1), from = read(file.pose.elbow, 0), want = gap(look(was, file, 1)), set = (x: number) => withPose(file, { elbow: [from, x] }), found = meet(([x]) => [(gap(look(body, set(x), 1)) - want) * 200], [own], [8]);
  return found && moved(found[0], own, 1) ? { exercise: set(clamp(found[0], 60, 148)), gave: ['reach'] } : same(file);
};
/** Dumbbells that start beside the thighs start further out if the thighs are in the way. */
const clear: Fit = ({ file, was, body }) => {
  if (file.hands.mode !== 'free') return same(file);
  const h = file.hands, gap = (b: Body, x: number): number => {
    const still = createStills(b, { ...file, hands: { ...h, elevation: between(h.elevation, x, read(h.elevation, 1)) } });
    // The inside end of a curling dumbbell swings closest just after it starts to turn.
    return Math.min(...[0, 0.1].map((d) => { const s = still(d); return loadGap(b, s.bones, s.props).thigh; }));
  };
  const own = read(h.elevation, 0), want = Math.min(0, gap(was, own)); let x = own; while (x < own + 14 && gap(body, x) < want) x += 0.5;
  return x === own ? same(file) : { exercise: { ...file, hands: { ...h, elevation: between(h.elevation, x, read(h.elevation, 1)) } }, gave: ['reach'] };
};

/** Depths of the lunge at which it is solved: the stepping foot in the air, then on the floor. Before the first the lifter is still standing up. */
const STEPPING = [0.37, 0.48, 0.53], LANDED = [0.58, 0.75, 1];
/** How much of what the ankle lacks the trunk makes up, by depth. It dies out once the rear foot carries weight. */
const LEANS: Channel = [[0.25, 1], [0.48, 1], [0.75, 0]];
// At toe lift the back foot can no longer help with sideways balance. Find that point on this leg's swing.
function sideShift(body: Body, file: Exercise): number {
  const rear = file.feet.rear!, height = rear.lift * body.grown.thigh;
  if (!rear.shift || height <= 0.02) return 1;
  const back = read(rear.back, 1) * Math.asin(0.02 / height) / Math.PI;
  let lo = 0, hi = STEPPING[0];
  for (let i = 0; i < 10; i += 1) { const d = (lo + hi) / 2; if (read(rear.back, d) < back) lo = d; else hi = d; }
  const s = createStills(body, file, true)(lo), mass = centreOfMass(body, s.bones, carried(file, s.props));
  const aside = (s.bones.toeL.p[0] - mass[0]) / body.grown.size;
  // The feet stay put while the hips move, so leave a few millimetres for the weight of the legs.
  return 1 + Math.max(0, aside - 0.056) / Math.max(0.01, read(rear.shift, lo));
}
/** A leg closer to straight than this snaps when it bends again. */
const REACHES = 0.985;
/**
 * The rear leg reaches as far, for its length, as the file has it, until its knee is as close to the floor. If the front
 * ankle cannot follow, the step grows by as much as the knee has to stay behind, and the body stands further back between
 * the feet. While the rear foot is
 * still in the air the trunk leans as well, and the body falls back toward the landing as tracked athletes already do.
 */
const lunge: Fit = ({ file, was, body, limits }) => {
  const rear = file.feet.rear!, limit = limits.ankle ?? USUAL_ANKLE, { size } = body.grown, leg = body.leg.L, gave = new Set<Gave>();
  const over = sideShift(body, file);
  type At = { d: number; knee: number; pelvis: number; weight: number };
  const own = (d: number): At => ({ d, knee: read(file.pose.knee, d), pelvis: read(file.pose.pelvis, d), weight: read(rear.weight, d) });
  const early = points(file.pose.knee).map(([d]) => d).filter((d) => d < STEPPING[0]).map(own);
  const goals = new Map([...STEPPING, ...LANDED].map((d) => [d, look(was, file, d)]));
  let lift = rear.lift;
  const make = (all: At[], step: number, height = lift): Exercise => {
    const course = (key: 'knee' | 'pelvis' | 'weight'): Channel => all.map((p): [number, number] => [p.d, p[key]]);
    return { ...withPose(file, { knee: course('knee'), pelvis: course('pelvis') }), feet: { ...file.feet, rear: { ...rear, lift: height, back: points(rear.back).map(([d, v]): [number, number] => [d, v * step]), weight: course('weight'), ...(rear.shift === undefined ? {} : { shift: points(rear.shift).map(([d, v]): [number, number] => [d, v * over]) }) } } };
  };
  /** One depth, bent until the rear leg reaches as it should, and then held to the ankle's limit. */
  const place = (d: number, step: number, most: (wish: number) => number): At & { ankle: number } => {
    const g = goals.get(d)!, from = own(d);
    let last: { knee: number; r: Reading } | undefined;
    const see = (p: At) => {
      if (p.pelvis !== from.pelvis || p.weight !== from.weight) return look(body, make([p], step), d);
      if (!last || last.knee !== p.knee) last = { knee: p.knee, r: look(body, make([p], step), d) };
      return last.r;
    };
    // In the air a longer step may straighten the leg further before the hips have to drop for it.
    const far = Math.min(REACHES, STEPPING.includes(d) ? Math.max(g.rearReach, see(from).rearReach) : g.rearReach), reached = (r: Reading) => d === 1 ? (r.rearKnee - g.rearKnee * size) * 200 : (r.rearReach - far) * 200;
    const free = meet(([knee]) => [reached(see({ ...from, knee }))], [from.knee], [6]); if (!free) throw new Error(`No lunge found at ${Math.round(d * 100)}% depth`);
    const first = { ...from, knee: free[0] }, wish = see(first).ankle, ankle = most(wish); if (wish - ankle < 0.05) return { ...first, ankle: wish };
    const air = read(LEANS, d), back = (knee: number, x: number): At => ({ d, knee, pelvis: first.pelvis + air * x, weight: first.weight + x / 100 }), held = meet(([knee, x]) => { const r = see(back(knee, x)); return [reached(r), r.ankle - ankle]; }, [first.knee, 0], [6, 8]);
    if (!held) throw new Error(`No lunge found at ${Math.round(d * 100)}% depth for this ankle`);
    gave.add('ankle'); if (air * held[1] > 1) gave.add('lean'); return { ...back(held[0], held[1]), ankle };
  };
  const landed = LANDED.map((d) => place(d, 1, (x) => x)), wish = Math.max(...landed.map((p) => p.ankle)), short = Math.sin(wish / DEG) - Math.sin(easeTo(wish, limit) / DEG), full = Math.max(...points(rear.back).map(([, v]) => v));
  const step = 1 + leg.shank * Math.max(0, short) / ((leg.thigh + leg.shank) * full); if (moved(step, 1, 0.01)) gave.add('step');
  // A high swing can leave the rear foot too close even with the front leg straight. Lower the arc just enough
  // to keep two thirds of the front knee bend. Both feet still land in the same places and the rear reach still holds.
  for (const d of STEPPING) {
    const from = own(d), probe = { ...from, knee: from.knee * 2 / 3 }, goal = goals.get(d)!.rearReach;
    const miss = (height: number) => (look(body, make([probe], step, height), d).rearReach - goal) * 200;
    if (miss(lift) < 0 && lift > 0.01) {
      const found = meet(([x]) => [miss(x)], [lift], [0.02]);
      if (found) { lift = clamp(found[0], 0.01, lift); gave.add('step'); }
    }
  }
  const fit = (d: number) => place(d, step, (x) => easeTo(x, limit));
  return { exercise: make([...early, ...STEPPING.map(fit), ...(step === 1 && lift === rear.lift ? landed : LANDED.map(fit))], step), gave: [...gave] };
};

const then = (...fits: Fit[]): Fit => (job) => fits.reduce<Fitted>((done, fit) => { const next = fit({ ...job, file: done.exercise }); return { exercise: next.exercise, gave: [...new Set([...done.gave, ...next.gave])] }; }, same(job.file));
/** How each lift is fitted, and which of its file's target ranges belong to the figure alone, because they follow from the bones. */
const FITS: Record<string, { fit: Fit; own: string[] }> = {
  'back-squat': { fit: then(hold, squat), own: ['hip', 'knee', 'trunk', 'ankle'] },
  deadlift: { fit: then(deadlift, clearThigh), own: [] },
  'romanian-deadlift': { fit: then(hinge(1), clearThigh), own: ['hip', 'trunk', 'ankle'] },
  'reverse-lunge': { fit: then(lunge, clearThigh), own: ['hip', 'knee', 'ankle'] },
  'bench-press': { fit: then(pillow, grip(0, 1), touch), own: ['elbow'] },
  'bent-over-row': { fit: then(hinge(0), row), own: ['hip', 'elbow', 'trunk'] },
  'overhead-press': { fit: then(grip(0), hold), own: [] },
  'push-up': { fit: then(grip(1), reach((r) => r.chest)), own: ['elbow'] },
  'pull-up': { fit: then(grip(1), reach((r) => r.chin - r.bar)), own: ['elbow'] },
  'biceps-curl': { fit: clear, own: [] }, 'lateral-raise': { fit: clear, own: [] }, 'calf-raise': { fit: clearThigh, own: [] },
};

/** Keep the end poses and both bends for guidance as we check the whole rep, including the spaces between solved depths. */
export type Checked = { fitted: Fitted; top: Reading; low: Reading; maxAnkle: number; bends: { ankle: number[]; hip: number[] } };
function check(body: Body, fitted: Fitted, limits: Limits, setup: Setup): Checked | string {
  const e = fitted.exercise, still = createStills(body, e, true), limit = limits.ankle ?? USUAL_ANKLE;
  const bends: Checked['bends'] = { ankle: [], hip: [] };
  let top!: Reading, low!: Reading, maxAnkle = -Infinity;
  for (let i = 0; i <= 12; i += 1) {
    const s = still(i / 12), r = readStill(body, s), where = `${e.id} at ${Math.round(i / 0.12)}%`;
    if (!Object.values(r).every(Number.isFinite)) return `${where}: no pose`;
    if (e.root.mode === 'stand' && r.ankle > limit + 0.6) return `${where}: the ankle bends ${r.ankle.toFixed(1)} of ${limit} degrees`;
    if (e.id === 'back-squat' && !setup.anyway && (r.lean > LEAN_LIMIT + 0.5 || behind(body, e, s) > TIPS + 0.001)) return `${where}: out of balance`;
    bends.ankle.push(r.ankle); bends.hip.push(r.hip);
    maxAnkle = Math.max(maxAnkle, r.ankle);
    if (!i) top = r;
    if (i === 12) low = r;
  }
  if (e.hands.mode === 'bar' && e.hands.stands !== undefined && Math.abs(top.bar - PLATE - e.hands.stands) > 0.005) return `${e.id}: the plates are off the floor`;
  return { fitted, top, low, maxAnkle, bends };
}

/** Solve once for the figure and the guidance about it. A string says why that fit cannot be used. */
function checkedFit(file: Exercise, was: Body, body: Body, limits: Limits, setup: Setup, trials: Trials = {}): Checked | string {
  try {
    const known = FITS[file.id];
    if (!known) return check(body, same(file), limits, setup);
    const made = known.fit({ file, was, body, limits, setup, trials });
    const targets = Object.fromEntries(Object.entries(file.targets).filter(([name]) => !known.own.includes(name)));
    return check(body, { exercise: { ...made.exercise, targets }, gave: made.gave }, limits, setup);
  } catch (e) { return e instanceof Error ? e.message : String(e); }
}

/** A lean, a depth and a suggestion often ask the same question. Keep the answers only for this one guide. */
export function fitsFor(file: Exercise, was: Body) {
  const trials = new Map<Body, Trials>(), plain = {};
  const cases: { body: Body; ankle: number; hinge?: number; setup: Setup; result: Checked | string }[] = [];
  return (body: Body, limits: Limits, setup: Setup = plain): Checked | string => {
    const ankle = limits.ankle ?? USUAL_ANKLE;
    for (const c of cases) {
      if (c.body !== body || c.hinge !== limits.hinge || c.setup !== setup) continue;
      if (c.ankle === ankle) return c.result;
      // An unconstrained pull stays the same if the whole checked rep fits under the new limit.
      if (file.id === 'deadlift' && typeof c.result !== 'string' && !c.result.fitted.gave.includes('ankle') && c.result.maxAnkle <= ankle) return c.result;
    }
    if (!trials.has(body)) trials.set(body, {});
    const result = checkedFit(file, was, body, limits, setup, trials.get(body));
    cases.push({ body, ankle, hinge: limits.hinge, setup, result });
    return result;
  };
}

/** Fits a lift and looks at the result before giving it away. It never throws and never hands over a pose that breaks a limit. */
export function fitExercise(file: Exercise, was: Body, body: Body, limits: Limits = {}, setup: Setup = {}): Fitted {
  if (!FITS[file.id]) return same(file);
  const fit = checkedFit(file, was, body, limits, setup);
  return typeof fit === 'string' ? { ...same(file), failed: fit } : fit.fitted;
}
