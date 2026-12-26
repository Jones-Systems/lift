// The coach showing a movement: colours, drawing helpers and every shape of the full-body figure and its props.
// Side view, facing right. One unit is 1/200 of the picture. Each part is drawn around its own joint at (0, 0):
// limbs hang down (+y), the body rises (-y), and the front of the body is +x. Parts end in rounds that share a
// centre with the next joint, so a bend never opens a gap. movesrig.ts decides where the joints go.

export type Pt = readonly [number, number];

/* ---------------- colour ---------------- */

const near = {
  skin: '#A8643D', skinLight: '#C4824F', skinShade: '#8A4B31', skinDeep: '#6B3527', line: '#4E241D', blush: '#C65A43', teeth: '#FFFAF2',
  hair: '#C4C7D1', hairLight: '#EEF0F2', hairShade: '#989DAF', hairDeep: '#6F7389', brow: '#6B6672', gold: '#F6BB3F',
  shirt: '#1F6F66', shirtLight: '#3D9182', shirtShade: '#185C54', shirtDeep: '#0F443E', sleeve: '#2A7F74', sleeveLight: '#4BA08F',
  denim: '#315977', denimLight: '#4D7892', denimShade: '#24465B', denimDeep: '#1B3648',
  shoe: '#FFF8E8', shoeShade: '#E9D6B4', shoeLine: '#B09468', sole: '#2F6F62', sock: '#F4A270',
  iron: '#1F4A44', ironLight: '#4F7D73', ironDeep: '#122F2B', steel: '#C3D0C9',
  wood: '#DBA456', woodLight: '#F3CB88', woodShade: '#B9803A', woodDeep: '#8F6230',
  band: '#E57F36', bandLight: '#F9B582', bandShade: '#BB5C1E',
  wall: '#FFD9A0', wallLight: '#FFEBC8', wallShade: '#EDB66C', trim: '#FFFEFA', trimShade: '#E6D3AE',
  mat: '#8CC8B8', matShade: '#559789', mark: '#C08F4C',
} as const;
export type Tone = keyof typeof near;
export const moveInk: Readonly<Record<Tone, string>> = near;

const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
const mix = (a: string, b: string, t: number) => `#${[0, 1, 2].map((i) => Math.round(channel(a, i) * (1 - t) + channel(b, i) * t).toString(16).padStart(2, '0')).join('')}`;
/** The far arm and leg sit in the body's own shade. */
export const moveInkFar = Object.fromEntries((Object.keys(near) as Tone[]).map((k) => [k, mix(near[k], '#1C2B33', 0.3)])) as Readonly<Record<Tone, string>>;

export const moveLook = {
  /** The other end of the movement, drawn behind a still figure when motion is reduced. */
  ghost: '#B98B4C', ghostOpacity: 0.34,
  arrow: '#C4621F', arrowWidth: 3.6,
  shadow: '#8A5A20', shadowOpacity: [0.08, 0.1, 0.12],
  /** When the demonstration stops, the coach takes the shorter way to the still pose at this share of the normal time. */
  settle: 0.65,
  /** A counted rep: this long to finish it (less when it is within `finishReach` of a rep from done), then a moment for the smile and nod. */
  finish: 450, finishReach: 0.12, moment: 520, warm: 180, nod: 460,
} as const;

/** Only for the development sheet at `lab-moves`. */
export const labLook = { page: '#FFF3D6', ink: '#193D38', gap: 10, pad: 12, label: 13, wall: '#FFD79A', floor: '#FFFEFA', floorShare: '17%' } as const;

/* ---------------- drawing helpers ---------------- */

export type Shape = Readonly<{ d: string; fill?: Tone; line?: Tone; w?: number; o?: number }>;

const n = (v: number) => (Math.round(v * 100) / 100).toString();

/** A smooth line through points; `k` is how round the corners are. Absolute M and C commands only. */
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
export function oval(cx: number, cy: number, rx: number, ry: number = rx, deg = 0): string {
  const g = (deg * Math.PI) / 180;
  const p = (x: number, y: number) => `${n(cx + x * Math.cos(g) - y * Math.sin(g))} ${n(cy + x * Math.sin(g) + y * Math.cos(g))}`;
  const q = 0.5523;
  return `M${p(rx, 0)}C${p(rx, ry * q)} ${p(rx * q, ry)} ${p(0, ry)}C${p(-rx * q, ry)} ${p(-rx, ry * q)} ${p(-rx, 0)}C${p(-rx, -ry * q)} ${p(-rx * q, -ry)} ${p(0, -ry)}C${p(rx * q, -ry)} ${p(rx, -ry * q)} ${p(rx, 0)}Z`;
}
/** A box with soft corners. */
export function bar(x: number, y: number, w: number, h: number, r: number): string {
  const e = Math.min(r, w / 2, h / 2);
  const g = e * 0.45;
  const p = (xx: number, yy: number) => `${n(xx)} ${n(yy)}`;
  return `M${p(x + e, y)}L${p(x + w - e, y)}C${p(x + w - g, y)} ${p(x + w, y + g)} ${p(x + w, y + e)}L${p(x + w, y + h - e)}C${p(x + w, y + h - g)} ${p(x + w - g, y + h)} ${p(x + w - e, y + h)}L${p(x + e, y + h)}C${p(x + g, y + h)} ${p(x, y + h - g)} ${p(x, y + h - e)}L${p(x, y + e)}C${p(x, y + g)} ${p(x + g, y)} ${p(x + e, y)}Z`;
}

