// The coach's picture for "A talk with the coach": colours, drawing helpers, every shape and every timing.
// One world: x 0 is the coach's centre line, y 0 is the table edge, one unit is about a point on the welcome.
// Each layer is flat vector art that never changes while it moves; Coach.tsx only transforms and fades layers.
import { talkPalette, type Look } from './tokens';

export type Pt = readonly [number, number];
export type Shape = Readonly<{ d: string; fill?: string; stroke?: string; w?: number; o?: number; rule?: 'evenodd'; /** Keeps soft tone inside an outline. */ clip?: string }>;
export type Grad = Readonly<{ id: string; from: Pt; to: Pt; stops: readonly (readonly [number, string, number])[]; /** Round, fitted to its shape, instead of along a line. */ soft?: boolean }>;
export type Layer = Readonly<{ box: readonly [number, number, number, number]; shapes: readonly Shape[]; grads?: readonly Grad[]; clips?: readonly Readonly<{ id: string; d: string }>[] }>;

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
function blend(a: string, b: string, t: number): string {
  const u = Math.max(0, Math.min(1, t));
  const v = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
  return `#${[1, 3, 5].map((i) => Math.round(v(a, i) + (v(b, i) - v(a, i)) * u).toString(16).padStart(2, '0')).join('')}`;
}
const move = (pts: readonly Pt[], dx: number, dy: number): Pt[] => pts.map(([x, y]) => [x + dx, y + dy]);

/* ---------------- colour ---------------- */

const standardInk = {
  skin: '#A06A48', skinLight: '#C48F68', skinShade: '#7F4F37', skinDeep: '#5A3324', line: '#33201A', nail: '#C79A7C',
  white: '#EFE6DA', iris: '#4A2C20', pupil: '#1C100C', brow: '#5F5853', lip: '#854839', lipLight: '#9E5E4B', mouth: '#45201C', teeth: '#F1E9DD',
  hair: '#B3B6BB', hairLight: '#E2E3E3', hairShade: '#858A93', hairDeep: '#5C616B', gold: '#C6A05A',
  shirt: '#235F5A', shirtLight: '#3E7B74', shirtShade: '#184A46', shirtDeep: '#0D322F',
  mug: '#F5F0E5', mugShade: '#CBC1AD', tea: '#7E4522',
  wallTop: '#FBF4E4', wallLow: '#EFDDBB', light: '#FFFBF0', window: '#E4EEEC', windowDeep: '#CADDDC', far: '#A5C0B5', frame: '#FCF9F2', frameShade: '#D8CAAE',
  leaf: '#6A8E81', leafLight: '#93B1A4', leafDeep: '#456C5F', stem: '#6C7B62', leafShadow: '#A9B79F', vase: '#5B7383', vaseShade: '#3E5361',
  rug: '#E3D8C1', rugShade: '#CFC2A6', wood: '#BC9A70', woodShade: '#957652', bookA: '#41606F', bookB: '#8AA699', bookC: '#EDE3CF', bookD: '#2C4F49', bookE: '#C39468',
};
export type CoachInk = typeof standardInk;
const clearInk: CoachInk = { ...standardInk, line: '#24140F', skinDeep: '#4A281B', brow: '#3F3A37', lip: '#6F3528', hairShade: '#6F7580', hairDeep: '#474C56', wallTop: '#FCF8EE', wallLow: '#F4E9D2' };
export const coachInk: Readonly<Record<Look, CoachInk>> = { standard: standardInk, clear: clearInk };

/* ---------------- the drawing ---------------- */

export const MOUTHS = ['smile', 'keen', 'soft', 'pleased', 'open', 'aside', 'ah', 'ee', 'oh', 'mm'] as const;
export type Mouth = (typeof MOUTHS)[number];
export const EYES = ['open', 'soft', 'down', 'creased', 'shut'] as const;
export type Eye = (typeof EYES)[number];

/** Half of the face, from the middle of the forehead round the cheekbone and jaw to the chin. */
const SIDE: Pt[] = [[30, -347], [48, -334], [57, -309], [60, -284], [60.4, -262], [57.4, -238], [50.4, -215], [40.6, -195], [27.6, -178.6], [13.4, -169.4]];
const FACE: Pt[] = [[0, -351], ...SIDE, [0, -165.6], ...flip(SIDE).reverse()];
const EYE_X = 28.5; const EYE_Y = -271; const LIPS_Y = -206.5;

/** The opening between the lids: five points along the top from the inner corner, then three back along the bottom. */
function eyeHole(state: Eye): Pt[] | null {
  if (state === 'open') return [[-13.4, 2.6], [-7.6, -3.4], [0.4, -5.8], [8.2, -4], [14, 0], [8.4, 4.2], [0, 5.4], [-8, 4.6]];
  if (state === 'soft') return [[-13.4, 2.6], [-7.6, -2.8], [0.4, -4.9], [8.2, -3.3], [14, 0.4], [8.4, 3.9], [0, 4.9], [-8, 4.3]];
  if (state === 'creased') return [[-13.4, 2.4], [-7.6, -2.2], [0.4, -4.2], [8.2, -2.8], [14, 0.6], [8.2, 2.6], [0, 3], [-8, 3]];
  if (state === 'down') return [[-13, 3], [-7.4, 1], [0.4, 0.2], [8, 0.8], [13.2, 2.2], [8, 4.4], [0, 5.2], [-8, 4.7]];
  return null;
}
/** Points are for the eye on the right of the picture, inner corner first; the other is its mirror. */
function eyes(state: Eye, c: CoachInk): Shape[] {
  const out: Shape[] = [];
  for (const side of [-1, 1] as const) {
    const put = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [side * (EYE_X + x), EYE_Y + y]);
    const patch: Pt[] = [[-18, 2.6], [-11, -9], [2, -11.4], [13, -8.4], [18.4, 0.4], [11.4, 8.4], [0, 10], [-11, 8.4]];
    const hole = eyeHole(state);
    const lash: Pt[] = hole ? [hole[0], hole[1], hole[2], hole[3], hole[4]] : [[-13, 2.6], [-6.6, 4.6], [1, 5.2], [8, 4], [13.6, 1]];
    const crease: Pt[] = state === 'open' ? [[-12.4, -4], [-5.6, -8.8], [2, -10.2], [9.6, -8], [16, -3]] : [[-12.4, -3.4], [-5.6, -8], [2, -9.4], [9.6, -7.2], [16, -2.2]];
    out.push({ d: curve(put(patch)) + (hole ? curve(put(hole)) : ''), fill: c.skin, rule: 'evenodd' });
    // the weight of the upper lid, its crease, the lash line and the quiet lower lid
    out.push({ d: curve(put([...crease, ...[...lash].reverse()])), fill: c.skinShade, o: 0.5 });
    out.push({ d: stroke(put(crease), 1.3, 0, 0), fill: c.skinDeep, o: 0.75 });
    out.push({ d: stroke(put([...lash, [lash[4][0] + 2.8, lash[4][1] + (state === 'shut' ? -1.4 : -1.2)]]), 2.9, 0.3, 0.1), fill: c.line });
    if (hole) out.push({ d: stroke(put([[-11.4, 3.6], [-7, hole[7][1] + 0.3], [0, hole[6][1] + 0.4], [7.6, hole[5][1] + 0.2], [13, 1.4]]), 1, 0, 0.4), fill: c.skinDeep, o: 0.7 });
    out.push({ d: stroke(put([[-13, 7.4], [-4, 11.4], [7, 10.4]]), 1.3), fill: c.skinDeep, o: 0.26 });
    if (state !== 'open') for (const line of [[[17.6, -2.6], [21, -4.6], [24, -5.6]], [[18.4, 1.4], [22, 1.6], [25, 2.6]], [[17, 5], [20.4, 7], [22.6, 9.2]]] as const) out.push({ d: stroke(put(line), 1.1, 0.4, 0), fill: c.skinDeep, o: state === 'creased' ? 0.4 : 0.24 });
  }
  return out;
}

