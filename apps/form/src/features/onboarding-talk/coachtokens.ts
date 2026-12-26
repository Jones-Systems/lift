// The coach's picture for "A talk with the coach": colours, drawing helpers, every shape and every timing.
// One world: x 0 is the coach's centre line, y 0 is the table edge, one unit is about a point on the welcome.
// Each layer is flat vector art that never changes while it moves; Coach.tsx only transforms and fades layers.
import { talkPalette, type Look } from './tokens';

export type Pt = readonly [number, number];
export type Shape = Readonly<{ d: string; fill?: string; stroke?: string; w?: number; o?: number; rule?: 'evenodd' }>;
export type Grad = Readonly<{ id: string; from: Pt; to: Pt; stops: readonly (readonly [number, string, number])[] }>;
export type Layer = Readonly<{ box: readonly [number, number, number, number]; shapes: readonly Shape[]; grads?: readonly Grad[] }>;

/* ---------------- drawing helpers ---------------- */

const n = (v: number) => (Math.round(v * 10) / 10).toString();

/** A smooth line through points; `k` is how round the corners are. */
export function curve(pts: readonly Pt[], closed = true, k = 1): string {
  const c = pts.length;
  const at = (i: number) => (closed ? pts[(i + c) % c] : pts[Math.max(0, Math.min(c - 1, i))]);
  let d = `M${n(pts[0][0])} ${n(pts[0][1])}`;
  for (let i = 0; i < (closed ? c : c - 1); i += 1) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const f = k / 6;
    d += `C${n(p1[0] + (p2[0] - p0[0]) * f)} ${n(p1[1] + (p2[1] - p0[1]) * f)} ${n(p2[0] - (p3[0] - p1[0]) * f)} ${n(p2[1] - (p3[1] - p1[1]) * f)} ${n(p2[0])} ${n(p2[1])}`;
  }
  return closed ? `${d}Z` : d;
}

function sample(pts: readonly Pt[], steps: number): { p: Pt; m: Pt; t: number }[] {
  const out: { p: Pt; m: Pt; t: number }[] = [];
  const c = pts.length;
  const at = (i: number) => pts[Math.max(0, Math.min(c - 1, i))];
  for (let i = 0; i < c - 1; i += 1) {
    const [a, b, e, f] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let j = i === 0 ? 0 : 1; j <= steps; j += 1) {
      const u = j / steps;
      const q = (x: 0 | 1) => 0.5 * (2 * b[x] + (e[x] - a[x]) * u + (2 * a[x] - 5 * b[x] + 4 * e[x] - f[x]) * u * u + (3 * b[x] - a[x] - 3 * e[x] + f[x]) * u * u * u);
      const v = (x: 0 | 1) => 0.5 * ((e[x] - a[x]) + 2 * (2 * a[x] - 5 * b[x] + 4 * e[x] - f[x]) * u + 3 * (3 * b[x] - a[x] - 3 * e[x] + f[x]) * u * u);
      const [dx, dy] = [v(0), v(1)];
      const len = Math.hypot(dx, dy) || 1;
      out.push({ p: [q(0), q(1)], m: [-dy / len, dx / len], t: (i + u) / (c - 1) });
    }
  }
  return out;
}
const poly = (pts: readonly Pt[]) => `M${pts.map((p) => `${n(p[0])} ${n(p[1])}`).join('L')}Z`;

/** A brush stroke: full in the middle, thin at the ends. `a` and `b` are the end widths as a share of `w`. */
export function stroke(pts: readonly Pt[], w: number, a = 0, b = 0): string {
  const s = sample(pts, 9);
  const half = (t: number) => (w / 2) * (Math.sin(Math.PI * t) ** 0.7 * (1 - (a * (1 - t) + b * t)) + a * (1 - t) + b * t);
  return poly([...s.map(({ p, m, t }): Pt => [p[0] + m[0] * half(t), p[1] + m[1] * half(t)]),
    ...s.reverse().map(({ p, m, t }): Pt => [p[0] - m[0] * half(t), p[1] - m[1] * half(t)])]);
}

/** A rounded form along a line with a width at each point: arms, fingers, handles. */
export function limb(pts: readonly Pt[], widths: readonly number[]): string {
  const s = sample(pts, 9);
  const half = (t: number) => {
    const x = t * (widths.length - 1); const i = Math.min(widths.length - 2, Math.floor(x)); const u = x - i;
    const e = u * u * (3 - 2 * u);
    return (widths[i] * (1 - e) + widths[i + 1] * e) / 2;
  };
  const cap = (q: { p: Pt; m: Pt }, r: number, sign: 1 | -1): Pt[] => {
    const start = Math.atan2(q.m[1] * sign, q.m[0] * sign);
    return Array.from({ length: 9 }, (_, i): Pt => { const g = start - (Math.PI * (i + 1)) / 10; return [q.p[0] + Math.cos(g) * r, q.p[1] + Math.sin(g) * r]; });
  };
  const last = s[s.length - 1];
  return poly([...s.map(({ p, m, t }): Pt => [p[0] + m[0] * half(t), p[1] + m[1] * half(t)]), ...cap(last, half(1), 1),
    ...[...s].reverse().map(({ p, m, t }): Pt => [p[0] - m[0] * half(t), p[1] - m[1] * half(t)]), ...cap(s[0], half(0), -1)]);
}

