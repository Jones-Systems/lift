// The journal's two people, drawn from the app's body points: loose shapes inked round the edge, a wash of paint that
// never quite stays inside the lines, and a soft pencil line underneath. Pure geometry in, path strings out.
import { celebrateTargetFor, standingClip } from '../../features/shared/figure/exercises';
import { mixPoses } from '../../features/shared/figure/clip';
import { FIGURE_BOX, P, pointsAt, pointsOf, type PointName } from '../core/figure';
import { EXERCISES, type ExerciseId, type HeldLoad } from '../core/library';
import { jitter, smooth, type Point } from './paths';
import { time } from './tokens';

export type SketchLayer = { d: string; paint: 'ink' | 'paper' | 'skin' | 'shirt' | 'trousers' | 'shoe' | 'hair' | 'strand' | 'steel' | 'line' | 'crease' | 'pencil' | 'shade' | 'hatch' | 'gleam' | 'light' };
export type SketchFrame = SketchLayer[];
export const GROUND = FIGURE_BOX.ground;

/** Two people keep this journal, both past sixty: you, and the friend you train with. */
export type Person = 'you' | 'friend';
export const PEOPLE: Readonly<Record<Person, Readonly<{ skin: string; hair: string; strand: string; trousers: string }>>> = {
  you: { skin: '#C08A62', hair: '#A3A1AB', strand: '#F1EFF2', trousers: '#BFCBDD' },
  friend: { skin: '#F3D3BA', hair: '#B4B2BB', strand: '#FAF8F8', trousers: '#8FA2C0' },
};
/** Each movement always has the same model, so nobody changes in the middle of a set, and most workouts show both. */
const WITH_FRIEND: ReadonlySet<ExerciseId> = new Set<ExerciseId>(['floor-press', 'romanian-deadlift', 'calf-raise', 'split-squat', 'overhead-press', 'wall-push-up', 'plank']);
/** Who is drawn. The one cheering at the end of a workout is always you. */
export const personFor = (id: ExerciseId, cheer = false): Person => (!cheer && WITH_FRIEND.has(id) ? 'friend' : 'you');

type Build = Readonly<{ arm: number; leg: number; sleeve: number; hem: number; tee: readonly Point[]; shade: readonly Point[] }>;
/** Side views of a loose tee, x forward from the spine and y up from the hem. */
const BUILDS: Readonly<Record<Person, Build>> = {
  you: {
    arm: 1.06, leg: 1, sleeve: 0.56, hem: 0.72,
    tee: [[-13.4, -5], [-12.8, 8], [-13.8, 28], [-11.6, 45], [-6, 52], [4, 52.6], [11, 46], [14.8, 35], [13.6, 17], [13.8, -4], [6, -6], [-5, -6.6]],
    shade: [[-13, -4], [-12, 14], [-12.4, 34], [-7, 46], [-6.4, 28], [-8, 10], [-5, -5]],
  },
  friend: {
    arm: 0.9, leg: 0.97, sleeve: 0.48, hem: 0.62,
    tee: [[-13.6, -7], [-10.6, 9], [-11.6, 28], [-9.6, 44], [-5, 51], [3.4, 51.4], [8.8, 45], [13.4, 32], [9.4, 15], [12.4, -6], [5.6, -8], [-5, -8.6]],
    shade: [[-13, -6], [-10, 12], [-10.6, 32], [-6, 44], [-5.4, 28], [-6.4, 10], [-4.6, -7]],
  },
};

const add = (a: Point, b: Point, k = 1): Point => [a[0] + b[0] * k, a[1] + b[1] * k];
const mix = (a: Point, b: Point, k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const unit = (a: Point, b: Point): Point => { const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / long, (b[1] - a[1]) / long]; };

/** The head's size beside the rig's own, so the figure has a grown-up's proportions. */
const HEAD = 0.88;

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

/** The profile, clockwise from the back of the skull: a grown-up's brow, nose, lips and jaw. */
const PROFILE: readonly Point[] = [[-13.4, 1], [-11.2, 9.6], [-3, 14.6], [6, 13.2], [11.4, 8.4], [12.9, 4], [12.2, 1.5], [16.6, -2.6], [13.7, -4.4], [14.2, -6.4], [12.9, -7.8], [13.2, -10.8], [9, -13.8], [1, -12], [-5, -7.6], [-11.4, -6]];
const HAIR: Readonly<Record<Person, readonly Point[]>> = {
  // Cut short and drawing back at the temples.
  you: [[-3.2, -1], [-1.2, 2.6], [1.6, 5.4], [5.4, 7.2], [6.8, 10.6], [5.6, 14.4], [-2, 16.8], [-10.4, 13.6], [-14.8, 6], [-14.6, -1.4], [-12.2, -7], [-8.8, -6.4], [-7.6, -1.4], [-5.4, 1]],
  // Drawn back from the forehead and tied at the nape.
  friend: [[-3.8, 1.8], [-0.4, 1.4], [2.4, 4.8], [7.4, 7.6], [9.6, 10.6], [5.2, 16.2], [-3, 17.8], [-11.4, 14.6], [-15.6, 7.6], [-15.4, 0], [-12.4, -5.4], [-8.6, -6], [-7.4, -1.6], [-6, 0.8]],
};
const BEARD: readonly Point[] = [[-2.8, 1.6], [-4.2, -4], [-1.6, -10.6], [4.4, -14.8], [10.6, -15.6], [14.4, -12.2], [14.4, -8], [14.8, -5.4], [11.6, -4.2], [7.8, -5.6], [4.2, -5.6], [1.4, -3], [-0.4, 1.4]];

