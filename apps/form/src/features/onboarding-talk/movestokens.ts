// The coach showing a movement: colours, drawing helpers and every shape of the full-body figure and its props.
// Side view, facing right. One unit is 1/200 of the picture. Each part is drawn around its own joint at (0, 0):
// limbs hang down (+y), the body rises (-y), and the front of the body is +x. Parts end in rounds that share a
// centre with the next joint, so a bend never opens a gap. movesrig.ts decides where the joints go.

export type Pt = readonly [number, number];

/* ---------------- colour ---------------- */

const near = {
  skin: '#9E6444', skinLight: '#B67C58', skinShade: '#834C34', skinDeep: '#5F3527', line: '#3F231C', lip: '#8C4C3C',
  hair: '#B4B7BC', hairLight: '#D3D5D7', hairShade: '#878C95', brow: '#77767C', gold: '#C9A052',
  shirt: '#1F5F5B', shirtLight: '#3E7F78', shirtShade: '#174A48', shirtDeep: '#103836', sleeve: '#256863',
  denim: '#2C475C', denimLight: '#4A677C', denimShade: '#1D3344',
  shoe: '#EFE9DC', shoeShade: '#D3CAB7', shoeLine: '#A79C86', sole: '#B9AE99', sock: '#C9C2B4',
  iron: '#39474A', ironLight: '#5A696B', ironDeep: '#253133', steel: '#B7BFBE', steelShade: '#87918F',
  wood: '#B78A5B', woodLight: '#D1AA7C', woodShade: '#94693F', woodDeep: '#75522F',
  band: '#B4683F', bandLight: '#CC8B66', bandShade: '#8C4C2B',
  wall: '#E6DAC3', wallLight: '#F1E8D7', wallShade: '#C9B897', trim: '#F7F3EA', trimShade: '#D6CBB4',
  mat: '#87A9A0', matShade: '#64867E', mark: '#8F7B5C',
} as const;
export type Tone = keyof typeof near;
export const moveInk: Readonly<Record<Tone, string>> = near;

const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
const mix = (a: string, b: string, t: number) => `#${[0, 1, 2].map((i) => Math.round(channel(a, i) * (1 - t) + channel(b, i) * t).toString(16).padStart(2, '0')).join('')}`;
/** The far arm and leg sit in the body's own shade. */
export const moveInkFar = Object.fromEntries((Object.keys(near) as Tone[]).map((k) => [k, mix(near[k], '#1C2B33', 0.3)])) as Readonly<Record<Tone, string>>;

