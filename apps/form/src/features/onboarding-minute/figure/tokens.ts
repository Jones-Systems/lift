// The exerciser: paint, bone lengths and hand-cut outlines. Rig units: she stands about 162 tall, six and a half heads.
// Outlines are drawn around their own joint at the origin, y down, facing right.
import { color } from '../tokens';

export const paint = {
  top: color.tomato,
  topLight: '#E98A53',
  topShade: '#CD6A39',
  topDeep: color.tomatoDeep,
  stripe: '#FFE3BE',
  trousers: '#21504E',
  trousersLight: '#34696A',
  trousersDeep: '#183F3B',
  skin: color.skin,
  skinShade: '#BD7856',
  /** The near arm catches the light, so it stays clear of the top behind it. */
  skinLight: '#DB9B7A',
  skinDeep: color.skinDeep,
  hair: '#DCDFD9',
  hairShade: '#AAB7B0',
  shoe: '#4B98A3',
  shoeDeep: color.blue,
  sole: '#FFF6E2',
  soleDeep: '#D8CDB2',
  sock: '#FFF6E2',
  ink: color.ink,
  lip: '#8F4E38',
  brow: '#8E9C95',
  wood: color.wood,
  woodDeep: '#66402A',
  woodLight: '#AD7850',
  cabinet: '#F6E3BA',
  cabinetDeep: '#E4C88D',
  wall: '#F6E6C2',
  wallDeep: '#E6CD97',
  paper: '#F1DBAE',
  iron: '#3E8692',
  ironLight: '#A2D3D5',
  ironDeep: '#2B6672',
  band: '#EFB63C',
  bandDeep: '#C98F22',
  gold: '#F5C04A',
  towel: '#7FB9C0',
  towelStripe: '#FFF6E2',
  mat: '#8CC0AE',
  matDeep: '#5F9C8B',
  mug: color.blue,
  /** At a gym: vinyl pads on steel. */
  pad: '#2F6A75',
  padLight: '#4A8D98',
  padDeep: '#214E59',
  steel: '#8C9F9A',
  steelDeep: '#5F7671',
  /** Outdoors: the iron of a park bench, leaves and grass. */
  frame: '#3F7A72',
  frameLight: '#6BA398',
  leaf: '#7DB595',
  leafLight: '#A3CFAF',
  leafDeep: '#5C9A80',
  floor: 'rgba(25, 61, 56, 0.13)',
} as const;

/** Bone lengths. */
export const bone = { torso: 44, upperArm: 27, foreArm: 25, thigh: 38, shin: 36 } as const;
/** Ankle above the floor; the ball of the foot ahead of it and above the floor; the heel behind it. */
export const foot = { ankle: 9, ballX: 13, ballY: 5.4, heelX: -6, heelY: 4.6 } as const;
/** Half-widths, joint by joint, so every limb is one soft taper. */
export const girth = {
  shoulder: 7.6, elbow: 5.7, foreArm: 5.2, wrist: 3.9, hip: 11.4, knee: 8.2, calf: 8, ankle: 5.2,
} as const;
/** Empty floor left under her feet inside the square. */
export const underfoot = 9;

/** A tapered limb: the outline around two circles, from the origin straight down. */
export function limb(top: number, end: number, length: number, from = 0): string {
  const s = (top - end) / length, c = Math.sqrt(1 - s * s);
  const n = (v: number) => Math.round(v * 100) / 100;
  return `M${n(top * c)} ${n(from + top * s)} L${n(end * c)} ${n(from + length + end * s)} A${end} ${end} 0 0 1 ${n(-end * c)} ${n(from + length + end * s)} L${n(-top * c)} ${n(from + top * s)} A${top} ${top} 0 1 1 ${n(top * c)} ${n(from + top * s)} Z`;
}
export function dot(cx: number, cy: number, r: number, ry = r): string {
  return `M${cx - r} ${cy} A${r} ${ry} 0 1 1 ${cx + r} ${cy} A${r} ${ry} 0 1 1 ${cx - r} ${cy} Z`;
}

