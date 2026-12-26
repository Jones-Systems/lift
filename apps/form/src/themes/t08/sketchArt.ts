// The journal's person, drawn from the app's body points: loose shapes inked round the edge, a wash of paint that never
// quite stays inside the lines, and a soft pencil line underneath. Pure geometry in, path strings out.
import { celebrateTargetFor, standingClip } from '../../features/shared/figure/exercises';
import { mixPoses } from '../../features/shared/figure/clip';
import { FIGURE_BOX, P, pointsAt, pointsOf, type PointName } from '../core/figure';
import { EXERCISES, type ExerciseId, type HeldLoad } from '../core/library';
import { jitter, smooth, type Point } from './paths';
import { time } from './tokens';

export type SketchLayer = { d: string; paint: 'ink' | 'paper' | 'skin' | 'shirt' | 'trousers' | 'shoe' | 'hair' | 'band' | 'steel' | 'blush' | 'line' | 'pencil' | 'shade' | 'hatch' | 'gleam' | 'light'; };
export type SketchFrame = SketchLayer[];
export const GROUND = FIGURE_BOX.ground;

const add = (a: Point, b: Point, k = 1): Point => [a[0] + b[0] * k, a[1] + b[1] * k];
const mix = (a: Point, b: Point, k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const unit = (a: Point, b: Point): Point => { const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / long, (b[1] - a[1]) / long]; };

/** A limb: a rounded, tapering sausage from `a` to `b`, fuller at `bulge` along the way. Always wound the same way, so limbs join into one shape. */
function limb(a: Point, b: Point, ra: number, rb: number, seed: number, bulge = 0, rough = 0.5): string {
  const u = unit(a, b);
  const side: Point = [-u[1], u[0]];
  let i = 0;
  const j = () => jitter(seed, (i += 1)) * rough;
  const at = (k: number, out: number, along = 0): Point => {
    const p = mix(a, b, k);
    return [p[0] + side[0] * out + u[0] * along + j(), p[1] + side[1] * out + u[1] * along + j()];
  };
  const mid = (ra + rb) / 2 + bulge;
  return smooth([
    at(0, ra), at(0.38, mid), at(0.76, rb + (mid - rb) * 0.3), at(1, rb), at(1, rb * 0.7, rb * 0.72), at(1, 0, rb), at(1, -rb * 0.7, rb * 0.72),
    at(1, -rb), at(0.76, -rb - (mid - rb) * 0.3), at(0.38, -mid), at(0, -ra), at(0, -ra * 0.7, -ra * 0.72), at(0, 0, -ra), at(0, ra * 0.7, -ra * 0.72),
  ], true);
}
const disc = (p: Point, r: number, seed: number, rough = 0.4) => smooth(Array.from({ length: 8 }, (_, i) => {
  const angle = -(i / 8) * Math.PI * 2;
  return [p[0] + Math.cos(angle) * r + jitter(seed, i) * rough, p[1] + Math.sin(angle) * r + jitter(seed, i + 9) * rough] as const;
}), true);
/** A shape written in its own frame: x along `u`, y along `v`. */
const placed = (o: Point, u: Point, v: Point, points: readonly Point[], seed: number, rough = 0.4, closed = true) =>
  smooth(points.map(([x, y], i) => [o[0] + u[0] * x + v[0] * y + jitter(seed, i) * rough, o[1] + u[1] * x + v[1] * y + jitter(seed, i + 20) * rough] as const), closed);

