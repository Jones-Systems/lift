// The two exercisers: paint, bone lengths and outlines. Rig units: standing height is about 158, a little over seven
// heads. Outlines are drawn around their own joint at the origin, y down, facing right, limbs hanging straight down.
import { color } from '../tokens';

/** Furniture and equipment. */
export const paint = {
  wood: '#A07C5C',
  woodLight: '#B89574',
  woodDeep: color.wood,
  cabinet: '#E2D9C6',
  cabinetDeep: '#CDC2AB',
  plinth: '#9C917C',
  worktop: '#B89574',
  worktopDeep: '#8F6D50',
  wall: '#E9E1D0',
  wallDeep: '#D2C7B1',
  iron: '#5A676A',
  ironLight: '#7B888A',
  ironDeep: '#434E51',
  chrome: '#A9AFAB',
  band: '#A9803F',
  bandDeep: '#836230',
  towel: '#B9C4C0',
  towelDeep: '#97A5A1',
  mat: '#8FA69A',
  matDeep: '#71897D',
  cushion: '#D9D0BD',
  cushionDeep: '#BFB49D',
  /** At a gym: dark vinyl on steel. */
  pad: '#46585A',
  padLight: '#5C6F71',
  padDeep: '#334345',
  steel: '#929C98',
  steelDeep: '#6C7873',
  /** Outdoors: painted iron, and bark. */
  frame: '#4F655F',
  frameLight: '#768A83',
  bark: '#84705C',
  barkDeep: '#6B5947',
  floor: 'rgba(25, 61, 56, 0.12)',
} as const;

/** Bone lengths: the same for both people, so every hand and foot lands in the same place. */
export const bone = { torso: 44, upperArm: 27, foreArm: 25, thigh: 38, shin: 36 } as const;
/** Ankle above the floor; the ball of the foot ahead of it and above the floor; the heel behind it. */
export const foot = { ankle: 9, ballX: 13, ballY: 5.4, heelX: -6, heelY: 4.6 } as const;

export function dot(cx: number, cy: number, r: number, ry = r): string {
  return `M${cx - r} ${cy} A${r} ${ry} 0 1 1 ${cx + r} ${cy} A${r} ${ry} 0 1 1 ${cx - r} ${cy} Z`;
}
/** The same outline a little wider or narrower. Only for paths made of points: M, L, C and Z. */
function wide(d: string, by: number): string {
  let i = 0;
  return by === 1 ? d : d.replace(/-?\d+(\.\d+)?/g, (v) => (i++ % 2 ? v : String(Math.round(Number(v) * by * 100) / 100)));
}

/** One flat shape: a fill, or a line when `line` gives its width. */
export type Cut = Readonly<{ d: string; fill: string; line?: number }>;
export type Art = Readonly<{ reach: number; cuts: readonly Cut[] }>;

/* ---------------- outlines both share: training trousers, plain trainers, arms, hands ---------------- */

