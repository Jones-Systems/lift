// Poses for the 3D body, worked out from plain numbers. Nothing here draws: a pose is one flat row of joint turns and
// places from the shared engine (`shared/figure3d`), which the renderer reads and the review measures.
//
// A rep's depth, pace and bar path come from its own numbers. The engine keeps the feet planted and balances the body
// under the bar; a bar that moves ahead of the middle of the foot is solved as a chest that tips forward with it.
import anatomy from '../../../../../assets/figure/anatomy.json';
import { createBody, type AnatomyHeader, type Body } from '../../../shared/figure3d/body';
import type { Exercise } from '../../../shared/figure3d/exercise';
import { add, IDENTITY, inv, mul, rotate, slerp, sub } from '../../../shared/figure3d/math';
import squatFile from '../../../shared/figure3d/exercises/back-squat.json';
import { createClip, travel, type Pose } from '../../../shared/figure3d/motion';
import { STANCE } from './look.tokens';
import { barBend, blendRows, BODY_KG, EXTRA, STRIDE } from '../../../shared/figure3d/track';

const SQUAT = squatFile as unknown as Exercise;
let made: Body | null = null;
export const theBody = (): Body => (made ??= createBody(anatomy as unknown as AnatomyHeader));
export const ROW = () => theBody().names.length * STRIDE + EXTRA;

export type Row = Float32Array;
/** The points of the body a side view can show, in metres: forward of the middle of the foot, and up from the floor. */
export type SidePoint = readonly [number, number];
export type SidePose = Readonly<{ row: Row; bar: SidePoint; hip: SidePoint; knee: SidePoint; ankle: SidePoint; shoulder: SidePoint; toe: SidePoint; heel: SidePoint; depth: number }>;

function pack(p: Pose, bar = true): Row {
  const body = theBody(), names = body.names, row = new Float32Array(names.length * STRIDE + EXTRA);
  names.forEach((name, n) => { row.set(p.bones[name].r, n * STRIDE); row.set(p.bones[name].p, n * STRIDE + 4); });
  const x = names.length * STRIDE;
  if (bar && p.props.bar) { row.set(p.props.bar, x); row[x + 23] = barBend(SQUAT.load.share * BODY_KG, 0.17); }
  return row;
}
function side(p: Pose, bar = true): SidePose {
  const mid = p.midfoot[2], at = (name: string): SidePoint => [p.bones[name].p[2] - mid, p.bones[name].p[1]];
  const foot = at('footR');
  return {
    row: pack(p, bar), depth: p.depth, bar: p.props.bar ? [p.props.bar[2] - mid, p.props.bar[1]] : [0, 0],
    hip: at('femR'), knee: at('tibR'), ankle: foot, shoulder: at('humR'), toe: at('toeR'), heel: [foot[0] - 0.05, 0],
  };
}

export type RepNumbers = Readonly<{ seconds: Readonly<{ down: number; pause: number; up: number }>; /** Knee bend at the bottom, in degrees. */ knee: number; /** Metres the bar gets ahead of the middle of the foot, half way up. */ ahead: number }>;

/** Where a heavy bar slows on the way up, and by how much. */
const STICK: [number, number] = [0.45, 0.25];
/** The moment between `from` and `to` when a depth that only grows reaches `goal`. No pose has to be solved to find it. */
function when(depth: (at: number) => number, goal: number, from: number, to: number): number {
  let lo = from, hi = to; for (let i = 0; i < 22; i += 1) { const m = (lo + hi) / 2; if (depth(m) < goal) lo = m; else hi = m; } return (lo + hi) / 2;
}
/** How many degrees the back tips for every metre the bar gets ahead. */
const TIP = 190;
/** One rep as a function of time, 0 to 1. */
export function repPoses(rep: RepNumbers): (t: number) => SidePose {
  const body = theBody(), { down, pause, up } = rep.seconds, [tilt0, tilt1] = SQUAT.pose.pelvis as [number, number];
  const exercise: Exercise = { ...SQUAT, tempo: { first: 'lower', start: 0, out: down, end: pause, back: up, stick: STICK }, pose: { ...SQUAT.pose, knee: [6, rep.knee] } };
  const lower = createClip(body, exercise), turn = (down + pause) / (down + pause + up);
  const levels = [0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88, 1], push = (d: number) => Math.sin(Math.PI * d) ** 2;
  // The way up again, with the chest tipped where the bar gets ahead, and the hips placed so that the bar is where the rep says.
  const leaning: Exercise = { ...exercise, pose: { ...exercise.pose, pelvis: levels.map((d): [number, number] => [d, tilt0 + (tilt1 - tilt0) * d + TIP * rep.ahead * push(d)]) } };
  const probe = createClip(body, { ...leaning, tempo: { first: 'lower', start: 0, out: 1, end: 0, back: 1 } });
  const places = levels.map((d): [number, number] => {
    const p = probe.pose(when((m) => travel(m * 2, false), d, 0, 0.5)); return [d, p.bones.pelvis.p[2] - (p.midfoot[2] - 0.045) + rep.ahead * push(d)];
  });
  let lift = createClip(body, { ...leaning, root: { mode: 'stand', over: places } });
  // Gripping the bar can pull it in by a few millimetres. One look at where it came out puts that right.
  const within = down + pause, total = within + up;
  const fixed = places.map(([d, z]): [number, number] => {
    const p = lift.pose(Math.min(when((m) => travel((m * total - within) / up, true, STICK), 1 - d, turn, 1), (total - 0.0001) / total)); return [d, z + rep.ahead * push(d) - ((p.props.bar?.[2] ?? 0) - p.midfoot[2])];
  });
  lift = createClip(body, { ...leaning, root: { mode: 'stand', over: fixed } });
  return (t) => { const at = Math.min(0.99999, Math.max(0, t)); return side((at < turn ? lower : lift).pose(at)); };
}