/** Draws one held pose. `line` is the ink's width in figure units; `boil` picks one of three tracings of the same pose. */
export function drawPose(points: readonly number[], held: HeldLoad, line: number, boil: number): SketchFrame {
  const at = (name: PointName): Point => [points[P[name] * 2], points[P[name] * 2 + 1]];
  const out: SketchFrame = [];
  const s = boil * 100 + 7;
  /** Ink behind, colour in front and a little off: the uncovered rim is the drawn line, thick and thin like a pen. */
  const part = (draw: (grow: number, seed: number) => string, paint: SketchLayer['paint']) => {
    out.push({ d: draw(line, s), paint: 'ink' }, { d: draw(0, s + 3), paint: 'paper' }, { d: draw(0.3, s + 5), paint });
  };
  /** The tee hangs over the trousers; an arm reaching up goes behind the head, so the face is never hidden. */
  const raised = at('handN')[1] < at('head')[1] - 8;

  const [hip, shoulder, neck, headAt] = [at('hip'), at('shoulder'), at('neck'), at('head')];
  const up = unit(neck, headAt);
  const face: Point = [-up[1], up[0]];
  const spine = unit(hip, shoulder);
  const front: Point = [-spine[1], spine[0]];

  const shoe = (ankle: Point, toe: Point, heel: Point, seed: number) => {
    const u = unit(heel, toe);
    let v: Point = [-u[1], u[0]];
    // `v` points from the ankle to the sole whichever way the foot faces.
    if ((heel[0] - ankle[0]) * v[0] + (heel[1] - ankle[1]) * v[1] < 0) v = [-v[0], -v[1]];
    const sneaker = (grow: number): Point[] => [[-3.4 - grow, 2], [-2.6 - grow, -6 - grow], [3.6, -10.5 - grow], [9.4 + grow * 0.6, -9.5 - grow], [16, -4.6 - grow], [24.5, -3.4 - grow], [29 + grow, -0.4], [28.4 + grow, 3 + grow], [12, 3.4 + grow], [-1, 3.2 + grow]];
    out.push({ d: placed(heel, u, v, sneaker(line), s + seed), paint: 'ink' }, { d: placed(heel, u, v, sneaker(0), s + seed + 2), paint: 'paper' }, { d: placed(heel, u, v, sneaker(-0.5), s + seed + 2), paint: 'shoe' });
    out.push({ d: placed(heel, u, v, [[-1.6, 0.4], [10, 0.6], [27, 0.8]], s + seed + 4, 0.3, false), paint: 'line' });
  };
  const leg = (side: 'N' | 'F', seed: number) => {
    const knee = at(`knee${side}`);
    const ankle = at(`ankle${side}`);
    const hem = mix(knee, ankle, 0.72);
    part((g, k) => limb(mix(knee, ankle, 0.5), ankle, 6 + g, 4.6 + g, k + seed), 'skin');
    shoe(ankle, at(`toe${side}`), at(`heel${side}`), seed + 40);
    part((g, k) => limb(hip, knee, 11.6 + g, 8.6 + g, k + seed, 0.8) + limb(knee, hem, 8.4 + g, 7 + g, k + seed + 5, 1.1), 'trousers');
    // A few quick strokes of shading on the back of the thigh.
    const u = unit(hip, knee);
    const n: Point = [-u[1], u[0]];
    out.push({ d: [0.34, 0.46, 0.58, 0.7].map((k, i) => { const p = add(mix(hip, knee, k), n, 7.6 + jitter(s + seed, i)); const q = add(add(p, n, -7 + i), u, 5); return `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${q[0].toFixed(1)} ${q[1].toFixed(1)}`; }).join(''), paint: 'hatch' });
    return { knee, hem };
  };
  /** A goblet load is hugged to the chest: both hands meet there and the elbows hang below. */
  const hug = held === 'goblet' ? add(add(shoulder, spine, -13), front, 24) : null;
  const joints = (side: 'N' | 'F'): { elbow: Point; wrist: Point; hand: Point } => {
    if (!hug) return { elbow: at(`elbow${side}`), wrist: at(`wrist${side}`), hand: at(`hand${side}`) };
    const hand = add(hug, spine, side === 'N' ? -2 : 3);
    const [upper, lower] = [34, 38];
    const reach = Math.min(upper + lower - 1, Math.hypot(hand[0] - shoulder[0], hand[1] - shoulder[1]));
    const u = unit(shoulder, hand);
    const along = (upper * upper - lower * lower + reach * reach) / (2 * reach);
    const elbow = add(add(shoulder, u, along), [-u[1], u[0]], Math.sqrt(Math.max(0, upper * upper - along * along)));
    return { elbow, wrist: mix(elbow, hand, 0.8), hand };
  };
  const arm = (side: 'N' | 'F', seed: number) => {
    const { elbow, wrist, hand } = joints(side);
    part((g, k) => limb(shoulder, elbow, 6.4 + g, 5.2 + g, k + seed) + limb(elbow, wrist, 5.2 + g, 3.9 + g, k + seed + 5, 0.5) + disc(hand, 5.4 + g, k + seed + 9), 'skin');
    part((g, k) => limb(shoulder, mix(shoulder, elbow, 0.56), 8.6 + g, 8.2 + g, k + seed + 11), 'shirt');
  };
  const bell = (centre: Point, axis: Point, seed: number) => {
    const across: Point = [-axis[1], axis[0]];
    const bar: Point[] = [[-14, -1.8], [14, -1.8], [14, 1.8], [-14, 1.8]];
    const plate = (x: number, w: number, h: number): Point[] => [[x - w, -h], [x, -h - 0.8], [x + w, -h], [x + w + 0.4, 0], [x + w, h], [x, h + 0.8], [x - w, h], [x - w - 0.4, 0]];
    out.push({ d: placed(centre, axis, across, bar, s + seed, 0.2), paint: 'ink' });
    [-13, 13].forEach((x, i) => {
      out.push({ d: placed(centre, axis, across, plate(x, 3.6 + line, 7.6 + line), s + seed + i, 0.4), paint: 'ink' });
      out.push({ d: placed(centre, axis, across, plate(x, 3.4, 7.4), s + seed + i + 2, 0.4), paint: 'steel' });
      out.push({ d: placed(centre, axis, across, [[x - 1.2, -4.6], [x - 1, 0], [x - 1.3, 2.6]], s + seed + i + 4, 0.3, false), paint: 'gleam' });
    });
  };
  const hold = (side: 'N' | 'F', seed: number) => {
    const down = unit(at(`wrist${side}`), at(`hand${side}`));
    bell(at(`hand${side}`), [-down[1], down[0]], seed);
  };

  if (held === 'pair') hold('F', 200);
  arm('F', 20);
  leg('F', 40);
  const near = leg('N', 80);
  // Neck, then the shirt over it: a loose tee, square at the hem.
  part((g, k) => limb(add(neck, up, -4), add(neck, up, 6), 5.4 + g, 5 + g, k + 60), 'skin');
  const hem = add(hip, spine, 5);
  const chest = add(shoulder, spine, -3);
  part((g, k) => placed(hem, front, spine, [
    [-13.6 - g, -5 - g], [-12.8 - g, 8], [-13.2 - g, 28], [-11 - g, 45], [-6, 52 + g], [4, 52.6 + g], [10.6 + g, 46], [14 + g, 34], [12.2 + g, 15], [13.6 + g, -4 - g], [6, -6 - g], [-5, -6.6 - g],
  ], k + 64, 0.6), 'shirt');
  out.push({ d: placed(hem, front, spine, [[-13, -4], [-12, 14], [-12, 34], [-7, 46], [-6.4, 28], [-8, 10], [-5, -5]], s + 65, 0.8), paint: 'shade' });
  out.push({ d: placed(hem, front, spine, [[4, 6], [9, 14], [9.6, 30], [6.6, 38], [4.4, 24]], s + 67, 0.8), paint: 'light' });
  out.push({ d: placed(chest, front, spine, [[2, -22], [6, -29], [6, -37]], s + 66, 0.5, false), paint: 'line' });
  if (raised) { if (held === 'pair' || held === 'single') hold('N', 204); arm('N', 110); }

  // Head: a soft egg with a nose, an ear, a dot for an eye and hair that will not lie flat.
  const h = (list: readonly Point[], seed: number, rough = 0.35, closed = true) => placed(headAt, face, up, list, s + seed, rough, closed);
  const egg = (g: number): Point[] => [[-13.6 - g, 1], [-11.4 - g, 9.4 + g * 0.6], [-3, 15 + g], [6.4, 13.4 + g], [12.4 + g, 6.4], [13.2 + g, 1.8], [15.7 + g, -1.2], [15.5 + g, -3.4 - g * 0.3], [12.8 + g, -5.2], [11.4 + g, -10 - g * 0.4], [5, -13.6 - g], [-5, -12 - g], [-11.4 - g, -6.6]];
  out.push({ d: h(egg(line), 90), paint: 'ink' }, { d: h(egg(0), 93), paint: 'paper' }, { d: h(egg(-0.4), 93), paint: 'skin' });
  out.push({ d: disc(add(add(headAt, face, 4), up, -4.4), 2.9, s + 95, 0.4), paint: 'blush' });
  out.push({ d: h([[-13, -7], [-17.4, -6], [-17.8, 0], [-15.4, 2.2], [-18.2, 6.4], [-17, 11.6], [-13, 12.4], [-13.2, 17.4], [-7.6, 19.8], [-4.2, 17.6], [0.6, 21.8], [6, 21.6], [7.6, 18], [13.4, 19], [16.6, 14.4], [13.4, 9.4], [5, 9.8], [-1, 6.4], [-3.4, 1], [-5.4, -4.6], [-8.6, -9]], 97, 0.35), paint: 'hair' });
  out.push({ d: h([[-11.6, 9.6], [-7, 14.2], [0, 15.8]], 102, 0.4, false) + h([[-13, 1.6], [-11.4, -4.6]], 103, 0.4, false), paint: 'gleam' });
  out.push({ d: h([[-14.4, 5.6], [-6, 8.4], [4, 10.6], [13.4, 10.2]], 98, 0.3, false), paint: 'band' });
  out.push({ d: h([[-3.2, -1.2], [-0.4, 0.6], [0.6, -2.4], [-1.2, -4.6]], 99, 0.2, false), paint: 'line' });
  out.push({ d: disc(add(add(headAt, face, 8), up, 1.6), Math.max(1.35, line * 0.62), s + 100, 0.12), paint: 'ink' });
  out.push({ d: h([[6.2, -7.4], [8.6, -8.8], [11.4, -7.2]], 101, 0.15, false), paint: 'line' });

  if (hug) bell(add(hug, front, 1), unit([0, 0], [spine[0] * 0.7, spine[1]]), 210);
  if (!raised) { if (held === 'pair' || held === 'single') hold('N', 204); arm('N', 110); }

  // The first pencil lines, still showing: down the back, along the thigh and the shin, missing the ink by a little.
  const back = (k: number, off: number) => add(add(hip, spine, k), front, off);
  out.push({ d: smooth([back(60, -9), back(38, -16.4 + jitter(s, 1)), back(14, -15.4), back(-9, -14 + jitter(s, 2))]), paint: 'pencil' });
  const along = (a: Point, b: Point, off: number, from: number, to: number, seed: number) => {
    const u = unit(a, b);
    return smooth([from, (from + to) / 2, to].map((k, i) => add(mix(a, b, k), [u[1], -u[0]], off + jitter(s + seed, i) * 1.2)));
  };
  out.push({ d: along(hip, near.knee, 14, 0.16, 1.02, 5) + along(near.knee, near.hem, -11.6, 0.1, 1.2, 9), paint: 'pencil' });
  return out;
}

