// The Field Guide's pen figures: grown people of different ages, sketched in one ink, who show each movement.
// A pose is a few numbers (hip, lean, hands, feet). Knees and elbows are solved from them, so limbs keep
// their length and planted feet stay put. Every part is a closed outline filled with paper, drawn from
// the far side to the near side, so nearer parts simply cover what lies behind them.
import {calm} from './variant-guide-pen.mjs';

const FLOOR = 110, RAD = Math.PI / 180, {sin, cos, hypot, min, max, PI} = Math;
const n = value => Math.round(value * 10) / 10;
export const at = p => `${n(p[0])} ${n(p[1])}`;
export const add = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k];
export const mix = (a, b, t) => Array.isArray(a) ? a.map((v, i) => mix(v, b[i], t)) : a + (b - a) * t;
export const unit = (a, b) => { const l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
export const smooth = t => t * t * (3 - 2 * t);
const lean = (angle, length) => [sin(angle * RAD) * length, -cos(angle * RAD) * length];

// Pen paths are lists of points until the last moment, so limbs can be bent and widened.
export const quad = (a, c, b, count = 7) => Array.from({length: count}, (_, i) => mix(mix(a, c, i / count), mix(c, b, i / count), i / count));
export const loop = points => points.flatMap((p, i) => {
  const m = points.length, before = points[(i + m - 1) % m], next = points[(i + 1) % m], after = points[(i + 2) % m];
  const c = add(p, add(next, before, -1), 1 / 6), e = add(next, add(after, p, -1), -1 / 6);
  return Array.from({length: 6}, (_, k) => { const t = k / 6, s = 1 - t; return [0, 1].map(j => s * s * s * p[j] + 3 * s * s * t * c[j] + 3 * s * t * t * e[j] + t * t * t * next[j]); });
}).concat([points[0]]);
export const ink = points => `M${points.map(at).join('L')}`;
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

/** The outline of a limb around its bones. Widths run from start to end, for the front and for the back. */
export function tube(line, front, back = front, z = 1, round = true) {
  const last = line.length - 1;
  const wide = list => line.map((_, i) => { const s = i / last * (list.length - 1), k = min(Math.floor(s), list.length - 2); return mix(list[k], list[k + 1], s - k) * z; });
  const widths = [wide(front), wide(back)], normal = i => { const [x, y] = unit(line[max(0, i - 1)], line[min(last, i + 1)]); return [y, -x]; };
  // Where a joint bends hard the inner edges cross; those points are left out, which leaves a natural crease.
  const clear = p => line.every((q, j) => hypot(p[0] - q[0], p[1] - q[1]) > min(widths[0][j], widths[1][j]) - .5);
  const [a, b] = [1, -1].map((way, k) => line.map((p, i) => add(p, normal(i), way * widths[k][i])).filter(clear)), n0 = normal(0), top = [n0[1], -n0[0]], r = widths[0][0], q = widths[1][0];
  const cap = round ? [-70, -46, -23, 0, 23, 46, 70].map(k => add(add(line[0], n0, sin(k * RAD) * (k < 0 ? q : r)), top, cos(k * RAD) * (r + q) / 2)) : [];
  return [...cap, ...a, ...b.reverse()];
}
export const shut = points => `${ink(points)}Z`;

// Heads are drawn 20 units tall and stamped at their real size: about a seventh of the person.
export const SIZE = .7;
export const HEAD = 'M-9 -2.4C-8.8 -7.4 -5 -10.3 0 -10.3C4.4 -10.3 7.4 -8 7.8 -4.6C8.1 -3.6 8.3 -3 8.1 -2.2C7.9 -1.5 7.9 -1.1 8.2 -.4C8.8 .8 9.7 1.8 10 2.7C10.1 3.4 9.4 3.7 8.5 3.8C8.4 4.4 8.9 4.7 8.8 5.2C8.7 5.6 8.3 5.7 8.3 5.9C8.7 6.3 8.7 6.8 8.3 7.1C7.9 7.4 8.2 7.9 8.2 8.6C8.1 9.9 6.9 10.4 5.5 10.2C3 9.8 .4 8.8 -1.6 7.2C-3.4 6.8 -5 6 -6.2 4.6C-8 3 -9.1 .4 -9 -2.4Z';
const EAR = 'M-1.4 -1.2C-2.8 -2.4 -4.6 -1.4 -4.2 .4C-4 1.8 -3.2 2.9 -2.2 2.6C-1.6 2.4 -1.6 1.8 -1.4 1.4';
const AWAKE = 'M5.4 -1.3L5.4 -.5M4 -3.5C5 -4 6.2 -4 7 -3.6M8.2 5.8C7.4 6 6.6 5.9 6 5.5', RESTING = 'M4.4 -.9C5 -.4 6 -.4 6.6 -.9M4 -3.3C5 -3.8 6.2 -3.8 7 -3.4M8.2 5.8C7.4 6 6.6 5.9 6 5.5';
const QUIET = 'M8.2 5.8C7.4 6 6.6 5.9 6 5.5';
const GLASSES = 'M3.9 -2L7.5 -2C7.7 .4 6.9 1.3 5.7 1.3C4.4 1.3 3.7 .3 3.9 -2ZM3.9 -1.5L-1.6 -1.1';
/** Who the figures are: hair as an outline, the strokes inside it, and what else they wear. Dark hair is filled with ink. */
export const WHO = {
  short: {dark: 1, shorts: 1, hair: 'M7.3 -6.2C7.6 -9 5.6 -11.6 1.6 -11.9C-4 -12.3 -9.5 -9.4 -10 -3.6C-10.2 -.8 -9.2 2 -7.2 3.9C-6.6 2.4 -6 1.4 -4.9 .8C-5 -.8 -4 -2 -2.4 -2.2C-1.2 -3 -1 -4.6 .2 -5.8C2.6 -5.4 5.2 -5.4 7.3 -6.2Z', strands: 'M4.6 -8.6C2.4 -10 -.6 -10 -3 -8.8M-5 -8.4C-6.6 -7.2 -7.6 -5.6 -7.8 -3.8'},
  tied: {dark: 1, hair: 'M7.4 -6C7 -9.8 3.2 -11.7 -1 -11.4C-6.4 -11 -9.9 -7.4 -9.9 -2.8C-12.6 -4 -15 -2 -14.6 .8C-14.2 3.4 -11 4.4 -9 2.4C-8.4 1.6 -8.2 .8 -8.3 0C-6.2 .2 -4.6 -.6 -2.8 -2.2C-.8 -4.4 3 -5.4 7.4 -6Z', strands: 'M4 -8.2C.4 -9.4 -4.6 -7.6 -7.6 -2.6M-10 -.6C-11 -1.4 -12.4 -1 -12.6 .4'},
  silver: {hair: 'M7.7 -5.4C9.2 -9 6 -12.4 1.4 -12.7C-5 -13.4 -11 -9.6 -11.1 -3C-11.2 .4 -9.8 3.6 -7 5.2C-6 3.8 -5.4 2.4 -5 1C-5.2 -1 -4 -2.2 -2.4 -2.4C-1.4 -3.6 -.6 -5 .8 -6.2C2.8 -5.2 5.4 -4.8 7.7 -5.4Z', strands: 'M.8 -6.2C1.6 -8 3.4 -9.2 5.6 -9.4M-2.4 -5.4C-2 -8 -.4 -10 2 -10.8M-6.2 -1.6C-7 -4.8 -5.6 -8.2 -3 -10M-7.6 1.8C-9 -.6 -9 -3.4 -8 -5.6'},
  receding: {glasses: 1, hair: 'M-4.6 -8.4C-8 -8.8 -10.7 -6 -10.6 -2.2C-10.6 1 -9.6 3.4 -7.2 4.8C-6.2 3.4 -5.4 2.2 -5 .8C-5.2 -1 -4 -2.2 -2.6 -2.4C-2.4 -4.4 -3 -6.8 -4.6 -8.4Z', strands: 'M-7.2 1.2C-8.6 -1 -8.6 -4 -7.4 -6.2'},
  bob: {hair: 'M7.7 -5.2C8.8 -9.6 4.8 -12.8 -.6 -12.7C-7.4 -12.6 -12 -7.8 -11.9 -1.2C-11.8 2.6 -11.8 5.8 -10 8.4C-6.6 9.4 -3.2 8.4 -1.6 6C-.6 3 -1.4 -.4 -.4 -3.6C1.8 -4.2 5.4 -4.4 7.7 -5.2Z', strands: 'M-.4 -3.6C-3 -4 -5.4 -1.6 -5 6.6M-2.4 -10C-6.8 -8.4 -9 -4.4 -8.6 5M3.8 -6C2.6 -8 .8 -9.4 -1.4 -9.8', bare: 1}
};
const WEARS = {warmup: 'silver', squat: 'tied', pull: 'receding', push: 'short', single: 'silver', carry: 'bob', mobility: 'tied', deadbug: 'short', cooldown: 'receding', settle: 'bob', spine: 'silver', hips: 'receding', shoulders: 'silver', rest: 'tied'};

const SHOE = 'M-3.9 -2.4C-4.6 -.4 -4.7 2.4 -4.2 4L10.2 4C11 3.2 10.6 1.4 8.8 .8C6.6 .2 4.4 -1 3.2 -2.6Z';
const FIST = 'M-2.6 -2.2C-1.4 -3.2 1.6 -3.2 2.6 -2.2C3.4 -1 3.4 1.4 2.4 2.4C1 3.2 -1.6 3.2 -2.6 2.2C-3.4 1 -3.4 -1 -2.6 -2.2Z';
const PALM = 'M-3.2 1.9C-2.6 2 -2 2.1 -1.6 2.5C-1 3.3 .6 3 1.2 2.1C2.6 2.2 4.4 2 5.6 1.4C6.8 .8 6.9 -.6 5.8 -1.2C3.6 -2.2 -.8 -2.4 -3.2 -1.9';
export const PLATES = 'M-5.2 -4.7L-4.4 -4L-4.4 4L-5.2 4.7L-7.6 4.7L-8.4 4L-8.4 -4L-7.6 -4.7ZM5.2 -4.7L4.4 -4L4.4 4L5.2 4.7L7.6 4.7L8.4 4L8.4 -4L7.6 -4.7ZM-9.9 -1.4L-8.4 -1.4L-8.4 1.4L-9.9 1.4ZM9.9 -1.4L8.4 -1.4L8.4 1.4L9.9 1.4ZM-4.4 -1L4.4 -1L4.4 1L-4.4 1Z';
const BELL = 'M-3.4 5.4L3.4 5.4C6.6 7.4 7 12 4.4 14.6L-4.4 14.6C-7 12 -6.6 7.4 -3.4 5.4Z', HANDLE = 'M-3.6 6C-5 1.6 -4 -.2 0 -.2C4 -.2 5 1.6 3.6 6';

/** Finds every joint of one pose: the figures and any larger drawing of them start here. */
export function solve(kind, pose) {
  const {z = 1} = kind, {h, l, c, t, a, b, f, g} = pose, front = [cos(l * RAD), sin(l * RAD)], neck = add(h, lean(l, 31 * z)), bend = add(mix(h, neck, .5), front, c * 2);
  // A point on the trunk: k from hip to neck, w towards the front.
  const side = (k, w) => add(mix(mix(h, bend, k), mix(bend, neck, k), k), front, w * z), shoulder = side(.9, -.4);
  // Heel up turns about the ball of the foot; toes up turns about the ankle.
  const foot = ([x, y, pitch]) => {
    const r = pitch * RAD, u = [cos(r), sin(r)], v = [-sin(r), cos(r)], ankle = pitch > 0 ? add(add([x + 6.5, y], u, -6.5), v, -4) : [x, y - 4];
    return {ankle, u, v, turn: pitch};
  };
  const feet = [foot(f), foot(g)], leg = (from, to) => reach(from, to, 23.8 * z, 23.4 * z, 1), arm = (to, fixed) => reach(shoulder, fixed ? to : add(shoulder, to), 17.8 * z, 17.6 * z, -1);
  return {neck, side, shoulder, feet, face: add(add(neck, lean(mix(l, t, .7), 9.8 * z)), [cos(t * RAD), sin(t * RAD)], 1.9 * z), legs: [leg(h, feet[0].ankle), leg(add(h, front), feet[1].ankle)], arms: [arm(a, kind.fixed), arm(b, kind.fixed || kind.leaning)]};
}

/** The outlines of one person in one pose. Both the small figures and the large drawing are made of these. */
export function parts({z = 1, open = []}, pose, {side, feet, legs, arms, face, neck}, who) {
  const {t, e = 0} = pose, put = d => stamp(d, face, t, SIZE * z), spot = (x, y) => add(add(face, [cos(t * RAD), sin(t * RAD)], x * SIZE * z), [-sin(t * RAD), cos(t * RAD)], y * SIZE * z);
  // The shirt hangs over the hips, and rides up when they bend.
  const down = unit(neck, side(0, 0)), out = unit(legs[0].from, legs[0].joint), hem = .05 - .17 * max(0, down[0] * out[0] + down[1] * out[1]);
  const lines = legs.map(l => limb(l, 1)), reaches = arms.map(l => limb({...l, end: mix(l.joint, l.end, .9)}, -.7));
  const leg = line => shut(who.shorts ? tube(line, [5.4, 5.2, 4.6, 3.9, 3.3, 2.7, 2.3], [5.4, 5.4, 4.6, 3.6, 4.7, 3.5, 2.3], z) : tube(line, [5.9, 6, 5, 4.4, 4, 3.8, 3.7], [7, 6.4, 5, 4.2, 4.5, 4, 3.8], z));
  const shorts = line => who.shorts ? shut(tube(line.slice(0, 7), [5.9, 6, 6], [7, 6.6, 6.2], z)) : '';
  // A hand holds something, or lies open: along the arm, or at the angle of whatever it rests on.
  const hand = ({joint, end}, flat) => { const u = unit(joint, end); return flat === undefined ? stamp(FIST, end, 0, z) : stamp(PALM, end, flat === 'arm' ? Math.atan2(u[1], u[0]) / RAD : flat, z); };
  return {
    lines, reaches,
    leg: lines.map(leg), shorts: lines.map(shorts), shoe: feet.map(({ankle, turn}) => stamp(SHOE, ankle, turn, z)), sole: feet.map(({ankle, turn}) => stamp('M-4.4 2.3L10.4 2.5', ankle, turn, z)),
    arm: reaches.map(line => shut(tube(line, [3.6, 3.7, 3.2, 3, 2.9, 2.4, 1.9], [3.6, 3.5, 3.3, 3.2, 2.8, 2.3, 1.9], z))), sleeve: reaches.map(line => shut(tube(line.slice(0, 7), [4.3, 4.5, 4.4], [4.5, 4.5, 4.4], z))),
    hand: arms.map((l, i) => hand(l, open[i])),
    neck: shut([side(.86, -4), side(.96, -4), spot(-6.6, 4), spot(-3, 1), spot(2.6, 6), spot(1.4, 8.6), side(.96, 3.4), side(.86, 4)]),
    shirt: shut(loop([side(hem, -5.7), side(.22, -5.2), side(.5, -5.9), side(.78, -6.9), side(.93, -5.8), side(1.01, -3), side(.965, 2.9), side(.86, 5.7), side(.68, 7 + e * .5), side(.38, 6 + e), side(.14, 6.1 + e * .4), side(hem, 5.9)])),
    head: put(HEAD), hair: put(who.hair), strands: put(who.strands), face: put((who.glasses ? QUIET : pose.r ? RESTING : AWAKE) + (who.bare ? '' : EAR)), glasses: who.glasses ? put(GLASSES) : ''
  };
}

/** Everything the pen needs for one pose, as path data in layer order. */
function draw(kind, pose, tick = 0, hair = kind.hair) {
  const wob = k => (sin(k * 91.7 + tick * 47.3) * 9973 % 1) * .4, sk = solve(kind, pose), who = WHO[hair] ?? WHO[kind.hair], p = parts(kind, pose, sk, who);
  const hold = kind.holds?.map(([thing, i, [x, y] = [0, 0], turn = 0]) => { const to = add(sk.arms[i].end, [x, y]); return thing === 'bell' ? [stamp(BELL, to), stamp(HANDLE, to), i] : [stamp(PLATES, to, turn), '', i]; }) ?? [];
  const held = (i, k) => hold.filter(item => item[2] === i).map(item => item[k]).join('');
  const scene = kind.scene?.(pose, {hand: sk.arms[0].end, back: sk.arms[1].end, foot: sk.legs[0].end, face: sk.face}) ?? {};
  return [
    scene.ground ?? `M${kind.from ?? 14} 112.4C40 ${n(111.6 + wob(1))} 76 ${n(113.2 + wob(2))} ${kind.to ?? 106} 112.2`, scene.behind ?? '',
    held(1, 1), held(1, 0), p.arm[1], p.hand[1], p.sleeve[1], p.leg[1], p.shoe[1], p.shorts[1],
    p.leg[0], p.shoe[0], p.shorts[0], p.neck, p.shirt, p.head, p.face, p.glasses, p.hair, p.strands,
    scene.front ?? '', held(0, 1), held(0, 0), p.arm[0], p.sleeve[0], p.hand[0], scene.marks ?? ''
  ];
}

// How each layer is drawn: line width, what it is filled with, and its opacity if it lies further away.
// The tones are mixes of the page's own pen and paper, so the figures follow any change of palette.
const PAPER = 0, SHADE = 14, CLOTH = 20, FAR = 34, INK = 100, LINE = 1.75;
const LAYERS = [
  [2], [2.2, , .6], [2.2], [1, INK], [LINE, SHADE], [LINE, SHADE], [LINE, SHADE], [LINE, FAR], [LINE, SHADE], [LINE, FAR],
  [LINE, CLOTH], [LINE, PAPER], [LINE, CLOTH], [LINE, PAPER], [LINE, PAPER], [1.6, PAPER], [1.15], [1], [1.3, 'hair'], [.9],
  [2.4], [2.2], [1, INK], [LINE, PAPER], [LINE, PAPER], [LINE, PAPER], [1.8]
];
const tone = amount => `fill:color-mix(in srgb,currentColor ${amount}%,var(--g-paper,#fffefb))`;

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
const stride = ({half = 16, climb = 0, x = 56, y = FLOOR, tall = 48.2, tilt = 3, arm = 34, arms}) => u => {
  const step = phase => {
    const p = phase % 1, k = p < .6 ? p / .6 : (p - .6) / .4, planted = p < .6, way = planted ? 1 - 2 * k : 2 * smooth(k) - 1;
    const pitch = planted ? (k < .16 ? -14 * (1 - k / .16) : k > .62 ? 36 * smooth((k - .62) / .38) : 0) : 36 * (1 - smooth(min(1, k * 1.5))) - 14 * smooth(k);
    return [x + half * way, y - climb * (way - 1) - (planted ? 0 : (5 + climb) * sin(PI * k)), climb ? max(0, pitch) : pitch];
  };
  const swing = turn => { const r = turn * 22 * RAD; return [sin(r) * arm + 1, cos(r) * (arm + .3 - max(0, turn) * 2.6)]; }, wave = cos(2 * PI * u);
  return {h: [x, y - tall - (climb ? .7 : 1.3) * sin(2 * PI * u) ** 2], l: tilt, c: 0, t: 1, f: step(u), g: step(u + .5), a: swing(-wave), b: swing(wave), u, ...arms?.(wave, swing)};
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

const still = {h: [56, 59.3], l: 2, c: 0, t: 1, a: [1.5, 34.6], b: [4, 34], f: [54, FLOOR, 0], g: [60, FLOOR, 0]};
const squat = {...still, h: [40, 81], l: 32, c: -.4, t: 8, a: [14, 10], b: [15, 9], f: [56, FLOOR, 0], g: [62, FLOOR, 0]}, stand = {h: [56, 59.4], l: 3, c: 0, t: 2};
const lying = {h: [62, 104], l: -90, c: 0, t: -86, a: [2, -34], b: [7, -33.6], f: [88, FLOOR, 0], g: [95, FLOOR, 0]};
const split = {...still, h: [55, 83], l: 3, a: [-6, 34], b: [8, 34], f: [79, FLOOR, 0], g: [16, FLOOR, 55]};
const seated = {h: [44, 87.6], l: 1, c: 0, t: 1, a: [21, 24], b: [24, 23], f: [66, FLOOR, 0], g: [73, FLOOR, 0], e: 0, r: 1, m: 1};
const plank = angle => ({h: add([15, 102], lean(angle, 46.6)), l: angle, t: angle - 10});
const hang = angle => ({h: add([76, 106], lean(-angle, 46.6)), l: -angle, t: 2 - angle * .5});
/** A calm breath out: two light lines that grow. */
const breath = ({m}, {face}) => stamp('M0 0C3 -1.6 5.6 -1.6 9 -.4M1 3.6C3.6 2.8 5.4 3.2 7.6 4.4', add(face, [11 + m * 3, 3]), 0, .7 + m * .4);
const chair = 'M27 58C26 72 28 84 29 96L56 96M30 96L28 111M53 96L55 111';

const FIGURES = {
  warmup: {time: 1.8, open: ['arm', 'arm'], pose: stride({}), walk: 1, scene: p => ({ground: passing(p)})},
  'squat dumbbells': {time: 2.1, pose: rep(squat, {...stand, a: [13, 11], b: [14, 10]}), holds: [['weight', 0, [1.6, 5], 90]]},
  'squat bodyweight': {time: 2.1, open: ['arm', 'arm'], pose: rep({...squat, h: [41, 80], l: 30, a: [34, 3], b: [34, 0]}, {...stand, a: [5, 34], b: [8, 33]}), scene: () => ({behind: 'M17 55C16 70 18 80 19 91L40 91M20 91L18 111M38 91L40 111'})},
  'squat gym': {
    time: 2.1, to: 114, pose: rep({h: [47, 93], l: -44, c: 0, t: -26, a: [16, 24], b: [19, 23], f: [76, 78, -122], g: [78, 81.5, -122]}, {f: [87, 70.9, -122], g: [89, 74.4, -122]}, .4, .5),
    scene: (p, {foot}) => ({behind: 'M12 66L40 104L60 104M36 104L32 111M58 104L112 68.6L112 111', front: ink([add(foot, [-2.5, -15]), add(foot, [10.6, 5.2])]) + ink([add(foot, [7.6, -8]), add(foot, [12, -1])])})
  },
  'pull dumbbells': {
    time: 2, leaning: true, open: [, 0], pose: rep({h: [43, 60], l: 72, c: -.4, t: 56, a: [-7, 12], b: [76, 84], f: [37, FLOOR, 0], g: [14, 87, 78]}, {a: [2, 34.4], t: 60}, .55, .62), holds: [['weight', 0]],
    scene: () => ({behind: 'M16 89L98 89M27 89L25 111M88 89L90 111'})
  },
  'pull gym': {
    time: 2, to: 114, pose: rep({h: [32, 86], l: -4, c: 0, t: 0, a: [9, 17], b: [13, 16], f: [74, 96, -80], g: [78, 97, -80], w: 9}, {l: 12, c: -.6, t: 6, a: [32, 9], b: [33, 8], w: 0}, .55, .62),
    scene: (p, {hand}) => ({behind: `M18 96L46 96M24 96L22 111M40 96L42 111M84 80L87 103L97 111M97 111L97 48L111 48L111 111${stack(99.5, p.w)}`, front: `M${at(add(hand, [1, -5]))}l0 10M${at(add(hand, [1, 0]))}L97 74`})
  },
  'pull bodyweight': {
    time: 2, to: 116, fixed: true, pose: rep({...hang(20), c: 0, a: [74, 54], b: [76, 52], f: [76, FLOOR, 0], g: [82, FLOOR, 0]}, hang(6)),
    scene: (p, {hand}) => ({behind: 'M102 24L102 111M102 24L115 17L115 111', front: `M${at(hand)}C82 55 92 52 97 55C100 58 94 61 ${at(add(hand, [0, 3]))}M97 56.5l5 0`})
  },
  'push dumbbells': {time: 2, from: 4, to: 114, pose: rep(lying, {a: [14, -17], b: [18, -17]}, .56, .63), holds: [['weight', 0]]},
  'push gym': {
    time: 2, from: 7, pose: rep({h: [46, 84], l: -3, c: 0, t: 0, a: [34, 4], b: [34, 2], f: [69, FLOOR, 0], g: [76, FLOOR, 0], w: 9}, {a: [15, 6], b: [16, 4], w: 0}, .56, .63),
    scene: (p, {hand}) => ({behind: `M10 111L10 66L24 66M24 111L24 12C24 9 26 7 29 7L66 7M35 46L37 90M24 68L34 68M36 95L60 95M48 95.6L48 111${stack(12, p.w)}M66 7L${at(hand)}`, front: `M${at(add(hand, [1, -5]))}l0 10`})
  },
  'push bodyweight': {
    time: 2, open: [0, 0], fixed: true, pose: rep({...plank(49), c: 0, a: [87, 81], b: [91, 81], f: [9, FLOOR, 50], g: [11, FLOOR, 50]}, plank(60), .56, .63),
    scene: () => ({behind: 'M78 85.6L114 85.6M84 86L82 111M108 86L110 111'})
  },
  single: {time: 2, pose: rep({...split, a: [13, 10], b: [14, 9]}, {h: [54, 70]})},
  'single dumbbells': {time: 2, pose: rep(split, {h: [54, 70]}), holds: [['weight', 0]]},
  'single bodyweight': {
    time: 2.2, z: .86, open: ['arm', 'arm'], pose: steps({h: [54, 67.6], l: 10, c: 0, t: 3, a: [-10, 27], b: [14, 24], f: [74, 94, 0], g: [38, FLOOR, 24]}, [.4, {h: [72, 51.4], l: 3, a: [3, 29], b: [3, 29], g: [68, 92, 6]}], [.5, {h: [72, 51.4], l: 3, a: [3, 29], b: [3, 29], g: [70, 94, 0]}], [.75, {h: [62, 60], l: 8, g: [48, 100, 24]}]),
    scene: () => ({behind: 'M60 97L108 97M62 97L62 111M106 97L106 111'})
  },
  carry: {time: 1.8, walk: 1, open: [, 'arm'], pose: stride({tilt: 2, arms: (wave, swing) => ({a: [-3 - wave, 34.6], b: swing(wave * .7)})}), holds: [['weight', 0]], scene: p => ({ground: passing(p)})},
  'carry gym': {time: 1.8, walk: 1, pose: stride({tilt: 1, arms: wave => ({a: [-8 - wave, 33.6], b: [11 + wave, 32.6]})}), holds: [['bell', 0], ['bell', 1]], scene: p => ({ground: passing(p)})},
  'carry bodyweight': {time: 2, walk: 1, open: ['arm', 'arm'], z: .86, pose: stride({half: 10.8, climb: 6.6, x: 56, y: 88, tall: 32, tilt: 8, arm: 28.6}), scene: p => ({ground: stairs(p)})},
  mobility: {time: 2.2, open: ['arm', 'arm'], pose: steps({h: [54, 83], l: -9, c: .8, t: -20, a: [17, -30], b: [21, -27], f: [80, FLOOR, 0], g: [15, FLOOR, 60]}, [.45, {h: [49, 84], l: 6, c: -.4, t: 10, a: [22, 25], b: [24, 23]}])},
  deadbug: {time: 2.2, open: ['arm', 'arm'], from: 4, to: 114, pose: steps({...lying, a: [3, -34.6], b: [-28, -21], f: [104, 96, -60], g: [82, 80, -30]}, [.5, {a: [-28, -21], b: [3, -34.6], f: [82, 80, -30], g: [104, 96, -60]}])},
  cooldown: {time: 3.4, open: [20, 20], pose: rep({...seated, h: [46, 87.6], l: 4}, {e: 1.8, l: 2, t: -2, m: 0}, .42, .5), scene: (p, j) => ({behind: 'M24 96L66 96M31 96L29 111M59 96L61 111', marks: breath(p, j)})},
  settle: {time: 3.4, open: [20, 20], pose: rep(seated, {e: 1.8, t: -2, m: 0}, .42, .5), scene: (p, j) => ({behind: chair, marks: breath(p, j)})},
  spine: {time: 2.6, open: [0, 0], fixed: true, pose: rep({h: [35, 81], l: 82, c: -4, t: 112, a: [66, 108], b: [71, 108], f: [13, 108, 60], g: [17, 108, 60]}, {c: 3.4, t: 48}, .45, .55)},
  hips: {time: 2.6, open: [30, 30], fixed: true, pose: steps({...squat, a: [88, 63], b: [90, 62]}, [.3, {h: [43, 85], l: 28}], [.6, {h: [48, 82], l: 23}]), scene: () => ({behind: 'M91 62C92 74 90 80 90 90L112 90M91 90L89 111M110 90L112 111'})},
  shoulders: {time: 2.2, open: [-80, -80], pose: steps({...still, a: [27, -21], b: [29, -19]}, [.5, {a: [26, 0], b: [28, 2]}]), scene: () => ({behind: 'M91 8L91 111'})},
  rest: {time: 3.4, open: [8, 8], from: 4, to: 114, pose: rep({...lying, a: [32, -10], b: [30, -9], e: 0, r: 1, m: 1}, {e: 1.8, m: 0}, .42, .5), scene: (p, {face}) => ({marks: breath(p, {face: add(face, [-8, -20])})})}
};
for (const [name, kind] of Object.entries(FIGURES)) kind.hair = WEARS[name.split(' ')[0]] ?? 'silver';
export const pick = (id, equipment) => FIGURES[`${id} ${equipment}`] ?? FIGURES[id] ?? FIGURES[`${id} dumbbells`] ?? FIGURES.warmup;
const safe = value => String(value).replace(/[^\w -]/g, '');

export function figure(id, {equipment = 'dumbbells', className = '', hair} = {}) {
  const kind = pick(id, equipment), who = WHO[hair] ?? WHO[kind.hair];
  const style = i => {
    if (i === 19 && who.dark) return ' stroke-width="1" style="stroke:var(--g-paper,#fffefb)" opacity=".45"';
    const [width, fill, opacity] = LAYERS[i], amount = fill === 'hair' ? who.dark ? 88 : 12 : (i === 10 || i === 7) && who.shorts ? i === 10 ? PAPER : SHADE : fill; return ` stroke-width="${width}"${amount === undefined ? '' : ` style="${tone(amount)}"`}${opacity ? ` opacity="${opacity}"` : ''}`;
  };
  return `<svg class="g-figure${className ? ` ${safe(className)}` : ''}" data-figure="${safe(id)}" data-equipment="${safe(equipment)}"${hair ? ` data-hair="${safe(hair)}"` : ''} viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${draw(kind, kind.pose(0), 0, hair).map((d, i) => `<path${style(i)} d="${d}"/>`).join('')}</svg>`;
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