const STAND: Exercise = {
  id: 'stand', version: 2, name: 'Standing', group: 'Stand', root: { mode: 'stand', over: 'balance' }, hands: { mode: 'sides' }, load: { kind: 'none', share: 0 },
  tempo: { first: 'lower', start: 1, out: 1, end: 1, back: 1 }, feet: STANCE,
  pose: { knee: 5, pelvis: 6, lumbar: 2, neck: -6, chin: 8, retract: 6, elbow: 14, wrist: 6 },
  muscles: { primary: [], secondary: [], stabilizer: [] }, cues: [], targets: {}, sources: [],
};
/** The engine closes every hand round a bar. At ease a hand is open, a little more curled towards the small finger. */
const CURL = [0.26, 0.16, 0.2, 0.25, 0.3];
/** The engine holds hanging arms well clear of the hips. At ease they hang this many degrees closer. */
const CLOSER = 5;
function atEase(p: Pose): Pose {
  const { rest } = theBody(), bones = { ...p.bones };
  for (const S of ['L', 'R']) {
    const angle = (CLOSER * Math.PI) / 360 * (S === 'L' ? -1 : 1), turn: [number, number, number, number] = [0, 0, Math.sin(angle), Math.cos(angle)], shoulder = p.bones[`hum${S}`].p;
    for (const name of Object.keys(p.bones)) if (name.endsWith(S) && /^(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)/.test(name)) bones[name] = { r: mul(turn, p.bones[name].r), p: add(shoulder, rotate(turn, sub(p.bones[name].p, shoulder))) };
  }
  for (const S of ['L', 'R']) for (const [finger, chain] of [['thA', 'thB', 'thC'], ['i1', 'i2', 'i3'], ['m1', 'm2', 'm3'], ['r1', 'r2', 'r3'], ['l1', 'l2', 'l3']].entries()) {
    let from = `hand${S}`;
    for (const part of chain) {
      const key = part + S, was = p.bones[from], now = bones[from];
      bones[key] = { r: mul(now.r, slerp(IDENTITY, mul(inv(was.r), p.bones[key].r), CURL[finger])), p: add(now.p, rotate(now.r, sub(rest[key], rest[from]))) }; from = key;
    }
  }
  return { ...p, bones };
}
let standing: SidePose | null = null, ready: SidePose | null = null;
/** Standing at ease, arms at the sides, no bar. */
export const standPose = (): SidePose => (standing ??= side(atEase(createClip(theBody(), STAND).pose(0)), false));
/** Standing with the bar on the back, about to start. */
export const readyPose = (): SidePose => (ready ??= side(createClip(theBody(), SQUAT).pose(0)));

/** Part way between two poses. Every joint turns, so a limb never shrinks on the way. */
export function mixRows(a: Row, b: Row, w: number, out: Row = new Float32Array(a.length)): Row {
  blendRows(a, 0, b, 0, Math.min(1, Math.max(0, w)), theBody().names.length, a.length, out); return out;
}

/**
 * Part way from one pose to a quite different one. Every bone hangs from the one above it, so knees and elbows stay whole
 * on the way, and the feet travel straight to where they will stand.
 */
export function moveRows(a: Row, b: Row, w: number, out: Row = new Float32Array(a.length)): Row {
  mixRows(a, b, w, out);
  const { names, parent } = theBody(), k = Math.min(1, Math.max(0, w)), turn = (r: Row, o: number): [number, number, number, number] => [r[o], r[o + 1], r[o + 2], r[o + 3]];
  const from = (r: Row, o: number, up: number) => rotate(inv(turn(r, up)), [r[o] - r[up + 4], r[o + 1] - r[up + 5], r[o + 2] - r[up + 6]]);
  const hang = (at: number, up: number) => { const p = from(a, at, up), q = from(b, at, up), v = rotate(turn(out, up), [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k]); for (let i = 0; i < 3; i += 1) out[at + i] = out[up + 4 + i] + v[i]; };
  for (let n = 0; n < names.length; n += 1) if (parent[n] >= 0) hang(n * STRIDE + 4, parent[n] * STRIDE);
  const bar = names.length * STRIDE, chest = names.indexOf('thorax') * STRIDE; if (out[bar + 1]) hang(bar, chest);
  const feet = ['footL', 'footR'].map((name) => names.indexOf(name) * STRIDE + 4), slip = [0, 1, 2].map((i) => feet.reduce((sum, o) => sum + a[o + i] + (b[o + i] - a[o + i]) * k - out[o + i], 0) / 2);
  for (let n = 0; n < names.length; n += 1) for (let i = 0; i < 3; i += 1) out[n * STRIDE + 4 + i] += slip[i];
  if (out[bar + 1]) for (let i = 0; i < 3; i += 1) out[bar + i] += slip[i];
  return out;
}