/** One flat shape: a fill, or a line when `line` gives its width. */
export type Cut = Readonly<{ d: string; fill: string; line?: number }>;
export type Art = Readonly<{ reach: number; cuts: readonly Cut[] }>;

// Training shoes: a low collar, laces and a cream midsole that is deepest at the heel.
const SHOE = 'M-7.8 -5.4 C-8.8 -2 -8.8 2.4 -8.4 6 L18 6 C18.2 2.8 15.8 1 12.6 0 C9.8 -1 7.8 -3.4 5.8 -6.2 C4.8 -7.4 3.2 -7.2 2.4 -6.2 C0.6 -4.8 -3.2 -4.6 -4.8 -6.6 C-5.8 -7.8 -7.4 -7 -7.8 -5.4 Z';
const SOLE = 'M-9 2.8 C-9.6 7 -8.6 9 -6.4 9 L14.6 9 C18.2 9 19.8 7.2 19 4.8 C15.4 5.6 10 6 4 4.8 C-1 3.8 -5 2.2 -9 2.8 Z';
const shoe = (top: string, sole: string, trim: string): Art => ({ reach: 24, cuts: [
  { d: SHOE, fill: top }, { d: SOLE, fill: sole }, { d: 'M-6.6 8.5 H14.8', fill: trim, line: 1.1 },
  { d: 'M6.2 -3.8 L3.6 -2.2 M8.4 -1.6 L5.8 0.2', fill: sole, line: 1.3 }, { d: 'M-7.2 -3.4 C-6.4 -1.4 -6 0.4 -6 2.4', fill: trim, line: 1.6 },
] });

// A plain training top, close to the body: square shoulders, a waist, one seam down the side.
const TOP = 'M-11.6 6.4 C-12.4 1 -11.4 -6 -10.8 -12 C-10.2 -20 -12.6 -30 -11.8 -38 C-11.2 -44.4 -8.6 -48.6 -4.6 -50.4 L5.4 -50.4 C9 -48 11.2 -43 12 -36 C12.6 -30 11.4 -24 10.8 -18 C10.4 -12 12.2 -4 11.8 6.4 C5 9 -5.4 9 -11.6 6.4 Z';
const TOP_BACK = 'M-11.6 6.4 C-12.4 1 -11.4 -6 -10.8 -12 C-10.2 -20 -12.6 -30 -11.8 -38 C-11.2 -44.4 -8.6 -48.6 -4.6 -50.4 C-7.2 -44 -8.8 -36 -8 -27 C-7.2 -18 -7 -4 -7.8 7.6 C-9.4 7.3 -10.6 6.9 -11.6 6.4 Z';
const TOP_HEM = 'M-11.9 3 C-5 5.6 5 5.6 11.9 3';

const HEAD = 'M-4.89 0 L-4.51 -8.46 C-7.9 -11.66 -9.02 -17.86 -7.33 -23.5 C-5.26 -30.08 0.94 -33.09 6.2 -31.96 C10.34 -30.83 12.41 -27.82 12.69 -24.63 C12.69 -23.5 12.69 -22.94 13.07 -22 C13.72 -20.68 14.85 -19.36 15.23 -18.61 C15.79 -17.67 15.23 -16.92 13.82 -16.73 C13.25 -16.36 13.63 -15.79 13.54 -15.13 C13.44 -14.48 12.97 -14.1 13.16 -13.16 C13.44 -10.9 12.03 -9.4 9.78 -9.12 C7.71 -8.84 6.02 -8.27 5.26 -6.58 C4.7 -5.08 5.08 -2.82 5.64 0 Z';
const NECK_SHADE = 'M8.84 -9.02 C5.64 -8.08 0.38 -8.46 -4.42 -10.72 L-4.61 -6.58 C-1.5 -4.51 2.82 -4.14 5.08 -5.45 C5.45 -7.14 6.77 -8.46 8.84 -9.02 Z';
const HAIR = 'M-4.14 -9.59 C-9.21 -12.22 -10.53 -18.8 -9.02 -24.44 C-6.96 -31.77 0 -35.16 6.58 -33.65 C10.53 -32.71 12.97 -29.89 12.97 -27.07 C10.34 -29.14 7.33 -28.95 5.26 -27.07 C3.57 -25.38 3.2 -23.31 3.01 -21.24 C1.69 -22.56 -1.32 -22 -1.6 -19.36 C-1.69 -17.67 -0.75 -16.54 0.38 -16.17 C-0.38 -13.35 -1.69 -10.72 -4.14 -9.59 Z';