/** Stations along a limb: distance from the joint, then how far the back and the front reach. */
type Station = readonly [y: number, back: number, front: number];
/** A limb with a true round of radius `r0` at its own joint and `r1` at the next one, `len` away. */
function limb(stations: readonly Station[], r0: number, len: number, r1: number): string {
  const q = Math.SQRT1_2;
  return curve([
    [0, -r0], [r0 * q, -r0 * q], [r0, 0], ...stations.map(([y, , f]): Pt => [f, y]), [r1, len], [r1 * q, len + r1 * q],
    [0, len + r1], [-r1 * q, len + r1 * q], [-r1, len], ...[...stations].reverse().map(([y, b]): Pt => [-b, y]), [-r0, 0], [-r0 * q, -r0 * q],
  ]);
}
/** Shade along the back of a limb, thinning to nothing before each joint so a bend shows no step in tone. */
function back(stations: readonly Station[], r0: number, len: number, r1: number, depth: number): string {
  const edge: Pt[] = [[-r0, 0], ...stations.map(([y, b]): Pt => [-b, y]), [-r1, len]];
  const inner = edge.map(([x, y], i): Pt => [x + depth * Math.sin((Math.PI * i) / (edge.length - 1)) ** 0.8, y]).slice(1, -1).reverse();
  return curve([...edge, ...inner]);
}
/** Light along the front of a limb. */
function lit(stations: readonly Station[], depth: number): string {
  const edge = stations.map(([y, , f]): Pt => [f - 0.9, y]);
  const inner = stations.map(([y, , f], i): Pt => [f - 0.9 - depth * Math.sin((Math.PI * (i + 0.5)) / stations.length), y]).reverse();
  return curve([...edge, ...inner]);
}

/** A brush mark: full in the middle, thin at both ends. */
function brush(pts: readonly Pt[], w: number): string {
  const sides = [1, -1].map((s) => pts.map(([x, y], i): Pt => {
    const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const half = (w / 2) * (0.22 + 0.78 * Math.sin((Math.PI * i) / (pts.length - 1)));
    return [x - ((b[1] - a[1]) / len) * half * s, y + ((b[0] - a[0]) / len) * half * s];
  }));
  return curve([...sides[0], ...sides[1].reverse()]);
}

/* ---------------- the coach ---------------- */

/** Lengths between joints. Standing, the coach is about 168 units tall. */
export const BONE = {
  thigh: 37, shin: 36, ankle: 9, ball: 13, toe: 8.5, waist: 10, upperArm: 29, forearm: 26, palm: 6,
} as const;

const THIGH: readonly Station[] = [[9, 11.9, 12.1], [19, 10.6, 11.2], [28, 8.8, 9.6]];
const SHIN: readonly Station[] = [[8, 8.4, 7.3], [17, 7.9, 6.6], [26, 6.5, 6]];
const SLEEVE: readonly Station[] = [[8, 7.3, 7.4], [17, 6.6, 6.9], [24, 6.2, 6.4]];

const thigh: Shape[] = [
  { d: limb(THIGH, 11.8, 37, 7.8), fill: 'denim' },
  { d: back(THIGH, 11.8, 37, 7.8, 6.5), fill: 'denimShade' },
  { d: lit(THIGH, 3.2), fill: 'denimLight', o: 0.75 },
];
const shin: Shape[] = [
  // Sock and ankle, then the trouser leg over them.
  { d: bar(-3.7, 25, 7.2, 12.6, 3), fill: 'sock' },
  { d: curve([[0, -7.7], [5.4, -5.4], [7.7, 0], [7.4, 8], [6.7, 17], [6.3, 26], [6.4, 31.4], [3, 32.6], [-3, 32.6], [-6.4, 31.4], [-6.7, 26], [-7.9, 17], [-8.4, 8], [-7.7, 0], [-5.4, -5.4]]), fill: 'denim' },
  { d: curve([[-7.7, 0], [-8.4, 8], [-7.9, 17], [-6.7, 26], [-6.4, 31.4], [-3, 32.6], [-1.6, 32.7], [-2.4, 26], [-3.2, 17], [-4.2, 8]]), fill: 'denimShade' },
  { d: lit(SHIN, 2.4), fill: 'denimLight', o: 0.7 },
];
const foot: Shape[] = [
  { d: curve([[-8.4, 5.6], [-8.3, 1], [-6.8, -3], [-5.6, -5], [-3, -4], [1.6, -3.8], [4.6, -4.8], [6.8, -1.6], [10, 0.6], [13.4, 1.4], [15.6, 4.6], [13, 7], [0, 7], [-7.6, 7]], true, 0.9), fill: 'shoe' },
  { d: curve([[-8.4, 5.6], [-8.3, 1], [-6.8, -3], [-5.6, -5], [-4, -4.2], [-4.4, -0.6], [-2.6, 2.8], [3, 4.2], [9, 4.8], [9, 6.6], [0, 7], [-7.6, 7]], true, 0.9), fill: 'shoeShade' },
  { d: curve([[2.4, 5], [4.2, 1.4], [6.4, -1]], false), line: 'shoeLine', w: 1 },
  { d: curve([[5.8, 5.2], [7.4, 2.4], [9, 0.8]], false), line: 'shoeLine', w: 1 },
  { d: curve([[-6.6, -3.2], [-5.6, -5], [-3, -4], [1.6, -3.8], [4.6, -4.8]], false), line: 'shoeLine', w: 1.1 },
  { d: curve([[-8.9, 5.4], [-4, 5.6], [4, 5.9], [11, 5.6], [14.6, 6.4], [14.6, 8.6], [11.6, 9], [0, 9], [-6.4, 9], [-8.6, 8.2]], true, 0.7), fill: 'sole' },
];
/** Bends at the ball of the foot so the toes stay flat when the heel lifts. */
const toe: Shape[] = [
  { d: curve([[-2.8, 0], [-2.6, -4.8], [0.6, -5.8], [4.6, -5.1], [8, -3], [9.8, 0], [6, 1], [0, 1]], true, 0.95), fill: 'shoe' },
  { d: curve([[-1, 0.6], [3, -1], [6.6, -2.2], [8.8, -1.8], [9.8, 0.2], [6, 1]], true, 0.9), fill: 'shoeShade' },
  { d: curve([[-2.8, -0.8], [2, -0.7], [7, -0.9], [10, -0.7], [10.5, 0.9], [9, 2], [3, 2], [-2, 2]], true, 0.7), fill: 'sole' },
];

