// The little exerciser: paint, bone lengths and hand-cut outlines. Rig units: she stands about 170 tall.
// Outlines are drawn around their own joint at the origin, y down, facing right.
import { color } from '../tokens';

export const paint = {
  jumper: color.tomato,
  jumperLight: '#EE9159',
  jumperShade: '#CB6636',
  jumperDeep: color.tomatoDeep,
  fleck: '#FFD0A0',
  trousers: '#21504E',
  trousersLight: '#34696A',
  trousersDeep: '#183F3B',
  skin: color.skin,
  skinDeep: color.skinDeep,
  hair: '#DCDFD9',
  hairShade: '#AAB7B0',
  shoe: '#4B98A3',
  shoeDeep: color.blue,
  sole: '#FFF6E2',
  soleDeep: '#D8CDB2',
  sock: '#FFD98C',
  ink: color.ink,
  blush: '#DE8053',
  wood: color.wood,
  woodDeep: '#66402A',
  woodLight: '#AD7850',
  cabinet: '#F6E3BA',
  cabinetDeep: '#E4C88D',
  wall: '#F6E6C2',
  wallDeep: '#E6CD97',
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
  floor: 'rgba(25, 61, 56, 0.13)',
} as const;

/** Bone lengths. */
export const bone = { torso: 44, upperArm: 27, foreArm: 25, thigh: 36, shin: 34 } as const;
/** Ankle above the floor; the ball of the foot ahead of it and above the floor; the heel behind it. */
export const foot = { ankle: 9, ballX: 13, ballY: 5.4, heelX: -6, heelY: 4.6 } as const;
/** Half-widths, joint by joint, so every limb is one soft taper. */
export const girth = {
  shoulder: 8.6, elbow: 7, cuff: 7.4, foreArm: 6, wrist: 4.7, hip: 12.6, knee: 9.8, calf: 9.4, ankle: 6.6,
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

const SHOE = 'M-8.4 -1.5 C-9.6 2.5 -9.4 5.4 -8 7.6 L13.5 8 C18.4 8 19.6 5.8 18.6 2.6 C17.4 -0.8 12.6 -1.4 9 -3.4 C6.6 -4.8 6.4 -6.4 4 -6.6 L-5.6 -6.4 C-7.6 -6 -7.8 -4 -8.4 -1.5 Z';
const SOLE = 'M-9 4.6 C-9 7.8 -8 9 -6 9 L14 9 C18.6 9 20 6.6 18.9 4.4 C14 6 -2 6 -9 4.6 Z';
const shoe = (top: string, sole: string, lace: string): Art => ({ reach: 24, cuts: [
  { d: SHOE, fill: top }, { d: SOLE, fill: sole }, { d: 'M5.6 -4.4 L8.6 -0.6 M9 -2.8 L11.6 0.6', fill: lace, line: 1.5 },
] });

// Loose and cosy: a rounded back, a soft belly, and ribbing that draws the hem in.
const JUMPER = 'M-12.6 6.6 C-13 4 -15 1 -15.4 -5 C-15.8 -16 -14.8 -30 -13.4 -38 C-12 -46 -9 -51 -3.6 -52.4 C1 -53.4 6.4 -52.6 9.4 -49.6 C13.6 -45 14.4 -37 15.4 -29 C16.8 -19 18.6 -9 17 -1.6 C16.2 1.6 14.8 3.6 14.6 6 C7 9.6 -5.6 10 -12.6 6.6 Z';
const JUMPER_BACK = 'M-12.6 6.6 C-13 4 -15 1 -15.4 -5 C-15.8 -16 -14.8 -30 -13.4 -38 C-12.2 -45.4 -9.4 -50.4 -4.6 -52.2 C-8.6 -45 -10.6 -32 -10.9 -20 C-11.1 -10 -9.6 -2 -8.6 1.6 Z';
const HEM = 'M-14 0.4 C-13.2 2.4 -12.8 4.4 -12.6 6.6 C-5.6 10 7 9.6 14.6 6 C14.8 3.8 15.8 2.2 16.6 -0.4 C8 3.8 -5.6 4.2 -14 0.4 Z';
/** Flecks in the wool. */
const FLECKS = 'M-3.6 -42 l2.6 1.4 M7.6 -39 l2.6 -1.2 M-7 -30.6 l2.6 1.2 M3 -29.6 l2.6 -1.2 M11.4 -26 l2 1.2 M-4.6 -17.6 l2.6 -1.2 M7 -16.4 l2.6 1.2 M-7.4 -6.6 l2.4 1.2 M2 -5.8 l2.6 -1 M12 -8 l2 0.8';

const HEAD = 'M-9 -13 C-16.5 -18 -18.6 -28 -14.6 -36 C-10.6 -44.4 1 -47.4 9.4 -43.4 C16.8 -39.8 19.2 -32.6 18.8 -25.6 C18.8 -21 18.6 -17 16.4 -13.8 C13.6 -9.8 8.8 -8.8 5 -8.2 C4.4 -7 4.6 -5 4.8 0 L-7 0 L-7 -8 C-7 -10.4 -7.4 -11.8 -9 -13 Z';
const HAIR = 'M-11.4 -11.6 C-19 -16 -21.4 -28.6 -16.6 -38 C-11.4 -48.4 3 -51 11.6 -46.2 C16.6 -43.4 18.6 -39 18 -36.8 C13.4 -39.6 8.6 -39.4 5 -37 C2.4 -35.2 1.6 -32.4 0.6 -29.8 C-1.6 -32.4 -6.2 -30.8 -6 -26.6 C-5.9 -23.6 -3.6 -21.8 -1.8 -21.6 C-2.4 -16.4 -6 -11.8 -11.4 -11.6 Z';

export const art = {
  thigh: { reach: 52, cuts: [{ d: limb(girth.hip, girth.knee, bone.thigh), fill: paint.trousers }] },
  thighFar: { reach: 52, cuts: [{ d: limb(girth.hip, girth.knee, bone.thigh), fill: paint.trousersDeep }] },
  shin: { reach: 48, cuts: [
    { d: limb(girth.ankle - 1.4, girth.ankle - 1.6, 12, bone.shin - 11), fill: paint.sock },
    { d: limb(girth.calf, girth.ankle, bone.shin - 9), fill: paint.trousers },
    { d: `M-7.6 ${bone.shin - 12} C-3 ${bone.shin - 10.4} 3 ${bone.shin - 10.4} 7.6 ${bone.shin - 12} L7.4 ${bone.shin - 5.6} C3 ${bone.shin - 4} -3 ${bone.shin - 4} -7.4 ${bone.shin - 5.6} Z`, fill: paint.trousersLight },
  ] },
  shinFar: { reach: 48, cuts: [
    { d: limb(girth.ankle - 1.4, girth.ankle - 1.6, 12, bone.shin - 11), fill: paint.soleDeep },
    { d: limb(girth.calf, girth.ankle, bone.shin - 6), fill: paint.trousersDeep },
  ] },
  shoe: shoe(paint.shoe, paint.sole, paint.sole),
  shoeFar: shoe(paint.shoeDeep, paint.soleDeep, paint.soleDeep),
  seat: { reach: 22, cuts: [{ d: dot(-1.6, 1.4, 14.6, 13.8), fill: paint.trousers }] },
  torso: { reach: 62, cuts: [
    { d: JUMPER, fill: paint.jumper }, { d: JUMPER_BACK, fill: paint.jumperShade }, { d: FLECKS, fill: paint.fleck, line: 2 }, { d: HEM, fill: paint.jumperDeep },
    { d: 'M-5.4 -50.4 C-1.6 -52.2 4.6 -52 7.6 -49.4', fill: paint.jumperDeep, line: 5 },
  ] },
  head: { reach: 60, cuts: [
    { d: HEAD, fill: paint.skin },
    { d: dot(19.2, -25.6, 4.4, 4), fill: paint.skin },
    { d: dot(6.6, -19.8, 3.9, 3.2), fill: paint.blush },
    { d: 'M8.8 -15.2 C10.6 -12.8 14 -13 15.4 -16.4', fill: paint.ink, line: 1.7 },
    { d: 'M8.6 -34.4 C10.4 -36 12.8 -35.8 14 -34.6', fill: paint.hairShade, line: 1.8 },
    { d: HAIR, fill: paint.hair },
    { d: 'M-14.6 -20 C-15.6 -29 -11.6 -39.6 -1.6 -43.6', fill: paint.hairShade, line: 1.6 },
    { d: dot(-2.6, -26, 4, 4.6), fill: paint.skin },
    { d: 'M-3.8 -27.6 C-1.6 -28 -1 -25.8 -2.6 -24.6', fill: paint.skinDeep, line: 1.3 },
    { d: dot(-3, -20.4, 1.7), fill: paint.gold },
  ] },
  eye: { reach: 4, cuts: [{ d: dot(0, 0, 1.8, 2.3), fill: paint.ink }] },
  bun: { reach: 20, cuts: [
    { d: dot(-1, -8.6, 8.2, 7.6), fill: paint.hair }, { d: 'M-5.8 -9.4 C-4.8 -13.8 2.4 -13.8 3 -8.8 C3.2 -6.4 0.4 -5.6 -0.8 -7.4', fill: paint.hairShade, line: 1.5 },
    { d: 'M-5.8 -0.8 C-3 -2.8 2.4 -2.8 4.8 -0.6', fill: paint.shoe, line: 3.6 },
  ] },
  upperArm: { reach: 42, cuts: [
    { d: limb(girth.shoulder + 1.2, girth.elbow + 1.2, bone.upperArm), fill: paint.jumperDeep },
    { d: limb(girth.shoulder, girth.elbow, bone.upperArm), fill: paint.jumperLight },
    { d: 'M-3 2 l2.4 1.2 M2.4 10 l2 -1.2 M-3.4 15 l2.2 -1', fill: paint.fleck, line: 1.9 },
  ] },
  upperArmFar: { reach: 42, cuts: [{ d: limb(girth.shoulder, girth.elbow, bone.upperArm), fill: paint.jumperDeep }] },
  foreArm: { reach: 40, cuts: [
    { d: limb(girth.foreArm, girth.wrist, bone.foreArm - 3), fill: paint.skin },
    { d: 'M-7.8 -3 C-7.8 -9 7.8 -9 7.8 -3 L7.6 3.4 C3 5.4 -3 5.4 -7.6 3.4 Z', fill: paint.jumperLight },
    { d: 'M-7.7 0.8 C-3 2.8 3 2.8 7.7 0.8 L7.6 5 C3 7 -3 7 -7.6 5 Z', fill: paint.jumperDeep },
  ] },
  foreArmFar: { reach: 40, cuts: [
    { d: limb(girth.foreArm, girth.wrist, bone.foreArm - 3), fill: paint.skinDeep },
    { d: 'M-7 -2 C-7.4 -9 7.4 -9 7 -2 L6.9 2.6 C6.8 5.6 3.4 6 0 6 C-3.4 6 -6.8 5.6 -6.9 2.6 Z', fill: paint.jumperDeep },
  ] },
  /** Mittens with a thumb on the front. The origin is the middle of the grip. */
  hand: { reach: 13, cuts: [
    { d: 'M-4.4 -4 C-6 0 -5.4 5.6 -1.6 6.8 C2.4 8 5.4 4.6 5 0 C4.8 -2.4 4.6 -3.4 4.4 -4.4 Z', fill: paint.skin },
    { d: 'M3.2 -3 L6.6 1.4', fill: paint.skin, line: 4 },
  ] },
  handFar: { reach: 13, cuts: [
    { d: 'M-4.4 -4 C-6 0 -5.4 5.6 -1.6 6.8 C2.4 8 5.4 4.6 5 0 C4.8 -2.4 4.6 -3.4 4.4 -4.4 Z', fill: paint.skinDeep },
    { d: 'M3.2 -3 L6.6 1.4', fill: paint.skinDeep, line: 4 },
  ] },
  /** Held side-on: the handle runs along x through the grip. */
  dumbbell: { reach: 24, cuts: [
    { d: 'M-12 0 L12 0', fill: paint.soleDeep, line: 4.6 },
    { d: 'M-19.6 -5.6 C-19.6 -9.4 -8.4 -9.4 -8.4 -5.6 L-8.4 5.6 C-8.4 9.4 -19.6 9.4 -19.6 5.6 Z M8.4 -5.6 C8.4 -9.4 19.6 -9.4 19.6 -5.6 L19.6 5.6 C19.6 9.4 8.4 9.4 8.4 5.6 Z', fill: paint.iron },
    { d: 'M-17 -4.6 L-17 2 M11 -4.6 L11 2', fill: paint.ironLight, line: 2.6 },
  ] },
  /** The same weight seen from its end, held in front with both hands. */
  dumbbellEnd: { reach: 18, cuts: [
    { d: 'M-9.4 -4.4 Q-9 -6.6 -7 -7.8 L-1 -11.2 Q1.6 -12.6 4.2 -11.2 L10.2 -7.8 Q12.2 -6.6 12.6 -4.4 L12.6 6.4 Q12.2 8.6 10.2 9.8 L4.2 13.2 Q1.6 14.6 -1 13.2 L-7 9.8 Q-9 8.6 -9.4 6.4 Z', fill: paint.iron },
    { d: 'M-5.4 -3.4 L1.4 -7.4', fill: paint.ironLight, line: 2.8 },
  ] },
  /** Hangs from the grip at the origin. */
  kettlebell: { reach: 36, cuts: [
    { d: 'M-6 13 C-9.6 3 -7.4 -1.4 0 -1.4 C7.4 -1.4 9.6 3 6 13', fill: paint.ironDeep, line: 4.4 },
    { d: 'M-13.4 21 C-13.4 12.4 -7.6 8.8 0 8.8 C7.6 8.8 13.4 12.4 13.4 21 C13.4 27.4 10 32.4 6.6 33 L-6.6 33 C-10 32.4 -13.4 27.4 -13.4 21 Z', fill: paint.iron },
    { d: 'M-8.6 21 C-8.6 16.4 -6.4 13.8 -3 13', fill: paint.ironLight, line: 3 },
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
export const sheet = { small: 56, medium: 116, phase: 90, large: 240, blobs: ['#FFE9AE', '#DDF3F5', '#FFD9B5', '#E1F0E6'] } as const;