const THIGH = 'M-9.6 0 C-9.8 -5.4 -5.4 -9.6 0 -9.6 C5.2 -9.6 9 -6 9.4 -0.6 C10 8 8.8 20 7.1 29.6 C6.7 32 7 34 6.9 37 C6.7 41.4 3.8 44.2 0 44.2 C-3.6 44.2 -6 41.8 -6.2 38 C-6.5 32 -8.6 22 -9.6 0 Z';
const THIGH_SHADE = 'M-9.6 0 C-9.7 -4.6 -6.6 -8.4 -2.4 -9.3 C-4.6 -3 -4.4 14 -2.6 26 C-1.9 31 -2.6 38 -1.2 44.1 C-4.2 43.6 -6 41.4 -6.2 38 C-6.5 32 -8.6 22 -9.6 0 Z';
const THIGH_FOLDS = 'M7 -5.4 C5 -4 2.6 -3.2 0.4 -3 M6.4 34.4 C4.6 35.2 2.4 35.2 0.6 34.6';
const SHIN = 'M-6.2 0 C-6.2 -3.6 -3.6 -6.2 0 -6.2 C3.9 -6.2 6.6 -3.6 6.5 0 C6.4 2.6 5.6 4.4 5.4 7 C5 14 4.7 24 4.6 33 C2 34 -2 34 -4.6 33 C-4.7 26 -6.7 20 -7.1 13.4 C-7.4 8 -6.3 4 -6.2 0 Z';
const SHIN_SHADE = 'M-6.2 0 C-6.2 -3 -4.4 -5.2 -2 -6 C-3 2 -2.8 8 -2.2 14 C-1.6 20 -1.7 28 -1.5 33.6 C-2.7 33.6 -3.7 33.4 -4.6 33 C-4.7 26 -6.7 20 -7.1 13.4 C-7.4 8 -6.3 4 -6.2 0 Z';
const SHIN_HEM = 'M-4.3 31 C-2 31.8 2 31.8 4.3 31';
const ANKLE = 'M-3.6 -5.6 C-2 -6.8 2 -6.8 3.6 -5.6 L4.6 0 L-5.2 0 Z';
const UPPER = 'M-5.7 -2.4 C-6.9 -0.8 -7.8 1 -7.7 3.6 C-7.7 4.9 -7.5 5.9 -7 6.8 L16.6 7 C17.1 5.4 16.3 4.2 14.4 3.5 C11.4 2.5 9 0.8 7 -1.4 C6.2 -2.4 5.6 -3.4 5.2 -4.2 C1.6 -1.6 -2.6 -1.2 -5.7 -2.4 Z';
const UPPER_SHADE = 'M-5.7 -2.4 C-6.9 -0.8 -7.8 1 -7.7 3.6 C-7.7 4.9 -7.5 5.9 -7 6.8 L-0.8 6.8 C-1 3.6 -1.4 0.8 -2 -1.6 C-3.4 -1.7 -4.6 -2 -5.7 -2.4 Z';
const LACES = 'M6.6 -1.2 L4.6 0.8 M8.8 0.6 L6.9 2.5';
const SOLE = 'M-7.8 6 C-8.2 7.8 -7.6 9 -6 9 L14.6 9 C16.6 9 17.6 8 17.2 6.2 C12.6 7.3 4.6 7.4 -1.6 6.7 C-4.4 6.4 -6.2 6 -7.8 6 Z';

const UPPER_ARM = 'M-5.2 4 C-5 12 -4.8 18 -4.5 24 C-4.4 29 -2.6 31.4 0 31.4 C2.8 31.4 4.5 29.4 4.6 26 C4.8 22 5.9 18 5.8 12 L5.4 4 Z';
const UPPER_ARM_SHADE = 'M-5.2 4 C-5 12 -4.8 18 -4.5 24 C-4.4 28.6 -2.8 31 -0.4 31.4 C-1.9 27 -1.5 20 -1.7 4 Z';
const SLEEVE = 'M-6.4 1.4 C-6.6 -3.8 -3.8 -6.7 0 -6.7 C4.2 -6.7 6.9 -3.8 7 0.6 C7.1 5.6 6.9 10.6 6.6 15.2 C3 16.6 -2.6 16.6 -5.9 15.4 C-6.2 10.6 -6.3 6 -6.4 1.4 Z';
const SLEEVE_SHADE = 'M-6.4 1.4 C-6.6 -2.4 -5 -5.2 -2.6 -6.2 C-3.2 0 -2.5 8 -1.9 16.3 C-3.4 16.2 -4.8 15.8 -5.9 15.4 C-6.2 10.6 -6.3 6 -6.4 1.4 Z';
const FOREARM = 'M-4.7 -1.6 C-4 -4 -2.2 -4.7 0 -4.7 C3 -4.7 4.6 -2.8 4.9 0 C5.2 4 4.6 8.6 3.8 13 C3.3 16 2.9 18.6 2.8 22 C2.7 25.6 -2.5 25.6 -2.6 22 C-2.6 18 -3.4 13.6 -4 9 C-4.4 5.6 -5.1 1 -4.7 -1.6 Z';
const FOREARM_SHADE = 'M-4.7 -1.6 C-4.3 -3.2 -3.2 -4.2 -1.8 -4.6 C-2.2 0 -1.6 6 -0.9 12 C-0.6 15.6 -0.6 18.6 -0.7 24.5 C-1.8 24.2 -2.6 23.4 -2.6 22 C-2.6 18 -3.4 13.6 -4 9 C-4.4 5.6 -5.1 1 -4.7 -1.6 Z';