const upperArm: Shape[] = [
  { d: limb(SLEEVE, 7.6, 29, 6.2), fill: 'sleeve' },
  { d: back(SLEEVE, 7.6, 29, 6.2, 5), fill: 'shirtShade' },
  { d: lit(SLEEVE, 2.6), fill: 'sleeveLight', o: 0.85 },
];
const forearm: Shape[] = [
  { d: curve([[-4.6, 2], [-5, 10], [-4.3, 17], [-3.2, 24], [-3, 26], [-2.1, 28.1], [0, 29], [2.1, 28.1], [3, 26], [3.2, 23], [4.4, 15], [4.9, 9], [4.6, 2]]), fill: 'skin' },
  { d: curve([[-4.9, 8], [-4.3, 17], [-3.2, 24], [-2.4, 25], [-1.4, 20], [-1.6, 12]]), fill: 'skinShade' },
  { d: curve([[4.2, 11], [3.7, 16], [2.9, 22], [2.2, 17]]), fill: 'skinLight' },
  { d: curve([[0, -6.2], [4.4, -4.4], [6.2, 0], [6.2, 5], [5.6, 8], [-5.6, 8], [-6.2, 5], [-6.2, 0], [-4.4, -4.4]]), fill: 'sleeve' },
  // The rolled cuff.
  { d: bar(-6.4, 4.6, 12.8, 6, 2.6), fill: 'sleeveLight' },
  { d: curve([[-6.4, 6.4], [-5.8, 10.2], [-2.4, 10.6], [-3.2, 7.6], [-3.4, 4.8], [-5.6, 4.8]]), fill: 'sleeve' },
  { d: curve([[-5.6, 7.9], [0, 8.6], [5.6, 7.9]], false), line: 'sleeve', w: 0.9 },
];
/** Hands: loose at the side, closed round a handle, or flat with the palm on -x. */
const handLoose: Shape[] = [
  { d: curve([[-2.9, -1], [-3.4, 3], [-3.6, 7], [-2.4, 11], [-0.2, 12.6], [2, 11.6], [3.6, 8], [4, 4], [3, 0], [0, -2.9]]), fill: 'skin' },
  { d: curve([[2.6, 1.6], [4.8, 4], [5.2, 7.4], [4, 9], [2.8, 7], [2, 4]]), fill: 'skinLight' },
  { d: curve([[-2.9, 1], [-3.6, 7], [-2.4, 11], [-0.6, 12.3], [-1.6, 8], [-1.6, 3]]), fill: 'skinShade' },
];
const handGrip: Shape[] = [
  { d: curve([[-2.9, -1], [-4.6, 2.4], [-5, 6], [-3.8, 9.4], [0, 10.6], [3.8, 9.6], [5.2, 6.4], [4.6, 2.4], [2.9, -1], [0, -2.9]]), fill: 'skin' },
  { d: curve([[-4.9, 5], [-3.8, 9.4], [0, 10.6], [3.8, 9.6], [4.4, 8.6], [0, 8.8], [-3, 7.4]]), fill: 'skinShade' },
  { d: curve([[-2, 6], [-2.1, 9.8]], false), line: 'skinDeep', w: 0.8 }, { d: curve([[0.5, 6], [0.5, 10.2]], false), line: 'skinDeep', w: 0.8 }, { d: curve([[2.9, 6], [2.9, 9.6]], false), line: 'skinDeep', w: 0.8 },
  { d: curve([[2.8, 1.4], [4.6, 3], [3, 5], [-1, 5.4], [-1.4, 3.6]]), fill: 'skinLight' },
];
const handFlat: Shape[] = [
  { d: curve([[-2.8, -0.6], [-3.4, 3], [-3.4, 7], [-3.2, 11.4], [-1.8, 13], [-0.2, 12], [1.4, 8], [2.6, 3.6], [2.8, -0.6], [0, -2.9]]), fill: 'skin' },
  { d: curve([[1, 1], [2.6, 3.4], [1.4, 8], [-0.2, 11.6], [0, 7], [0.2, 3]]), fill: 'skinLight' },
  { d: curve([[-1.8, 2.4], [-3.5, 4.6], [-3.4, 7.4], [-2.2, 8], [-1, 5]]), fill: 'skinShade' },
];
/** A dumbbell seen from its side, held level in a closed hand. */
const dumbbell = (y: number): Shape[] => [
  { d: bar(-10, y - 1.7, 20, 3.4, 1), fill: 'steel' },
  ...([-1, 1] as const).flatMap((s): Shape[] => [
    { d: bar(s < 0 ? -11.4 : 7.6, y - 5.8, 3.8, 11.6, 1.6), fill: 'ironDeep' },
    { d: bar(s < 0 ? -18 : 10.4, y - 7.6, 7.6, 15.2, 3), fill: 'iron' },
    { d: bar(s < 0 ? -16.8 : 11.6, y - 6.6, 5.2, 3.4, 1.6), fill: 'ironLight' },
  ]),
];
/** A dumbbell whose handle points at you, so one round end is nearest and hides most of the hand. */
const dumbbellEnd = (y: number): Shape[] => [
  { d: curve([[-2.4, y - 9.4], [4.6, y - 10], [9.2, y - 5.4], [8.8, y + 1.4], [4, y + 5], [-3, y + 4]]), fill: 'ironDeep' },
];
const dumbbellFace = (y: number): Shape[] => [
  { d: curve([[-6, y - 5.6], [-0.6, y - 8], [5, y - 5.6], [7, y], [5, y + 5.6], [-0.6, y + 8], [-6, y + 5.6], [-8, y]]), fill: 'iron' },
  { d: curve([[-5, y - 4.6], [-0.6, y - 6.6], [4, y - 4.8], [0, y - 4.2]]), fill: 'ironLight' },
  { d: oval(-0.5, y, 2.6), fill: 'ironDeep' }, { d: oval(-0.7, y - 0.3, 1.3), fill: 'steel' },
];