const SLEEVE = 17;
/** An arm in a short sleeve. The near one gets a soft edge so it stays clear of the body behind it. */
const upperArm = (skin: string, sleeve: string, edge?: string, stripe?: string): Art => ({ reach: 40, cuts: [
  ...(edge ? [{ d: limb(girth.elbow + 1.4, girth.elbow + 0.6, bone.upperArm - 8, 8), fill: paint.skinDeep }] : []),
  { d: limb(girth.elbow + 0.3, girth.elbow, bone.upperArm - 8, 8), fill: skin },
  ...(edge ? [{ d: limb(girth.shoulder + 1, girth.elbow + 2.4, SLEEVE - 5), fill: edge }] : []),
  { d: `M${-girth.shoulder} 0 A${girth.shoulder} ${girth.shoulder} 0 0 1 ${girth.shoulder} 0 L${girth.elbow + 1.5} ${SLEEVE} C3 ${SLEEVE + 1.6} -3 ${SLEEVE + 1.6} ${-girth.elbow - 1.5} ${SLEEVE} Z`, fill: sleeve },
  ...(stripe ? [{ d: `M${-girth.elbow - 1.4} ${SLEEVE - 3.4} C-3 ${SLEEVE - 1.8} 3 ${SLEEVE - 1.8} ${girth.elbow + 1.4} ${SLEEVE - 3.4}`, fill: stripe, line: 1.7 }] : []),
] });
const shin = (cloth: string, cuff: string, sock: string): Art => ({ reach: 50, cuts: [
  { d: limb(girth.ankle - 0.8, girth.ankle - 0.9, 10, bone.shin - 9), fill: sock },
  { d: limb(girth.calf, girth.ankle, bone.shin - 9), fill: cloth },
  { d: `M${-girth.ankle + 1} ${bone.shin - 6.4} C-2 ${bone.shin - 5.4} 2 ${bone.shin - 5.4} ${girth.ankle - 1} ${bone.shin - 6.4}`, fill: cuff, line: 2.4 },
] });