/** About an eighth of the height. Hair and two or three lines carry the age, as an illustrator would at this size. */
function drawHead(out: SketchFrame, who: Person, centre: Point, face: Point, up: Point, line: number, s: number) {
  // Lying down, the back of the head rests on the floor.
  const h = (list: readonly Point[], seed: number, rough = 0.3, closed = true) => smooth(list.map(([x, y], i) => {
    const p = add(add(centre, face, x * HEAD), up, y * HEAD);
    return [p[0] + jitter(s + seed, i) * rough, Math.min(GROUND + 0.6, p[1] + jitter(s + seed, i + 20) * rough)] as const;
  }), closed);
  const grown = (list: readonly Point[], g: number) => list.map(([x, y]): Point => { const u = unit([0, 0], [x, y]); return [x + u[0] * g, y + u[1] * g]; });
  const strokes = (lists: readonly (readonly Point[])[], seed: number) => lists.map((list, i) => h(list, seed + i, 0.14, false)).join('');
  const hair = HAIR[who];
  if (who === 'friend') {
    // The tied end hangs from the nape whichever way the head tips, and lies along the floor rather than through it.
    const tie = add(add(centre, face, -12.6), up, -1.4);
    const fall = unit([0, 0], [-face[0] * 0.42 - up[0] * 0.4, 0.8 - face[1] * 0.42 - up[1] * 0.4]);
    const across: Point = [-fall[1], fall[0]];
    const tail = (g: number) => smooth([[-1.6, 1.6], [2.4, 4], [8.4, 3.8], [14.2, -0.4], [8.6, -3], [2.6, -2.8], [-1.6, -1.6]].map(([x, y], i) => {
      const p = add(add(tie, fall, x + Math.sign(x) * g), across, y + Math.sign(y) * g);
      return [p[0] + jitter(s, i + 40) * 0.4, Math.min(GROUND - 1 + g, p[1])] as const;
    }), true);
    out.push({ d: tail(line * 0.7), paint: 'ink' }, { d: tail(0), paint: 'hair' });
  }
  out.push({ d: h(grown(PROFILE, line), 90), paint: 'ink' }, { d: h(PROFILE, 93, 0.2), paint: 'paper' }, { d: h(PROFILE, 93, 0.2), paint: 'skin' });
  if (who === 'you') {
    out.push({ d: h(grown(BEARD, 0.5), 95, 0.3), paint: 'ink' }, { d: h(BEARD, 96, 0.3), paint: 'hair' });
    out.push({ d: strokes([[[1, -8.6], [4, -12]], [[5.4, -8.4], [7.6, -13]], [[10, -10.4], [11, -13.6]], [[-2, -3], [-1.4, -7]]], 105), paint: 'strand' });
  }
  out.push({ d: h(grown(hair, line * 0.55), 97, 0.3), paint: 'ink' }, { d: h(hair, 98, 0.3), paint: 'hair' });
  out.push({ d: who === 'you'
    ? strokes([[[-11.6, 6.6], [-6.8, 12], [0.6, 14.2]], [[-12.6, 0.6], [-11, 5]], [[-9.4, 3], [-4.6, 8.4], [2, 9.6]]], 102)
    : strokes([[[-13.4, 1], [-10, 9.6], [-3, 14.4], [3.6, 13.8]], [[-11.4, -2.4], [-7.4, 6], [0, 10.4], [5.4, 10.2]], [[-7.4, 2.8], [-3.6, 5.6]]], 102), paint: 'strand' });
  out.push({ d: h([[-3.6, -2], [-1.6, -0.2], [-1, -3.2], [-3, -5]], 99, 0.2, false), paint: 'line' });
  // A lid over the eye, the brow and the mouth; then the lines that sixty years leave beside them.
  out.push({ d: strokes([[[6.8, 1.2], [8.8, 2.5], [11, 1.7]], [[9.4, 1.9], [9.6, 0.9]], [[6.2, 4.4], [8.8, 5.9], [11.8, 5.5]], [[9.8, -7.3], [11.4, -7.7], [13.2, -7.4]]], 100), paint: 'line' });
  out.push({ d: strokes([hair.slice(0, 5), [[4.8, 1.8], [2.8, 2.8]], [[4.8, 0.6], [2.8, 0.1]], ...(who === 'friend' ? [[[11.4, -3.6], [9, -5.4], [8.6, -8]] as const] : [[[8, 9.4], [11, 8.6]] as const])], 110), paint: 'crease' });
}