const hips: Shape[] = [
  { d: curve([[-11.4, -13], [-13.6, -7], [-14.6, 0], [-13.4, 6.4], [-9, 11], [-2, 12], [5, 11], [10.4, 6.6], [12, 0], [11.8, -7], [11, -13], [0, -15]]), fill: 'denim' },
  { d: curve([[-11.4, -13], [-13.6, -7], [-14.6, 0], [-13.4, 6.4], [-9, 11], [-2, 12], [-5.6, 7], [-8.4, 0], [-7.6, -8]]), fill: 'denimShade' },
];
const trunk: Shape[] = [
  { d: curve([[-13, 7.4], [-13.6, 1], [-12.9, -7], [-13.4, -15], [-14.6, -23], [-13.8, -31], [-10.4, -38], [-4.6, -42.4], [2, -42.6], [7.4, -40.6], [11.4, -35.4], [13.6, -28], [13.8, -20], [12.9, -11], [12.6, -3], [13, 7], [7, 8.8], [-6, 9]], true, 0.95), fill: 'shirt' },
  { d: curve([[-13, 7.4], [-13.6, 1], [-12.9, -7], [-13.4, -15], [-14.6, -23], [-13.8, -31], [-10.4, -38], [-5.4, -41.8], [-7.8, -34], [-8.6, -24], [-6.6, -12], [-4, -2], [-5, 8.9]], true, 0.95), fill: 'shirtShade' },
  { d: curve([[8.6, -37.6], [11.6, -33.4], [12.9, -27], [12.9, -19], [11.9, -11], [9.8, -18], [9.8, -28]]), fill: 'shirtLight', o: 0.8 },
  { d: curve([[-13.5, 3.2], [-6, 4.6], [6, 4.6], [12.8, 3], [13, 7], [7, 8.8], [-6, 9], [-13, 7.4]], true, 0.8), fill: 'shirtDeep', o: 0.55 },
  { d: curve([[10.8, -4], [7, -1.6], [2, -1.4]], false), line: 'shirtShade', w: 1.1 }, { d: curve([[11.4, 0.6], [8, 1.8], [5, 1.6]], false), line: 'shirtShade', w: 1.1 },
  // The collar, wide enough for the neck to lean in.
  { d: curve([[-6.4, -40], [-5.6, -44.4], [0, -45.4], [6.6, -43.8], [9.4, -39.8], [5, -38.6], [-1, -38]], true, 0.9), fill: 'shirtLight' },
  { d: curve([[-6.4, -40], [-5.6, -44.4], [-2.4, -45], [-3.4, -41.4], [-2.4, -38.3]], true, 0.9), fill: 'shirt' },
];