/** Closed round a handle: the back of the hand, a row of knuckles, the thumb in front. The origin is the middle of the grip. */
const GRIP = 'M-2.7 -5 C-3.6 -2.6 -4.7 0.4 -4.5 3.2 C-4.3 5.6 -2.4 6.3 0.2 6.3 C2.9 6.3 4.5 5.2 4.5 2.8 C4.5 0 3.5 -2.6 3 -5 Z';
const GRIP_THUMB = 'M2.6 -3.4 C4.8 -2.6 6.2 -0.2 6.2 2.2 C6.1 3.9 4.4 4.1 3.8 2.8 C3.5 1.6 2.6 0.8 1.6 0 Z';
const GRIP_FINGERS = 'M-2.2 3 L-2.3 5.8 M0.1 3.2 L0 6 M2.3 3 L2.4 5.8';
/** Resting on a surface, palm on the -x side: the heel of the hand, then the fingers together. */
const FLAT = 'M-3 -3 C-4.2 -2.9 -5 -2.4 -5 -1 L-5 9.4 C-5 11 -3.4 11.4 -2.5 10.2 C-1.4 8 -0.3 6 0.8 4 C2.2 1.4 3.2 -0.6 2.9 -2.6 C2.3 -5.4 -1.6 -5.6 -3 -3 Z';
const FLAT_THUMB = 'M-0.4 -0.6 C-1.6 1.6 -3 3.8 -4.9 5';
/** Hanging free, fingers a little curled. */
const REST = 'M-2.7 -5 C-3.5 -2.4 -3.9 0.6 -3.4 3.4 C-2.9 6.4 -1.4 9.2 0.8 10.4 C2.2 11 3.2 9.8 2.9 8.4 C3.6 6 3.9 3 3.6 0 C3.5 -1.8 3.1 -3.4 3 -5 Z';
const REST_THUMB = 'M2.4 -2.6 C4.4 -1.2 5.4 1.4 5.3 4.2 C5.2 5.7 3.7 5.8 3.4 4.4 C3.1 2.8 2.4 1.6 1.5 0.6 Z';
const NECKLINE = 'M-5 -49.8 C-1.8 -47.8 2.2 -46.9 5.6 -47.5';
const FOLDS = 'M8.4 -13.6 C5.8 -11.8 3 -11 0 -11.2 C3 -10.1 6 -10.2 8.4 -11.6 Z M8.6 -7 C6.8 -5.9 5 -5.4 3 -5.5 C5 -4.6 7 -4.6 8.7 -5.4 Z';

/* ---------------- what makes each of them who they are ---------------- */

type Look = Readonly<{
  top: string; topLight: string; topShade: string; topDeep: string;
  trousers: string; trousersShade: string; trousersDeep: string;
  shoe: string; shoeShade: string; sole: string; soleFar: string; sock: string;
  skin: string; skinLight: string; skinShade: string; skinDeep: string; eye: string; lip: string;
  hair: string; hairLight: string; hairShade: string; brow: string;
  /** How wide the arms are, against the shared outline. */
  arm: number;
  /** A plain fitted top, and its shaded side: the back when upright or lying down, the front when bent forward over it. */
  body: string; back: string; front: string;
  face: string; jaw: string; crop: string; cropShade: string; cropLight: string; ear: string;
  /** The lie of longer hair. */
  strands?: string;
  /** A short beard, when there is one. */
  beard?: string;
}>;