/** Draws one held pose. `line` is the ink's width in figure units; `boil` picks one of three tracings of the same pose. */
export function drawPose(points: readonly number[], held: HeldLoad, line: number, boil: number, who: Person): SketchFrame {
  const build = BUILDS[who];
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
    const hem = mix(knee, ankle, build.hem);
    const l = build.leg;
    part((g, k) => limb(mix(knee, ankle, 0.5), ankle, 6 * l + g, 4.6 + g, k + seed), 'skin');
    shoe(ankle, at(`toe${side}`), at(`heel${side}`), seed + 40);
    part((g, k) => limb(hip, knee, 11.6 + g, 8.6 * l + g, k + seed, 0.8) + limb(knee, hem, 8.4 * l + g, 7 * l + g, k + seed + 5, 1.1), 'trousers');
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
    const a = build.arm;
    part((g, k) => limb(shoulder, elbow, 6.4 * a + g, 5.2 * a + g, k + seed) + limb(elbow, wrist, 5.2 * a + g, 3.9 * a + g, k + seed + 5, 0.5) + disc(hand, 5.2 * a + g, k + seed + 9), 'skin');
    part((g, k) => limb(shoulder, mix(shoulder, elbow, build.sleeve), 8.6 * a + g, 8.2 * a + g, k + seed + 11), 'shirt');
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
  // Grows away from the middle of the shirt, so the ink shows as an even rim.
  const swell = (list: readonly Point[], g: number) => list.map(([x, y]): Point => { const u = unit([0, 22], [x * 2, y]); return [x + u[0] * g, y + u[1] * g]; });
  part((g, k) => placed(hem, front, spine, swell(build.tee, g), k + 64, 0.6), 'shirt');
  out.push({ d: placed(hem, front, spine, build.shade, s + 65, 0.8), paint: 'shade' });
  out.push({ d: placed(hem, front, spine, [[4, 6], [9, 14], [9.6, 30], [6.6, 38], [4.4, 24]], s + 67, 0.8), paint: 'light' });
  out.push({ d: placed(chest, front, spine, [[2, -22], [6, -29], [6, -37]], s + 66, 0.5, false), paint: 'line' });
  if (raised) { if (held === 'pair' || held === 'single') hold('N', 204); arm('N', 110); }

  drawHead(out, who, add(headAt, up, -1.5), face, up, line, s);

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
/** Arms go up in four drawings, then the figure stands there breathing, page after page. */
const CHEER_STEPS = [0, 0.3, 0.72, 1.08, 1, 0.96, 1.02, 1, 0.94, 1, 1.04, 0.98] as const;

export const frameCount = (id: ExerciseId) => Math.max(8, Math.round(EXERCISES[id].clip.cycleMs / time.flip));
export const stillPose = (id: ExerciseId): number[] => { const { clip, held } = EXERCISES[id]; return pointsOf(clip.keys[clip.keyPoseIndex], clip, held); };
const cheerPose = (step: number): number[] => {
  const lift = step < CHEER_STEPS.length ? CHEER_STEPS[step] : CHEER_STEPS[4 + ((step - 4) % 8)];
  const points = pointsOf(mixPoses(standingClip.keys[0], CHEER, Math.min(1, lift)), standingClip, 'none');
  const hop = step === 3 ? 4 : step === 2 || step === 4 ? 2 : 0;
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
  const frame = drawPose(points, mode === 'cheer' ? 'none' : held, line, page % 3, personFor(id, mode === 'cheer'));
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

/** The part of the body each cue is about, where it stays close enough to one place for an arrow to rest on it. */
const CUE_AT: Partial<Record<ExerciseId, readonly [PointName, reach: number]>> = {
  'goblet-squat': ['heelN', 5], 'split-squat': ['hip', 14], 'wall-push-up': ['heelN', 5], 'one-arm-row': ['hip', 13], 'bicep-curl': ['elbowN', 7], 'romanian-deadlift': ['hip', 13], 'calf-raise': ['heelN', 5],
};
/** Where an arrow from the left should end, in figure units: on the body in every drawing of the movement. Null when no point holds still. */
export function cueSpot(id: ExerciseId): Point | null {
  const cue = CUE_AT[id];
  if (!cue) return null;
  const { clip, held } = EXERCISES[id];
  const [name, reach] = cue;
  const pages = Array.from({ length: 24 }, (_, i) => pointsAt(clip, held, i / 24));
  const ys = pages.map((points) => points[P[name] * 2 + 1]);
  // A heel is met at the back of the shoe, clear of the floor line.
  return [Math.max(...pages.map((points) => points[P[name] * 2])) - reach, (Math.min(...ys) + Math.max(...ys)) / 2 - (name === 'heelN' ? 5 : 0)];
}