const curls: readonly (readonly [number, number, number])[] = [
  [-6.2, -13.6, 3.3], [-10.6, -16.6, 4.3], [-13, -22, 5], [-13.4, -28.4, 5.4], [-11, -34.6, 5.8], [-5.8, -38.8, 5.8], [0.6, -40.4, 5.9], [6.6, -38.4, 5.2], [10.4, -34.8, 3.9],
];
const head: Shape[] = [
  { d: curve([[-6, 5], [-6, -4], [-7, -12], [-8, -20], [-7, -29], [0, -35], [7.5, -34.8], [11.6, -31.2], [12.9, -27], [12.7, -24.4], [14.1, -21.6], [15.9, -19.2], [15.2, -17.7], [13.5, -17.2], [14, -15.8], [13.7, -14.6], [13.8, -13], [12.7, -11.7], [12.6, -9.7], [10.6, -7.6], [6.8, -7.2], [5, -5.4], [4.8, -1], [6.2, 5]], true, 0.95), fill: 'skin' },
  { d: curve([[-6, 5], [-6, -4], [-6.8, -11], [-1, -11.6], [3.4, -8.6], [6.8, -7.1], [5, -5.4], [4.8, -1], [6.2, 5]], true, 0.9), fill: 'skinShade' },
  { d: curve([[2, -8.6], [4.4, -5.6], [4.2, -1], [5, 5], [2.4, 5], [1.8, -2]], true, 0.9), fill: 'skin', o: 0.6 },
  { d: curve([[9.4, -32.4], [11.4, -30.6], [12.6, -26.8], [12.3, -24.2], [13.8, -21.4], [15.3, -19.2], [13.6, -18.7], [11.6, -20.2], [10.2, -24], [9.2, -28]]), fill: 'skinLight' },
  { d: oval(7.2, -17, 2.9, 2.3, -14), fill: 'blush', o: 0.4 },
  // Eye, brow and an easy smile.
  { d: curve([[7.7, -21.8], [9, -23.2], [10.9, -23.2], [12, -22.1], [10.8, -21.4], [9.2, -21.4]], true, 0.9), fill: 'teeth' }, { d: oval(10.3, -22.2, 1.25, 1.15), fill: 'line' },
  { d: brush([[6.6, -21.4], [7.8, -23.1], [9.7, -23.9], [11.4, -23.5], [12.4, -22.4]], 1.5), fill: 'line' }, { d: brush([[7.5, -20.9], [9.2, -20.3], [11.2, -20.7]], 0.9), fill: 'skinDeep', o: 0.8 },
  { d: brush([[7, -27.2], [8.6, -28.3], [10.4, -28.3], [12, -27.3]], 1.6), fill: 'brow' },
  { d: brush([[8, -15.1], [9.4, -13.9], [11.4, -13.6], [13.8, -14.7]], 1.35), fill: 'line' }, { d: brush([[9.8, -11.9], [11.2, -11.5], [12.6, -11.9]], 0.8), fill: 'skinShade' },
  { d: brush([[7.4, -16.2], [7.2, -15.2], [7.8, -14.3]], 0.8), fill: 'skinDeep', o: 0.8 },
  // Loose silver curls.
  { d: curve([[-6, -13], [-11, -17], [-12.6, -26], [-9, -35], [0, -39], [8, -37.6], [11.4, -34], [7.6, -31.6], [4.2, -29], [2.4, -25], [0.6, -24.6], [-1.8, -21], [-2.6, -15]]), fill: 'hair' },
  ...curls.map(([x, y, r], i): Shape => ({ d: oval(x, y, r, r * 0.95), fill: i < 3 ? 'hairShade' : 'hair' })),
  { d: oval(8, -33.6, 3.3), fill: 'hair' }, { d: oval(4.4, -31.2, 3.5), fill: 'hair' }, { d: oval(2.3, -27.4, 2.9), fill: 'hair' }, { d: oval(-4, -20.4, 4.4), fill: 'hairShade' }, { d: oval(-4.6, -27.4, 5), fill: 'hair' },
  { d: oval(9.2, -36.2, 2.4, 1.7, 34), fill: 'hairLight' }, { d: oval(5.4, -40.4, 3.1, 1.9, 22), fill: 'hairLight' }, { d: oval(-1.4, -42.6, 3.3, 1.8, -6), fill: 'hairLight' }, { d: oval(-7.8, -40.4, 3, 1.8, -30), fill: 'hairLight' }, { d: oval(3, -35.4, 2.7, 1.7, 24), fill: 'hairLight' }, { d: oval(-13.6, -31.2, 2.2, 1.5, -58), fill: 'hairLight' },
  { d: brush([[-2.4, -30.6], [-4.2, -34], [-7.6, -34.4], [-9.8, -31.8], [-8.6, -28.8], [-6.4, -29]], 1.5), fill: 'hairShade' }, { d: brush([[4.6, -36.6], [2.2, -38.4], [-0.8, -37.6], [-1.4, -35.2]], 1.3), fill: 'hairShade' },
  { d: brush([[8.8, -34.6], [6.4, -34.8], [5, -32.8], [5.8, -30.8]], 1.3), fill: 'hairShade' }, { d: brush([[-15.2, -23.4], [-14, -26], [-11.2, -26], [-10, -23.4], [-11.4, -21.6]], 1.4), fill: 'hairDeep' }, { d: brush([[-8, -18.6], [-7.6, -16], [-9.6, -14.6]], 1.2), fill: 'hairDeep' },
  // Ear and a small gold hoop.
  { d: oval(-0.2, -20.4, 2.5, 3.7, 8), fill: 'skin' }, { d: brush([[1, -22.6], [-0.8, -22.8], [-1.5, -21], [-0.7, -19.2]], 1.1), fill: 'skinDeep' }, { d: oval(0.1, -14.9, 1.35, 1.6), line: 'gold', w: 0.95 },
];

/** A warmer smile, drawn over the resting one when a rep is finished. */
const smile: Shape[] = [
  { d: curve([[7.2, -16.4], [10.4, -16.6], [13.2, -15.8], [13.3, -13], [11.6, -11], [8.4, -11.4], [6.8, -14]], true, 0.9), fill: 'skin' }, { d: oval(7, -17.4, 2.9, 2.2, -14), fill: 'blush', o: 0.4 },
  { d: curve([[7.8, -15.5], [10.4, -14.5], [13.8, -14.9], [13.3, -13.6], [11.6, -13], [9.4, -13.7]], true, 0.8), fill: 'line' },
  { d: curve([[9.8, -14.4], [11.4, -14.1], [13.3, -14.4], [12.8, -13.9], [11.4, -13.7]], true, 0.8), fill: 'teeth' },
  { d: brush([[7.2, -16.8], [6.9, -15.6], [7.7, -14.4]], 1), fill: 'skinDeep' }, { d: brush([[6.2, -22.9], [5, -23.4]], 0.7), fill: 'skinDeep' }, { d: brush([[6.2, -21.6], [5, -21.4]], 0.7), fill: 'skinDeep' },
];