/** About 55: short greying hair, a terracotta top. */
const ONE: Look = {
  top: '#AD6243', topLight: '#BD7554', topShade: '#924E33', topDeep: '#7A4029',
  trousers: '#35504C', trousersShade: '#2A403D', trousersDeep: '#223532',
  shoe: '#3C4648', shoeShade: '#2C3537', sole: '#CFC8B8', soleFar: '#ADA695', sock: '#8B8A80',
  skin: '#D8A98C', skinLight: '#E2B99E', skinShade: '#BD8A6C', skinDeep: '#AC7859', eye: color.ink, lip: '#9A5F4C',
  hair: '#918D85', hairLight: '#A39F96', hairShade: '#726E67', brow: '#85807A',
  arm: 1,
  body: 'M-9 6.1 C-10.8 5.4 -11 2.6 -10.7 -0.6 C-10.2 -5.4 -8.8 -9.4 -8.1 -13.6 C-7.4 -19 -9.2 -25 -10.4 -31 C-11.2 -37 -10.2 -43 -7.4 -46.8 C-6.6 -47.8 -5.9 -48.9 -5.4 -50.1 C-1.8 -48.1 2.4 -47.3 5.9 -48 C8.9 -46 10.4 -41.8 11.1 -36.6 C12 -32.4 11 -28.4 9.8 -24.6 C8.7 -21 8.3 -17.6 8.4 -14 C8.5 -8 10 -1 9.9 5 C4 7.6 -4 7.8 -9 6.1 Z',
  back: 'M-9 6.1 C-10.8 5.4 -11 2.6 -10.7 -0.6 C-10.2 -5.4 -8.8 -9.4 -8.1 -13.6 C-7.4 -19 -9.2 -25 -10.4 -31 C-11.2 -37 -10.2 -43 -7.4 -46.8 C-6.6 -47.8 -5.9 -48.9 -5.4 -50.1 C-4.8 -49.7 -4.2 -49.4 -3.6 -49.1 C-6 -44 -6.4 -34 -5 -27 C-3.6 -20 -4.2 -12 -4.1 -6 C-4 -2 -4.4 3 -4 6.9 C-5.8 6.9 -7.5 6.6 -9 6.1 Z',
  front: 'M9.9 5 C10 -1 8.5 -8 8.4 -14 C8.3 -17.6 8.7 -21 9.8 -24.6 C11 -28.4 12 -32.4 11.1 -36.6 C10.4 -41.8 8.9 -46 5.9 -48 C6.4 -42 6.4 -35 5.2 -28 C3.8 -20 3.4 -10 4.2 6.8 C6.2 6.4 8.1 5.8 9.9 5 Z',
  face: 'M-6.2 -1 C-5.4 -5 -5 -8.4 -5.2 -12.4 L-6.6 -20 C-6 -27 -1 -30.4 3.4 -30 C7.4 -29.6 9.8 -27.4 10.2 -24.4 C10.3 -23.2 10.4 -22.4 10.1 -21.4 C9.9 -20.7 9.9 -20.2 10.2 -19.6 C10.8 -18.4 11.5 -17.6 12 -16.8 C12.4 -15.9 11.8 -15.3 10.7 -15.1 C10.6 -14.7 10.7 -14.2 11 -13.8 C11.2 -13.3 10.9 -13 10.5 -12.8 C10.8 -12.4 10.8 -11.9 10.4 -11.6 C10 -11.2 10 -10.8 10.1 -10.3 C10.1 -9.2 9.2 -8.5 7.9 -8.6 C6.4 -8.8 5.4 -9.2 4.6 -9.6 C4.2 -6.8 4.8 -3.6 6.4 -0.8 C3 2 -3.4 2 -6.2 -1 Z',
  jaw: 'M7.9 -8.6 C5.8 -8.8 2.8 -10.2 0.8 -13 C-0.6 -10.4 -2.4 -8.2 -5.1 -7.8 C-5.3 -5 -5.6 -3.4 -6.2 -1 C-4.6 0.4 -2 1.1 0.4 1 C2.4 -1.6 3.8 -5 4.6 -9.6 C5.4 -9.2 6.4 -8.8 7.9 -8.6 Z',
  crop: 'M-4.6 -10 C-7.2 -11.6 -8.9 -16.2 -8.7 -21 C-8.3 -28 -3.2 -32.3 3 -32.2 C8 -32.1 11.2 -29.2 10.7 -24.8 C9.4 -25.5 8.4 -25.3 7.6 -24.1 C6.7 -22.6 5.5 -21.6 4.2 -20.8 C3.7 -19 3.2 -17.4 2.5 -15.8 C2 -17 1 -17.9 -0.2 -17.6 C-1.5 -17.3 -1.7 -15.8 -1.1 -14.6 C-1.6 -12.4 -2.8 -10.6 -4.6 -10 Z',
  cropShade: 'M-4.6 -10 C-7.2 -11.6 -8.9 -16.2 -8.7 -21 C-8.5 -24.2 -7.3 -26.8 -5.4 -28.8 C-6 -24.6 -5 -20.4 -3 -17 C-2.2 -15 -2.8 -12 -4.6 -10 Z',
  cropLight: 'M10.7 -24.8 C11.2 -29.2 8 -32.1 3 -32.2 C-0.4 -32.2 -3.4 -30.9 -5.4 -28.8 C-1.6 -30.2 2.8 -29.8 5.6 -27.4 C6.5 -26.6 7.2 -25.2 7.6 -24.1 C8.4 -25.3 9.4 -25.5 10.7 -24.8 Z',
  strands: 'M5.6 -22.8 C2.6 -25.2 -1 -25.6 -3.8 -24.2 M3.8 -21 C1.6 -22.8 -1.2 -23.2 -3.6 -22',
  ear: 'M0.6 -17 C1.4 -16.6 1.3 -15.4 0.7 -14.8 C0.2 -14.4 -0.4 -14.6 -0.5 -15.2',
};