export const art = {
  thigh: { reach: 52, cuts: [{ d: limb(girth.hip, girth.knee, bone.thigh), fill: paint.trousers }] },
  thighFar: { reach: 52, cuts: [{ d: limb(girth.hip, girth.knee, bone.thigh), fill: paint.trousersDeep }] },
  shin: shin(paint.trousers, paint.trousersLight, paint.sock),
  shinFar: shin(paint.trousersDeep, paint.trousersDeep, paint.soleDeep),
  shoe: shoe(paint.shoe, paint.sole, paint.shoeDeep),
  shoeFar: shoe(paint.shoeDeep, paint.soleDeep, paint.shoeDeep),
  seat: { reach: 20, cuts: [{ d: dot(-1.6, 1, 12.6, 12.6), fill: paint.trousers }] },
  torso: { reach: 58, cuts: [
    { d: TOP, fill: paint.top }, { d: TOP_BACK, fill: paint.topShade }, { d: TOP_HEM, fill: paint.topDeep, line: 1.6 },
    { d: 'M2 -33 C3 -22 1.4 -8 2.2 7', fill: paint.topShade, line: 1.2 },
    { d: 'M-4.6 -49.8 C-1.6 -48 3 -48 5.6 -49.8', fill: paint.topDeep, line: 2.6 },
  ] },
  head: { reach: 42, cuts: [
    { d: HEAD, fill: paint.skin }, { d: NECK_SHADE, fill: paint.skinShade },
    { d: 'M10.53 -13.54 Q11.84 -12.88 12.88 -13.63', fill: paint.lip, line: 1 },
    { d: 'M7.33 -24.82 Q9.21 -25.85 11.28 -24.82', fill: paint.brow, line: 1.1 },
    { d: HAIR, fill: paint.hair },
    { d: 'M-7.33 -16.92 C-7.33 -23.5 -4.32 -29.14 3.2 -31.21 M-4.32 -13.72 C-4.7 -18.8 -2.82 -23.88 1.32 -27.07', fill: paint.hairShade, line: 1 },
    { d: dot(0.47, -19.1, 2.1, 2.7), fill: paint.skin }, { d: 'M-0.19 -20.12 C1.13 -20.3 1.41 -18.8 0.56 -18.05', fill: paint.skinShade, line: 0.8 },
  ] },
  eye: { reach: 3, cuts: [{ d: dot(0, 0, 1, 1.3), fill: paint.ink }] },
  bun: { reach: 13, cuts: [
    { d: dot(-0.4, -4.6, 5.4, 5), fill: paint.hair }, { d: 'M-3.4 -5 C-2.8 -8 2 -8 2.4 -4.6', fill: paint.hairShade, line: 1 },
    { d: 'M-3.6 0 C-1.8 -1 1.4 -1 3 0', fill: paint.shoe, line: 2 },
  ] },
  upperArm: upperArm(paint.skinLight, paint.topLight, paint.topDeep, paint.stripe),
  upperArmFar: upperArm(paint.skinDeep, paint.topDeep),
  foreArm: { reach: 40, cuts: [
    { d: limb(girth.elbow - 0.6, girth.wrist + 1.4, bone.foreArm - 3), fill: paint.skinDeep },
    { d: limb(girth.elbow, girth.wrist, bone.foreArm - 3), fill: paint.skinLight },
  ] },
  foreArmFar: { reach: 40, cuts: [{ d: limb(girth.elbow, girth.wrist, bone.foreArm - 3), fill: paint.skinDeep }] },
  /** Closed hands with a thumb on the front. The origin is the middle of the grip. */
  hand: { reach: 13, cuts: [
    { d: 'M-3.8 -4 C-5.2 0 -4.8 5 -1.6 6.2 C2 7.4 4.9 4.4 4.6 0 C4.4 -2.4 4 -3.4 3.8 -4.4 Z', fill: paint.skinLight },
    { d: 'M2.8 -3 L5.6 1.6', fill: paint.skinLight, line: 3.2 },
  ] },
  handFar: { reach: 13, cuts: [
    { d: 'M-3.8 -4 C-5.2 0 -4.8 5 -1.6 6.2 C2 7.4 4.9 4.4 4.6 0 C4.4 -2.4 4 -3.4 3.8 -4.4 Z', fill: paint.skinDeep },
    { d: 'M2.8 -3 L5.6 1.6', fill: paint.skinDeep, line: 3.2 },
  ] },
  /** Held side-on: the handle runs along x through the grip. */
  dumbbell: { reach: 20, cuts: [
    { d: 'M-10 0 L10 0', fill: paint.soleDeep, line: 4 },
    { d: 'M-16.8 -4.8 C-16.8 -8.2 -7 -8.2 -7 -4.8 L-7 4.8 C-7 8.2 -16.8 8.2 -16.8 4.8 Z M7 -4.8 C7 -8.2 16.8 -8.2 16.8 -4.8 L16.8 4.8 C16.8 8.2 7 8.2 7 4.8 Z', fill: paint.iron },
    { d: 'M-14.4 -3.8 L-14.4 1.8 M9.4 -3.8 L9.4 1.8', fill: paint.ironLight, line: 2 },
  ] },
  /** The same weight seen from its end, held in front with both hands. */
  dumbbellEnd: { reach: 18, cuts: [
    { d: 'M-9.4 -4.4 Q-9 -6.6 -7 -7.8 L-1 -11.2 Q1.6 -12.6 4.2 -11.2 L10.2 -7.8 Q12.2 -6.6 12.6 -4.4 L12.6 6.4 Q12.2 8.6 10.2 9.8 L4.2 13.2 Q1.6 14.6 -1 13.2 L-7 9.8 Q-9 8.6 -9.4 6.4 Z', fill: paint.iron },
    { d: 'M-5.4 -3.4 L1.4 -7.4', fill: paint.ironLight, line: 2.8 },
  ] },
  /** Hangs from the grip at the origin. */
  kettlebell: { reach: 32, cuts: [
    { d: 'M-5.4 11.4 C-8.4 2.6 -6.6 -1.2 0 -1.2 C6.6 -1.2 8.4 2.6 5.4 11.4', fill: paint.ironDeep, line: 3.8 },
    { d: 'M-11.6 18.4 C-11.6 11 -6.6 7.8 0 7.8 C6.6 7.8 11.6 11 11.6 18.4 C11.6 24 8.8 28.2 5.8 28.8 L-5.8 28.8 C-8.8 28.2 -11.6 24 -11.6 18.4 Z', fill: paint.iron },
    { d: 'M-7.6 18 C-7.6 14.4 -5.6 12.2 -2.8 11.6', fill: paint.ironLight, line: 2.4 },
  ] },
  /** The end of the band or towel that goes round the sole; drawn with the shoe. */
  loopBand: { reach: 26, cuts: [{ d: 'M8.8 -1 L10 6.6', fill: paint.band, line: 7.4 }] },
  loopTowel: { reach: 26, cuts: [{ d: 'M8.6 -1 L9.6 6', fill: paint.towel, line: 11 }, { d: 'M3.6 1.2 L5 8.4', fill: paint.towelStripe, line: 1.8 }] },
  /** The loose ends below her fists. */
  bandTail: { reach: 22, cuts: [{ d: 'M0 0 C1 6 -2 10 0.4 16', fill: paint.band, line: 4.2 }] },
  towelTail: { reach: 26, cuts: [
    { d: 'M-3.6 0 L3.8 0 L5 19 C2 20.6 -2.6 20.4 -5 19 Z', fill: paint.towel }, { d: 'M-4.6 14.4 C-2 15.6 2 15.6 4.7 14.6', fill: paint.towelStripe, line: 2 },
  ] },
  /** One curl of steam off the mug, drawn rising from the origin. */
  steam: { reach: 18, cuts: [{ d: 'M0 0 C-4 -4 4 -7 0 -11 C-2.6 -13.6 0 -16 1 -17', fill: color.steam, line: 3 }] },
} as const satisfies Record<string, Art>;
/** Curls of steam: where each leaves the mug and when in the breath of it. One rise takes `ms`. */
export const steam = { curls: [{ x: -3, at: 0.35 }, { x: 3.4, at: 0.85 }], ms: 3600, from: 1, rise: 11, still: 0.9 } as const;
/** Drawn at this length, then stretched from the shoe to the hand. */
export const tether = {
  length: 60,
  band: { width: 4.2, near: paint.band, far: paint.bandDeep },
  towel: { width: 7, near: paint.towel, far: paint.towel },
} as const;
/** Slow walking: a strip of floor with marks that travel under her feet. */
export const path = { width: 128, height: 9, top: -2.6, mark: 13, markHeight: 2.6, markTop: 3.2 } as const;
/** Easing in and out of a pose when it starts or stops. */
export const settleMs = 520;
/** Sizes on the sheet for looking at the drawings. */
export const sheet = { small: 56, mid: 104, medium: 116, phase: 90, large: 216, blobs: ['#FFE9AE', '#DDF3F5', '#FFD9B5', '#E1F0E6'] } as const;
