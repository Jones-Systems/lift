// The Field Guide's pen figures: small people, drawn in one ink, who show each movement.
// A pose is a few numbers (hip, lean, hands, feet). Knees and elbows are solved from them, so limbs keep
// their length and planted feet stay put. Lines stop where a nearer part passes in front, so the
// drawing needs no paper colour behind it. Stills and moving figures share all of this.
import {calm} from './variant-guide-pen.mjs';

const FLOOR = 110, RAD = Math.PI / 180, {sin, cos, hypot, min, max, PI} = Math;
const n = value => Math.round(value * 10) / 10;
export const at = p => `${n(p[0])} ${n(p[1])}`;
export const add = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k];
export const mix = (a, b, t) => Array.isArray(a) ? a.map((v, i) => mix(v, b[i], t)) : a + (b - a) * t;
export const unit = (a, b) => { const l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
export const smooth = t => t * t * (3 - 2 * t);
const lean = (angle, length) => [sin(angle * RAD) * length, -cos(angle * RAD) * length];
const dot = p => `M${at(p)}l.1 0`;

// Pen paths are lists of points until the last moment, so one part can hide another.
export const quad = (a, c, b, count = 7) => Array.from({length: count}, (_, i) => mix(mix(a, c, i / count), mix(c, b, i / count), i / count));
export const loop = points => points.flatMap((p, i) => {
  const m = points.length, before = points[(i + m - 1) % m], next = points[(i + 1) % m], after = points[(i + 2) % m];
  const c = add(p, add(next, before, -1), 1 / 6), e = add(next, add(after, p, -1), -1 / 6);
  return Array.from({length: 6}, (_, k) => { const t = k / 6, s = 1 - t; return [0, 1].map(j => s * s * s * p[j] + 3 * s * s * t * c[j] + 3 * s * t * t * e[j] + t * t * t * next[j]); });
}).concat([points[0]]);
export const ink = (points, hidden) => {
  const runs = [[]];
  for (const p of points) hidden?.(p) ? runs.push([]) : runs.at(-1).push(p);
  return runs.map(run => run.length > (hidden ? 4 : 0) ? `M${run.map(at).join('L')}` : '').join('');
};
const near = (points, gap) => p => points.some(q => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 < gap * gap);
const within = shape => ([x, y]) => shape.reduce((inside, [ax, ay], i) => {
  const [bx, by] = shape[(i + 1) % shape.length];
  return (ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax ? !inside : inside;
}, false);

const soften = points => points.map((p, i) => i && points[i + 1] ? mix(p, mix(points[i - 1], points[i + 1], .5), .6) : p);

/** Places a small drawing, written around 0 0, somewhere else at an angle. */
export const stamp = (d, [x, y], angle = 0, size = 1) => {
  const c = cos(angle * RAD) * size, s = sin(angle * RAD) * size;
  return d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => at([x + a * c - b * s, y + a * s + b * c]));
};

/** Two bones from `from` towards `to`. `side` 1 bends like a knee, -1 like an elbow. */
function reach(from, to, upper, lower, side) {
  const [dx, dy] = unit(from, to), length = min(max(hypot(to[0] - from[0], to[1] - from[1]), 2), upper + lower - .05);
  const along = (upper * upper - lower * lower + length * length) / (2 * length), out = Math.sqrt(max(0, upper * upper - along * along)) * side;
  return {from, joint: [from[0] + dx * along + dy * out, from[1] + dy * along - dx * out], end: add(from, [dx, dy], length)};
}

/** A limb as one pen stroke: a soft joint and a slight bow, never two ruled lines. */
export function limb({from, joint, end}, bow = 1) {
  const u = unit(from, joint), v = unit(joint, end), p = add(joint, u, -5), q = add(joint, v, 5);
  const raw = [...quad(from, add(mix(from, p, .5), [u[1], -u[0]], bow), p), ...quad(p, joint, q), ...quad(q, add(mix(q, end, .6), [v[1], -v[0]], -bow), end), end];
  return soften(soften(soften(raw)));
}

export const HEAD = 'M3 -9.4C6.8 -8.6 9 -5.6 9.2 -2C10.2 -1 12.1 .6 11.8 2C11.5 3.1 10.2 3 9.2 3C9 6.8 6 9.7 .6 9.7C-5 9.7 -9.3 6 -9.4 0';
export const HAIR = {
  tuft: 'M8.2 -6.4C8.8 -9.4 6.6 -12 3.2 -12.4C3.6 -13.4 4.2 -14.2 5.2 -14.8C1 -15.6 -2 -14 -3.4 -12.8C-9.6 -11.8 -12.6 -6.4 -11.2 -.6C-10.6 2 -9.6 4 -8.2 5.4C-8.2 2.4 -7.6 -.4 -6.2 -2.6C-4 -3.4 -2.2 -4.4 -1 -6.2C1.6 -5 5.2 -4.8 8.2 -6.4Z',
  curls: 'M8.6 -5.4C11 -8 8.8 -11.8 5.6 -11.2C5 -14.8 .4 -15.4 -1.4 -12.8C-4.6 -15 -8.8 -12.6 -8.2 -9.4C-12 -9 -13.2 -4.6 -10.6 -2.6C-13 -.4 -12 3.8 -8.6 4.4C-6.6 3 -6.8 0 -5.6 -2C-3.4 -2.6 -2.8 -4.8 -1.2 -5.8C1.6 -4.2 5.4 -3.6 8.6 -5.4Z',
  bun: 'M8.4 -5.8C7.6 -10.8 3.6 -12.8 -.6 -12.4C-7.4 -12 -11.6 -6.6 -11 -.6C-10.6 1.4 -9.4 2.8 -8 3.4C-7.2 .2 -6 -2.4 -3 -4C.8 -5.2 5 -4.6 8.4 -5.8ZM-8 -9.8C-6 -14.4 -11.8 -17.2 -14.4 -13.6C-16.4 -10 -12 -6.8 -8 -9.8Z'
};
const WEARS = {pull: 'curls', carry: 'curls', deadbug: 'curls', settle: 'curls', spine: 'curls', squat: 'bun', mobility: 'bun', cooldown: 'bun', shoulders: 'bun'};
export const EAR = 'M-2.8 -.8C-5 -1.8 -5.6 2 -3.2 2.4', AWAKE = `M4.8 -1.8L4.8 -.9M2.8 5C3.8 6.2 5.2 6.2 6.3 5.2${EAR}`, RESTING = `M3.2 -1.2C4 -.2 5.6 -.2 6.4 -1.2M3 5.2C4 6 5.2 6 6.2 5.2${EAR}`;
// Things held in the hand, as strokes: [from, to] pairs.
const DUMBBELL = [[-10, 0, 10, 0], [-7, -4.6, -7, 4.6], [7, -4.6, 7, 4.6], [-10.6, -2, -10.6, 2], [10.6, -2, 10.6, 2]];
const BELL = [[-4.4, 7, -3.4, 0], [-3.4, 0, 3.4, 0], [3.4, 0, 4.4, 7], [-4, 9.4, 4, 9.4], [-4.2, 11.6, 4.2, 11.6], [-2.2, 14, 2.2, 14]];
const held = (thing, [x, y], turn) => thing.map(([a, b, c, d]) => turn ? [[x - b, y + a], [x - d, y + c]] : [[x + a, y + b], [x + c, y + d]]);
const lines = strokes => strokes.map(stroke => ink(stroke)).join('');
const dense = strokes => strokes.flatMap(([a, b]) => Array.from({length: 9}, (_, i) => mix(a, b, i / 8)));

/** Finds every joint of one pose: the figures and any larger drawing of them start here. */
export function solve(kind, pose) {
  const {z = 1} = kind, {h, l, c, t, a, b, f, g} = pose, front = [cos(l * RAD), sin(l * RAD)], neck = add(h, lean(l, 31 * z)), bend = add(mix(h, neck, .5), front, c * 2);
  // A point on the trunk: k from hip to neck, w towards the front.
  const side = (k, w) => add(mix(mix(h, bend, k), mix(bend, neck, k), k), front, w * z), shoulder = side(.84, 0);
  // Heel up turns about the ball of the foot; toes up turns about the ankle.
  const foot = ([x, y, pitch]) => {
    const r = pitch * RAD, u = [cos(r), sin(r)], v = [-sin(r), cos(r)], ankle = pitch > 0 ? add(add([x + 6.5, y], u, -6.5), v, -4) : [x, y - 4];
    return {ankle, u, v};
  };
  const feet = [foot(f), foot(g)], leg = (from, to) => reach(from, to, 23 * z, 22 * z, 1), arm = (to, fixed) => reach(shoulder, fixed ? to : add(shoulder, to), 17 * z, 16.5 * z, -1);
  return {neck, side, shoulder, feet, face: add(neck, lean(t, 12.4 * z)), legs: [leg(h, feet[0].ankle), leg(add(h, front), feet[1].ankle)], arms: [arm(a, kind.fixed), arm(b, kind.fixed || kind.leaning)]};
}

/** Everything the pen needs for one pose, as path data in layer order. */
function draw(kind, pose, tick = 0, hair = kind.hair) {
  const z = kind.z ?? 1, wob = k => (sin(k * 91.7 + tick * 47.3) * 9973 % 1) * .4, {t, e = 0} = pose;
  const {side, feet, legs, arms, face} = solve(kind, pose), hand = arms[0].end;
  const [nearShoe, farShoe] = feet.map(({ankle, u, v}) => ink([add(add(ankle, v, 1.2), u, -2.4), add(add(ankle, v, 1.2), u, 7.4)]));
  const scene = kind.scene?.(pose, {hand, back: arms[1].end, foot: legs[0].end, face}) ?? {};

  const armLine = limb(arms[0], -.8 + wob(4)), legLine = limb(legs[0], 1 + wob(3)), prop = scene.held ?? [];
  const inFront = near([...armLine.slice(3), ...dense(prop)], 4), hipOf = ({from, joint}) => quad(from, mix(from, joint, .3), mix(from, joint, .6), 6);
  const underShorts = near(hipOf(legs[0]), 5.6 * z);
  const body = loop([side(-.02, -6), side(.4, -6.4), side(.8, -7.2), side(1, -3.4), side(1, 3), side(.8, 6.8 + e), side(.4, 6.2 + e), side(-.02, 5.8)]);
  const inBody = within(body), behind = p => inBody(p) || underShorts(p) || hypot(p[0] - face[0], p[1] - face[1]) < 11 * z || nearLeg(p) || inFront(p), nearLeg = near(legLine, 4);
  // Shorts are coloured in with the pen: close strokes along the thigh.
  const shorts = ({from, joint}, hidden) => {
    const u = unit(from, joint);
    return [-4.8, -2.9, -1, 1, 2.9, 4.8].map((k, i) => {
      const top = add(add(from, [u[1], -u[0]], k * z), u, -Math.sqrt(30 - k * k) * .9 * z), end = add(add(from, [u[1], -u[0]], k * z), u, (13.4 + wob(i + 7)) * z);
      return ink(Array.from({length: 15}, (_, j) => mix(top, end, j / 14)), hidden);
    }).join('');
  };
  return [
    scene.ground ?? `M${kind.from ?? 14} 112.6C40 ${n(111.6 + wob(1))} 76 ${n(113.4 + wob(2))} ${kind.to ?? 106} 112.2`,
    scene.behind ?? '',
    ink(limb(legs[1]).slice(4), behind) + ink(limb(arms[1], -.8), behind) + (scene.far ?? []).map(stroke => ink(dense([stroke]), behind)).join(''),
    farShoe + (behind(arms[1].end) ? '' : dot(arms[1].end)),
    shorts(legs[1], p => inBody(p) || inFront(p) || underShorts(p)) + shorts(legs[0]),
    `${ink(body.filter((_, i) => i % 2 < 1))}Z${stamp(HEAD, face, t, z)}Z`,
    ink(body, p => underShorts(p) || inFront(p)),
    shorts(legs[0], inFront),
    ink(legLine.slice(4), inFront),
    stamp(HEAD, face, t, z),
    stamp(HAIR[hair] ?? HAIR.tuft, face, t, z),
    stamp(pose.r ? RESTING : AWAKE, face, t, z),
    scene.front ?? '',
    lines(prop),
    ink(armLine),
    nearShoe + dot(hand),
    scene.marks ?? ''
  ];
}

// Stroke width of each layer, and its opacity if it lies further away. A page may set --g-figure-fill
// to colour the shirt and face in; without it the figure is ink alone.
const LAYERS = [[2.6], [3, .6], [4, .5], [6, .5], [2.3, .5], [0, 0, ' style="fill:var(--g-figure-fill,none)"'], [3.4], [2.3], [4], [3.2], [1.4, 0, ' fill="currentColor"'], [1.8], [3], [4.4], [4], [6.2], [2.2]];

// ---- Movements ----------------------------------------------------------------------------------
/** Moves through poses. Each step is [when it is reached, what differs from the still pose]. */
const steps = (still, ...list) => {
  const stops = [[0, still], ...list.map(([time, change]) => [time, {...still, ...change}]), [1, still]];
  return u => {
    const i = max(1, stops.findIndex(stop => stop[0] >= u)), [t0, from] = stops[i - 1], [t1, to] = stops[i], k = smooth((u - t0) / (t1 - t0));
    return Object.fromEntries(Object.keys(from).map(key => [key, mix(from[key], to[key], k)]));
  };
};

/** The usual repetition: there, a short pause, and back. */
const rep = (still, change, there = .36, leave = .46) => steps(still, [there, change], [leave, change]);

/** One full stride, seen by someone walking alongside: the ground passes and the planted foot stays on it. */
const stride = ({half = 15, climb = 0, x = 56, y = FLOOR, tall = 45.6, tilt = 4, arm = 31, arms}) => u => {
  const step = phase => {
    const p = phase % 1, k = p < .6 ? p / .6 : (p - .6) / .4, planted = p < .6, way = planted ? 1 - 2 * k : 2 * smooth(k) - 1;
    const pitch = planted ? (k < .16 ? -16 * (1 - k / .16) : k > .62 ? 40 * smooth((k - .62) / .38) : 0) : 40 * (1 - smooth(min(1, k * 1.5))) - 16 * smooth(k);
    return [x + half * way, y - climb * (way - 1) - (planted ? 0 : (7 + climb) * sin(PI * k)), climb ? max(0, pitch) : pitch];
  };
  const swing = turn => { const r = turn * 28 * RAD; return [sin(r) * arm + 1, cos(r) * (arm + .5 - max(0, turn) * 4)]; }, wave = cos(2 * PI * u);
  return {h: [x, y - tall - (climb ? .8 : 1.8) * sin(2 * PI * u) ** 2], l: tilt, c: 0, t: 1, f: step(u), g: step(u + .5), a: swing(-wave), b: swing(wave), u, ...arms?.(wave, swing)};
};
export const passing = ({u}) => {
  let d = '';
  for (let i = -1; i < 4; i++) for (const [s, e] of [[0, .56], [.7, .8]]) {
    const from = max(8, (i + s - u) * 50), to = min(112, (i + e - u) * 50);
    if (to - from > 1) d += `M${n(from)} 112.6L${n(to)} 112.3`;
  }
  return d;
};
const stairs = ({u}) => {
  let d = '';
  for (let i = -5; i < 5; i++) {
    const x = 67 + (i - 2 * u) * 18, y = 90.4 - (i - 2 * u) * 11, from = max(8, x - 9), to = min(112, x + 9);
    if (y < 114 && to > from) d += `M${n(from)} ${n(y)}L${n(to)} ${n(y)}${x + 9 < 112 ? `L${n(to)} ${n(y - 11)}` : ''}`;
  }
  return d;
};
/** A stack of weight plates that rises as the machine is worked. */
const stack = (x, lift, tall = 4) => Array.from({length: tall}, (_, i) => `M${x} ${n(108 - i * 4.4 - (i > 0 ? lift : 0))}l9 0`).join('');

const still = {h: [56, 62.5], l: 3, c: 0, t: 2, a: [2, 31], b: [5, 30], f: [54, FLOOR, 0], g: [60, FLOOR, 0]};
const squat = {...still, h: [42, 83], l: 34, c: -.6, t: 6, a: [13, 9], b: [14, 8], f: [56, FLOOR, 0], g: [62, FLOOR, 0]}, stand = {h: [56, 62.6], l: 3, c: 0, t: 2};
const lying = {h: [64, 102], l: -90, c: 0, t: -80, a: [2, -29], b: [7, -29], f: [90, FLOOR, 0], g: [96, FLOOR, 0]};
const split = {...still, h: [56, 84], l: 4, a: [-10, 31], b: [12, 30], f: [80, FLOOR, 0], g: [18, FLOOR, 55]};
const seated = {h: [50, 95], l: 1, c: 0, t: 3, a: [18, 24], b: [19, 24], f: [50, 111, 20], g: [63, 111, 0], e: 0, r: 1, m: 1};
const plank = angle => ({h: add([16, 102], lean(angle, 44)), l: angle, t: angle - 12});
const hang = angle => ({h: add([76, 106], lean(-angle, 44)), l: -angle, t: 2 - angle * .4});
const breath = ({m}, {face}) => stamp('M0 0C4 -3 7 3 11 0C13 -2 12 -5 9.6 -4M1 5C4 3 6 7.4 9 5', add(face, [15 + m * 5, 2]), 0, .6 + m * .5);

const FIGURES = {
  warmup: {time: 1.35, pose: stride({}), walk: 1, scene: p => ({ground: passing(p)})},
  'squat dumbbells': {time: 1.6, pose: rep(squat, {...stand, a: [13, 10], b: [14, 9]}), scene: (p, {hand}) => ({held: held(DUMBBELL, add(hand, [2, 4]), true)})},
  'squat bodyweight': {
    time: 1.6, pose: rep({...squat, h: [42, 81], l: 32, a: [30, 3], b: [30, 0]}, {...stand, a: [6, 30], b: [9, 29]}),
    scene: () => ({behind: 'M18 56C17 70 19 80 20 91L42 91M21 91L19 111M40 91L42 111'})
  },
  'squat gym': {
    time: 1.6, to: 114, pose: rep({h: [49, 93], l: -46, c: 0, t: -20, a: [15, 23], b: [18, 22], f: [76, 79.5, -122], g: [78, 83, -122]}, {f: [85.5, 73.4, -122], g: [87.5, 77, -122]}, .4, .5),
    scene: (p, {foot}) => ({behind: 'M18 69L43 103L61 103M39 103L35 111M59 103L112 68.6L112 111', front: ink([add(foot, [-2.5, -15]), add(foot, [10.6, 5.2])]), held: [[add(foot, [7.6, -8]), add(foot, [12, -1])]]})
  },
  'pull dumbbells': {
    time: 1.4, leaning: true, pose: rep({h: [44, 61], l: 70, c: -.5, t: 50, a: [-7, 11], b: [75, 84], f: [38, FLOOR, 0], g: [16, 88, 70]}, {a: [2, 31], t: 58}, .55, .62),
    scene: (p, {hand}) => ({behind: 'M18 89L98 89M28 89L26 111M88 89L90 111', held: held(DUMBBELL, hand)})
  },
  'pull gym': {
    time: 1.5, to: 114, pose: rep({h: [34, 87], l: -5, c: 0, t: 0, a: [8, 15], b: [12, 14], f: [74, 97, -80], g: [78, 98, -80], w: 9}, {l: 14, c: -1, t: 8, a: [30, 8], b: [31, 7], w: 0}, .55, .62),
    scene: (p, {hand}) => ({behind: `M20 95.6L48 95.6M26 96L24 111M42 96L44 111M84 82L87 104L97 111M97 111L97 48L111 48L111 111${stack(99.5, p.w)}`, front: `M${at(add(hand, [1, -5]))}l0 10M${at(add(hand, [1, 0]))}L97 74`})
  },
  'pull bodyweight': {
    time: 1.5, to: 116, fixed: true, pose: rep({...hang(21), c: 0, a: [74, 56], b: [76, 54], f: [76, FLOOR, 0], g: [82, FLOOR, 0]}, hang(6)),
    scene: (p, {hand}) => ({behind: 'M102 24L102 111M102 24L115 17L115 111', front: `M${at(hand)}C82 57 92 53 97 56C100 59 94 62 ${at(add(hand, [0, 3]))}M97 57.5l5 0`})
  },
  'push dumbbells': {time: 1.4, from: 6, to: 114, pose: rep(lying, {a: [14, -14], b: [18, -14]}, .56, .63), scene: (p, {hand}) => ({held: held(DUMBBELL, hand)})},
  'push gym': {
    time: 1.4, from: 7, pose: rep({h: [48, 85], l: -4, c: 0, t: 0, a: [30, 4], b: [30, 2], f: [70, FLOOR, 0], g: [76, FLOOR, 0], w: 9}, {a: [14, 5], b: [15, 3], w: 0}, .56, .63),
    scene: (p, {hand}) => ({behind: `M10 111L10 66L24 66M24 111L24 14C24 11 26 9 29 9L66 9M36 48L39.5 90M24 68L36 68M39 93.4L62 93.4M50 94L50 111${stack(12, p.w)}M66 9L${at(hand)}`, front: `M${at(add(hand, [1, -5]))}l0 10`})
  },
  'push bodyweight': {
    time: 1.4, fixed: true, pose: rep({...plank(48.5), c: 0, a: [86, 81], b: [90, 81], f: [10, FLOOR, 50], g: [12, FLOOR, 50]}, plank(60), .56, .63),
    scene: () => ({behind: 'M78 85.6L114 85.6M84 86L82 111M108 86L110 111'})
  },
  single: {time: 1.6, pose: rep({...split, a: [12, 8], b: [13, 7]}, {h: [54, 71]})},
  'single dumbbells': {time: 1.6, pose: rep(split, {h: [54, 71]}), scene: (p, {hand}) => ({held: held(DUMBBELL, add(hand, [0, 2]))})},
  'single bodyweight': {
    time: 1.7, z: .86, pose: steps({h: [54, 70], l: 12, c: 0, t: 2, a: [-12, 21], b: [18, 14], f: [74, 94, 0], g: [38, FLOOR, 24]}, [.4, {h: [72, 53], l: 3, a: [6, 25], b: [4, 25], g: [68, 92, 6]}], [.5, {h: [72, 53], l: 3, a: [6, 25], b: [4, 25], g: [70, 94, 0]}], [.75, {h: [62, 62], l: 9, g: [48, 100, 24]}]),
    scene: () => ({behind: 'M60 97L108 97M62 97L62 111M106 97L106 111'})
  },
  carry: {time: 1.35, walk: 1, pose: stride({tilt: 5, arms: (wave, swing) => ({a: [-7 - wave, 32], b: swing(wave * .7)})}), scene: (p, {hand}) => ({ground: passing(p), held: held(DUMBBELL, add(hand, [0, 2.6]))})},
  'carry gym': {time: 1.35, walk: 1, pose: stride({tilt: 1, arms: wave => ({a: [-12 - wave, 30], b: [15 + wave, 28.5]})}), scene: (p, {hand, back}) => ({ground: passing(p), held: held(BELL, hand), far: held(BELL, back)})},
  'carry bodyweight': {time: 1.5, walk: 1, z: .86, pose: stride({half: 10.8, climb: 6.6, x: 56, y: 88, tall: 30, tilt: 9, arm: 26}), scene: p => ({ground: stairs(p)})},
  mobility: {time: 1.9, pose: steps({h: [54, 85], l: -12, c: 1, t: -26, a: [13, -30], b: [17, -28], f: [82, FLOOR, 0], g: [18, FLOOR, 60]}, [.45, {h: [48, 86], l: 6, c: -.6, t: 12, a: [20, 22], b: [22, 20]}])},
  deadbug: {time: 1.9, from: 6, to: 114, pose: steps({...lying, a: [3, -31], b: [-24, -20], f: [104, 96, -60], g: [84, 82, -30]}, [.5, {a: [-24, -20], b: [3, -31], f: [84, 82, -30], g: [104, 96, -60]}])},
  cooldown: {time: 3.2, pose: rep(seated, {e: 3, h: [50, 94.2], t: -2, m: 0}, .42, .5), scene: (p, j) => ({behind: 'M39 110C34 109 34 103 39 102.4L58 102.4C62 103 62 109 58 110Z', marks: breath(p, j)})},
  settle: {time: 3.2, pose: rep({...seated, h: [44, 86], a: [20, 20], b: [23, 19], f: [66, FLOOR, 0], g: [72, FLOOR, 0]}, {e: 3, t: -2, m: 0}, .42, .5), scene: (p, j) => ({behind: 'M28 58C27 72 29 84 30 94.6L56 94.6M31 95L29 111M53 95L55 111', marks: breath(p, j)})},
  spine: {time: 2.4, fixed: true, pose: rep({h: [36, 83], l: 84, c: -5, t: 118, a: [64, 108], b: [70, 108], f: [16, 108, 60], g: [20, 108, 60]}, {c: 4.6, t: 36}, .45, .55)},
  hips: {time: 2.4, fixed: true, pose: steps({...squat, a: [88, 63], b: [90, 62]}, [.3, {h: [45, 87], l: 30}], [.6, {h: [50, 83], l: 24}]), scene: () => ({behind: 'M91 62C92 74 90 80 90 90L112 90M91 90L89 111M110 90L112 111'})},
  shoulders: {time: 1.8, pose: steps({...still, a: [25, -20], b: [27, -18]}, [.5, {a: [23, 0], b: [25, 2]}]), scene: () => ({behind: 'M89 8L89 111'})},
  rest: {time: 3.2, from: 6, to: 114, pose: rep({...lying, a: [20, -9], b: [18, -6], e: 0, r: 1, m: 1}, {e: 3, m: 0}, .42, .5), scene: (p, {face}) => ({marks: breath(p, {face: add(face, [-8, -24])})})}
};
for (const [name, kind] of Object.entries(FIGURES)) kind.hair = WEARS[name.split(' ')[0]] ?? 'tuft';
export const pick = (id, equipment) => FIGURES[`${id} ${equipment}`] ?? FIGURES[id] ?? FIGURES[`${id} dumbbells`] ?? FIGURES.warmup;
const safe = value => String(value).replace(/[^\w -]/g, '');

export function figure(id, {equipment = 'dumbbells', className = '', hair} = {}) {
  const kind = pick(id, equipment);
  return `<svg class="g-figure${className ? ` ${safe(className)}` : ''}" data-figure="${safe(id)}" data-equipment="${safe(equipment)}"${hair ? ` data-hair="${safe(hair)}"` : ''} viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${draw(kind, kind.pose(0), 0, hair).map((d, i) => `<path stroke-width="${LAYERS[i][0]}"${LAYERS[i][1] ? ` opacity="${LAYERS[i][1]}"` : ''}${LAYERS[i][2] ?? ''} d="${d}"/>`).join('')}</svg>`;
}

const playing = new WeakMap();
/** Plays whole repetitions from the still pose back to it. Returns a function that settles at once. */
export function playFigure(svg, {reps = 1} = {}) {
  playing.get(svg)?.();
  if (!svg || calm()) return () => {};
  const kind = pick(svg.dataset.figure, svg.dataset.equipment), paths = svg.querySelectorAll('path'), count = max(1, reps), ramp = .22 / count;
  let frame = 0, began;
  const show = (u, tick) => draw(kind, kind.pose(u), tick, svg.dataset.hair).forEach((d, i) => paths[i]?.setAttribute('d', d));
  const stop = () => { if (playing.get(svg) !== stop) return; playing.delete(svg); cancelAnimationFrame(frame); show(0, 0); };
  // Someone walking sets off and slows down; a lift already has its pauses.
  const pace = t => !kind.walk ? t : (t < ramp ? t * t / (2 * ramp) : t > 1 - ramp ? 1 - ramp - (1 - t) ** 2 / (2 * ramp) : t - ramp / 2) / (1 - ramp);
  const next = now => {
    began ??= now;
    const t = (now - began) / (kind.time * count * 1000);
    if (t >= 1 || !svg.isConnected) return stop();
    show(pace(t) * count % 1, 1 + Math.floor((now - began) / 140) % 5);
    frame = requestAnimationFrame(next);
  };
  playing.set(svg, stop); frame = requestAnimationFrame(next);
  return stop;
}