/** The head turned to look at you, for the moment after the last rep. */
const facing: Shape[] = [
  ...([[-9.4, -17, 4], [-11.4, -22.6, 4.8], [-12, -29, 5.4], [-9.6, -35, 5.8], [-4.4, -39.2, 5.9], [2, -40.8, 5.9], [8, -39, 5.5], [12.6, -34.8, 4.9], [14.6, -29.2, 4.2], [14.4, -24, 3.2]] as const).map(([x, y, r], i): Shape => ({ d: oval(x, y, r, r * 0.95), fill: i < 3 ? 'hairShade' : 'hair' })),
  { d: curve([[-6, 5], [-5.8, -4], [-6, -12], [2, -12], [7.4, -9], [6.4, -4], [6.2, 5]], true, 0.9), fill: 'skinShade' },
  { d: oval(-7.6, -20.4, 2.3, 3.7, -8), fill: 'skinShade' },
  { d: curve([[-7.2, -28], [-7.4, -20.5], [-5.8, -13.6], [-1.6, -8.4], [3.6, -6.3], [8.2, -8], [11.8, -13], [13.2, -19.6], [13.1, -26.4], [10.8, -32], [3, -35.4], [-4.6, -33]], true, 0.95), fill: 'skin' },
  { d: curve([[-7.2, -28], [-7.4, -20.5], [-5.8, -13.6], [-1.6, -8.4], [2.6, -6.5], [-1.6, -11.6], [-4, -18], [-4.6, -26]], true, 0.9), fill: 'skinShade', o: 0.75 },
  { d: curve([[7, -31.4], [10.4, -30], [12.4, -25.6], [12.5, -20], [10.8, -16.6], [9.4, -21], [8.6, -26.4]], true, 0.9), fill: 'skinLight', o: 0.8 },
  { d: oval(-1.4, -16.4, 2.7, 2, -8), fill: 'blush', o: 0.34 }, { d: oval(10, -16.5, 2, 1.9, 8), fill: 'blush', o: 0.34 },
  // Eyes, brows, nose and a closed-lipped warmth that just shows the teeth.
  ...([[0, 1], [8.7, 0.86]] as const).flatMap(([x, k]): Shape[] => {
    const at = (u: number, v: number): Pt => [x + u * k, -21.6 + v];
    return [
      { d: curve([at(-2.6, 0.3), at(-1, -0.9), at(1, -0.9), at(2.6, 0.3), at(1, 0.6), at(-1, 0.6)], true, 0.9), fill: 'teeth' }, { d: oval(x + 0.2, -21.75, 1.05 * k, 0.86), fill: 'line' },
      { d: brush([at(-3.1, 0.6), at(-1.4, -0.9), at(0.4, -1.3), at(2, -0.8), at(3.1, 0.5)], 1.25), fill: 'line' }, { d: brush([at(-2, 2), at(0, 2.4), at(2, 1.9)], 0.7), fill: 'skinDeep', o: 0.7 },
      { d: brush([at(-3.4, -3.8), at(-1.2, -5), at(1.2, -5), at(3.2, -3.9)], 1.5), fill: 'brow' },
    ];
  }),
  { d: brush([[5.7, -22], [6.9, -18.6], [6.5, -17], [4.8, -16.7]], 1.1), fill: 'skinShade' }, { d: brush([[3.4, -17.4], [3.6, -16.7], [4.6, -16.5]], 0.8), fill: 'skinDeep' },
  { d: curve([[0.7, -14.1], [2.8, -13.4], [5, -13.1], [7.4, -13.4], [9.1, -14.2], [7.6, -12.4], [5, -11.8], [2.5, -12.3]], true, 0.85), fill: 'line' },
  { d: curve([[2.6, -13.2], [3.6, -12.9], [5, -12.7], [6.7, -12.9], [7.6, -13.2], [6.6, -12.6], [5, -12.3], [3.5, -12.6]], true, 0.85), fill: 'teeth' },
  { d: brush([[-0.6, -16.4], [-1.2, -14.8], [-0.5, -13.4]], 0.9), fill: 'skinDeep', o: 0.8 }, { d: brush([[10.4, -16], [10.8, -14.8], [10.3, -13.5]], 0.8), fill: 'skinDeep', o: 0.8 },
  { d: brush([[3.4, -8.9], [5, -8.4], [6.4, -9]], 0.8), fill: 'skinShade' },
  // Curls over the forehead.
  { d: curve([[-9, -24], [-9.6, -32], [-4, -38], [4, -38.6], [11, -35], [13.8, -28.6], [12.2, -29], [8.6, -31.6], [3, -32.4], [-2.6, -31], [-5.8, -27.4], [-6.8, -23]]), fill: 'hair' },
  ...([[-7.6, -26.4, 3.2], [-5, -30, 3.5], [-0.8, -32.6, 3.5], [3.6, -33.4, 3.4], [7.8, -32.6, 3.2], [11, -30.2, 2.7]] as const).map(([x, y, r]): Shape => ({ d: oval(x, y, r), fill: 'hair' })),
  ...([[-7.8, -38, 3, 1.8, -32], [-2, -42.2, 3.2, 1.8, -10], [4.6, -42.2, 3, 1.8, 14], [10, -38.6, 2.6, 1.6, 34], [1.6, -36.6, 2.8, 1.6, 4], [-11.8, -31.6, 2, 1.4, -62]] as const).map(([x, y, a, b, g]): Shape => ({ d: oval(x, y, a, b, g), fill: 'hairLight' })),
  { d: brush([[-1.6, -34.4], [-4, -36.4], [-7, -35], [-7.4, -32.2], [-5.6, -30.8]], 1.4), fill: 'hairShade' }, { d: brush([[7.4, -36], [5, -37.6], [2.2, -36.4], [2, -34]], 1.3), fill: 'hairShade' }, { d: brush([[12.6, -33], [10.2, -34], [8.4, -32.6]], 1.2), fill: 'hairShade' },
  { d: brush([[-13, -24.6], [-12, -27], [-9.6, -26.8], [-8.8, -24.4]], 1.3), fill: 'hairDeep' }, { d: oval(-7.8, -14.8, 1.35, 1.6), line: 'gold', w: 0.95 },
];

/** Drawn over the open eye for a blink; turns with the head. */
const lid: Shape[] = [
  { d: oval(9.7, -22.8, 3.2, 2.5), fill: 'skin' }, { d: brush([[7.2, -21.9], [8.4, -21], [10, -20.7], [11.4, -21.1], [12.3, -22]], 1.5), fill: 'line' },
];

/* ---------------- things to hold and lean on ---------------- */