/** About 45: short dark hair and beard, broader shoulders, a slate top. */
const TWO: Look = {
  top: '#4C727B', topLight: '#618890', topShade: '#3B5D66', topDeep: '#2E4B54',
  trousers: '#41494D', trousersShade: '#33393D', trousersDeep: '#2A2F33',
  shoe: '#817C71', shoeShade: '#68645A', sole: '#D8D2C4', soleFar: '#B4AE9F', sock: '#5C5F5E',
  skin: '#925F45', skinLight: '#A47057', skinShade: '#774A34', skinDeep: '#693F2C', eye: '#1F1B1A', lip: '#6B3A2C',
  hair: '#35302E', hairLight: '#4B4441', hairShade: '#282423', brow: '#35302E',
  arm: 1.08,
  body: 'M-8.8 6.1 C-10.4 5.4 -10.7 2.6 -10.5 -0.6 C-10.2 -5.4 -9.7 -9 -9.4 -13 C-9 -18.4 -10.2 -25 -11.4 -31 C-12.4 -37.4 -11.2 -43.4 -8 -47 C-7 -48 -6.2 -49.1 -5.7 -50.3 C-1.8 -48.1 2.6 -47.4 6.2 -48.2 C9.8 -45.6 11.7 -39.6 11.8 -33.8 C11.9 -27 10.2 -20 9.8 -14 C9.5 -8 10 -1 9.8 5 C4 7.6 -4 7.8 -8.8 6.1 Z',
  back: 'M-8.8 6.1 C-10.4 5.4 -10.7 2.6 -10.5 -0.6 C-10.2 -5.4 -9.7 -9 -9.4 -13 C-9 -18.4 -10.2 -25 -11.4 -31 C-12.4 -37.4 -11.2 -43.4 -8 -47 C-7 -48 -6.2 -49.1 -5.7 -50.3 C-5.1 -49.9 -4.5 -49.5 -3.8 -49.2 C-6.6 -44 -7 -34 -5.6 -27 C-4.2 -20 -4.6 -12 -4.4 -6 C-4.2 -2 -4.4 3 -4 6.9 C-5.8 6.9 -7.4 6.6 -8.8 6.1 Z',
  front: 'M9.8 5 C10 -1 9.5 -8 9.8 -14 C10.2 -20 11.9 -27 11.8 -33.8 C11.7 -39.6 9.6 -45.2 6.2 -48.2 C7.2 -42 7 -35 6 -28 C4.8 -20 4 -10 4.2 6.8 C6.2 6.4 8 5.8 9.8 5 Z',
  face: 'M-6.9 -1 C-6 -5 -5.6 -8.4 -5.8 -12.4 L-6.6 -20 C-6 -27 -1 -30.4 3.4 -30 C7.4 -29.6 9.9 -27.4 10.3 -24.4 C10.4 -23.2 10.8 -22.4 10.6 -21.4 C10.4 -20.7 10.3 -20.3 10.6 -19.7 C11.2 -18.4 12 -17.4 12.6 -16.5 C13 -15.6 12.3 -15 11 -14.9 C10.9 -14.5 11 -14.1 11.2 -13.7 C11.4 -13.2 11.1 -12.9 10.7 -12.7 C11 -12.4 11 -11.9 10.7 -11.5 C10.4 -11.1 10.4 -10.7 10.6 -10.2 C10.8 -8.9 9.9 -8 8.3 -8.1 C6.8 -8.2 5.9 -8.4 5.3 -8.6 C5 -6.4 5.6 -3.6 7.2 -0.8 C3 2 -3.4 2 -6.9 -1 Z',
  jaw: 'M8.3 -8.1 C6.2 -8.2 3 -9.4 0.8 -12.4 C-0.6 -9.8 -2.6 -7.8 -5.7 -7.4 C-5.9 -5 -6.2 -3.4 -6.9 -1 C-5 0.4 -2 1.1 0.4 1 C2.8 -1.4 4.4 -4.4 5.3 -8.6 C5.9 -8.4 6.8 -8.2 8.3 -8.1 Z',
  crop: 'M-5.6 -12.4 C-7.2 -14.4 -7.7 -18 -7.4 -21.4 C-6.9 -27.4 -2.2 -31.3 3.2 -31.3 C7.8 -31.3 10.6 -28.9 10.4 -25.2 C9.4 -26 8.2 -25.9 7.3 -24.9 C6.6 -24 6.3 -22.8 5.5 -22.2 C4.4 -21.5 4.1 -20 3.8 -18 L2.4 -16.6 C2.4 -18.6 1.4 -20.2 -0.2 -20 C-1.8 -19.7 -2 -17.6 -1.4 -15.8 C-2 -14 -3.6 -12.8 -5.6 -12.4 Z',
  cropShade: 'M-5.6 -12.4 C-7.2 -14.4 -7.7 -18 -7.4 -21.4 C-7.1 -24 -6.2 -26.2 -4.7 -28 C-5.2 -24.4 -4.6 -20.6 -3.2 -17.6 C-2.6 -15.6 -3.6 -13.6 -5.6 -12.4 Z',
  cropLight: 'M10.4 -25.2 C10.6 -28.9 7.8 -31.3 3.2 -31.3 C0 -31.3 -2.8 -30 -4.7 -28 C-1.2 -29.4 2.8 -29.2 5.6 -27.2 C6.4 -26.6 6.9 -25.8 7.3 -24.9 C8.2 -25.9 9.4 -26 10.4 -25.2 Z',
  ear: 'M0.4 -18.8 C1.6 -18.6 1.8 -17 0.9 -15.6 C0.3 -14.8 -0.5 -15 -0.6 -16',
  beard: 'M3.8 -18.2 L2.6 -16.8 C2.8 -14.6 3 -12.6 3.6 -10.8 C4.4 -9.2 6 -8.2 7.6 -7.9 C9.4 -7.6 10.8 -8.4 10.7 -10 C10.6 -10.8 10.5 -11.2 10.7 -11.6 C9.8 -11.7 9 -12 8.6 -12.6 C9.2 -13.3 10.2 -13.6 11.2 -13.7 C11 -14.1 10.9 -14.5 11 -14.9 C9.4 -15 8 -14.3 7.3 -13.1 C5.8 -13.6 4.6 -15.8 3.8 -18.2 Z',
};