/* ---------------- flipbooks ---------------- */

const CHEER = celebrateTargetFor(standingClip.keys[0]);
/** Arms fly up in four drawings, then the figure bobs there, page after page. */
const CHEER_STEPS = [0, 0.3, 0.72, 1.08, 1, 0.96, 1.02, 1, 0.94, 1, 1.04, 0.98] as const;

export const frameCount = (id: ExerciseId) => Math.max(8, Math.round(EXERCISES[id].clip.cycleMs / time.flip));
export const stillPose = (id: ExerciseId): number[] => { const { clip, held } = EXERCISES[id]; return pointsOf(clip.keys[clip.keyPoseIndex], clip, held); };
const cheerPose = (step: number): number[] => {
  const lift = step < CHEER_STEPS.length ? CHEER_STEPS[step] : CHEER_STEPS[4 + ((step - 4) % 8)];
  const points = pointsOf(mixPoses(standingClip.keys[0], CHEER, Math.min(1, lift)), standingClip, 'none');
  const hop = step > 2 && step % 8 === 3 ? 7 : step > 2 && (step % 8 === 2 || step % 8 === 4) ? 3 : 0;
  return points.map((value, i) => (i % 2 ? value - hop : value));
};

const drawn = new Map<string, SketchFrame>();
/** One page of a flipbook. Pages are drawn once and kept, so playing costs a lookup. */
export function sketchFrame(id: ExerciseId, step: number, mode: 'play' | 'still' | 'cheer', line: number): SketchFrame {
  const count = mode === 'play' ? frameCount(id) : mode === 'cheer' ? 24 : 3;
  const page = mode === 'cheer' && step >= count ? 4 + ((step - 4) % 16) : step % count;
  const key = `${mode === 'cheer' ? 'cheer' : id}:${mode}:${page}:${line.toFixed(1)}`;
  const found = drawn.get(key);
  if (found) return found;
  const { clip, held } = EXERCISES[id];
  const points = mode === 'play' ? pointsAt(clip, held, page / count) : mode === 'cheer' ? cheerPose(page) : stillPose(id);
  const frame = drawPose(points, mode === 'cheer' ? 'none' : held, line, page % 3);
  if (drawn.size > 900) drawn.clear();
  drawn.set(key, frame);
  return frame;
}