/** One side of a band, 40 units long at rest; stretching it is a scale along its length. */
const band: Shape[] = [{ d: bar(-1.7, 0, 3.4, 40, 1.5), fill: 'band' }, { d: bar(-0.9, 1, 1.1, 38, 0.5), fill: 'bandLight' }];
const bandFar: Shape[] = [{ d: bar(-1.6, 0, 3.2, 40, 1.5), fill: 'bandShade' }];
/** Held upright at the chest, the top end cupped in both hands. */
const goblet: Shape[] = [
  { d: bar(-1.9, -8, 3.8, 17, 1), fill: 'steel' },
  { d: bar(-6, 6, 12, 3.6, 1.5), fill: 'ironDeep' }, { d: bar(-7.6, 8.6, 15.2, 8, 3), fill: 'iron' }, { d: bar(0.6, 10, 5.4, 4.4, 1.8), fill: 'ironLight' },
  { d: bar(-6, -8.6, 12, 3.6, 1.5), fill: 'ironDeep' }, { d: bar(-7.6, -15.4, 15.2, 8, 3), fill: 'iron' }, { d: bar(-6, -14.2, 12, 2.4, 1.2), fill: 'ironLight' },
];

/** A kettlebell from its handle, held at (0, 5) in a closed hand; it stands on a flat base. */
const kettle = (top: number): Shape[] => [
  { d: curve([[-6.2, top + 10], [-7, top + 3], [-4.6, top - 1], [0, top - 2], [4.6, top - 1], [7, top + 3], [6.2, top + 10]], false), line: 'iron', w: 3.6 },
  { d: curve([[-6.8, top + 3], [-4.6, top - 1.6], [0, top - 2.6], [3, top - 2.2]], false), line: 'ironLight', w: 1 },
  { d: curve([[-10.4, top + 16], [-8.6, top + 9.6], [-3.6, top + 6.8], [3.6, top + 6.8], [8.6, top + 9.6], [10.4, top + 16], [8.8, top + 22], [5.6, top + 25.4], [-5.6, top + 25.4], [-8.8, top + 22]], true, 0.95), fill: 'iron' },
  { d: curve([[-10.4, top + 16], [-8.8, top + 22], [-5.6, top + 25.4], [5.6, top + 25.4], [8, top + 23], [0, top + 22.4], [-6.4, top + 18.4]], true, 0.9), fill: 'ironDeep' },
  { d: oval(3.4, top + 11.4, 3.6, 2, 24), fill: 'ironLight' },
];

/** A wooden chair in side view, from the floor under its near back leg; the seat runs to +x. */
export const CHAIR = { seat: 44, rail: 95, depth: 42, far: [6, -3.4] } as const;
const [fx, fy] = CHAIR.far;
const post = (x: number, y: number): string => curve([[x - 2.3, y], [x - 2.6, y - 22], [x - 2.4, y - 44], [x - 4.6, y - 66], [x - 7.4, y - 88], [x - 5.4, y - 90.4], [x - 3, y - 88.6], [x, y - 66], [x + 2.6, y - 44], [x + 2.4, y - 22], [x + 2, y]], true, 0.8);
const leg = (x: number, y: number): string => curve([[x - 2.6, y - 42], [x - 1.8, y - 20], [x - 0.6, y], [x + 3, y], [x + 3.2, y - 20], [x + 3, y - 42]], true, 0.7);
export const chair: readonly Shape[] = [
  { d: post(fx, fy), fill: 'woodDeep' }, { d: leg(CHAIR.depth - 4 + fx, fy), fill: 'woodDeep' },
  { d: bar(fx, fy - 18, CHAIR.depth - 4, 3, 1.4), fill: 'woodDeep' },
  // Slats run between the two back posts, so in this view they are short.
  ...[60, 71, 82].map((y): Shape => ({ d: curve([[-1.4 - (y - 44) * 0.13, -y + 3], [-1.4 - (y - 44) * 0.13, -y - 3], [fx - (y - 44) * 0.13, fy - y - 3], [fx + 0.6 - (y - 44) * 0.13, fy - y + 3]], true, 0.4), fill: 'woodShade' })),
  { d: curve([[-3.6, -43], [0, -46], [8, -48.6], [26, -48.6], [42, -48.2], [47.4, -47], [45, -43.6], [41, -41.6], [20, -41], [2, -41]], true, 0.8), fill: 'woodLight' },
  { d: curve([[-3.6, -43], [2, -43.6], [20, -43.2], [38, -43.4], [45.6, -45.6], [45, -42], [41, -39], [20, -38], [0, -38.4]], true, 0.8), fill: 'wood' },
  { d: leg(CHAIR.depth - 6, 0), fill: 'wood' }, { d: curve([[CHAIR.depth - 8.4, -39], [CHAIR.depth - 7.6, -20], [CHAIR.depth - 6.4, -1], [CHAIR.depth - 5.2, -1], [CHAIR.depth - 6, -20], [CHAIR.depth - 6.4, -39]], true, 0.7), fill: 'woodShade' },
  { d: bar(1, -17, CHAIR.depth - 6, 3.4, 1.6), fill: 'wood' }, { d: bar(2, -14.6, CHAIR.depth - 9, 1.2, 0.6), fill: 'woodShade' },
  { d: post(0, 0), fill: 'wood' },
  { d: curve([[-2.2, -1], [-2.5, -22], [-2.3, -44], [-4.5, -66], [-7.2, -88], [-6, -88.6], [-3, -66], [-0.8, -44], [-0.8, -22], [-0.8, -1]], true, 0.8), fill: 'woodShade' },
  // Top rail: rounded and wide enough for two hands.
  { d: curve([[-9.6, -88], [-8.6, -92], [-2, -95.4], [2, -95], [1.6, -91], [-4, -86.6], [-8, -86]], true, 0.85), fill: 'woodLight' },
  { d: curve([[-9.6, -88], [-8, -86], [-4, -86.6], [1.6, -91], [1.4, -88.8], [-3.6, -83.8], [-8.4, -83.8]], true, 0.85), fill: 'wood' },
];