function mouth(kind: Mouth, c: CoachInk): Shape[] {
  const m = (pts: readonly Pt[]) => move(pts, 0, LIPS_Y);
  /** The fold from beside the nose, deeper as the mouth widens. */
  const fold = (x: number, o: number): Shape[] => ([-1, 1] as const).map((s): Shape => ({ d: stroke(m([[s * 16.6, -21], [s * (x - 5), -14.6], [s * x, -6], [s * (x - 0.4), 2]]), 1.6, 0, 0), fill: c.skinDeep, o: o * (s < 0 ? 0.7 : 0.9) }));
  const corner = (w: number, lift: number): Shape[] => ([-1, 1] as const).map((s): Shape => ({ d: stroke(m([[s * (w - 1.4), -lift + 0.3], [s * (w + 1.6), -lift - 1.2], [s * (w + 3), -lift - 0.4]]), 1.8, 0.5, 0), fill: c.skinDeep, o: 0.6 }));
  /** `w` half width, `lift` how far the corners rise, `gap` how far the lips part, `teeth` how much shows. */
  const lips = (w: number, lift: number, gap = 0, teeth = 0, up = 5.4, low = 7.2, f = 27, fo = 0.4): Shape[] => {
    const top: Pt[] = [[-w, -lift], [-w * 0.52, -lift * 0.2 - 0.2], [0, 0.2], [w * 0.52, -lift * 0.2 - 0.2], [w, -lift]];
    const bed: Pt[] = [[w * 0.55, gap * 0.78 - lift * 0.18], [0, gap + 0.2], [-w * 0.55, gap * 0.78 - lift * 0.18]];
    return [
      ...fold(f, fo), ...corner(w, lift),
      { d: curve(m([[-w * 0.9, -lift * 0.86 + 0.6], ...[...bed].reverse(), [w * 0.9, -lift * 0.86 + 0.6], [w * 0.5, gap + low * 0.76 - lift * 0.1], [0, gap + low], [-w * 0.5, gap + low * 0.76 - lift * 0.1]])), fill: c.lipLight },
      { d: curve(m([[-w, -lift], [-w * 0.5, -up * 0.76 - lift * 0.24], [-4, -up], [0, -up + 1.3], [4, -up], [w * 0.5, -up * 0.76 - lift * 0.24], [w, -lift], ...[...top].reverse().slice(1, 4)])), fill: c.lip },
      ...(gap > 0 ? [{ d: curve(m([...top, ...bed])), fill: c.mouth }] : []),
      ...(teeth > 0 ? [{ d: curve(m([[-w * 0.74, -lift * 0.5 + 0.2], [-w * 0.4, 0], [0, 0.6], [w * 0.4, 0], [w * 0.74, -lift * 0.5 + 0.2], [w * 0.4, teeth * 0.86], [0, teeth + 0.4], [-w * 0.4, teeth * 0.86]])), fill: c.teeth }] : []),
      { d: stroke(m(top), gap > 0 ? 1.2 : 1.7, 0.4, 0.4), fill: c.mouth, o: 0.9 },
      { d: stroke(m([[-w * 0.4, gap + low * 0.42], [-1, gap + low * 0.5], [w * 0.24, gap + low * 0.42]]), 1.7), fill: c.skinLight, o: 0.35 },
    ];
  };
  switch (kind) {
    case 'smile': return lips(22, 4.4, 0, 0, 5.6, 7.8, 27.5, 0.36);
    case 'keen': return lips(21, 3, 0, 0, 5.6, 8, 27, 0.28);
    case 'soft': return lips(21, 2.8, 0, 0, 5.6, 8, 27, 0.3);
    case 'pleased': return lips(24.4, 6.4, 0, 0, 5, 7.2, 30.5, 0.52);
    // Lips part for a moment and close again.
    case 'open': return lips(24.4, 6.2, 3.8, 2.9, 4.8, 6.6, 30.5, 0.52);
    case 'aside': return lips(19, 1.4, 0, 0, 5.2, 7.2, 26, 0.26);
    case 'ah': return lips(19.6, 2.6, 5.2, 1.8, 5.2, 7, 27, 0.3);
    case 'ee': return lips(21.4, 3.6, 3.2, 2.2, 5, 6.8, 27.5, 0.34);
    case 'oh': return lips(15.4, 1, 3.8, 0, 5.6, 7.4, 25.5, 0.24);
    case 'mm': return lips(20.6, 3, 0, 0, 4.2, 6.2, 27, 0.3);
  }
}