export const moveLook = {
  /** The other end of the movement, drawn behind a still figure when motion is reduced. */
  ghost: '#8C7A5E', ghostOpacity: 0.3,
  arrow: '#A5532A', arrowWidth: 2.6,
  shadow: '#4F4230', shadowOpacity: [0.05, 0.07, 0.1],
  /** When the demonstration stops, the coach takes the shorter way to the still pose at this share of the normal time. */
  settle: 0.65,
  /** A counted rep is answered at once: the rise takes `finish`, up to `far` longer from right down at the bottom. */
  finish: 450, finishReach: 0.12, far: 230,
  /** Tapped at the top, the coach dips this much of a rep further on and comes up again. */
  dip: 0.27, dipDown: 400, dipUp: 480, step: 760,
  /** Then a moment tall, with a nod, before going on. */
  moment: 480, nod: 520,
  /** When somebody is going to count, the coach waits at the start for this long, then shows the movement more slowly. */
  ready: 2000, slowly: 1.25,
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

/** Soft shade (or light) along an edge: three thin veils over each other, fading out before both ends so a bent joint shows no step in tone. */
function veil(edge: readonly Pt[], depth: number, tone: Tone, o = 0.3): Shape[] {
  return [1, 0.64, 0.34].map((share): Shape => {
    const inner = edge.map(([x, y], i): Pt => [x + depth * share * Math.sin((Math.PI * i) / (edge.length - 1)) ** 0.7, y]).slice(1, -1).reverse();
    return { d: curve([...edge, ...inner]), fill: tone, o };
  });
}
/** Shade down the back of a limb and a little light down its front. */
function turned(stations: readonly Station[], r0: number, len: number, r1: number, deep: number, dark: Tone, light: Tone): Shape[] {
  const rear: Pt[] = [[-r0 * 0.96, 1], ...stations.map(([y, b]): Pt => [-b, y]), [-r1 * 0.96, len - 1]];
  const front: Pt[] = [[r0 * 0.94, 1], ...stations.map(([y, , f]): Pt => [f - 0.5, y]), [r1 * 0.94, len - 1]];
  return [...veil(rear, deep, dark), ...veil(front, -deep * 0.42, light, 0.15)];
}

/* ---------------- the coach ---------------- */

/** Lengths between joints. Standing, the coach is about 160 units tall, a little over seven heads. */
export const BONE = {
  thigh: 37, shin: 36, ankle: 9, ball: 13, toe: 8.5, waist: 10, upperArm: 29, forearm: 26, palm: 6,
} as const;

const THIGH: readonly Station[] = [[8, 9.9, 9.3], [18, 8.5, 8.8], [28, 6.9, 7.5]];
const SLEEVE: readonly Station[] = [[6, 5.5, 5.5], [14, 4.9, 5.2], [22, 4.4, 4.7]];

const thigh: Shape[] = [
  { d: limb(THIGH, 9.4, 37, 6.4), fill: 'denim' }, ...turned(THIGH, 9.4, 37, 6.4, 7, 'denimShade', 'denimLight'),
];
const shin: Shape[] = [
  // Ankle, then the trouser leg over it, a little fuller at the calf and falling straight to the hem.
  { d: curve([[-3.2, 27], [-3, 33], [-3.4, 38], [3.2, 38], [2.9, 33], [3, 27]], true, 0.8), fill: 'sock' },
  { d: curve([[0, -6.3], [4.4, -4.5], [6.3, 0], [6, 6], [5.4, 14], [5, 23], [5.1, 31.6], [4.6, 32.6], [0, 33.1], [-4.6, 32.7], [-5.2, 31.6], [-5.5, 23], [-6.9, 13], [-6.9, 6], [-6.3, 0], [-4.4, -4.5]], true, 0.95), fill: 'denim' },
  ...veil([[-6, 1], [-6.8, 7], [-6.8, 13], [-5.5, 23], [-5, 32]], 5.6, 'denimShade'), ...veil([[5.9, 1], [5.6, 6], [5, 14], [4.6, 23], [4.6, 31.6]], -2.6, 'denimLight', 0.15),
  { d: curve([[-5.1, 31.1], [0, 31.9], [5, 31.1]], false), line: 'denimShade', w: 0.5 },
];
/** A plain low trainer. It bends at the ball of the foot, so the toes stay flat when the heel lifts. */
const foot: Shape[] = [
  { d: curve([[-6.5, 7.6], [-6.6, 4.4], [-5.9, 1.2], [-5.3, -1], [-3.4, -0.2], [0.4, 0.8], [3.6, -0.4], [5.4, 0.2], [8.4, 2.4], [11.6, 3.7], [13.4, 4.4], [13.4, 7.2]], true, 0.85), fill: 'shoe' },
  { d: curve([[-6.5, 7.6], [-6.6, 4.4], [-5.9, 1.2], [-5.3, -1], [-3.9, -0.3], [-3.6, 3], [-1.6, 5.2], [4, 6.2], [12, 6.6], [12, 7.6]], true, 0.85), fill: 'shoeShade', o: 0.7 },
  { d: curve([[3.4, 3.8], [5.2, 2.6], [6.6, 1.3]], false), line: 'shoeLine', w: 0.5 }, { d: curve([[5.6, 4.6], [7.4, 3.6], [8.8, 2.6]], false), line: 'shoeLine', w: 0.5 },
  { d: curve([[-6.9, 7], [0, 7.2], [8, 7], [14.6, 6.9], [14.6, 9], [0, 9], [-6.2, 9], [-7, 8.3]], true, 0.5), fill: 'sole' },
];
const toe: Shape[] = [
  { d: curve([[-2.2, 0.8], [-2.2, -2.8], [0.6, -2.9], [3.8, -2.2], [6.4, -0.9], [7.4, 0.8]], true, 0.85), fill: 'shoe' },
  { d: curve([[-2, 0.2], [3, -0.5], [6.6, -0.4], [7.4, 0.8], [2, 1]], true, 0.85), fill: 'shoeShade', o: 0.7 },
  { d: curve([[-2.2, -0.1], [3, -0.1], [7.2, 0.1], [7.9, 0.8], [7.2, 1.9], [3, 2], [-2, 2]], true, 0.5), fill: 'sole' },
];

const upperArm: Shape[] = [
  { d: limb(SLEEVE, 5.6, 29, 4.3), fill: 'sleeve' }, ...turned(SLEEVE, 5.6, 29, 4.3, 5, 'shirtShade', 'shirtLight'),
];
const forearm: Shape[] = [
  { d: curve([[-3.9, 5], [-4, 10], [-3.3, 17], [-2.5, 23], [-2.4, 26], [-1.7, 27.8], [0, 28.4], [1.7, 27.8], [2.4, 26], [2.6, 22], [3.5, 15], [4.1, 9], [3.9, 5]]), fill: 'skin' },
  ...veil([[-3.8, 8], [-3.9, 11], [-3.3, 17], [-2.5, 23], [-2.3, 26.6]], 3.4, 'skinShade'),
  // The sleeve ends below the elbow.
  { d: curve([[0, -4.3], [3.1, -3.1], [4.4, 0], [4.6, 5], [4.6, 10], [4.2, 10.9], [0, 11.3], [-4.1, 10.9], [-4.5, 10], [-4.5, 5], [-4.4, 0], [-3.1, -3.1]]), fill: 'sleeve' },
  ...veil([[-4.2, 0], [-4.4, 5], [-4.4, 10.4]], 4, 'shirtShade'), { d: curve([[-4.6, 9.4], [0, 10], [4.6, 9.4]], false), line: 'shirtShade', w: 0.5 },
];
/** Hands: loose at the side, closed round a handle, or flat with the palm on -x. */
const handLoose: Shape[] = [
  { d: curve([[2, 1], [4.2, 4], [5.2, 7.4], [5, 10.4], [4, 10.6], [2.8, 7.6], [1.4, 4.6]]), fill: 'skinShade' },
  { d: curve([[-2.3, -0.6], [-3.2, 3.6], [-3.7, 7.8], [-3.2, 11.8], [-1.8, 15], [0.4, 15.8], [2.1, 14.4], [2.9, 11.4], [3.4, 8], [3.1, 4], [2.3, -0.6], [0, -2.3]]), fill: 'skin' },
  { d: curve([[-1.1, 9.2], [-0.8, 14.2]], false), line: 'skinShade', w: 0.5 }, { d: curve([[1, 9], [0.8, 14.4]], false), line: 'skinShade', w: 0.5 },
];
const handGrip: Shape[] = [
  { d: curve([[-2.3, -0.8], [-3.5, 2.4], [-3.9, 5.6], [-3.1, 8.3], [0, 9.2], [3.1, 8.5], [4, 5.8], [3.5, 2.4], [2.3, -0.8], [0, -2.3]]), fill: 'skin' },
  { d: curve([[-3.8, 5], [-3.1, 8.3], [0, 9.2], [3.1, 8.5], [3.6, 7.2], [0, 7.8], [-2.6, 6.8]]), fill: 'skinShade', o: 0.7 },
  ...[-1.7, 0.4, 2.3].map((x): Shape => ({ d: curve([[x, 5.4], [x, 8.6]], false), line: 'skinDeep', w: 0.45, o: 0.7 })),
  { d: curve([[2.3, 1.2], [3.6, 2.8], [2.6, 4.3], [-0.6, 4.7], [-0.9, 3.4]]), fill: 'skinLight', o: 0.7 },
];
const handFlat: Shape[] = [
  { d: curve([[0.4, 2.6], [1.9, 5], [1, 8.4], [-0.4, 9.4], [-0.6, 6]]), fill: 'skinShade' },
  { d: curve([[-2.3, -0.6], [-3.2, 2.8], [-3.3, 7], [-3.2, 12.4], [-2.6, 15], [-1.6, 14.8], [-0.9, 11.4], [0.6, 7], [1.9, 3.2], [2.3, -0.6], [0, -2.3]]), fill: 'skin' },
  { d: curve([[-3.2, 5], [-3.2, 12.4], [-2.6, 15], [-2.1, 12], [-2, 7]]), fill: 'skinShade', o: 0.6 },
];

const hips: Shape[] = [
  { d: curve([[-9.7, -13], [-11, -7], [-11.8, -1], [-11, 5], [-9.8, 9.6], [-7, 13], [-1, 13], [5, 10], [9, 5], [9.7, -1], [9.6, -7], [9.4, -13], [0, -14.5]]), fill: 'denim' },
  ...veil([[-9.9, -12], [-11, -7], [-11.7, -1], [-10.9, 5], [-9.6, 9.6], [-7, 12.8]], 7, 'denimShade'),
];
const trunk: Shape[] = [
  { d: curve([[-12.4, 7.4], [-11.4, 1.6], [-10, -5], [-10.1, -13], [-11.4, -21], [-11.6, -28], [-9.8, -34.4], [-6.4, -39.4], [-4.6, -42.4], [0, -42], [5.6, -38.8], [8.6, -33.6], [10.8, -27], [11.6, -20.6], [10.6, -13], [10.1, -5], [10.4, 2], [10.7, 7.4], [6, 8.4], [-6, 8.6]], true, 0.95), fill: 'shirt' },
  ...veil([[-12.1, 7], [-11.2, 1.6], [-9.9, -5], [-10, -13], [-11.3, -21], [-11.5, -28], [-9.8, -34], [-7.4, -37.6]], 9, 'shirtShade'),
  ...veil([[7.4, -35.6], [9.8, -29], [11.1, -21], [10.2, -14], [9.7, -5]], -3.4, 'shirtLight', 0.18),
  // Where the cloth gathers: under the bust, at the waist, and a turned hem.
  { d: brush([[10.4, -14.6], [7.4, -12.4], [3.6, -11.6]], 0.9), fill: 'shirtShade', o: 0.7 }, { d: brush([[-9.4, -3.4], [-6, -1.6], [-1.6, -1.2]], 0.9), fill: 'shirtDeep', o: 0.45 }, { d: brush([[9.9, -3.4], [6.6, -1.4], [3.4, -1]], 0.8), fill: 'shirtShade', o: 0.7 },
  { d: curve([[-12, 5.8], [0, 6.9], [10.4, 5.8]], false), line: 'shirtShade', w: 0.55 },
  // A plain neckband.
  { d: brush([[-5.2, -41.4], [-2.6, -39.6], [1.8, -38], [6.2, -38]], 2), fill: 'shirtShade' }, { d: brush([[-5, -42.1], [-2.4, -40.4], [1.9, -38.8], [6, -38.7]], 0.6), fill: 'shirtLight', o: 0.7 },
];

/** The head and neck, turning about the base of the neck. Close grey hair, a small stud, a composed face. */
const head: Shape[] = [
  { d: curve([[-5, 5], [-4.6, -1], [-4.9, -6], [-5.4, -11], [-3, -14.6], [0.4, -14], [4, -9], [4.5, -5.6], [3.6, -2], [4.4, 5]], true, 0.95), fill: 'skinShade' },
  { d: curve([[-1.4, -8], [2.6, -6.6], [3.1, -2], [3.6, 4], [0.2, 4], [-0.8, -1]], true, 0.95), fill: 'skin', o: 0.5 },
  { d: curve([[-0.4, -11], [2, -8.1], [4.8, -6.1], [7.8, -5], [9.7, -5.5], [10.5, -6.9], [10.2, -8.2], [10.8, -9], [10.4, -9.5], [10.9, -10.2], [10.5, -11.1], [11.3, -11.6], [11.8, -12.4], [11.1, -13.9], [10, -15.7], [9.6, -17], [9.9, -18.8], [9.5, -21], [8, -24], [4, -25.6], [-1, -24.6], [-4, -18]], true, 0.85), fill: 'skin' },
  ...veil([[-0.4, -11], [2, -8.1], [4.8, -6.1], [7.8, -5.1]], 2.6, 'skinShade', 0.2),
  { d: curve([[8.7, -22], [9.5, -20.4], [9.6, -18.6], [9.4, -16.8], [10.8, -13.9], [11.4, -12.6], [10.2, -12.7], [9, -14.8], [8.5, -18]]), fill: 'skinLight', o: 0.45 },
  // Brow, eye, nostril and a closed mouth.
  { d: brush([[6.3, -18.1], [7.7, -18.7], [9.2, -18.2]], 0.75), fill: 'brow' },
  { d: oval(8.35, -15.75, 0.62, 0.58), fill: 'line' }, { d: brush([[6.8, -15.5], [7.9, -16.35], [9.2, -15.9]], 0.55), fill: 'line' }, { d: brush([[7.1, -17.1], [8.1, -17.5], [9, -17.2]], 0.35), fill: 'skinShade' },
  { d: brush([[10, -11.5], [10.4, -11.95], [10.9, -11.8]], 0.4), fill: 'skinDeep' }, { d: curve([[10.7, -10.1], [10.4, -9.5], [10.7, -9], [10.2, -8.6], [9.2, -9.3], [10, -10.1]], true, 0.8), fill: 'lip', o: 0.7 }, { d: brush([[8.6, -9.55], [9.5, -9.5], [10.6, -9.55]], 0.45), fill: 'skinDeep' },
  // Hair, cut close, with an edge that is left a little uneven.
  { d: curve([[8.8, -21.7], [9.3, -23.4], [8.5, -25.2], [7.1, -26.1], [5.8, -27.4], [3.9, -27.7], [2.2, -28.7], [0, -28.3], [-2, -28.6], [-3.9, -27.3], [-5.7, -26.7], [-6.8, -24.9], [-8.3, -23.5], [-8.6, -21.3], [-9.4, -19.4], [-8.9, -17.3], [-9, -15.2], [-7.9, -13.5], [-7.4, -11.6], [-6, -10.4], [-4.7, -10.1], [-3.6, -11.2], [-2.4, -12.8], [-1.4, -15.3], [0.4, -17], [2.3, -16.6], [2.8, -14.5], [3.5, -14.6], [4.1, -16.8], [5, -19.2], [6.6, -20.5]]), fill: 'hair' },
  { d: curve([[-4.7, -10.2], [-6, -10.5], [-7.4, -11.7], [-7.9, -13.5], [-9, -15.2], [-8.8, -17.3], [-9.3, -19.4], [-8.5, -21.3], [-8, -23.2], [-6.2, -20.6], [-5.8, -16.6], [-4.4, -12.6]]), fill: 'hairShade', o: 0.45 },
  { d: curve([[7.6, -24.8], [5.6, -26.7], [2.2, -27.9], [-2, -27.8], [-5.4, -25.9], [-3, -25], [1.4, -25.8], [5, -24.6]]), fill: 'hairLight', o: 0.6 },
  ...([[[7.7, -23.2], [6.4, -24.6], [4.4, -24.4]], [[3, -25.8], [1, -26.4], [-0.8, -25]], [[-2.4, -24.8], [-4.6, -24.4], [-5.5, -22.4]], [[4.6, -22.2], [2.8, -23], [1.2, -21.6]], [[0, -21.6], [-2, -21.8], [-3, -19.8]], [[-4.6, -19.4], [-6.2, -18], [-6.1, -16]], [[-1.8, -17.6], [-3.4, -16.8], [-3.8, -14.8]]] as const).map((c): Shape => ({ d: brush(c, 0.5), fill: 'hairShade', o: 0.8 })),
  { d: oval(0.9, -13.7, 1.6, 2.5, 10), fill: 'skin' }, { d: brush([[1.9, -15.2], [0.5, -15.4], [0, -13.8], [0.8, -12.5]], 0.55), fill: 'skinShade' }, { d: oval(0.7, -10.9, 0.45), fill: 'gold' },
];
/** The corner of the mouth eased up, still closed, where the set ends without looking round. */
const pleased: Shape[] = [
  { d: curve([[8, -10.4], [9.4, -10.2], [9.6, -9.4], [9.3, -8.9], [8, -8.8]]), fill: 'skin' },
  { d: brush([[7.8, -10.3], [8.6, -9.6], [9.6, -9.4], [10.6, -9.6]], 0.5), fill: 'skinDeep' }, { d: brush([[7.7, -11.9], [7, -10.7], [7.2, -9.4]], 0.4), fill: 'skinShade' },
];
/** The head turned to look at you once the set is done: composed, with the same closed mouth. */
const facing: Shape[] = [
  { d: curve([[-4.2, -9.6], [-6.4, -12.4], [-7.4, -16.6], [-7.3, -21], [-5.6, -25], [-1, -27.6], [6, -27.4], [9.8, -24.4], [11, -20], [10.2, -15.6], [6, -12], [0, -10]]), fill: 'hairShade' },
  { d: curve([[-5, 5], [-4.6, -1], [-4.8, -7], [-2, -11], [6, -9.6], [4.9, -4.6], [4, -1.6], [4.5, 5]], true, 0.95), fill: 'skinShade' },
  { d: curve([[0.4, -6.4], [3, -5], [3.5, -1.6], [3.8, 4], [1, 4], [0.4, -1]], true, 0.95), fill: 'skin', o: 0.45 },
  { d: oval(-3.3, -14.2, 1.3, 2.3, -8), fill: 'skinShade' }, { d: oval(-3.2, -11.5, 0.45), fill: 'gold' },
  { d: curve([[-2.7, -20.8], [-3, -16], [-2.3, -11.6], [-0.2, -7.9], [3.9, -5.2], [6.9, -6.3], [9.2, -9.8], [10.1, -14.6], [10, -19.6], [8, -23.6], [3, -24.6], [-1.2, -23.6]], true, 0.95), fill: 'skin' },
  ...veil([[-2.6, -21], [-2.9, -16], [-2.2, -11.6], [-0.1, -8], [3.4, -5.6]], 3.8, 'skinShade', 0.22),
  { d: curve([[7, -21.6], [9.2, -19], [9.5, -14.8], [8.4, -12.6], [7.4, -15.4], [6.4, -19]]), fill: 'skinLight', o: 0.3 },
  ...([[1.3, 1], [7.1, 0.86]] as const).flatMap(([x, k]): Shape[] => {
    const at = (u: number, v: number): Pt => [x + u * k, -15.9 + v];
    return [
      { d: oval(x + 0.1, -15.75, 0.66 * k, 0.6), fill: 'line' }, { d: brush([at(-1.6, 0.35), at(-0.5, -0.5), at(0.6, -0.5), at(1.6, 0.3)], 0.55), fill: 'line' },
      { d: brush([at(-1.2, 0.9), at(0, 1.15), at(1.2, 0.85)], 0.3), fill: 'skinShade' }, { d: brush([at(-1.9, -2.2), at(-0.4, -2.9), at(1.8, -2.4)], 0.75), fill: 'brow' },
    ];
  }),
  { d: brush([[4.6, -16.6], [4.2, -14], [3.6, -12.2], [4.4, -11.6]], 0.6), fill: 'skinShade', o: 0.8 }, { d: brush([[3.8, -11.9], [4.9, -11.5], [6, -11.9]], 0.4), fill: 'skinDeep', o: 0.8 },
  { d: curve([[2.7, -9.2], [4.8, -9.6], [6.7, -9.3], [5.8, -8.2], [4.7, -8], [3.6, -8.3]], true, 0.9), fill: 'lip', o: 0.6 }, { d: brush([[2.1, -9.5], [3.4, -8.95], [4.8, -8.85], [6.1, -9], [7.2, -9.6]], 0.45), fill: 'skinDeep' },
  { d: brush([[1.4, -11.4], [0.9, -10.2], [1.3, -9]], 0.35), fill: 'skinShade' }, { d: brush([[8.1, -11.4], [8.5, -10.3], [8.1, -9.2]], 0.35), fill: 'skinShade' },
  { d: curve([[-3.6, -15.6], [-2.6, -19], [-1.3, -21.6], [1, -22.4], [3.4, -23.2], [6.2, -22.8], [8.4, -21.4], [10, -18.6], [10.6, -17.4], [11.3, -20], [10.8, -22.4], [9.8, -24.7], [8.2, -26], [6.8, -27.5], [4.4, -28], [2.4, -28.8], [-0.2, -28.2], [-2.6, -27.8], [-4.6, -26.2], [-6.4, -24.6], [-6.9, -22.2], [-7.6, -19.8], [-7, -17], [-6.4, -14.6], [-5, -13.6]]), fill: 'hair' },
  { d: curve([[8.6, -24.6], [6.4, -26.6], [2.4, -27.9], [-1.8, -27], [-4.4, -25], [-1.6, -24.8], [2.4, -25.6], [6, -24.2]]), fill: 'hairLight', o: 0.6 },
  ...([[[8.6, -22.9], [7, -24.4], [5, -24]], [[4, -25.6], [2, -26.2], [0.4, -24.8]], [[-1, -24.6], [-3.4, -24.4], [-4.2, -22.2]], [[-4.2, -20.4], [-5.6, -19.4], [-5.5, -17.2]]] as const).map((c): Shape => ({ d: brush(c, 0.5), fill: 'hairShade', o: 0.8 })),
];
/** Drawn over the open eye for a blink; turns with the head. */
const lid: Shape[] = [{ d: oval(8, -16, 1.5, 0.95), fill: 'skin' }, { d: brush([[6.8, -15.5], [8, -15.1], [9.2, -15.6]], 0.5), fill: 'line' }];

/* ---------------- things to hold and lean on ---------------- */

/** One side of a band, 40 units long at rest; stretching it is a scale along its length. */
const band: Shape[] = [{ d: bar(-1.5, 0, 3, 40, 0.8), fill: 'band' }, { d: bar(0.2, 0.6, 0.8, 38.8, 0.3), fill: 'bandLight' }];
const bandFar: Shape[] = [{ d: bar(-1.1, 0, 2.2, 40, 0.8), fill: 'bandShade' }];

/** Half the height of a dumbbell's heads, and where a kettlebell stands, below the top of its handle. */
const HEX = 5.4;
const KETTLE = 21;
/** How far below the wrist each held weight touches the floor once it is set down. */
export const STANDS = { bell: 5 + HEX, bellEnd: 5 + HEX, kettle: 5 + KETTLE, goblet: 11.6, gobletKettle: KETTLE - 6 } as const;

/** One six-sided head from its side: centre `x`, `y` and `w` wide. */
const hex = (x: number, y: number, w: number): Shape[] => [
  { d: bar(x - w / 2, y - HEX, w, HEX * 2, 1.3), fill: 'iron' }, { d: bar(x - w / 2 + 0.5, y - HEX + 0.4, w - 1, HEX * 0.6, 0.9), fill: 'ironLight', o: 0.7 }, { d: bar(x - w / 2 + 0.3, y + HEX * 0.5, w - 0.6, HEX * 0.46, 0.9), fill: 'ironDeep', o: 0.6 },
];
/** A dumbbell seen from its side, held level in a closed hand. */
const dumbbell = (y: number): Shape[] => [{ d: bar(-7, y - 1.3, 14, 2.6, 0.5), fill: 'steel' }, { d: bar(-7, y + 0.2, 14, 1.1, 0.4), fill: 'steelShade' }, ...hex(-9.1, y, 5.4), ...hex(9.1, y, 5.4)];
/** A dumbbell whose handle points at you, so one end is nearest and hides most of the hand. */
const dumbbellFace = (y: number): Shape[] => {
  const six = (r: number, x = 0): Pt[] => [30, 90, 150, 210, 270, 330].map((g): Pt => [x + r * Math.cos((g * Math.PI) / 180), y + r * Math.sin((g * Math.PI) / 180)]);
  return [{ d: curve(six(HEX, 0), true, 0.35), fill: 'iron' }, { d: curve([six(HEX)[3], six(HEX)[4], six(HEX)[5], six(HEX * 0.72)[5], six(HEX * 0.72)[4], six(HEX * 0.72)[3]], true, 0.2), fill: 'ironLight' }, { d: oval(0, y, 1.4), fill: 'steelShade' }];
};
/** Held upright at the chest, the top end resting in both hands. */
const goblet: Shape[] = [
  { d: bar(-1.3, -7, 2.6, 14, 0.5), fill: 'steel' }, { d: bar(-1.3, -7, 1, 14, 0.4), fill: 'steelShade' },
  ...[-11.6, 6.2].flatMap((y): Shape[] => [{ d: bar(-HEX, y, HEX * 2, 5.4, 1), fill: 'iron' }, { d: bar(1.4, y + 0.4, HEX - 1.9, 4.6, 0.9), fill: 'ironLight', o: 0.7 }, { d: bar(-HEX + 0.3, y + 0.3, 2.6, 4.8, 0.9), fill: 'ironDeep', o: 0.6 }]),
];
/** A kettlebell from the top of its handle, held at (0, 5) in a closed hand; it stands on a flat base. */
const kettle = (top: number): Shape[] => [
  { d: curve([[-4.9, top + 8.4], [-5.8, top + 3], [-3.9, top], [0, top - 0.6], [3.9, top], [5.8, top + 3], [4.9, top + 8.4]], false), line: 'iron', w: 2.5 },
  { d: curve([[-5.4, top + 2.4], [-3.8, top - 0.4], [0, top - 1.1], [3.4, top - 0.6]], false), line: 'ironLight', w: 0.6 },
  { d: curve([[-8.6, top + 13.4], [-7.1, top + 8.4], [-3.4, top + 6], [3.4, top + 6], [7.1, top + 8.4], [8.6, top + 13.4], [7.2, top + 18.4], [4.8, top + KETTLE], [-4.8, top + KETTLE], [-7.2, top + 18.4]], true, 0.95), fill: 'iron' },
  { d: curve([[-8.6, top + 13.4], [-7.2, top + 18.4], [-4.8, top + KETTLE], [4.8, top + KETTLE], [6.8, top + 18.8], [0, top + 18.4], [-5.6, top + 15.2], [-6.8, top + 9.4]], true, 0.9), fill: 'ironDeep', o: 0.75 },
  { d: curve([[1, top + 7.6], [4.6, top + 8.2], [6.6, top + 11.4], [5.6, top + 12.2], [3.6, top + 9.8]], true, 0.9), fill: 'ironLight', o: 0.9 },
];

/** A plain oak dining chair in side view, from the floor under its near back leg; the seat runs to +x. */
export const CHAIR = { seat: 44, rail: 95, depth: 42, far: [6, -3.4] } as const;
const [fx, fy] = CHAIR.far;
const post = (x: number, y: number): string => curve([[x - 1.2, y], [x - 1.8, y - 22], [x - 1.8, y - 44], [x - 4.1, y - 68], [x - 7, y - 90], [x - 4.4, y - 90.4], [x - 1.4, y - 68], [x + 1.4, y - 44], [x + 1.6, y - 22], [x + 1.4, y]], true, 0.7);
const leg = (x: number, y: number): string => curve([[x - 1.8, y - 42], [x - 0.9, y - 20], [x + 0.2, y], [x + 2.4, y], [x + 2.3, y - 20], [x + 2, y - 42]], true, 0.6);
const slat = (y: number, h: number): string => { const x = -(y - 44) * 0.135; return curve([[x - 1, -y + h], [x - 1, -y - h], [fx + x - 0.6, fy - y - h], [fx + x - 0.6, fy - y + h]], true, 0.2); };
export const chair: readonly Shape[] = [
  { d: post(fx, fy), fill: 'woodDeep' }, { d: leg(CHAIR.depth - 4 + fx, fy), fill: 'woodDeep' }, { d: slat(66, 2.4), fill: 'woodShade' }, { d: slat(79, 2.4), fill: 'woodShade' },
  // The seat: its top in light, then its front edge and the rail under it.
  { d: curve([[-2.6, -43.4], [1.4, -46], [8, -47.6], [26, -47.7], [43, -47.4], [46.6, -46.8], [44, -43.6], [40, -42.8], [20, -42.6], [2, -42.6]], true, 0.6), fill: 'woodLight' },
  { d: curve([[-2.6, -43.4], [2, -43], [20, -42.9], [40, -43.1], [46.6, -46.4], [46.2, -44.6], [41.4, -41], [20, -40.8], [0, -40.9]], true, 0.5), fill: 'wood' },
  { d: bar(0.6, -41, CHAIR.depth - 4, 3.2, 0.5), fill: 'woodShade' },
  { d: leg(CHAIR.depth - 6, 0), fill: 'wood' }, { d: curve([[CHAIR.depth - 7.8, -38], [CHAIR.depth - 6.9, -20], [CHAIR.depth - 5.8, 0], [CHAIR.depth - 5, 0], [CHAIR.depth - 5.7, -20], [CHAIR.depth - 6.6, -38]], true, 0.6), fill: 'woodShade', o: 0.8 },
  { d: post(0, 0), fill: 'wood' }, { d: curve([[-1.2, 0], [-1.8, -22], [-1.8, -44], [-4.1, -68], [-7, -90], [-6.2, -90.2], [-3.1, -68], [-0.7, -44], [-0.6, -22], [-0.2, 0]], true, 0.7), fill: 'woodShade', o: 0.8 },
  // Top rail, softened along its upper edge: a good place for two hands.
  { d: curve([[-8.6, -88.4], [-8.2, -92.2], [-2, -95.2], [0.4, -94.8], [0.2, -90.6], [-4.6, -86.4], [-7.6, -86.2]], true, 0.6), fill: 'wood' },
  { d: curve([[-8.6, -91.6], [-8, -92.4], [-2, -95.3], [0.4, -94.8], [0.3, -93.6], [-2, -93.8], [-7.6, -90.8]], true, 0.6), fill: 'woodLight' },
];

/** A piece of wall seen along its face: the near edge is at x = 0 and it runs away from you, up and to the right. */
export const wall: readonly Shape[] = [
  { d: curve([[0, 0], [0, -146], [25, -160], [25, -14.6]], true, 0.02), fill: 'wall' },
  { d: curve([[2, -100], [2, -138], [25, -116], [25, -80]], true, 0.02), fill: 'wallLight', o: 0.55 },
  { d: curve([[0, 0], [0, -146], [1.6, -146.9], [1.6, -0.9]], true, 0.02), fill: 'wallShade' },
  { d: curve([[-0.9, 0.2], [-0.9, -8.4], [25, -22.6], [25, -14.4]], true, 0.02), fill: 'trim' }, { d: curve([[-0.9, 0.2], [-0.9, -8.4], [1.2, -9.6], [1.2, -1]], true, 0.02), fill: 'trimShade' }, { d: curve([[1.2, -7.9], [25, -21]], false), line: 'trimShade', w: 0.5 },
];
/** Something solid for the band to go round: a square timber post on a steel foot. */
export const bandPost: readonly Shape[] = [
  { d: curve([[-11, 0.8], [-7, -3], [14, -3], [11, 0.8]], true, 0.1), fill: 'steelShade' }, { d: curve([[-11, 0.8], [11, 0.8], [14, -3], [14, -1.8], [11, 2], [-11, 2]], true, 0.05), fill: 'ironDeep' },
  { d: bar(-4, -134, 7.4, 133.4, 0.6), fill: 'wood' }, { d: curve([[3.4, -0.8], [3.4, -133.6], [5.8, -135.4], [5.8, -2.4]], true, 0.05), fill: 'woodShade' }, { d: curve([[-4, -134], [-1.4, -135.8], [5.8, -135.8], [3.4, -133.8]], true, 0.1), fill: 'woodLight' },
  ...[-1.9, 0.8].map((x): Shape => ({ d: curve([[x, -130], [x + 0.3, -70], [x, -8]], false), line: 'woodShade', w: 0.4, o: 0.6 })),
];
export const bandLoop: readonly Shape[] = [{ d: bar(-4.6, -1.8, 10.8, 3.6, 0.9), fill: 'band' }, { d: bar(-4.2, -1.3, 7.4, 0.9, 0.4), fill: 'bandLight' }];
/** An exercise mat, with a folded towel where the head rests. */
export const mat: readonly Shape[] = [
  { d: curve([[-88, 1.6], [-82, -4], [74, -4], [69, 1.6]], true, 0.06), fill: 'mat' }, { d: curve([[-88, 1.6], [69, 1.6], [74, -4], [74, -2.8], [69, 3.2], [-88, 3.2]], true, 0.05), fill: 'matShade' },
  { d: curve([[-81, -0.6], [-80.4, -5], [-76, -6.4], [-62, -6.2], [-57, -4], [-56, -0.6], [-60, 0.2], [-78, 0.2]], true, 0.7), fill: 'trim' }, { d: curve([[-80.6, -2.4], [-70, -2.2], [-56.4, -2]], false), line: 'trimShade', w: 0.7 }, { d: curve([[-81, -0.6], [-78, -1.2], [-60, -1], [-56, -0.6], [-60, 0.2], [-78, 0.2]], true, 0.7), fill: 'trimShade' },
];
/** A small mark on the floor that passes underfoot while the coach walks. */
const mark: Shape[] = [{ d: bar(-6, -0.4, 12, 0.8, 0.4), fill: 'mark', o: 0.45 }];

export type PartArt = 'foot' | 'toe' | 'shin' | 'thigh' | 'hips' | 'trunk' | 'head' | 'upperArm' | 'forearm'
  | 'handLoose' | 'handGrip' | 'handFlat' | 'handBell' | 'handBellEnd' | 'goblet' | 'band' | 'bandFar' | 'mark' | 'lid'
  | 'pleased' | 'facing' | 'handKettle' | 'kettle' | 'gobletKettle' | 'bell' | 'bellEnd';
export const partArt: Readonly<Record<PartArt, readonly Shape[]>> = {
  foot, toe, shin, thigh, hips, trunk, head, upperArm, forearm, handLoose, handGrip, handFlat,
  handBell: [...dumbbell(5), ...handGrip], handBellEnd: [...handGrip.slice(0, 2), ...dumbbellFace(5)],
  goblet, band, bandFar, mark, lid, pleased, facing,
  handKettle: [...kettle(5), ...handGrip], kettle: kettle(5), gobletKettle: kettle(-6), bell: dumbbell(5), bellEnd: dumbbellFace(5),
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