/** A piece of wall seen along its face: the near edge is at x = 0 and it runs away from you, up and to the right. */
export const wall: readonly Shape[] = [
  { d: curve([[0, 0], [0, -4], [0, -146], [0.6, -150], [4, -153], [22, -163], [27, -165], [28, -161], [28, -20], [27.4, -15.6], [3, -1.4]], true, 0.3), fill: 'wall' },
  // Morning light falling across it.
  { d: curve([[3, -92], [3, -134], [28, -112], [28, -70]], true, 0.05), fill: 'wallLight', o: 0.8 }, { d: curve([[3, -142], [3, -147], [28, -125], [28, -120]], true, 0.05), fill: 'wallLight', o: 0.8 },
  { d: curve([[0, 0], [0, -4], [0, -146], [0.6, -150], [2.6, -152], [2.6, -100], [2.6, -2]], true, 0.3), fill: 'wallShade' },
  { d: curve([[-1.6, 0], [-1.6, -11], [0, -12.6], [26, -28], [28.6, -28.4], [28.6, -17], [27.4, -15.6], [1, 0.6]], true, 0.2), fill: 'trim' },
  { d: curve([[-1.6, 0], [-1.6, -11], [0, -12.6], [1.8, -13.6], [1.8, 0]], true, 0.2), fill: 'trimShade' },
];
/** Something solid for the band to go round. */
export const bandPost: readonly Shape[] = [
  { d: curve([[-13, 0], [-12, -4], [0, -6.4], [13, -4], [15, 0], [8, 2], [-7, 2]], true, 0.8), fill: 'woodShade' },
  { d: bar(-4.4, -136, 9.6, 133, 3), fill: 'wood' }, { d: bar(-4, -134, 3, 130, 1.4), fill: 'woodShade' }, { d: bar(2.4, -132, 1.8, 126, 0.9), fill: 'woodLight' },
  { d: oval(0.4, -139, 7.6, 6.6), fill: 'wood' }, { d: oval(2.4, -141.2, 3.4, 2.4, -20), fill: 'woodLight' }, { d: bar(-6, -132.6, 12.8, 3.6, 1.6), fill: 'woodShade' },
];
export const bandLoop: readonly Shape[] = [{ d: bar(-5.4, -2.2, 11.6, 4.4, 1.8), fill: 'band' }, { d: bar(-4, -1.3, 8, 1.2, 0.6), fill: 'bandLight' }];
export const mat: readonly Shape[] = [
  { d: curve([[-88, 1.6], [-80, -4.4], [0, -5.4], [74, -4.4], [68, 2.4], [0, 3.6]], true, 0.4), fill: 'mat' },
  { d: curve([[-88, 1.6], [0, 1.4], [68, 0.4], [72, -2.6], [73, 0], [68, 3.4], [0, 5], [-86, 4]], true, 0.4), fill: 'matShade' },
];
/** A small mark on the floor that passes underfoot while the coach walks. */
const mark: Shape[] = [{ d: bar(-6.5, -0.6, 13, 1.2, 0.6), fill: 'mark', o: 0.55 }];

export type PartArt = 'foot' | 'toe' | 'shin' | 'thigh' | 'hips' | 'trunk' | 'head' | 'upperArm' | 'forearm'
  | 'handLoose' | 'handGrip' | 'handFlat' | 'handBell' | 'handBellEnd' | 'goblet' | 'band' | 'bandFar' | 'mark' | 'lid'
  | 'smile' | 'facing' | 'handKettle' | 'kettle' | 'gobletKettle' | 'bell' | 'bellEnd';
export const partArt: Readonly<Record<PartArt, readonly Shape[]>> = {
  foot, toe, shin, thigh, hips, trunk, head, upperArm, forearm, handLoose, handGrip, handFlat,
  handBell: [...dumbbell(5), ...handGrip], handBellEnd: [...dumbbellEnd(5), ...handGrip.slice(0, 2), ...dumbbellFace(6)],
  goblet, band, bandFar, mark, lid, smile, facing,
  handKettle: [...kettle(5), ...handGrip], kettle: kettle(5), gobletKettle: kettle(-6), bell: dumbbell(5), bellEnd: [...dumbbellEnd(5), ...dumbbellFace(6)],
};

/** An arrow for a still that has to say which way the body goes, as one line: a shaft bowed by `bow`, then its head. */
export function arrow([x0, y0]: Pt, [x1, y1]: Pt, bow = 0): string {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const len = Math.hypot(dx, dy);
  const mid: Pt = [x0 + dx / 2 - (dy / len) * bow, y0 + dy / 2 + (dx / len) * bow];
  // The head follows the end of the curve, not the straight line.
  const [hx, hy] = [x1 - mid[0], y1 - mid[1]];
  const turn = Math.atan2(hy, hx);
  const wing = (a: number) => `${n(x1 - Math.cos(turn + a) * 9)} ${n(y1 - Math.sin(turn + a) * 9)}`;
  return `M${n(x0)} ${n(y0)}Q${n(mid[0])} ${n(mid[1])} ${n(x1)} ${n(y1)}M${wing(0.62)}L${n(x1)} ${n(y1)}L${wing(-0.62)}`;
}

export type Box = readonly [x: number, y: number, width: number, height: number];
/** The box that holds a drawing, from its own coordinates. */
export function boxOf(shapes: readonly Shape[]): Box {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const s of shapes) {
    const pad = (s.w ?? 0) / 2 + 0.6;
    const v = (s.d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    for (let i = 0; i + 1 < v.length; i += 2) {
      x0 = Math.min(x0, v[i] - pad); x1 = Math.max(x1, v[i] + pad); y0 = Math.min(y0, v[i + 1] - pad); y1 = Math.max(y1, v[i + 1] + pad);
    }
  }
  return [x0, y0, x1 - x0, y1 - y0];
}
export const partBox = Object.fromEntries((Object.keys(partArt) as PartArt[]).map((k) => [k, boxOf(partArt[k])])) as Readonly<Record<PartArt, Box>>;