export type Crop = { x: number; y: number; w: number; h: number };
const crops = new Map<string, Crop>();
/** The part of the page a movement actually uses, floor included, so a lying figure is not a speck in a tall box. */
export function sketchCrop(id: ExerciseId, cheer = false): Crop {
  const key = cheer ? 'cheer' : id;
  const found = crops.get(key);
  if (found) return found;
  const { clip, held } = EXERCISES[id];
  const xs: number[] = [];
  const ys: number[] = [];
  const see = (points: readonly number[]) => points.forEach((value, i) => {
    const joint = i >> 1;
    const reach = joint === P.head ? 22 : held !== 'none' && !cheer && (joint === P.handN || joint === P.handF) ? 24 : 15;
    (i % 2 ? ys : xs).push(value - reach, value + reach);
  });
  if (cheer) for (let i = 0; i < 12; i += 1) see(cheerPose(i));
  else {
    for (let i = 0; i < 24; i += 1) see(pointsAt(clip, held, i / 24));
    see(stillPose(id));
  }
  if (!cheer && clip.prop) xs.push(clip.prop.x + 12);
  const [x, right, y] = [Math.min(...xs), Math.max(...xs), Math.min(...ys)];
  const crop = { x, y, w: right - x, h: GROUND + 11 - y };
  crops.set(key, crop);
  return crop;
}