/** Close-cropped silver curls: an outline just off the skull with a fine broken edge, and small drawn coils over it. */
function curls(c: CoachInk): { back: Shape[]; front: Shape[]; outline: string } {
  let r = 41; const next = () => { r = (r * 48271) % 2147483647; return r / 2147483647; };
  const outer: Pt[] = [[-60, -262], [-66, -282], [-70.5, -308], [-68.5, -336], [-57, -360], [-34, -377], [0, -383], [34, -377], [57, -360], [68.5, -336], [70.5, -308], [66, -282], [60, -262]];
  const line: Pt[] = [[-58.6, -264], [-57.4, -286], [-54, -305], [-44.5, -321], [-27, -331], [0, -334], [27, -331], [44.5, -321], [54, -305], [57.4, -286], [58.6, -264]];
  const broken = (pts: readonly Pt[], steps: number, lo: number, hi: number) => sample(pts, steps).map(({ p, m }, i): Pt => { const k = i % 2 ? hi * (0.55 + next() * 0.45) : lo * next(); return [p[0] - m[0] * k, p[1] - m[1] * k]; });
  const edge = broken(outer, 5, 0.9, 2.7); const rim = broken(line, 4, 0.8, 2.2);
  const mark = (x: number, y: number, size: number, from: number, sweep: number) => {
    const a = (from * Math.PI) / 180; const b = ((from + sweep) * Math.PI) / 180;
    return `M${n(x + Math.cos(a) * size)} ${n(y + Math.sin(a) * size)}A${n(size)} ${n(size)} 0 ${sweep > 180 ? 1 : 0} 1 ${n(x + Math.cos(b) * size)} ${n(y + Math.sin(b) * size)}`;
  };
  let deep = ''; let mid = ''; let lit = '';
  const out = sample(outer, 8); const inn = sample(line, 8);
  for (let i = 0; i < 34; i += 1) for (let k = 0; k < 7; k += 1) {
    const t = (i + 0.5 + (k % 2) * 0.5 + (next() - 0.5) * 0.7) / 34.5; const v = (k + 0.5 + (next() - 0.5) * 0.7) / 7;
    const a = out[Math.min(out.length - 1, Math.round(t * (out.length - 1)))].p; const b = inn[Math.min(inn.length - 1, Math.round(t * (inn.length - 1)))].p;
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 11 && k % 3) continue;
    const x = b[0] + (a[0] - b[0]) * (0.06 + v * 0.88); const y = b[1] + (a[1] - b[1]) * (0.06 + v * 0.88);
    const size = 2 + next() * 2.3; const from = next() * 360; const sweep = 95 + next() * 130;
    const light = -x * 0.012 - (y + 335) * 0.012 + (next() - 0.5) * 1.1;
    if (light > 0.45) lit += mark(x, y, size, from, sweep); else if (light < -0.4) deep += mark(x, y, size, from, sweep); else mid += mark(x, y, size, from, sweep);
  }
  const outline = curve([...edge, ...rim.reverse()], true, 0.8);
  return {
    outline,
    back: [{ d: curve(edge, true, 0.8), fill: 'url(#talkHair)' }],
    front: [
      { d: outline, fill: 'url(#talkHair)' },
      ...inside('talkHairLine', soft(50, -326, 38, 52, 'hairDeep', 0.42), soft(-26, -360, 44, 22, 'hairLight', 0.7), soft(0, -334, 60, 9, 'hairDeep', 0.3)),
      { d: deep, stroke: c.hairDeep, w: 1.15, o: 0.55 }, { d: mid, stroke: c.hairShade, w: 1.15, o: 0.7 }, { d: lit, stroke: c.hairLight, w: 1.15, o: 0.85 },
    ],
  };
}

/* Soft tone: a round that fades to nothing, so light and shade have no hard edge. */
const TONES = ['skinLight', 'skinShade', 'skinDeep', 'hairLight', 'hairDeep', 'shirtLight', 'shirtDeep', 'light', 'woodShade'] as const;
type SoftTone = (typeof TONES)[number];
const soft = (x: number, y: number, rx: number, ry: number, tone: SoftTone, o: number): Shape => ({ d: oval(x, y, rx, ry), fill: `url(#talkSoft-${tone})`, o });

/** The same shapes, kept inside a named outline. */
const inside = (clip: string, ...shapes: Shape[]): Shape[] => shapes.map((s) => ({ ...s, clip }));

/** A slender leaf from its stem, `deg` clockwise from straight up. */
function leaf(x: number, y: number, len: number, wide: number, deg: number): string {
  const g = (deg * Math.PI) / 180;
  const at = (a: number, b: number): Pt => [x + Math.cos(g) * a + Math.sin(g) * b, y + Math.sin(g) * a - Math.cos(g) * b];
  return curve([at(0, 0), at(-wide * 0.44, len * 0.34), at(-wide * 0.36, len * 0.68), at(0, len), at(wide * 0.36, len * 0.68), at(wide * 0.44, len * 0.34)], true, 0.95);
}
/** An olive stem with leaves in pairs, getting smaller towards the tip. */
function sprig(pts: readonly Pt[], pairs: number, len: number): { stem: string; near: string; far: string } {
  const s = sample(pts, 12); let near = ''; let far = '';
  for (let i = 0; i <= pairs; i += 1) {
    const t = 0.24 + (0.76 * i) / pairs; const { p, m } = s[Math.min(s.length - 1, Math.round(t * (s.length - 1)))];
    const size = len * (1.1 - t * 0.42); const along = (Math.atan2(m[1], m[0]) * 180) / Math.PI;
    if (i === pairs) near += leaf(p[0], p[1], size, size * 0.25, along);
    else { near += leaf(p[0], p[1], size, size * 0.25, along - 38 - (i % 2) * 9); far += leaf(p[0], p[1], size * 0.94, size * 0.24, along + 40 + (i % 3) * 6); }
  }
  return { stem: stroke(pts, 2, 1, 0.3), near, far };
}