const shoe = (upper: string, shade: string, sole: string, sock: string): Art => ({ reach: 22, cuts: [
  { d: ANKLE, fill: sock }, { d: UPPER, fill: upper }, { d: UPPER_SHADE, fill: shade }, { d: LACES, fill: shade, line: 0.9 }, { d: SOLE, fill: sole },
] });
const fist = (skin: string, light: string, shade: string): Art => ({ reach: 13, cuts: [
  { d: GRIP, fill: skin }, { d: GRIP_FINGERS, fill: shade, line: 0.7 }, { d: GRIP_THUMB, fill: light },
] });
const flat = (skin: string, shade: string): Art => ({ reach: 13, cuts: [{ d: FLAT, fill: skin }, { d: FLAT_THUMB, fill: shade, line: 0.8 }] });
const rest = (skin: string, light: string): Art => ({ reach: 13, cuts: [{ d: REST, fill: skin }, { d: REST_THUMB, fill: light }] });

function person(k: Look) {
  const torso = (shade: string): Art => ({ reach: 56, cuts: [
    { d: k.body, fill: k.top }, { d: shade, fill: k.topShade }, { d: FOLDS, fill: k.topShade }, { d: NECKLINE, fill: k.topDeep, line: 1.1 },
  ] });
  return {
    thigh: { reach: 48, cuts: [
      { d: THIGH, fill: k.trousers }, { d: THIGH_SHADE, fill: k.trousersShade }, { d: THIGH_FOLDS, fill: k.trousersShade, line: 0.9 },
    ] },
    thighFar: { reach: 48, cuts: [{ d: THIGH, fill: k.trousersDeep }] },
    shin: { reach: 40, cuts: [
      { d: SHIN, fill: k.trousers }, { d: SHIN_SHADE, fill: k.trousersShade }, { d: SHIN_HEM, fill: k.trousersShade, line: 0.8 },
    ] },
    shinFar: { reach: 40, cuts: [{ d: SHIN, fill: k.trousersDeep }] },
    shoe: shoe(k.shoe, k.shoeShade, k.sole, k.sock),
    shoeFar: shoe(k.shoeShade, k.shoeShade, k.soleFar, k.sock),
    seat: { reach: 16, cuts: [{ d: dot(-0.9, 0.4, 10, 10.2), fill: k.trousersShade }] },
    torso: torso(k.back),
    torsoBent: torso(k.front),
    head: { reach: 36, cuts: [
      { d: k.face, fill: k.skin }, { d: k.jaw, fill: k.skinShade },
      ...(k.beard ? [{ d: k.beard, fill: k.hair }] : []),
      { d: k.crop, fill: k.hair }, { d: k.cropShade, fill: k.hairShade }, { d: k.cropLight, fill: k.hairLight },
      ...(k.strands ? [{ d: k.strands, fill: k.hairShade, line: 0.5 }] : []),
      { d: k.ear, fill: k.skinShade, line: 0.7 },
      { d: 'M6.9 -21.9 C7.9 -22.5 9.1 -22.5 10.1 -21.9', fill: k.brow, line: 0.9 },
      { d: 'M9.1 -12.75 L10.6 -12.75', fill: k.lip, line: 0.7 },
    ] },
    eye: { reach: 3, cuts: [{ d: dot(0, 0, 0.6, 0.78), fill: k.eye }] },
    upperArm: { reach: 34, cuts: [
      { d: wide(UPPER_ARM, k.arm), fill: k.skin }, { d: wide(UPPER_ARM_SHADE, k.arm), fill: k.skinShade },
      { d: wide(SLEEVE, k.arm), fill: k.topLight }, { d: wide(SLEEVE_SHADE, k.arm), fill: k.topShade },
    ] },
    upperArmFar: { reach: 34, cuts: [{ d: wide(UPPER_ARM, k.arm), fill: k.skinDeep }, { d: wide(SLEEVE, k.arm), fill: k.topDeep }] },
    foreArm: { reach: 28, cuts: [{ d: wide(FOREARM, k.arm), fill: k.skin }, { d: wide(FOREARM_SHADE, k.arm), fill: k.skinShade }] },
    foreArmFar: { reach: 28, cuts: [{ d: wide(FOREARM, k.arm), fill: k.skinDeep }] },
    hand: fist(k.skin, k.skinLight, k.skinShade),
    handFar: fist(k.skinDeep, k.skinDeep, k.skinShade),
    handFlat: flat(k.skin, k.skinShade),
    handFlatFar: flat(k.skinDeep, k.skinDeep),
    handRest: rest(k.skin, k.skinLight),
    handRestFar: rest(k.skinDeep, k.skinDeep),
  } satisfies Record<string, Art>;
}
export type Who = 'one' | 'two';
export const people: Record<Who, ReturnType<typeof person>> = { one: person(ONE), two: person(TWO) };