export function oval(cx: number, cy: number, rx: number, ry: number, deg = 0): string {
  const g = (deg * Math.PI) / 180; const x = Math.cos(g) * rx; const y = Math.sin(g) * rx;
  return `M${n(cx - x)} ${n(cy - y)}A${n(rx)} ${n(ry)} ${deg} 1 1 ${n(cx + x)} ${n(cy + y)}A${n(rx)} ${n(ry)} ${deg} 1 1 ${n(cx - x)} ${n(cy - y)}Z`;
}
const flip = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [-x, y]);
/** Part of a circle, from one angle to another (degrees, clockwise from the right). */
const arc = (x: number, y: number, r: number, a: number, b: number): Pt[] => Array.from({ length: 6 }, (_, i): Pt => { const g = ((a + ((b - a) * i) / 5) * Math.PI) / 180; return [x + Math.cos(g) * r, y + Math.sin(g) * r]; });
function blend(a: string, b: string, t: number): string {
  const u = Math.max(0, Math.min(1, t));
  const v = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(v(a, i) + (v(b, i) - v(a, i)) * u).toString(16).padStart(2, '0')).join('')}`;
}
const move = (pts: readonly Pt[], dx: number, dy: number): Pt[] => pts.map(([x, y]) => [x + dx, y + dy]);

/* ---------------- colour ---------------- */

const standardInk = {
  skin: '#A8643D', skinLight: '#C4824F', skinGlow: '#DC9C66', skinShade: '#8A4B31', skinDeep: '#6B3527', line: '#4E241D',
  palm: '#BE7E56', palmShade: '#9C5D3C', palmLine: '#87492F', blush: '#C65A43', nail: '#E3AE8C',
  hair: '#C4C7D1', hairLight: '#EEF0F2', hairShade: '#989DAF', hairDeep: '#6F7389', brow: '#5D5A60',
  white: '#FFF9F0', iris: '#4A2417', pupil: '#1F0F10', lip: '#934436', lipLight: '#B5604B', mouth: '#4C161B', tongue: '#C0594F', teeth: '#FFFAF2',
  shirt: '#1F6F66', shirtLight: '#3C9486', shirtShade: '#165750', shirtDeep: '#0E403C', gold: '#F6BB3F', goldShade: '#C98A2B',
  mug: '#FFFBF0', mugShade: '#E6D9BD', mugBand: '#4D7892', tea: '#B9541C',
  window: '#DDF3F5', windowDeep: '#BDE6EC', frame: '#FFFEFA', frameShade: '#EBCF9B', light: '#FFFBEA', leaf: '#559789', leafLight: '#A5D8CB', leafDeep: '#2F7263', leafShadow: '#9CCFC4', pot: '#F4A270', potShade: '#D9824E',
  shelf: '#E0A558', shelfShade: '#B97F3B', iron: '#315977', ironLight: '#4D7892', ironDeep: '#24465B',
};
export type CoachInk = typeof standardInk;
const clearInk: CoachInk = { ...standardInk, line: '#33120F', brow: '#37353B', skinDeep: '#5A291E', lip: '#7F3128', hairShade: '#7F859B', hairDeep: '#50546A' };
export const coachInk: Readonly<Record<Look, CoachInk>> = { standard: standardInk, clear: clearInk };

/* ---------------- the drawing ---------------- */

export const MOUTHS = ['smile', 'keen', 'soft', 'beam', 'grin', 'aside', 'ah', 'ee', 'oh', 'mm'] as const;
export type Mouth = (typeof MOUTHS)[number];
export const EYES = ['open', 'soft', 'down', 'happy', 'shut'] as const;
export type Eye = (typeof EYES)[number];

const FACE: Pt[] = [[0, -345], [44, -335], [69, -302], [74, -260], [71, -222], [59, -186], [35, -161], [0, -152], [-35, -161], [-59, -186], [-71, -222], [-74, -260], [-69, -302], [-44, -335]];
const EYE_X = 32; const EYE_Y = -249;

/** The opening between the lids: five points along the top from the inner corner, then three back along the bottom. */
function eyeHole(state: Eye): Pt[] | null {
  if (state === 'open') return [[-18, 4], [-10, -6.5], [1, -10.5], [12, -7], [19, 0.5], [11, 7.6], [0, 9.6], [-11, 8]];
  if (state === 'soft') return [[-18, 3.6], [-10, -5], [1, -8.6], [12, -5.6], [19, 0.6], [11, 5.4], [0, 6.8], [-11, 6]];
  if (state === 'down') return [[-18, 4.6], [-10, 0.8], [1, -0.8], [12, 0.6], [19, 3], [11, 7.6], [0, 9.2], [-11, 8.2]];
  return null;
}
/** Points are for the eye on the right of the picture, inner corner first; the other is its mirror. */
function eyes(state: Eye, c: CoachInk): Shape[] {
  const out: Shape[] = [];
  for (const side of [-1, 1] as const) {
    const put = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [side * (EYE_X + x), EYE_Y + y]);
    const skin: Pt[] = [[-26, 3], [-15, -14], [4, -18], [20, -11], [23, 1], [14, 12], [0, 14.5], [-14, 12.5]];
    const hole = eyeHole(state);
    const lash: Pt[] = hole ? [hole[0], hole[1], hole[2], hole[3], hole[4]] : state === 'happy' ? [[-18, 3.5], [-9, -6.2], [2, -9.4], [13, -5.4], [20, 3.5]] : [[-18, 2.6], [-9, 6.6], [2, 7.8], [12, 5.6], [20, 0]];
    const crease: Pt[] = state === 'open' ? [[-17, -5], [-8, -14], [3, -17], [14, -13], [22, -4]] : state === 'happy' ? [[-16, -5], [-7, -13], [3, -15.5], [14, -11.5], [22, -3]] : [[-17, -4.5], [-8, -13], [3, -15.6], [14, -12], [22, -3.6]];
    out.push({ d: curve(put(skin)) + (hole ? curve(put(hole)) : ''), fill: c.skin, rule: 'evenodd' });
    out.push({ d: curve(put([...crease, ...[...lash].reverse()])), fill: c.skinShade, o: 0.62 });
    out.push({ d: stroke(put(crease), 1.7, 0, 0), fill: c.skinDeep, o: 0.8 });
    out.push({ d: stroke(put([...lash, [lash[4][0] + 3.4, lash[4][1] - (state === 'shut' ? 3 : 2.4)]]), state === 'happy' ? 5.4 : 4.6, 0.25, 0.1), fill: c.line });
    if (hole) out.push({ d: stroke(put([[-13, hole[7][1] + 1], [0, hole[6][1] + 0.9], [14, hole[5][1] - 0.2]]), 1.5), fill: c.skinDeep, o: 0.75 });
    // The soft fold under a smiling eye, and laughter lines at its outer corner.
    const under = state === 'open' || state === 'down' ? 17.5 : state === 'shut' ? 16.5 : 14.5;
    out.push({ d: stroke(put([[-15, under - 3], [-2, under], [12, under - 3.4]]), 1.8), fill: c.skinShade });
    if (state === 'soft' || state === 'happy' || state === 'shut') {
      for (const line of [[[25.5, -4], [30, -7.6], [34, -9]], [[27, 1], [32, 0.4], [36.5, 1.4]], [[25.5, 6], [30, 8.6], [33.5, 12]]] as const) out.push({ d: stroke(put(line), 1.7, 0.4, 0), fill: c.skinDeep, o: 0.75 });
    }
  }
  return out;
}

function mouth(kind: Mouth, c: CoachInk): Shape[] {
  const m = (pts: readonly Pt[]) => move(pts, 0, -190);
  /** Smile folds from beside the nose. */
  const fold = (x: number, y: number, o: number): Shape[] => ([-1, 1] as const).map((s): Shape => (
    { d: stroke(m([[s * 23, -28], [s * (x - 1), -19], [s * (x + 2.5), -9], [s * (x + 0.5), y]]), 2.8, 0.1, 0), fill: s < 0 ? c.skinShade : c.skinDeep, o }));
  const chin = (y: number): Shape => ({ d: stroke(m([[-13, y], [0, y + 2.4], [13, y]]), 3.4), fill: c.skinShade, o: 0.9 });
  const open = (w: number, top: number, drop: number, corner: number, teeth: number, tongue: boolean, full = 0): Shape[] => [
    { d: curve(m([[-w - 2.5, corner - 0.6], [-w * 0.5, top - 5], [-5, top - 7.6], [0, top - 5.8], [5, top - 7.6], [w * 0.5, top - 5], [w + 2.5, corner - 0.6], [w * 0.84, drop * (0.22 + full * 0.3) + 3.6], [w * 0.5, drop * (0.74 + full * 0.16) + 5.4], [0, drop + 7], [-w * 0.5, drop * (0.74 + full * 0.16) + 5.4], [-w * 0.84, drop * (0.22 + full * 0.3) + 3.6]])), fill: c.lip },
    { d: curve(m([[-w * 0.52, drop * (0.74 + full * 0.16) + 2.6], [0, drop + 2.4], [w * 0.52, drop * (0.74 + full * 0.16) + 2.6], [w * 0.3, drop * 0.9 + 4.6], [0, drop + 5.6], [-w * 0.3, drop * 0.9 + 4.6]])), fill: c.lipLight },
    { d: curve(m([[-w, corner], [-w * 0.5, top], [0, top + 1.4], [w * 0.5, top], [w, corner], [w * 0.8, drop * (0.2 + full * 0.3)], [w * 0.46, drop * (0.76 + full * 0.16)], [0, drop + 0.6], [-w * 0.46, drop * (0.76 + full * 0.16)], [-w * 0.8, drop * (0.2 + full * 0.3)]])), fill: c.mouth },
    ...(tongue ? [{ d: oval(0, -190 + drop - 2.8, w * 0.4, 4.2), fill: c.tongue }] : []),
    ...(teeth > 0 ? [{ d: curve(m([[-w + 2.6, corner + 0.6], [-w * 0.5, top + 0.4], [0, top + 1.6], [w * 0.5, top + 0.4], [w - 2.6, corner + 0.6], [w * 0.74, corner + (top + teeth - corner) * 0.62], [w * 0.4, top + teeth * 0.94], [0, top + teeth + 2], [-w * 0.4, top + teeth * 0.94], [-w * 0.74, corner + (top + teeth - corner) * 0.62]])), fill: c.teeth }] : []),
  ];
  const closed = (w: number, up: number, low: number, line: Pt[]): Shape[] => [
    { d: curve(m([[-w, line[0][1]], [-w * 0.45, line[1][1] - up + 1], [-4.5, line[2][1] - up - 0.6], [0, line[2][1] - up + 0.8], [4.5, line[2][1] - up - 0.6], [w * 0.45, line[3][1] - up + 1], [w, line[4][1]], [w * 0.5, line[3][1] + low * 0.8], [0, line[2][1] + low], [-w * 0.5, line[1][1] + low * 0.8]])), fill: c.lip },
    { d: curve(m([[-w * 0.5, line[1][1] + 2.6], [0, line[2][1] + 2.8], [w * 0.5, line[3][1] + 2.6], [w * 0.36, line[3][1] + low * 0.72], [0, line[2][1] + low - 1.4], [-w * 0.36, line[1][1] + low * 0.72]])), fill: c.lipLight },
    { d: stroke(m(line), 3, 0.35, 0.35), fill: c.mouth },
  ];
  switch (kind) {
    case 'smile': return [...fold(37, -2, 0.8), ...open(27, 0, 11, -7, 7, false), chin(24.5)];
    // Listening: lips just parted in a pleased, interested smile. Caring: closed, corners well up.
    case 'keen': return [...fold(36, -4, 0.7), ...open(25, -1, 7, -8, 6, false), chin(20.5)];
    case 'soft': return [...fold(36, -5, 0.7), ...closed(28.5, 5.2, 9.6, [[-29.5, -9.6], [-14, -2], [0, 0.4], [14, -2], [29.5, -9.6]]), chin(18.5)];
    // A pleased smile that can be held; the laugh above it only passes through.
    case 'beam': return [...fold(39.5, -4, 0.85), ...open(30, -1.6, 12.4, -10, 8.6, false), chin(26)];
    case 'grin': return [...fold(40, -4, 0.95), ...open(31, -3, 16, -11, 9.4, true), chin(29)];
    case 'aside': return [...fold(33, -4, 0.5), ...closed(24, 5, 8.4, [[-20, 0.4], [-8, 0.8], [4, 0], [16, -3], [28, -9]]), chin(17)];
    case 'ah': return [...fold(36, 0, 0.65), ...open(21.5, -1, 9.6, -4.4, 5.4, false, 0.7), chin(23)];
    case 'ee': return [...fold(37, -1, 0.7), ...open(25.5, -0.6, 6.6, -6, 6, false), chin(20)];
    case 'oh': return [...fold(34, 0, 0.55),
      { d: curve(m([[-18.6, -3.2], [-10, -6.4], [-3.6, -8], [0, -7], [3.6, -8], [10, -6.4], [18.6, -3.2], [11.4, 5.8], [0, 8.8], [-11.4, 5.8]])), fill: c.lip }, { d: curve(m([[-8, 5], [0, 5.8], [8, 5], [5.2, 7.2], [0, 8], [-5.2, 7.2]])), fill: c.lipLight },
      { d: curve(m([[-12.4, -2.4], [-6, -3.8], [0, -3.4], [6, -3.8], [12.4, -2.4], [6.8, 2.8], [0, 4], [-6.8, 2.8]])), fill: c.mouth }, chin(19)];
    case 'mm': return [...fold(34, -2, 0.6), ...closed(25, 3.6, 6.6, [[-26, -5.6], [-12, -0.4], [0, 0.8], [12, -0.4], [26, -5.6]]), chin(16)];
  }
}

/** Many rounds as one shape, so their edges never show. */
const cloud = (rounds: readonly (readonly [number, number, number])[]) => rounds.map(([x, y, r]) => oval(x, y, r, r * 0.95)).join('');

/** Loose silver curls: one scalloped mass, shaded on the right and under the brow line, lit on the left, then drawn coils. */
function curls(c: CoachInk): { back: Shape[]; front: Shape[] } {
  const coil = (x: number, y: number, r: number, from: number, to: number, w: number, fill: string, o = 1): Shape => ({ d: stroke(arc(x, y, r, from, to), w, 0.05, 0.05), fill, o });
  const back: Shape[] = [
    { d: `${curve([[-78, -262], [-88, -320], [-60, -366], [0, -388], [62, -372], [90, -320], [78, -262], [40, -300], [-40, -300]])}${cloud([
      [-84, -276, 13], [-90, -296, 15], [-93, -320, 17], [-84, -345, 20], [-66, -366, 21], [-42, -380, 22], [-14, -390, 23], [16, -392, 23], [44, -384, 22], [68, -368, 21], [86, -346, 20], [94, -320, 17], [91, -296, 15], [85, -276, 13],
    ])}`, fill: c.hair },
    { d: cloud([[85, -276, 13], [91, -296, 15], [94, -320, 17], [86, -346, 20], [68, -367, 19], [76, -330, 20], [50, -374, 12], [62, -345, 18]]), fill: c.hairShade },
  ];
  const front: Shape[] = [
    { d: `${curve([[-76, -300], [-60, -340], [0, -372], [60, -344], [76, -300], [50, -322], [0, -332], [-50, -318]])}${cloud([
      [-76, -290, 11], [-70, -307, 14], [-55, -320, 14], [-38, -329, 14], [-19, -334, 14], [1, -334, 14], [21, -333, 14], [40, -327, 14], [57, -317, 14], [70, -303, 13], [77, -287, 10], [-70, -330, 17], [70, -326, 17],
    ])}`, fill: c.hair },
    { d: cloud([[77, -287, 10], [70, -303, 13], [57, -317, 14], [72, -324, 16], [58, -335, 14], [40, -327, 13], [82, -340, 14], [66, -352, 13]]), fill: c.hairShade },
    { d: cloud([[-86, -334, 11], [-76, -350, 13], [-60, -366, 13], [-42, -378, 13], [-20, -387, 11], [-66, -342, 13], [-48, -357, 13], [-28, -371, 12], [-82, -315, 9], [-3, -385, 9], [-52, -340, 9], [-34, -352, 8], [-70, -324, 8], [-13, -374, 8]]), fill: c.hairLight },
    ...([
      // lit edges
      [-76, -341, 14, 172, 312, 4, '#FFFFFF', 1], [-50, -368, 13, 176, 306, 4, '#FFFFFF', 1], [-20, -385, 12, 184, 312, 3.4, '#FFFFFF', 1], [-82, -314, 9, 160, 280, 3, '#FFFFFF', 0.9], [14, -388, 13, 196, 322, 3, c.hairLight, 1], [44, -378, 12, 204, 330, 2.6, c.hairLight, 0.8],
      // drawn coils: each turned a little differently, in the tone below the one it sits on
      [-64, -340, 10, -70, 130, 2.8, c.hairShade, 1], [-38, -358, 11, -40, 190, 2.8, c.hairShade, 1], [-84, -324, 8, -80, 110, 2.4, c.hairShade, 1], [-12, -368, 11, -70, 150, 2.8, c.hairShade, 1], [16, -364, 11, 20, 235, 2.8, c.hairShade, 1], [-24, -348, 9, 60, 260, 2.6, c.hairShade, 0.9],
      [-52, -323, 9, -30, 170, 2.6, c.hairShade, 1], [-27, -332, 8, -60, 150, 2.4, c.hairShade, 1], [2, -345, 10, -20, 200, 2.6, c.hairShade, 1], [27, -340, 9, 40, 250, 2.6, c.hairDeep, 0.6], [-72, -298, 8, -50, 150, 2.4, c.hairShade, 1], [-88, -298, 7, -70, 120, 2.2, c.hairShade, 1], [10, -330, 7, -40, 140, 2.2, c.hairShade, 0.9],
      [44, -360, 11, -10, 210, 2.8, c.hairDeep, 0.65], [70, -346, 10, 30, 240, 2.8, c.hairDeep, 0.7], [50, -334, 9, -40, 180, 2.6, c.hairDeep, 0.7], [84, -326, 9, 20, 220, 2.6, c.hairDeep, 0.7], [68, -314, 8, -50, 160, 2.4, c.hairDeep, 0.7], [82, -296, 8, 10, 210, 2.4, c.hairDeep, 0.7], [66, -366, 9, -30, 170, 2.4, c.hairDeep, 0.65], [92, -308, 6, 30, 210, 2.2, c.hairDeep, 0.6],
      [58, -352, 9, 196, 320, 2.2, c.hair, 0.9], [76, -334, 9, 200, 330, 2.2, c.hair, 0.9], [60, -322, 8, 190, 310, 2, c.hair, 0.9], [80, -308, 7, 200, 320, 2, c.hair, 0.8],
    ] as const).map(([x, y, r, from, to, w, fill, o]) => coil(x, y, r, from, to, w, fill, o)),
  ];
  return { back, front };
}

/** A leaf from its stem, `deg` clockwise from straight up. */
function leaf(x: number, y: number, len: number, wide: number, deg: number): { d: string; rib: string } {
  const g = (deg * Math.PI) / 180;
  const at = (a: number, b: number): Pt => [x + Math.cos(g) * a + Math.sin(g) * b, y + Math.sin(g) * a - Math.cos(g) * b];
  return { d: curve([at(0, 0), at(-wide * 0.42, len * 0.3), at(-wide * 0.4, len * 0.62), at(0, len), at(wide * 0.4, len * 0.62), at(wide * 0.42, len * 0.3)], true, 0.95), rib: stroke([at(0, 0), at(wide * 0.04, len * 0.5), at(0, len * 0.9)], 1.8, 0.6, 0) };
}

function build(look: Look) {
  const c = coachInk[look]; const p = talkPalette[look]; const quiet = look === 'clear';
  const hair = curls(c);
  const headBox = [-125, -425, 250, 300] as const;
  const faceBox = [-90, -300, 180, 165] as const;
  const torso: Shape[] = [
    // the back of the collar, then the neck, then the body, so the neck sits inside the shirt
    { d: curve([[-54, -146], [0, -158], [54, -146], [56, -120], [0, -110], [-56, -120]]), fill: c.shirtDeep },
    { d: curve([[-45, -214], [-43, -160], [-47, -140], [-62, -120], [-30, -84], [30, -84], [62, -120], [47, -140], [43, -160], [45, -214]]), fill: c.skin },
    { d: curve([[-45, -214], [-43, -164], [-32, -150], [-8, -142], [14, -130], [34, -108], [52, -104], [62, -120], [47, -140], [43, -160], [45, -214]]), fill: c.skinDeep, o: 0.72 },
    { d: stroke([[-30, -116], [-16, -108], [-5, -106]], 2.6), fill: c.skinShade }, { d: stroke([[34, -116], [18, -108], [6, -106]], 2.6), fill: c.skinDeep },
    { d: stroke([[-26, -148], [-21, -132], [-9, -114]], 2.4), fill: c.skinShade },
    { d: curve([[-55, -134], [-64, -126], [-104, -114], [-150, -100], [-186, -74], [-206, -34], [-213, 16], [-212, 54], [-200, 78], [-176, 84], [-156, 77], [-138, 72], [-126, 92], [-122, 112], [0, 116], [122, 112], [126, 92], [138, 72], [156, 77], [176, 84], [200, 78], [212, 54], [213, 16], [206, -34], [186, -74], [150, -100], [104, -114], [64, -126], [55, -134], [44, -110], [0, -88], [-44, -110]]), fill: c.shirt },
    { d: curve([[60, -130], [104, -114], [150, -100], [186, -74], [206, -34], [213, 16], [212, 54], [200, 78], [176, 84], [156, 77], [138, 72], [128, 80], [122, 74], [128, 40], [132, -10], [118, -52], [84, -82], [44, -92], [30, -96], [44, -110]]), fill: c.shirtShade },
    { d: curve([[-66, -126], [-104, -114], [-150, -100], [-186, -74], [-206, -34], [-213, 6], [-203, -20], [-186, -52], [-158, -76], [-110, -94]]), fill: c.shirtLight },
    // raglan seams and the pull of the cloth at the arms
    { d: stroke([[-58, -118], [-96, -84], [-128, -36], [-142, 10]], 2.6, 0.5, 0), fill: c.shirtShade }, { d: stroke([[58, -118], [96, -84], [128, -36], [142, 10]], 2.6, 0.5, 0), fill: c.shirtDeep },
    { d: stroke([[-142, 4], [-149, 40], [-150, 80]], 6, 0, 0.6), fill: c.shirtDeep }, { d: stroke([[142, 4], [149, 40], [150, 80]], 6, 0, 0.6), fill: c.shirtDeep },
    { d: stroke([[-140, 6], [-122, 12], [-98, 8]], 4), fill: c.shirtShade }, { d: stroke([[-146, 16], [-124, 30], [-100, 32]], 4), fill: c.shirtShade },
    { d: stroke([[140, 6], [120, 13], [98, 8]], 4), fill: c.shirtDeep }, { d: stroke([[-146, 8], [-166, -8], [-190, -14]], 4), fill: c.shirtShade }, { d: stroke([[146, 8], [168, -8], [192, -12]], 4), fill: c.shirtDeep },
    { d: stroke([[-52, 14], [-20, 24], [24, 20]], 3.4), fill: c.shirtShade },
    // ribbed collar
    { d: limb([[-51, -140], [-43, -116], [-24, -98], [0, -92], [24, -98], [43, -116], [51, -140]], [13, 15, 15, 15, 15, 15, 13]), fill: c.shirtLight },
    { d: curve([[58, -140], [51, -113], [30, -92], [4, -84], [6, -99], [24, -105], [38, -119], [45, -140]]), fill: c.shirt },
    ...[-1, 1].flatMap((d) => ([[48.6, -130], [44.6, -118], [38, -108.6], [29, -101], [18, -95.6], [6, -92.6]] as const).map(([x, y]): Shape => {
      const g = Math.atan2(y + 142, x); const [i, j] = [Math.cos(g) * 5, Math.sin(g) * 5];
      return { d: stroke([[d * (x - i), y - j], [d * x, y], [d * (x + i), y + j]], 1.8, 0.4, 0.4), fill: d < 0 ? c.shirt : c.shirtShade, o: 0.7 };
    })),
  ];
  // Hidden behind the table until the coach stands: the hem of the sweatshirt and denim trousers.
  const lower: Shape[] = [
    { d: curve([[-138, 40], [138, 40], [144, 120], [142, 168], [0, 178], [-142, 168], [-144, 120]], true, 0.7), fill: c.shirt },
    { d: curve([[126, 30], [138, 40], [144, 120], [142, 168], [106, 174], [112, 120]], true, 0.7), fill: c.shirtShade },
    { d: 'M-140 168C-60 180 60 180 140 168L146 440H6L0 262L-6 440H-146Z', fill: c.iron }, { d: 'M96 173L140 168L146 440H92C104 340 108 250 96 173Z', fill: c.ironDeep }, { d: stroke([[0, 196], [2, 232], [0, 268]], 3), fill: c.ironDeep },
    { d: limb([[-141, 164], [-70, 173], [0, 176], [70, 173], [141, 164]], [17, 18, 18, 18, 17]), fill: c.shirtLight }, { d: stroke([[-140, 154], [-70, 163], [0, 166], [70, 163], [140, 154]], 2.4), fill: c.shirtDeep, o: 0.7 },
    { d: stroke([[-120, 96], [-70, 116], [-10, 120]], 4), fill: c.shirtShade }, { d: stroke([[116, 104], [74, 122], [30, 124]], 4), fill: c.shirtDeep },
  ];
  const hoop = (x: number, fill: string): Shape => ({ d: `${oval(x, -212, 8.4, 9.4)}${oval(x, -212.6, 5, 6)}`, fill, rule: 'evenodd' });
  const head: Shape[] = [
    { d: oval(-76, -245, 11, 21, -8), fill: c.skin }, { d: oval(76, -245, 11, 21, 8), fill: c.skinShade },
    { d: stroke([[-79, -260], [-83.5, -246], [-77, -233]], 3), fill: c.skinDeep }, { d: stroke([[79, -260], [83.5, -246], [77, -233]], 3), fill: c.skinDeep },
    hoop(-79, c.gold), hoop(79, c.goldShade),
    { d: curve(FACE), fill: c.skin },
    { d: curve([[-68, -302], [-46, -334], [-14, -326], [-12, -306], [-26, -292], [-50, -288], [-70, -278]]), fill: c.skinLight },
    { d: curve([[-73, -256], [-64, -243], [-48, -237], [-36, -226], [-36, -212], [-46, -203], [-58, -202], [-67, -214], [-72, -234]]), fill: c.skinLight, o: 0.8 },
    { d: curve([[50, -332], [69, -302], [74, -260], [71, -222], [59, -186], [35, -161], [4, -152], [26, -170], [42, -190], [50, -208], [62, -224], [64, -244], [60, -262], [58, -290]]), fill: c.skinShade },
    ...[19, 16, 13, 10, 7].flatMap((r): Shape[] => [{ d: oval(-48, -215, r, r * 0.68, 12), fill: c.blush, o: 0.075 }, { d: oval(48, -214, r, r * 0.68, -12), fill: c.blush, o: 0.075 }]),
    { d: stroke([[-30, -304], [-6, -307], [20, -303]], 1.7), fill: c.skinShade, o: 0.6 }, { d: stroke([[-22, -295], [2, -297.5], [24, -294]], 1.7), fill: c.skinShade, o: 0.6 },
    { d: stroke([[-68, -204], [-56, -184], [-34, -164], [-10, -155.5]], 3), fill: c.skinGlow, o: 0.9 },
    { d: curve([[-11, -163], [0, -165], [10, -162], [4, -157], [-6, -157]]), fill: c.skinLight, o: 0.8 },
  ];
  const nose: Shape[] = [
    { d: curve([[6, -264], [7.5, -244], [10, -230], [18.5, -220], [17.5, -211], [8, -206.5], [-3, -206.5], [3, -213], [5, -224], [2.5, -240]]), fill: c.skinShade },
    { d: curve([[-2, -262], [1, -244], [2, -230], [3, -221], [-1, -215], [-8, -216], [-9, -222], [-5, -232], [-5, -248]]), fill: c.skinLight },
    { d: curve([[-1, -224], [0, -220], [-3, -217.6], [-6.4, -219.4], [-5, -223.6]]), fill: c.skinGlow },
    { d: stroke([[-14, -224], [-18.6, -216.5], [-15, -210], [-9.5, -209.6]], 2.4, 0, 0.5), fill: c.skinDeep }, { d: stroke([[9.5, -209.6], [15, -210], [18.6, -216.5], [14.5, -224]], 2.4, 0.5), fill: c.skinDeep },
    { d: stroke([[-10.5, -209.4], [-6.5, -211.2], [-2.6, -208.2]], 3), fill: c.line }, { d: stroke([[10.5, -209.4], [6.5, -211.2], [2.6, -208.2]], 3), fill: c.line },
  ];
  const brow: Pt[] = [[13, -272], [15, -279.5], [30, -286], [45, -285.5], [57, -278], [62, -270], [50, -276.5], [38, -279], [26, -277]];
  const hairs: Pt[][] = [[[16, -274], [20, -280], [27, -283]], [[24, -278], [30, -282.5], [38, -283.6]], [[34, -280], [42, -283.4], [50, -281]], [[45, -280], [52, -279.6], [58, -274.6]]];
  const table: Shape[] = [
    { d: 'M-760 60L-760 44C-520 14 -240 0 0 0C240 0 520 14 760 44L760 60Z', fill: p.table },
    { d: 'M-760 44C-520 14 -240 0 0 0C240 0 520 14 760 44L760 47.4C520 17.4 240 3.4 0 3.4C-240 3.4 -520 17.4 -760 47.4Z', fill: p.tableEdge, o: quiet ? 0.9 : 0.6 },
  ];
  /** Rolled sleeve at the elbow, resting on the table. */
  const sleeve = (s: 1 | -1): Shape[] => {
    const q = (pts: readonly Pt[]): Pt[] => (s === -1 ? pts.slice() : flip(pts));
    return [
      { d: curve(q([[-210, -14], [-202, -36], [-188, -54], [-170, -58], [-155, -50], [-150, -20], [-157, 8], [-184, 16], [-207, 9]])), fill: s === -1 ? c.shirt : c.shirtShade },
      ...(s === -1 ? [{ d: curve([[-210, -14], [-202, -36], [-188, -53], [-180, -52], [-193, -34], [-199, -12], [-198, 10], [-207, 8]]), fill: c.shirtLight }] : []),
      { d: stroke(q([[-196, -40], [-186, -28], [-177, -10]]), 4), fill: s === -1 ? c.shirtShade : c.shirtDeep }, { d: stroke(q([[-198, 6], [-184, -2], [-176, 2]]), 3.4), fill: s === -1 ? c.shirtShade : c.shirtDeep },
      { d: curve(q([[-170, -58], [-156, -58], [-145, -50], [-141, -24], [-146, 2], [-156, 11], [-168, 9], [-163, -20]])), fill: s === -1 ? c.shirtLight : c.shirt },
      { d: stroke(q([[-158, -56], [-151, -28], [-155, 8]]), 2.4), fill: s === -1 ? c.shirt : c.shirtShade },
    ];
  };
  const nail = (x: number, y: number, deg: number, o = 1): Shape => ({ d: oval(x, y, 3.8, 3, deg), fill: c.nail, o: 0.75 * o });
  const contact = (s: 1 | -1): Shape => ({ d: curve([[214, 10], [150, 4], [60, 6], [6, 12], [14, 21], [90, 24], [190, 23]].map(([x, y]): Pt => [x * s, y])), fill: p.tableEdge, o: quiet ? 0.2 : 0.42 });
  /** A finger drawn over the one before it, with a thin dark edge where they meet. */
  const finger = (pts: readonly Pt[], w: readonly number[], dx: number, dy: number): Shape[] => [
    { d: limb(move(pts.slice(1), dx, dy), w.slice(1).map((v) => v + 0.6)), fill: c.skinDeep, o: 0.85 }, { d: limb(pts, w), fill: c.skin },
  ];
  const armLeft: Shape[] = [
    { d: limb([[-168, -21], [-146, -23], [-112, -21]], [56, 53, 39]), fill: c.skin }, { d: stroke([[-152, 3], [-130, 1], [-104, -4]], 9), fill: c.skinShade }, { d: stroke([[-148, -46], [-128, -45], [-108, -38]], 4), fill: c.skinLight },
    ...sleeve(-1),
    // the mug sits in the hand: palm behind it, fingers round the front
    { d: curve([[-122, -40], [-104, -55], [-86, -56], [-72, -40], [-74, -8], [-96, 3], [-122, -2]]), fill: c.skin },
  ];
  const mug: Shape[] = [
    { d: 'M-40 -62C-24 -66 -14 -60 -14 -46C-14 -32 -24 -26 -41 -23L-41 -31C-28 -34 -22 -38 -22 -47C-22 -55 -29 -58 -40 -54Z', fill: c.mugShade },
    { d: 'M-92 -75C-91.4 -44 -89.6 -14 -86 3Q-84 8.4 -77 8.6H-51Q-44 8.4 -42 3C-38.4 -14 -36.6 -44 -36 -75Z', fill: c.mug },
    { d: 'M-51 -75H-36C-36.6 -44 -38.4 -14 -42 3Q-44 8.4 -51 8.6H-57C-52 -8 -49 -34 -51 -75Z', fill: c.mugShade, o: 0.75 },
    { d: 'M-91.6 -66C-76 -62.6 -52 -62.6 -36.4 -66L-36.8 -57.6C-52 -54.2 -76 -54.2 -91.2 -57.6Z', fill: c.mugBand },
    { d: oval(-64, -75, 28, 5.4), fill: c.mugShade }, { d: oval(-64, -74.2, 24.4, 3.9), fill: c.tea }, { d: stroke([[-82, -74], [-68, -72.6], [-52, -73.4]], 1.8), fill: MUG.teaTop, o: 0.9 },
  ];
  const grip: Shape[] = [
    ...([[-43, 14, -45], [-29.6, 14.6, -40], [-15.8, 14, -42], [-3.2, 12, -50]] as const).flatMap(([y, w, tip], i): Shape[] => [
      ...finger([[-104, y + 3], [-90, y - 1], [-70, y - 2], [tip, y + 1]], [w + 3, w + 2.4, w, w - 2], 0.6, i === 0 ? 1.2 : -1.6),
      { d: stroke([[-96, y - w / 2 + 3], [-84, y - w / 2 + 1.6], [-68, y - w / 2 + 1]], 2.6), fill: c.skinLight }, nail(tip - 0.6, y - 0.2, 0, i === 3 ? 0.8 : 1),
    ]),
    { d: stroke([[-120, -38], [-106, -50], [-90, -52]], 3.4), fill: c.skinLight },
  ];
  const armRight: Shape[] = [
    { d: limb([[168, -21], [142, -23], [100, -20]], [56, 53, 39]), fill: c.skin }, { d: stroke([[158, 1], [128, 1], [92, -1]], 12), fill: c.skinShade }, { d: stroke([[146, -46], [124, -45], [102, -38]], 3.4), fill: c.skinLight },
    ...sleeve(1),
    { d: limb([[92, -31], [74, -38], [55, -33]], [18, 15, 11]), fill: c.skinShade },
    { d: curve([[114, -40], [94, -44], [73, -39], [58, -28], [56, -8], [72, 5], [92, 6], [114, -1]]), fill: c.skin },
    ...finger([[80, -28], [60, -29], [38, -22], [22, -10]], [17, 16, 14, 11.6], -0.6, -1.6),
    ...finger([[80, -17], [58, -18], [32, -11], [13, 0]], [17, 16, 14.4, 11.8], -0.8, -1.8),
    ...finger([[82, -6], [62, -7], [38, 0], [21, 8]], [16, 15.4, 13.8, 11.2], -0.8, -1.8),
    ...finger([[86, 0], [70, 1], [52, 6], [39, 11]], [13, 13, 11.6, 9.6], -0.8, -1.7),
    nail(22, -10.8, -38), nail(13, -0.8, -36), nail(21, 7.2, -30), nail(39, 10.4, -26, 0.9),
    { d: stroke([[106, -40], [88, -42], [68, -35.6], [50, -31]], 3.2), fill: c.skinLight }, { d: stroke([[70, -23.6], [54, -23], [40, -18]], 2.2), fill: c.skinLight, o: 0.8 }, { d: stroke([[72, -11.6], [58, -11.6], [44, -7.6]], 2.2), fill: c.skinLight, o: 0.7 },
  ];
  // Raised for the wave: forearm from the elbow, and the open hand that turns at the wrist.
  const forearm: Shape[] = [
    { d: curve([[150, 14], [184, 6], [226, 14], [214, 23], [170, 23]]), fill: p.tableEdge, o: quiet ? 0.2 : 0.42 },
    { d: limb([[190, -30], [188, -96], [181, -172]], [60, 54, 35]), fill: c.palm }, { d: stroke([[212, -70], [206, -120], [194, -168]], 13), fill: c.palmShade }, { d: stroke([[163, -70], [164, -120], [166, -164]], 3.4), fill: c.skinGlow, o: 0.8 },
    { d: curve([[156, 6], [154, -40], [160, -68], [190, -78], [220, -68], [226, -40], [222, 6], [206, 17], [172, 17]]), fill: c.shirtShade },
    { d: stroke([[166, -10], [186, -20], [206, -40]], 4), fill: c.shirtDeep }, { d: stroke([[172, 8], [188, 0], [204, 2]], 3.4), fill: c.shirtDeep },
    { d: curve([[153, -58], [158, -76], [190, -86], [222, -76], [228, -58], [220, -48], [190, -55], [160, -48]]), fill: c.shirt }, { d: stroke([[158, -62], [190, -71], [222, -62]], 2.4), fill: c.shirtShade },
  ];
  const hand: Shape[] = [
    { d: limb([[164, -188], [148, -208], [135, -236]], [28, 20, 13]), fill: c.palm },
    { d: limb([[163, -236], [158, -268], [155, -296]], [18.5, 16.5, 13]), fill: c.palm }, { d: limb([[179, -240], [179, -276], [178, -308]], [18.5, 17, 13.4]), fill: c.palm },
    { d: limb([[195, -238], [198, -272], [201, -300]], [18, 16.4, 13]), fill: c.palm }, { d: limb([[208, -230], [215, -256], [221, -278]], [16.5, 14.6, 11.6]), fill: c.palm },
    { d: curve([[165, -166], [153, -194], [154, -228], [166, -244], [190, -247], [213, -236], [217, -208], [203, -176], [186, -160]]), fill: c.palm },
    { d: curve([[217, -236], [218, -206], [203, -172], [186, -164], [200, -188], [208, -212]]), fill: c.palmShade, o: 0.85 },
    { d: curve([[160, -204], [168, -210], [176, -198], [176, -182], [168, -172], [160, -184]]), fill: c.skinGlow, o: 0.35 },
    { d: stroke([[164, -224], [182, -217], [207, -225]], 2.4), fill: c.palmLine }, { d: stroke([[163, -211], [182, -207], [199, -193]], 2.4), fill: c.palmLine }, { d: stroke([[166, -222], [177, -206], [176, -182]], 2.4), fill: c.palmLine },
    ...([[[172, -238], [169, -252]], [[187, -240], [188, -254]], [[202, -236], [205, -249]]] as const).map((l): Shape => ({ d: stroke(l, 2, 0.6, 0), fill: c.palmLine })),
    ...([[156.6, -268, 4], [179, -276, 0], [198, -272, -6], [214.6, -254, -14]] as const).map(([x, y, g]): Shape => { const q = (g * Math.PI) / 180; return { d: stroke([[x - 5.6 * Math.cos(q), y + 5.6 * Math.sin(q)], [x, y + 1.4], [x + 5.6 * Math.cos(q), y - 5.6 * Math.sin(q)]], 1.7), fill: c.palmLine, o: 0.7 }; }),
    { d: stroke([[158, -240], [153, -270], [149.6, -294]], 2.4), fill: c.skinGlow, o: 0.8 }, { d: stroke([[146, -196], [136, -214], [129.4, -234]], 2.4), fill: c.skinGlow, o: 0.8 },
  ];
  /* the room */
  const pane = (x: number, w: number): Shape[] => [{ d: `M${x} -650H${x + w}V-186H${x}Z`, fill: 'url(#talkPane)' }];
  const potted = [[-214, -212, 74, 34, -58], [-204, -214, 92, 38, -28], [-196, -214, 104, 40, 0], [-188, -214, 90, 38, 30], [-180, -212, 70, 32, 60], [-202, -210, 58, 30, -80], [-188, -210, 56, 30, 82]] as const;
  const room: Shape[] = [
    ...(quiet ? [] : [{ d: 'M-128 -560L420 -420L420 -40L-128 -190Z', fill: 'url(#talkBeam)' }]),
    ...([[14, -560, 116, 158], [146, -523, 116, 158], [66, -384, 116, 158], [198, -347, 116, 158]] as const).map(([x, y, w, h]): Shape => ({ d: `M${x} ${y}L${x + w} ${y + w * 0.28}L${x + w + h * 0.33} ${y + w * 0.28 + h}L${x + h * 0.33} ${y + h}Z`, fill: c.light, o: quiet ? 0.6 : 0.85 })),
    // window: aqua morning outside, cream frame, sill
    { d: 'M-352 -660H-122V-170H-352Z', fill: c.frame },
    ...pane(-338, 94), ...pane(-230, 94),
    ...(quiet ? [] : [
      { d: 'M-338 -186V-236C-318 -262 -300 -254 -290 -246C-276 -268 -254 -262 -244 -250V-186Z', fill: c.leafLight, o: 0.8 }, { d: 'M-230 -186V-262C-214 -280 -196 -276 -188 -262C-172 -290 -146 -286 -136 -268V-186Z', fill: c.leafLight, o: 0.8 },
      { d: 'M-338 -186V-214C-322 -226 -300 -222 -288 -212C-274 -226 -256 -222 -244 -214V-186Z', fill: c.leaf, o: 0.45 }, { d: 'M-230 -186V-222C-212 -238 -192 -230 -182 -220C-168 -238 -148 -234 -136 -222V-186Z', fill: c.leaf, o: 0.45 },
      { d: 'M-214 -650L-176 -650L-230 -470L-230 -596Z', fill: c.frame, o: 0.5 },
    ]),
    { d: 'M-136 -650H-130V-186H-136Z', fill: c.frameShade, o: 0.5 }, { d: 'M-244 -650H-240V-186H-244Z', fill: c.frameShade, o: 0.5 },
    { d: 'M-338 -190H-244V-186H-338ZM-230 -190H-136V-186H-230Z', fill: c.frameShade, o: 0.5 },
    { d: 'M-364 -176C-300 -178 -180 -178 -112 -176L-114 -162C-190 -160 -300 -160 -362 -162Z', fill: c.frame }, { d: 'M-362 -162C-300 -160 -190 -160 -114 -162L-116 -154C-190 -152 -300 -152 -360 -154Z', fill: c.frameShade },
    ...(quiet ? [] : [
      ...potted.flatMap(([x, y, l, w, g], i): Shape[] => { const q = leaf(x, y, l, w, g); return [{ d: q.d, fill: i % 3 === 0 ? c.leafDeep : i % 3 === 1 ? c.leaf : blend(c.leaf, c.leafLight, 0.45) }, { d: q.rib, fill: i % 3 === 0 ? c.leaf : c.leafDeep, o: 0.7 }]; }),
      { d: curve([[-220, -216], [-172, -216], [-176, -186], [-180, -176], [-212, -176], [-216, -186]], true, 0.6), fill: c.pot }, { d: curve([[-190, -216], [-172, -216], [-176, -186], [-180, -176], [-192, -176], [-187, -192]], true, 0.6), fill: c.potShade }, { d: limb([[-220, -215], [-196, -214], [-172, -215]], [9, 9, 9]), fill: c.pot },
    ]),
  ];
  const branch = [[250, -470, 60, 30, 200], [216, -452, 62, 30, 232], [236, -430, 58, 28, 170], [192, -420, 60, 30, 246], [214, -398, 60, 28, 186], [170, -384, 58, 28, 252], [188, -362, 56, 28, 196], [150, -346, 50, 24, 246], [160, -326, 50, 24, 208], [274, -452, 56, 28, 160], [292, -340, 54, 28, 210], [262, -322, 54, 28, 246], [274, -296, 52, 26, 192], [240, -292, 46, 24, 236]] as const;
  const leaves: Shape[] = [
    { d: stroke([[300, -510], [230, -440], [176, -370], [150, -316]], 4, 1, 0.2), fill: c.leafShadow, o: 0.42 }, { d: stroke([[330, -390], [280, -330], [236, -270]], 4, 1, 0.2), fill: c.leafShadow, o: 0.42 },
    { d: branch.map(([x, y, l, w, g]) => leaf(x, y, l, w, g).d).join(''), fill: c.leafShadow, o: 0.42 },
  ];
  const shelf: Shape[] = [
    { d: 'M60 -342H420V-326H66Z', fill: c.shelfShade, o: 0.22 },
    { d: 'M52 -356H420V-344H52Z', fill: c.shelf }, { d: 'M52 -346H420V-342H52Z', fill: c.shelfShade },
    { d: limb([[142, -394], [140, -409], [147, -419], [160, -419], [167, -409], [165, -394]], [7.6, 8, 8, 8, 8, 7.6]), fill: c.ironDeep },
    { d: curve([[135, -356], [127, -372], [132, -390], [145, -400], [162, -400], [175, -390], [180, -372], [172, -356]], true, 0.9), fill: c.iron }, { d: curve([[169, -395], [175, -390], [180, -372], [172, -356], [157, -356], [167, -368], [170, -382]]), fill: c.ironDeep }, { d: stroke([[134.6, -377], [138, -388], [147, -394]], 3.6), fill: c.ironLight },
  ];
  const steam: Grad[] = [{ id: 'talkSteam', from: [0, -84], to: [0, -138], stops: [[0, '#FFFFFF', 0.35], [0.4, '#FFFFFF', 1], [1, '#FFFFFF', 0]] }];
  const layers = {
    room: { box: [-380, -660, 820, 640], shapes: room, grads: [
      { id: 'talkPane', from: [0, -560], to: [0, -186], stops: [[0, c.window, 1], [1, c.windowDeep, 1]] },
      { id: 'talkBeam', from: [-120, -400], to: [380, -250], stops: [[0, c.light, 0.6], [1, c.light, 0]] },
    ] },
    leaves: { box: [90, -520, 260, 290], shapes: leaves },
    steamA: { box: [-90, -145, 60, 80], shapes: [{ d: stroke([[-70, -82], [-78, -97], [-66, -114], [-73, -138]], 9, 0.15, 0), fill: 'url(#talkSteam)' }], grads: steam },
    steamB: { box: [-90, -145, 60, 80], shapes: [{ d: stroke([[-56, -82], [-50, -93], [-57, -104], [-52, -117]], 6.5, 0.15, 0), fill: 'url(#talkSteam)' }], grads: steam },
    shelf: { box: [50, -430, 380, 110], shapes: shelf },
    torso: { box: [-250, -230, 500, 330], shapes: torso },
    hairBack: { box: headBox, shapes: hair.back },
    jaw: { box: [-70, -230, 140, 90], shapes: [{ d: curve(FACE.map(([x, y]): Pt => [x * 0.96, Math.max(y, -228)])), fill: c.skin }] },
    head: { box: headBox, shapes: head },
    eyeball: { box: faceBox, shapes: ([-1, 1] as const).map((s): Shape => ({ d: oval(s * EYE_X, EYE_Y + 0.5, 21, 12), fill: c.white })) },
    iris: { box: faceBox, shapes: ([-1, 1] as const).flatMap((s): Shape[] => [{ d: oval(s * EYE_X, EYE_Y - 0.6, 9, 9.2), fill: c.iris }, { d: oval(s * EYE_X, EYE_Y - 0.6, 4.8, 4.9), fill: c.pupil }, { d: oval(s * EYE_X - 3.2, EYE_Y - 4, 2.7, 2.7), fill: c.white }]) },
    browLeft: { box: faceBox, shapes: [{ d: curve(flip(brow)), fill: c.brow }, ...hairs.map((h): Shape => ({ d: stroke(flip(h), 1.7), fill: c.hairShade, o: 0.75 }))] },
    browRight: { box: faceBox, shapes: [{ d: curve(brow), fill: c.brow }, ...hairs.map((h): Shape => ({ d: stroke(h, 1.7), fill: c.hairShade, o: 0.5 }))] },
    nose: { box: faceBox, shapes: nose },
    hairFront: { box: headBox, shapes: hair.front },
    table: { box: [-760, -4, 1520, 64], shapes: table },
    lower: { box: [-160, 30, 320, 410], shapes: lower },
    contactLeft: { box: [-250, -10, 270, 50], shapes: [contact(-1)] }, contactRight: { box: [-10, -10, 260, 50], shapes: [contact(1)] },
    armLeft: { box: [-250, -90, 270, 130], shapes: armLeft }, mug: { box: [-100, -84, 100, 100], shapes: mug }, grip: { box: [-130, -70, 100, 90], shapes: grip },
    armRight: { box: [-10, -90, 260, 130], shapes: armRight },
    forearm: { box: [140, -200, 100, 230], shapes: forearm },
    hand: { box: [115, -325, 120, 175], shapes: hand },
  } satisfies Record<string, Layer>;
  return {
    layers: layers as Record<keyof typeof layers, Layer>,
    eyes: EYES.map((e): Layer => ({ box: faceBox, shapes: eyes(e, c) })),
    mouths: MOUTHS.map((k): Layer => ({ box: faceBox, shapes: mouth(k, c) })),
  };
}
export type CoachArt = ReturnType<typeof build>;
const made: Partial<Record<Look, CoachArt>> = {};
export function coachArt(look: Look): CoachArt { return (made[look] ??= build(look)); }

/* ---------------- how the coach looks in each mood ---------------- */

/** A laugh passes over the delighted face for a moment, then settles into the smile in its pose. */
export const LAUGH = { eye: 'happy', mouth: 'grin', ms: 620 } as const satisfies { eye: Eye; mouth: Mouth; ms: number };
/** Brow and head offsets are world units and degrees; `gx`/`gy` add to where the eyes point. */
export type Pose = Readonly<{ eye: Eye; mouth: Mouth; browL: number; browLTurn: number; browR: number; browRTurn: number; tilt: number; lean: number; gx: number; gy: number }>;
export const POSES = {
  warm: { eye: 'soft', mouth: 'smile', browL: 0, browLTurn: 0, browR: 0, browRTurn: 0, tilt: -1.5, lean: 0, gx: 0, gy: 0 },
  listening: { eye: 'open', mouth: 'keen', browL: -5, browLTurn: 0, browR: -5, browRTurn: 0, tilt: 5, lean: 7, gx: 0, gy: 0 },
  thinking: { eye: 'open', mouth: 'aside', browL: 1, browLTurn: 4, browR: -7, browRTurn: 3, tilt: -4, lean: -2, gx: 0.8, gy: -0.75 },
  delighted: { eye: 'soft', mouth: 'beam', browL: -4, browLTurn: -1, browR: -4, browRTurn: 1, tilt: 2, lean: 2, gx: 0, gy: 0 },
  caring: { eye: 'soft', mouth: 'soft', browL: -2, browLTurn: -9, browR: -2, browRTurn: 9, tilt: 6, lean: 5, gx: 0, gy: 0 },
  settled: { eye: 'soft', mouth: 'soft', browL: 1, browLTurn: 0, browR: 1, browRTurn: 0, tilt: 0, lean: 0, gx: 0, gy: 0 },
} as const satisfies Record<string, Pose>;

/* ---------------- camera ---------------- */

/**
 * How the shot is framed for a table edge at `horizon`: scale, how far the coach sits up, and the sideways offset.
 * `hello` 1 makes room for the raised hand: the coach sits further left, so hand, face and top-right control stay apart.
 */
export function framing(horizon: number, width: number, hello = 0): { scale: number; rise: number; x: number } {
  'worklet';
  const a = Math.max(0.36, Math.min(1.4, horizon / Math.max(1, width)));
  const at = [0.43, 0.65, 1.07, 1.3];
  const seen = [310, 354, 500, 552]; const up = [-50, -32, 40, 56]; // In the talk the coach sits a little right of centre, more so on narrow phones, to clear the controls at top left.
  const right = 0.058 + Math.max(0, Math.min(1, (390 - width) / 70)) * 0.05; const side = [right, right, -0.02, -0.062];
  let i = 0;
  while (i < at.length - 2 && a > at[i + 1]) i += 1;
  const u = Math.max(0, Math.min(1, (a - at[i]) / (at[i + 1] - at[i])));
  const mix = (v: number[]) => v[i] + (v[i + 1] - v[i]) * u;
  const scale = horizon / mix(seen);
  return { scale, rise: mix(up), x: (mix(side) * (1 - hello) + mix([-0.105, -0.105, -0.075, -0.062]) * hello) * width };
}
export const NECK: Pt = [0, -165];
export const ELBOW: Pt = [190, -14];
export const WRIST: Pt = [180, -172];
/** Where the branch outside hangs from: its shadow turns about this point. */
export const BRANCH: Pt = [320, -520];
/** Top of what stands on the shelf, and how far below the top of the screen it must be for the shelf to show at all. */
export const SHELF_TOP = 414; export const SHELF_CLEAR = 70;
/** How much nearer the coach moves than the room when the camera travels. */
export const ROOM_DEPTH = 0.8;

/* ---------------- the coach gets up ---------------- */

/** How far below the horizon the feet of someone standing on the rug belong, in points. */
export const STAND_DROP = 26;
/** The knuckles, where the fingers open from as they leave the mug; the foot of the mug; and where it waits on the window sill. */
export const KNUCKLES: Pt = [-108, -20]; export const MUG_FOOT: Pt = [-64, 8.6]; export const SILL: Pt = [-139, -171]; export const SILL_MUG = 0.5;

/** The floor as the table leaves: skirting board, warm light along the wall and a round rug. In points, from the horizon. */
export function floorArt(look: Look, width: number): Layer {
  const c = coachInk[look]; const p = talkPalette[look];
  const mid = width / 2; const rx = Math.min(width * 0.36, 150); const ry = rx * 0.135; const y = STAND_DROP;
  const ring = (k: number, fill: string, o = 1): Shape => ({ d: oval(mid, y, rx * k, ry * k), fill, o });
  return {
    box: [0, -SKIRT, width, 90],
    grads: [{ id: 'talkFloor', from: [0, 0], to: [0, 44], stops: [[0, p.tableDeep, 1], [1, p.tableDeep, 0]] }],
    shapes: [
      { d: `M0 0H${width}V${90 - SKIRT}H0Z`, fill: p.table }, { d: `M0 0H${width}V44H0Z`, fill: 'url(#talkFloor)' },
      { d: `M0 ${-SKIRT}H${width}V0H0Z`, fill: c.frame }, { d: `M0 ${-SKIRT}H${width}V${1.6 - SKIRT}H0Z`, fill: c.light }, { d: `M0 ${4.4 - SKIRT}H${width}V${5.8 - SKIRT}H0Z`, fill: c.frameShade, o: 0.8 }, { d: `M0 -1H${width}V0.8H0Z`, fill: p.tableEdge, o: look === 'clear' ? 0.9 : 0.75 },
      { d: oval(mid, y + 3.4, rx * 1.01, ry * 1.02), fill: p.tableEdge, o: 0.45 },
      ring(1, c.leaf), ring(0.955, c.leafLight), ring(0.8, c.frame, 0.9), ring(0.765, c.leafLight), ring(0.5, c.leaf, 0.22),
    ],
  };
}
export const SKIRT = 15;
/** How far the elbows lift before the hands leave the table, and how high the coach sits in the body once standing tall. */
export const PLANTED = 66; export const TALL = 68;

/**
 * Standing up, as shares of one clock from 0 (seated) to 1 (gone): fingers leave the mug, weight comes forward over the
 * hands, the hands push, the body rises and steps out to the side, and the table is left behind. Run back, the coach sits.
 */
export function standing(t: number): { grip: number; lean: number; up: number; tall: number; armL: number; armR: number; out: number; glance: number; floor: number; table: number; cup: number; sill: number } {
  'worklet';
  const part = (a: number, b: number) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
  const up = part(0.13, 0.84) * 280;
  // Each hand stays where it is on the table while its elbow lifts; past `PLANTED` it leaves and the arm hangs.
  const swing = (reach: number) => { const from = (Math.asin(Math.min(up, PLANTED) / reach) * 180) / Math.PI; return from + (84 - from) * Math.max(0, Math.min(1, (up - PLANTED) / 140)); };
  const step = Math.max(0, Math.min(1, (t - 0.42) / 0.5));
  return {
    grip: part(0, 0.13), lean: part(0, 0.22) * (1 - part(0.28, 0.66)), up, tall: part(0.2, 0.6), armL: swing(90), armR: swing(118),
    out: step ** 1.7, glance: part(0.16, 0.44), floor: part(0.3, 0.62), table: part(0.5, 1), cup: 1 - part(0.62, 0.84), sill: part(0.84, 1),
  };
}

/* ---------------- timing ---------------- */

export const coachMotion = {
  pose: 300, eyes: 130, headDelay: 80, head: 460, lip: 55, blinkDown: 45, blinkHold: 85, blinkMin: 2300, blinkSpread: 3400,
  nodDown: 150, nodUp: 170, nodSettle: 190, breath: 2400, breathLift: 1.8, breathSwell: 0.008,
  waveIn: 380, waveWait: 260, waveHalf: 250, waveSwing: 12, waveArm: 4, armDown: 520, armFlat: -58, armShort: 0.7,
  stand: 600, standClear: 240, standTurn: 3, leanDip: 15, leanNear: 0.035, gripOpen: 0.6, mugAside: 10, tableFall: 116,
  steam: 4600, steamRise: 16, steamShow: 0.5, sway: 5200, swayTurn: 1.5, calm: 120,
} as const;

/** Mouth shapes for a line of `ms`: short irregular beats with a breath now and then, ending on the smile. */
export function speech(ms: number, seed: number): { at: number[]; shape: number[] } {
  let r = (Math.abs(seed) % 2147483646) + 1;
  const next = () => { r = (r * 48271) % 2147483647; return r / 2147483647; };
  const open: Mouth[] = ['ah', 'ee', 'oh', 'ee', 'ah', 'soft'];
  const at: number[] = []; const shape: number[] = [];
  let t = 40; let last = -1; let beats = 0;
  while (t < ms - 110) {
    const rest = beats > 0 && beats % 7 === 6;
    let pick = MOUTHS.indexOf(rest ? 'mm' : beats % 3 === 2 ? 'mm' : open[Math.floor(next() * open.length)]);
    if (pick === last) pick = MOUTHS.indexOf(pick === MOUTHS.indexOf('ee') ? 'ah' : 'ee');
    at.push(Math.round(t)); shape.push(pick);
    t += (rest ? 150 : 72) + next() * 70; last = pick; beats += 1;
  }
  return { at, shape };
}

/* ---------------- the glass mug ---------------- */

export const MUG = {
  view: 48, body: { x: 5, y: 6, w: 29, h: 37, r: 9 }, wall: 2.4, gap: 4.6, glass: '#E9F6F5', rim: '#D3ECEE', tea: '#C0601F', teaTop: '#EE9A45', teaClear: '#8E3A0E',
  wave: 28, settle: 900, pour: 620,
} as const;