function build(look: Look) {
  const c = coachInk[look]; const p = talkPalette[look]; const quiet = look === 'clear';
  const hair = curls(c);
  const headBox = [-90, -400, 180, 250] as const;
  const faceBox = [-75, -310, 150, 150] as const;
  const skinArm = 'url(#talkArm)'; const cloth = 'url(#talkCloth)';
  const neck = curve([[-31, -215], [-29.6, -174], [-32, -150], [-52, -131], [-48, -100], [0, -72], [48, -100], [52, -131], [32, -150], [29.6, -174], [31, -215]]);
  const top = curve([[-50, -139], [-64, -126], [-94, -112], [-130, -97], [-160, -73], [-180, -36], [-192, 14], [-200, 54], [-204, 110], [204, 110], [200, 54], [192, 14], [180, -36], [160, -73], [130, -97], [94, -112], [64, -126], [50, -139], [45, -116], [27, -95], [0, -86], [-27, -95], [-45, -116]]);
  const sleeveShape: Pt[] = [[200, -9], [195, -27], [182, -43], [164, -54], [147, -52], [136, -46], [131, -24], [135, 1], [147, 9], [166, 13], [184, 13], [197, 6]];
  const clips: Record<string, string> = { talkSleeveL: curve(flip(sleeveShape)), talkSleeveR: curve(sleeveShape), talkNeck: neck, talkTop: top, talkFace: curve(FACE), talkHairLine: hair.outline };
  const torso: Shape[] = [
    { d: curve([[-46, -140], [0, -150], [46, -140], [50, -116], [0, -98], [-50, -116]]), fill: c.shirtDeep },
    { d: neck, fill: c.skin },
    // the jaw's shadow, the two cords of the neck, the notch and the collarbones
    ...inside('talkNeck',
      { d: curve([[-40, -206], [-34, -174], [-20, -160], [2, -149], [24, -141], [40, -144], [44, -206]]), fill: c.skinDeep, o: 0.3 }, { d: curve([[-40, -206], [-32, -181], [-13, -168], [12, -157], [30, -152], [40, -160], [44, -206]]), fill: c.skinDeep, o: 0.3 },
      soft(32, -132, 26, 46, 'skinDeep', 0.6), soft(-20, -134, 18, 28, 'skinLight', 0.42), soft(0, -101, 8, 7, 'skinDeep', 0.42),
      { d: stroke([[-25, -164], [-19, -134], [-7, -106]], 2.2), fill: c.skinDeep, o: 0.24 }, { d: stroke([[25, -162], [19, -132], [7, -106]], 2.2), fill: c.skinDeep, o: 0.3 },
      { d: stroke([[-45, -117], [-28, -110], [-9, -104]], 1.8), fill: c.skinDeep, o: 0.26 }, { d: stroke([[45, -117], [28, -110], [9, -104]], 1.8), fill: c.skinDeep, o: 0.32 }, { d: stroke([[-44, -120.6], [-28, -114], [-12, -108.6]], 2), fill: c.skinLight, o: 0.4 }),
    // the top: plain fine knit with an open neckline
    { d: top, fill: cloth },
    ...inside('talkTop',
      soft(-130, -84, 62, 34, 'shirtLight', 0.75), soft(-60, -56, 60, 48, 'shirtLight', 0.3), soft(150, -20, 62, 96, 'shirtDeep', 0.55), soft(40, -108, 44, 22, 'shirtDeep', 0.6),
      // the sleeves against the body, and a few quiet folds
      soft(-142, 32, 26, 66, 'shirtDeep', 0.62), soft(140, 32, 26, 66, 'shirtDeep', 0.75), soft(-58, 20, 60, 17, 'shirtDeep', 0.36), soft(60, 20, 58, 17, 'shirtDeep', 0.44),
      { d: stroke([[-122, -24], [-133, 6], [-140, 46], [-143, 100]], 2.6, 0, 0.6), fill: c.shirtDeep, o: 0.75 }, { d: stroke([[122, -24], [133, 6], [140, 46], [143, 100]], 2.6, 0, 0.6), fill: c.shirtDeep, o: 0.8 },
      { d: stroke([[-128, -8], [-108, 2], [-84, 1]], 3), fill: c.shirtDeep, o: 0.4 }, { d: stroke([[-136, 12], [-114, 26], [-90, 29]], 2.6), fill: c.shirtDeep, o: 0.32 }, { d: stroke([[128, -8], [110, 2], [88, 1]], 3), fill: c.shirtDeep, o: 0.5 }),
    { d: limb([[-49, -138], [-44.6, -115], [-26.6, -94], [0, -85], [26.6, -94], [44.6, -115], [49, -138]], [4.2, 4.6, 4.6, 4.6, 4.6, 4.6, 4.2]), fill: c.shirt }, { d: stroke([[-52, -137], [-47.4, -113.6], [-28, -91.6], [0, -82.2], [28, -91.6], [47.4, -113.6], [52, -137]], 1.1, 1, 1), fill: c.shirtDeep, o: 0.55 },
  ];
  const head: Shape[] = [
    { d: oval(-61, -259, 7, 17, -7), fill: c.skin }, { d: oval(61, -259, 7, 17, 7), fill: c.skinShade },
    { d: stroke([[-63.4, -271], [-65.6, -259], [-62, -248]], 1.8), fill: c.skinDeep, o: 0.7 }, { d: stroke([[63.4, -271], [65.6, -259], [62, -248]], 1.8), fill: c.skinDeep, o: 0.8 },
    { d: oval(-62.6, -240.4, 2.3, 2.3), fill: c.gold }, { d: oval(62.6, -240.4, 2.3, 2.3), fill: c.gold, o: 0.8 },
    { d: curve(FACE), fill: c.skin },
  ];
  // Light from the window side; laid over the lids and lips too, so the whole face turns away from it together.
  const headShade: Shape[] = inside('talkFace',
    { d: curve(FACE), fill: 'url(#talkTurn)' }, soft(0, -333, 62, 20, 'skinDeep', 0.44), soft(-18, -307, 36, 18, 'skinLight', 0.5),
    { d: stroke([[-24, -308], [-3, -310.4], [20, -307.8]], 1.1), fill: c.skinDeep, o: 0.16 },
    soft(-40, -186, 24, 18, 'skinLight', 0.34),
  );
  const faceShade: Shape[] = inside('talkFace',
    soft(-28, -282, 20, 8, 'skinDeep', 0.28), soft(28, -282, 20, 8, 'skinDeep', 0.34), soft(-12, -276, 6, 12, 'skinDeep', 0.32), soft(12, -276, 6, 12, 'skinDeep', 0.4),
    soft(-35, -247, 19, 11, 'skinLight', 0.72), soft(35, -247, 17, 10, 'skinLight', 0.4),
    soft(-42, -219, 13, 24, 'skinDeep', 0.17), soft(41, -219, 14, 25, 'skinDeep', 0.24),
    soft(0, -190.6, 13, 4.4, 'skinDeep', 0.4), soft(-2, -178, 12, 6, 'skinLight', 0.4), soft(0, -218.6, 4.6, 5, 'skinDeep', 0.16),
  );
  const nose: Shape[] = [
    { d: curve([[7, -282], [6.2, -264], [6.8, -249], [10.6, -239], [13, -232], [9, -228], [2.6, -227.4], [4.6, -235], [3, -250], [3.8, -268]]), fill: c.skinDeep, o: 0.22 },
    soft(-1.4, -258, 4.4, 24, 'skinLight', 0.55), soft(-1.4, -236, 5.6, 5, 'skinLight', 0.7),
    { d: curve([[-8.4, -229], [-4, -230.6], [0, -229.2], [4, -230.6], [8.4, -229], [4.2, -226.8], [0, -225.8], [-4.2, -226.8]]), fill: c.skinDeep, o: 0.42 },
    { d: stroke([[-10.4, -237.4], [-13, -232.8], [-11, -228.8], [-8, -228.6]], 1.3, 0, 0.5), fill: c.skinDeep, o: 0.55 }, { d: stroke([[10.4, -237.4], [13, -232.8], [11, -228.8], [8, -228.6]], 1.3, 0, 0.5), fill: c.skinDeep, o: 0.7 },
    { d: stroke([[-7.6, -229], [-5, -230.2], [-2.4, -228.6]], 1.7), fill: c.line, o: 0.8 }, { d: stroke([[7.6, -229], [5, -230.2], [2.4, -228.6]], 1.7), fill: c.line, o: 0.8 },
  ];
  const brow: Pt[] = [[13.4, -288], [14.4, -291.4], [26, -296.6], [37, -297.4], [46, -292.4], [51.6, -285.4], [43, -291], [35, -293], [24, -292]];
  const table: Shape[] = [
    { d: 'M-760 60L-760 44C-520 14 -240 0 0 0C240 0 520 14 760 44L760 60Z', fill: p.table },
    { d: 'M-760 44C-520 14 -240 0 0 0C240 0 520 14 760 44L760 46.6C520 16.6 240 2.6 0 2.6C-240 2.6 -520 16.6 -760 46.6Z', fill: quiet ? p.tableEdge : c.frameShade, o: 0.9 },
  ];
  /** Sleeve pushed up the forearm, resting on the table, with a plain narrow hem. */
  const sleeve = (s: 1 | -1): Shape[] => {
    const q = (pts: readonly Pt[]): Pt[] => (s === 1 ? pts.slice() : flip(pts));
    return [
      { d: curve(q(sleeveShape)), fill: s === -1 ? c.shirt : c.shirtShade },
      ...inside(s === -1 ? 'talkSleeveL' : 'talkSleeveR', soft(s * 164, -42, 34, 16, 'shirtLight', s === -1 ? 0.6 : 0.3), soft(s * 168, 12, 44, 18, 'shirtDeep', 0.6)),
      { d: stroke(q([[188, -30], [178, -22], [170, -7]]), 2.6), fill: c.shirtDeep, o: 0.5 }, { d: stroke(q([[164, -49], [158, -36], [158, -20]]), 2.4), fill: c.shirtDeep, o: 0.4 }, { d: stroke(q([[190, 3], [174, -4], [158, 2]]), 2.6), fill: c.shirtDeep, o: 0.4 },
      { d: limb(q([[138, -46], [133.4, -24], [137, 0]]), [4.4, 4.6, 4.4]), fill: s === -1 ? c.shirtLight : c.shirt }, { d: stroke(q([[142, -47], [137.4, -24], [141, 2]]), 1.1, 0.6, 0.6), fill: c.shirtDeep, o: 0.6 },
    ];
  };
  const nail = (x: number, y: number, deg: number, o = 1): Shape => ({ d: oval(x, y, 3.2, 1.9, deg), fill: c.nail, o: 0.5 * o });
  const contact = (s: 1 | -1): Shape => soft(s * 112, 14, 116, 13, 'woodShade', quiet ? 0.36 : 0.44);
  /** A finger drawn over the one before it, with a fine dark edge where they meet. */
  const finger = (pts: readonly Pt[], w: readonly number[], dx: number, dy: number): Shape[] => [
    { d: limb(move(pts.slice(1), dx, dy), w.slice(1).map((v) => v + 0.3)), fill: c.skinDeep, o: 0.72 }, { d: limb(pts, w), fill: c.skin },
  ];
  /** The lit upper side of a finger. */
  const along = (pts: readonly Pt[], w: number): Shape => ({ d: stroke(pts.map(([x, y]): Pt => [x + 1, y - w]), 2, 0.2, 0), fill: c.skinLight, o: 0.6 });
  const armLeft: Shape[] = [
    contact(-1),
    { d: limb([[-158, -22], [-138, -24], [-112, -24]], [46, 47, 38]), fill: skinArm },
    ...sleeve(-1),
    // the mug sits in the hand: palm behind it, fingers round the front
    { d: curve([[-126, -42], [-110, -52], [-94, -57], [-82, -50], [-82, -6], [-96, 3], [-112, 0], [-126, -6]]), fill: skinArm },
    { d: 'M-39 -61C-22 -65 -13.6 -56 -14.6 -44C-15.6 -31 -26 -24.6 -41 -22.6', stroke: c.mugShade, w: 6 }, { d: 'M-39 -62.6C-23 -66 -14.6 -58 -15 -47', stroke: c.mug, w: 1.6, o: 0.8 },
    { d: 'M-93 -76C-93 -42 -91.4 -12 -88.4 2.6Q-87 8.6 -80.6 8.6H-49.4Q-43 8.6 -41.6 2.6C-38.6 -12 -37 -42 -37 -76Z', fill: 'url(#talkMug)' },
    { d: oval(-65, -76, 28, 4.8), fill: c.mugShade }, { d: oval(-65, -75.4, 25.6, 3.7), fill: c.tea }, { d: stroke([[-86, -76.6], [-70, -78.2], [-48, -77.4]], 1.4), fill: c.light, o: 0.35 },
    ...([[-46, 12.8, -46], [-33, 13, -41], [-20.4, 12.4, -43], [-9, 11, -53]] as const).flatMap(([y, w, tip], i): Shape[] => {
      const line: Pt[] = [[-107, y + 5], [-93, y - 1], [-71, y - 2.6], [tip, y + 0.8]];
      return [...finger(line, [w + 2, w + 1, w - 0.6, w - 4], 0.5, i === 0 ? 1 : -1.3), along(line.slice(1), w * 0.32), nail(tip - 1.4, y, 4, i === 3 ? 0.7 : 1)];
    }),
    soft(-104, -20, 16, 30, 'skinDeep', 0.25),
    ...([-47, -34, -21] as const).map((y): Shape => ({ d: stroke([[-99, y - 1], [-96, y + 2], [-96.4, y + 5]], 1.3), fill: c.skinDeep, o: 0.35 })),
  ];
  const fingers: Pt[][] = [[[72, -32], [50, -32.6], [27, -22], [6, -8]], [[70, -24], [46, -24.6], [19, -13], [-4, 0]], [[70, -15], [48, -15.4], [23, -5], [2, 6]], [[76, -6], [57, -5.4], [36, 2.6], [19, 11]]];
  const armRight: Shape[] = [
    contact(1),
    { d: limb([[158, -22], [138, -24], [112, -23]], [46, 47, 38]), fill: skinArm }, soft(140, -4, 40, 12, 'skinDeep', 0.35),
    ...sleeve(1),
    { d: limb([[98, -34], [76, -41], [54, -37]], [16, 12, 8.6]), fill: c.skinShade },
    { d: curve([[128, -41], [108, -43.4], [86, -43], [68, -38], [56, -28], [55, -12], [68, 0], [88, 4], [110, 1.4], [128, -5]]), fill: skinArm },
    ...fingers.flatMap((f, i): Shape[] => [...finger(f, i === 3 ? [12, 11, 9.6, 7] : [14, 12.8, 11, 8], -0.5, -1.4), along(f.slice(0, 3), i === 3 ? 3.4 : 4)]),
    nail(9, -9.4, -36), nail(-0.6, -1.6, -34), nail(5.4, 4.6, -30), nail(22, 9.6, -28, 0.9),
    ...([[64, -35], [62, -26], [63, -16.6]] as const).map(([x, y]): Shape => ({ d: stroke([[x - 3, y], [x, y + 2], [x + 3.4, y + 1.4]], 1.3), fill: c.skinDeep, o: 0.35 })),
    { d: stroke([[104, -37], [86, -36], [72, -33]], 1.6), fill: c.skinDeep, o: 0.18 }, { d: stroke([[104, -28], [86, -27], [72, -25]], 1.6), fill: c.skinDeep, o: 0.16 },
    { d: stroke([[122, -40], [102, -41.6], [80, -40]], 2.6), fill: c.skinLight, o: 0.55 },
  ];
  /* the room */
  const patch = (x: number, y: number, w: number, h: number): Shape[] => [14, 7, 0, -7, -14].map((e): Shape => ({ d: `M${x - e} ${y - e}L${x + w + e} ${y + w * 0.28 - e}L${x + w + h * 0.33 + e} ${y + w * 0.28 + h + e}L${x + h * 0.33 - e} ${y + h + e}Z`, fill: 'url(#talkSun)', o: quiet ? 0.12 : 0.2 }));
  const stems = [
    sprig([[-198, -206], [-206, -250], [-222, -290], [-246, -322]], 6, 27), sprig([[-196, -206], [-197, -258], [-192, -306], [-198, -352]], 8, 27), sprig([[-194, -206], [-182, -246], [-164, -282], [-150, -300]], 6, 26),
    sprig([[-198, -206], [-216, -232], [-238, -250], [-262, -254]], 5, 24),
  ];
  const room: Shape[] = [
    ...patch(18, -566, 112, 156), ...patch(148, -530, 112, 156), ...patch(70, -392, 112, 156), ...patch(200, -355, 112, 156),
    // window: a pale morning outside, thin frame, plain sill
    { d: 'M-352 -660H-124V-172H-352Z', fill: c.frame },
    { d: 'M-345 -660H-241V-180H-345ZM-235 -660H-131V-180H-235Z', fill: 'url(#talkPane)' },
    ...(quiet ? [] : [
      { d: 'M-345 -180V-244C-322 -262 -300 -260 -284 -250C-268 -266 -252 -262 -241 -256V-180ZM-235 -180V-258C-216 -274 -196 -270 -184 -260C-168 -280 -148 -280 -131 -268V-180Z', fill: 'url(#talkFar)' },
      { d: 'M-345 -180V-214C-320 -224 -298 -220 -284 -212C-268 -222 -252 -220 -241 -214V-180ZM-235 -180V-220C-212 -232 -192 -226 -180 -218C-164 -232 -146 -230 -131 -220V-180Z', fill: c.far, o: 0.4 },
    ]),
    { d: 'M-131 -660H-128.6V-180H-131ZM-241 -660H-239V-180H-241Z', fill: c.frameShade, o: 0.6 },
    { d: 'M-362 -176H-114V-167H-362Z', fill: c.frame }, { d: 'M-362 -167H-114V-164.6H-362Z', fill: c.frameShade }, { d: 'M-356 -164.6H-120V-156H-352Z', fill: c.frameShade, o: 0.28 },
    ...(quiet ? [] : [
      ...stems.flatMap((s): Shape[] => [{ d: s.far, fill: c.leafDeep, o: 0.9 }, { d: s.stem, fill: c.stem }, { d: s.near, fill: c.leaf }]), { d: stems[1].near, fill: c.leafLight, o: 0.45 },
      { d: curve([[-203, -216], [-189, -216], [-188.6, -206], [-181, -192], [-183, -178], [-187, -176], [-205, -176], [-209, -178], [-211, -192], [-203.4, -206]], true, 0.8), fill: 'url(#talkVase)' }, { d: oval(-196, -216, 7, 1.7), fill: c.vaseShade },
    ]),
  ];
  const shade = [sprig([[330, -520], [276, -470], [226, -412], [184, -344]], 10, 50), sprig([[352, -420], [306, -372], [262, -330], [226, -280]], 8, 46)];
  const leaves: Shape[] = [{ d: shade.map((s) => s.stem + s.near + s.far).join(''), fill: c.leafShadow, o: 0.3 }];
  const books = [[66, 12, 50, 'bookD'], [79, 9, 44, 'bookC'], [89, 14, 54, 'bookA'], [104, 10, 47, 'bookB'], [115, 11, 51, 'bookE'], [127, 8, 42, 'bookC']] as const;
  const shelf: Shape[] = [
    { d: 'M56 -349H420V-330H64Z', fill: c.woodShade, o: 0.1 },
    ...books.flatMap(([x, w, h, tone]): Shape[] => [{ d: `M${x} -356V${-356 - h}Q${x} ${-357.4 - h} ${x + 1.4} ${-357.4 - h}H${x + w - 1.4}Q${x + w} ${-357.4 - h} ${x + w} ${-356 - h}V-356Z`, fill: c[tone] }, { d: `M${x + w - 2.6} -356V${-357 - h}H${x + w}V-356Z`, fill: c.line, o: 0.12 }, { d: `M${x + 2} ${-346 - h}H${x + w - 2}V${-344.6 - h}H${x + 2}ZM${x + 2} -366H${x + w - 2}V-364.6H${x + 2}Z`, fill: tone === 'bookC' ? c.woodShade : c.light, o: 0.45 }]),
    { d: curve([[168, -386], [186, -386], [190, -376], [186, -362], [180, -356], [174, -356], [168, -362], [164, -376]], true, 0.8), fill: c.mugShade }, { d: oval(177, -386.4, 9, 2), fill: c.woodShade, o: 0.6 },
    { d: 'M52 -356H420V-350.4H52Z', fill: c.wood }, { d: 'M52 -350.4H420V-348.4H52Z', fill: c.woodShade },
  ];
  const grads: Record<string, Grad> = Object.fromEntries(([
    { id: 'talkHair', from: [-62, -372], to: [70, -290], stops: [[0, blend(c.hair, c.hairLight, 0.45), 1], [0.5, c.hair, 1], [1, c.hairShade, 1]] },
    { id: 'talkTurn', from: [-14, -266], to: [66, -250], stops: [[0, c.skinDeep, 0], [0.45, c.skinDeep, 0.12], [1, c.skinDeep, 0.62]] },
    { id: 'talkArm', from: [0, -52], to: [0, 8], stops: [[0, blend(c.skin, c.skinLight, 0.5), 1], [0.4, c.skin, 1], [1, c.skinShade, 1]] },
    { id: 'talkCloth', from: [-206, -60], to: [206, 20], stops: [[0, blend(c.shirt, c.shirtLight, 0.6), 1], [0.35, c.shirt, 1], [0.62, c.shirt, 1], [1, c.shirtShade, 1]] },
    { id: 'talkMug', from: [-93, 0], to: [-37, 0], stops: [[0, blend(c.mug, c.mugShade, 0.3), 1], [0.3, c.mug, 1], [1, c.mugShade, 1]] },
    { id: 'talkSun', from: [60, -540], to: [260, -210], stops: [[0, c.light, 1], [1, c.light, 0.5]] },
    { id: 'talkPane', from: [0, -600], to: [0, -190], stops: [[0, c.window, 1], [1, c.windowDeep, 1]] },
    { id: 'talkFar', from: [0, -280], to: [0, -190], stops: [[0, c.far, 0.35], [1, c.far, 0.6]] },
    { id: 'talkVase', from: [-211, 0], to: [-181, 0], stops: [[0, blend(c.vase, c.light, 0.2), 1], [0.5, c.vase, 1], [1, c.vaseShade, 1]] },
    { id: 'talkSteam', from: [0, -84], to: [0, -138], stops: [[0, '#FFFFFF', 0.35], [0.4, '#FFFFFF', 1], [1, '#FFFFFF', 0]] },
    ...TONES.map((tone): Grad => ({ id: `talkSoft-${tone}`, from: [0, 0], to: [0, 0], soft: true, stops: [[0, c[tone], 1], [0.35, c[tone], 0.7], [0.7, c[tone], 0.22], [1, c[tone], 0]] })),
  ] satisfies Grad[]).map((g) => [g.id, g]));
  /** A layer carries only the gradients its shapes use. */
  const layer = (box: Layer['box'], shapes: readonly Shape[]): Layer => ({
    box, shapes, clips: [...new Set(shapes.flatMap((s) => s.clip ?? []))].map((id) => ({ id, d: clips[id] })),
    grads: [...new Set(shapes.flatMap((s) => /^url\(#(.+)\)$/.exec(s.fill ?? '')?.[1] ?? []))].map((id) => grads[id]),
  });
  const layers = {
    room: layer([-380, -660, 820, 640], room),
    leaves: layer([90, -540, 290, 320], leaves),
    steamA: layer([-90, -145, 60, 80], [{ d: stroke([[-70, -82], [-76, -97], [-67, -114], [-73, -138]], 6, 0.15, 0), fill: 'url(#talkSteam)' }]),
    steamB: layer([-90, -145, 60, 80], [{ d: stroke([[-56, -82], [-51, -93], [-57, -106], [-52, -122]], 4.4, 0.15, 0), fill: 'url(#talkSteam)' }]),
    shelf: layer([50, -430, 380, 110], shelf),
    torso: layer([-250, -230, 500, 330], torso),
    hairBack: layer(headBox, hair.back),
    jaw: layer([-70, -245, 140, 90], [{ d: curve(FACE.map(([x, y]): Pt => [x * 0.96, Math.max(y, -240)])), fill: c.skin }]),
    head: layer(headBox, head), headShade: layer(headBox, headShade), faceShade: layer(faceBox, faceShade),
    eyeball: layer(faceBox, ([-1, 1] as const).flatMap((s): Shape[] => [{ d: oval(s * EYE_X, EYE_Y + 0.4, 14.6, 7), fill: c.white }, soft(s * EYE_X, EYE_Y - 5.4, 16, 5.4, 'skinDeep', 0.55)])),
    iris: layer(faceBox, ([-1, 1] as const).flatMap((s): Shape[] => [{ d: oval(s * EYE_X, EYE_Y - 0.2, 5.5, 5.6), fill: c.iris }, { d: oval(s * EYE_X, EYE_Y - 0.2, 2.7, 2.7), fill: c.pupil }, { d: oval(s * EYE_X - 1.8, EYE_Y - 2, 1.1, 1.1), fill: c.white, o: 0.8 }])),
    browLeft: layer(faceBox, [{ d: curve(flip(brow)), fill: c.brow, o: 0.82 }, { d: stroke([[-19, -292.4], [-31, -295.4], [-43, -293]], 1.1), fill: c.hair, o: 0.4 }]),
    browRight: layer(faceBox, [{ d: curve(brow), fill: c.brow, o: 0.86 }, { d: stroke([[19, -292.4], [31, -295.4], [43, -293]], 1.1), fill: c.hair, o: 0.28 }]),
    nose: layer(faceBox, nose),
    hairFront: layer(headBox, hair.front),
    table: layer([-760, -4, 1520, 64], table),
    armLeft: layer([-250, -90, 270, 130], armLeft),
    armRight: layer([-20, -90, 270, 130], armRight),
  } satisfies Record<string, Layer>;
  return {
    layers: layers as Record<keyof typeof layers, Layer>,
    eyes: EYES.map((e): Layer => layer(faceBox, eyes(e, c))),
    mouths: MOUTHS.map((k): Layer => layer(faceBox, mouth(k, c))),
  };
}
export type CoachArt = ReturnType<typeof build>;
const made: Partial<Record<Look, CoachArt>> = {};
export function coachArt(look: Look): CoachArt { return (made[look] ??= build(look)); }

/* ---------------- how the coach looks in each mood ---------------- */

/** Good news parts the lips once, briefly; the quiet smile in the pose stays. */
export const GLAD = { mouth: 'open', ms: 520 } as const satisfies { mouth: Mouth; ms: number };
/** Brow and head offsets are world units and degrees; `gx`/`gy` add to where the eyes point. */
export type Pose = Readonly<{ eye: Eye; mouth: Mouth; browL: number; browLTurn: number; browR: number; browRTurn: number; tilt: number; lean: number; gx: number; gy: number }>;
export const POSES = {
  warm: { eye: 'soft', mouth: 'smile', browL: 0, browLTurn: 0, browR: 0, browRTurn: 0, tilt: -1, lean: 0, gx: 0, gy: 0 },
  listening: { eye: 'open', mouth: 'keen', browL: -1.6, browLTurn: 0, browR: -1.6, browRTurn: 0, tilt: 3, lean: 5, gx: 0, gy: 0 },
  thinking: { eye: 'open', mouth: 'aside', browL: 0.6, browLTurn: 2, browR: -2, browRTurn: 1.5, tilt: -2.6, lean: -1, gx: 0.7, gy: -0.5 },
  delighted: { eye: 'creased', mouth: 'pleased', browL: -1.2, browLTurn: -1, browR: -1.2, browRTurn: 1, tilt: 1.2, lean: 2, gx: 0, gy: 0 },
  caring: { eye: 'soft', mouth: 'soft', browL: -0.8, browLTurn: -5, browR: -0.8, browRTurn: 5, tilt: 3.4, lean: 4, gx: 0, gy: 0 },
  settled: { eye: 'soft', mouth: 'soft', browL: 0.4, browLTurn: 0, browR: 0.4, browRTurn: 0, tilt: 0, lean: 0, gx: 0, gy: 0 },
} as const satisfies Record<string, Pose>;

/* ---------------- camera ---------------- */

/** Top of the coach's hair, sitting level. */
export const CROWN = 386;
/**
 * How the shot is framed for a table edge at `horizon`: scale, how far the coach sits up, and the sideways offset.
 * The whole head always shows. In low shots it sits between the controls at the top left and the top right; as the
 * shot gets taller it comes to the middle and stays below them.
 */
export function framing(horizon: number, width: number): { scale: number; rise: number; x: number } {
  'worklet';
  const a = Math.max(0, Math.min(1, (horizon / Math.max(1, width) - 0.42) / 0.8));
  const t = a * a * (3 - 2 * a);
  const rise = -36 + 74 * a; const above = Math.max(9, horizon * 0.07) * (1 - t) + 88 * t;
  return { scale: (horizon - above) / (CROWN + rise), rise, x: 43 * (1 - t) };
}
export const NECK: Pt = [0, -165];
/** Where the branch outside hangs from: its shadow turns about this point. */
export const BRANCH: Pt = [340, -520];
/** Top of what stands on the shelf, and how far below the top of the screen it must be for the shelf to show at all. */
export const SHELF_TOP = 414; export const SHELF_CLEAR = 70;
/** How much nearer the coach moves than the room when the camera travels. */
export const ROOM_DEPTH = 0.8;

/* ---------------- the coach gets up ---------------- */

/** How far below the horizon the feet of someone standing on the rug belong, in points. */
export const STAND_DROP = 26;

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
      ring(1, c.leaf), ring(0.965, c.rug), ring(0.88, c.leaf, 0.7), ring(0.865, c.rug), ring(0.62, c.rugShade, 0.35),
    ],
  };
}
export const SKIRT = 15;

/**
 * Leaving the table, as shares of one clock from 0 (seated) to 1 (gone): the coach begins to rise, hands still on the
 * table, and that picture dissolves into the same room with open floor. Run back, the coach is sitting down again.
 */
export function leaving(t: number): { up: number; floor: number; coach: number; room: number } {
  'worklet';
  const part = (a: number, b: number) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
  return { up: part(0, 0.9), floor: part(0, 0.36), coach: 1 - part(0.2, 0.74), room: part(0, 1) };
}

/* ---------------- timing ---------------- */

export const coachMotion = {
  pose: 420, eyes: 170, headDelay: 90, head: 640, lip: 60, blinkDown: 50, blinkHold: 90, blinkMin: 2800, blinkSpread: 3800,
  nodDown: 240, nodUp: 420, nodDeep: 0.7, breath: 3000, breathLift: 1.5, breathSwell: 0.006,
  /** The greeting: looking at the mug, then up at you, then a small nod. */
  greetWait: 420, greetUp: 640,
  leave: 460, leaveUp: 34,
  steam: 5200, steamRise: 14, steamShow: 0.3, shoulders: 7, sway: 6400, swayTurn: 0.9, calm: 120,
} as const;

/** Mouth shapes for a line of `ms`: short irregular beats with a breath now and then, ending on the smile. */
export function speech(ms: number, seed: number): { at: number[]; shape: number[] } {
  let r = (Math.abs(seed) % 2147483646) + 1;
  const next = () => { r = (r * 48271) % 2147483647; return r / 2147483647; };
  const open: Mouth[] = ['ah', 'ee', 'oh', 'ee', 'mm', 'soft'];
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