/* ---------------- what they use ---------------- */

export const gear = {
  /** A hex dumbbell held side-on: the handle runs along x through the grip. */
  dumbbell: { reach: 17, cuts: [
    { d: 'M-6 0 L6 0', fill: paint.chrome, line: 3 },
    { d: 'M-13.4 -5.8 L-12.4 -6.8 H-6.4 L-5.4 -5.8 V5.8 L-6.4 6.8 H-12.4 L-13.4 5.8 Z M13.4 -5.8 L12.4 -6.8 H6.4 L5.4 -5.8 V5.8 L6.4 6.8 H12.4 L13.4 5.8 Z', fill: paint.iron },
    { d: 'M-13.4 -5.8 L-12.4 -6.8 H-6.4 L-5.4 -5.8 V-3 H-13.4 Z M13.4 -5.8 L12.4 -6.8 H6.4 L5.4 -5.8 V-3 H13.4 Z', fill: paint.ironLight },
    { d: 'M-13.4 5.8 L-12.4 6.8 H-6.4 L-5.4 5.8 V3 H-13.4 Z M13.4 5.8 L12.4 6.8 H6.4 L5.4 5.8 V3 H13.4 Z', fill: paint.ironDeep },
  ] },
  /** The same weight seen from its end, held in front with both hands. */
  dumbbellEnd: { reach: 16, cuts: [
    { d: 'M-7.4 1 L-3 -6.4 H6 L10.4 1 L6 8.4 H-3 Z', fill: paint.iron },
    { d: 'M-7.4 1 L-3 -6.4 H6 L10.4 1 Z', fill: paint.ironLight },
    { d: 'M-4.6 1 L-1.6 -4 H4.6 L7.6 1 L4.6 6 H-1.6 Z', fill: paint.iron },
  ] },
  /** Cast in one piece. Hangs from the grip at the origin. */
  kettlebell: { reach: 30, cuts: [
    { d: 'M-5.2 12.4 C-7.6 6 -7.4 0 -4.4 -0.4 L4.4 -0.4 C7.4 0 7.6 6 5.2 12.4', fill: paint.ironLight, line: 2.8 },
    { d: 'M-9.8 18.4 C-9.8 12.6 -5.8 9.4 0 9.4 C5.8 9.4 9.8 12.6 9.8 18.4 C9.8 22.4 7.8 25.6 5 27 H-5 C-7.8 25.6 -9.8 22.4 -9.8 18.4 Z', fill: paint.iron },
    { d: 'M-9.8 18.4 C-9.8 13.6 -7 10.6 -2.8 9.7 C-5.6 13.4 -5.4 21 -1.6 27 H-5 C-7.8 25.6 -9.8 22.4 -9.8 18.4 Z', fill: paint.ironDeep },
    { d: 'M9.8 18.4 C9.8 13 6.2 9.8 1.6 9.4 C4.8 11.4 6.8 14.6 6.8 18.6 C6.8 21 6.4 23.2 5.4 26.8 C8 25.4 9.8 22.4 9.8 18.4 Z', fill: paint.ironLight },
  ] },
  /** The end of the band or towel that goes round the sole; drawn with the shoe. */
  loopBand: { reach: 22, cuts: [{ d: 'M8.8 0.6 L9.4 6.8', fill: paint.band, line: 4.4 }] },
  loopTowel: { reach: 22, cuts: [{ d: 'M8.6 0 L9.2 6', fill: paint.towel, line: 6 }] },
  /** The loose ends below the fists. */
  bandTail: { reach: 18, cuts: [{ d: 'M0 2 C0.6 7 -0.8 10 0 14', fill: paint.band, line: 2.8 }] },
  towelTail: { reach: 22, cuts: [
    { d: 'M-2.6 0 L2.8 0 L3.8 17.4 C1.6 18.2 -1.8 18.2 -3.8 17.4 Z', fill: paint.towel }, { d: 'M-2.6 0 L-0.4 0 L-0.8 18 C-1.9 18 -2.9 17.8 -3.8 17.4 Z', fill: paint.towelDeep },
  ] },
} as const satisfies Record<string, Art>;
/** Drawn at this length, then stretched from the shoe to the hand. */
export const tether = {
  length: 60,
  band: { width: 3, near: paint.band, far: paint.bandDeep },
  towel: { width: 5, near: paint.towel, far: paint.towelDeep },
} as const;
/** Slow walking: a strip of floor with marks that travel under the feet. */
export const path = { width: 128, height: 7, top: -1.8, mark: 13, markHeight: 1.8, markTop: 2.8 } as const;
/** Easing in and out of a pose when it starts or stops. */
export const settleMs = 520;
