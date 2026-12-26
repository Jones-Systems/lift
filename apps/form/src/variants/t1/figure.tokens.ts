import { c } from './tokens';

/** Cut-paper figure: warm skin, a clay top and deep green trousers, each limb with a pale cut edge. */
export const figure = {
  tone: { skin: '#B07C5C', shirt: c.clay, trousers: c.green, shoe: c.ink },
  far: { skin: '#936348', shirt: '#A9563B', trousers: '#1C4638', shoe: '#18231E' },
  hair: '#2B3630', hairLight: '#46554B', face: '#3A2A20', cheek: '#C98A6C', band: c.sun,
  edge: c.page, edgeWidth: 1.5, seam: '#DB8C6D', farSeam: '#BE6D51', cuff: '#3C6F60', farCuff: '#2B5747', sole: '#FFFDF7',
  iron: '#4A5A51', plate: c.sun, plateDark: '#D79F3C', farPlate: '#C08E33', farPlateDark: '#9C701F',
  wall: '#F3EDDF', wallEdge: '#E4DAC4', mat: c.leafLight, matDark: c.leaf,
} as const;

/**
 * This design's own cuttings for the shared rig, one per part and in the same order. Pivots and motion stay the rig's.
 * Everything is in the rig's rest pose: hip at the origin, y down, facing right.
 */
type Cut = { d: string; reach: number; seam?: string; cuff?: string };
const sleeve: Cut = { reach: 44, d: 'M-7.500 -54 C-8 -60 7 -61 7.500 -53.500 C8.500 -42 8 -28 7 -16.500 C3 -13.500 -4 -13.500 -7 -16 C-8 -28 -8.500 -42 -7.500 -54 Z', seam: 'M-6.600 -21 C-3 -19 3 -19 6.800 -21.500' };
const forearm: Cut = { reach: 38, d: 'M-5.200 -18 C-5 -23 5 -23 5.300 -17.500 C5.300 -7 4.600 4 4 14 L-4 14 C-4.800 4 -5.300 -7 -5.200 -18 Z' };
const hand: Cut = { reach: 40, d: 'M-4.200 9.500 C-7 13 -7.500 19 -6 23.500 C-4 27.500 3 28 5 24.500 C6 22.500 6 20.500 6.200 19 C8.500 19.500 10 17.500 8.800 15.500 C7.500 13 5.500 11.500 4.200 9.500 Z' };
const thigh: Cut = { reach: 58, d: 'M-10.500 -2 C-11 -10 10.500 -10 11.500 -1 C12 16 10.500 34 9 49 C6 54 -6 54 -8.500 49 C-10 34 -11.500 16 -10.500 -2 Z' };
const shin: Cut = { reach: 50, d: 'M-8.300 48 C-8 42 8.500 42 8.900 48 C8.800 60 7.600 74 7 88 L-6.500 88 C-7.200 74 -8.200 60 -8.300 48 Z', cuff: 'M-6.700 83.500 L7.200 83.500 L7 89.500 L-6.500 89.500 Z' };
const foot: Cut = { reach: 34, d: 'M-6.500 88 C-3 86.500 3 86.500 6 88 C10 91 18 91 23.500 93 C28 95 27.500 98.300 24.500 98.500 L-7.500 98.500 C-9.500 96 -9 91 -6.500 88 Z', cuff: 'M-8.600 96 L26.300 96 C26.300 98 25.500 98.500 24.500 98.500 L-7.500 98.500 C-8.300 98 -8.600 97 -8.600 96 Z' };
export const CUTS: readonly Cut[] = [
  { reach: 22, d: 'M-12.500 -9 L12.500 -9 C14.500 -2 13.500 7 9.500 11 L-10 10.500 C-14.500 5 -15 -2 -12.500 -9 Z' },
  { reach: 66, d: 'M-13.500 1.500 C-16 -16 -16.500 -40 -11.500 -53 C-7.500 -61 7 -61.500 11.500 -53.500 C16.500 -41 15.500 -16 14.500 1 C6 5 -6 5 -13.500 1.500 Z', seam: 'M-14 -3.500 C-6 0 6 0 14.700 -4 M-6.500 -58 C-3 -52.500 4 -52.500 7.500 -58' },
  { reach: 54, d: 'M-5.500 -50 L-5 -58 C-16 -62 -16 -89 1 -89 C13 -89 16.500 -80 15.500 -74 C17.500 -71.500 19 -70 18.300 -68.500 C17.500 -67.500 16 -67.600 15.600 -67 C15.500 -61.500 11.500 -58.500 6 -58.500 L6 -50 C3 -48 -3 -48 -5.500 -50 Z' },
  sleeve, forearm, hand, sleeve, forearm, hand, thigh, shin, foot, thigh, shin, foot,
];
/** Lying on your back, the bun sits higher up the head, off the floor. */
export const BUN_UP = { x: 10, y: -5 } as const;
/** Hair, bun, band, eye, brow and smile, drawn on the head's card. */
export const HEAD = {
  hair: 'M-3 -66 C-6 -62 -11 -62.500 -13.500 -66 C-18.500 -74 -16 -88.500 -5 -92 C5 -95 15.500 -90 16.200 -80.500 C12 -81.500 8 -83.500 5 -85 C3.500 -80 -1 -77.500 -2 -73 C-2 -70.500 -2.500 -68 -3 -66 Z',
  bun: 'M-13 -87 C-21 -86 -25.500 -92.500 -22 -98 C-18.500 -103 -9.500 -102 -7.500 -96 C-6.500 -92 -8.500 -87.500 -13 -87 Z',
  shine: 'M-19.500 -95 C-17 -98.500 -12 -98 -11 -94.500',
  curl: 'M-10 -84 C-7 -88 -2 -89.500 2 -89',
  band: 'M-13.800 -87.500 C-11.500 -86 -9.500 -88 -9 -91.500',
  ear: 'M-4.500 -73.500 C-1.500 -75.500 1 -72.500 -0.500 -69.500 C-2 -67.500 -4.500 -68.500 -4.700 -70.500 Z',
  smile: 'M9 -64.500 C11 -63 13 -63.200 14.300 -64.300',
  brow: 'M8 -78.200 C9.500 -79.300 11.300 -79.300 12.600 -78.500',
} as const;
/** A dumbbell lying along x, centred on the origin. */
export const BELL = {
  handle: 'M-13 -2.600 L13 -2.600 L13 2.600 L-13 2.600 Z',
  plates: 'M-20 -7.500 C-20 -9.500 -13 -9.500 -12.500 -7.500 L-12.500 7.500 C-13 9.500 -20 9.500 -20 7.500 Z M20 -7.500 C20 -9.500 13 -9.500 12.500 -7.500 L12.500 7.500 C13 9.500 20 9.500 20 7.500 Z',
  caps: 'M-20 -4.500 C-24 -4.500 -24 4.500 -20 4.500 Z M20 -4.500 C24 -4.500 24 4.500 20 4.500 Z',
  reach: 27,
} as const;
/** Lying movements get a paper mat; the wall is the rig's own prop. */
export const SCENERY = {
  matTop: 225, matDeep: 6.5, matSpare: 8,
  wallTop: -4, wallTall: 232, wallDepth: 13,
} as const;
