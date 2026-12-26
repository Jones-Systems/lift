import { c } from './tokens';

/** Printed figure: warm skin, a madder top and deep green trousers. Overlapping pieces part with a fine line of their own ink. */
export const figure = {
  tone: { skin: '#AD7A5B', shirt: '#B85C40', trousers: c.green, shoe: '#26312C' },
  far: { skin: '#8E6048', shirt: '#96472F', trousers: '#1B4236', shoe: '#1B2420' },
  line: { skin: '#935F45', shirt: '#9A4830', trousers: '#1D473B', shoe: '#1B2420' },
  farLine: { skin: '#7D523D', shirt: '#863E29', trousers: '#153A2F', shoe: '#141B18' },
  /** The marks a gouge leaves: the paper showing through the ink. Left out where the figure is small. */
  cut: { skin: '#C39678', shirt: '#DB967B', trousers: '#6B9484', shoe: '#26312C' }, cutWidth: 0.95, cutFrom: 150,
  hair: '#36403A', hairLine: '#6C756E', grey: '#BDB8AB', face: '#3A2A20', mouth: '#6E4131', band: '#8F432C',
  lineWidth: 0.8, seamWidth: 1, sole: '#EDE6D6',
  iron: '#7C857F', plate: '#35423B', plateDark: '#2A352F', farPlate: '#2A352F', farPlateDark: '#212B26', brass: '#C39A52',
  wall: '#EFE8D8', wallEdge: '#DDD2BA', mat: '#9DB797',
} as const;

/**
 * This design's own cuttings for the shared rig, one per part and in the same order. Pivots and motion stay the rig's.
 * Everything is in the rig's rest pose: hip at the origin, y down, facing right.
 */
type Cut = { d: string; reach: number; seam?: string; cuff?: string; hatch?: string };
const sleeve: Cut = {
  reach: 44, d: 'M-7 -54 C-7.500 -60 6.500 -61 7 -53.500 C8 -42 7.500 -28 6.500 -17.500 C3 -15.500 -4 -15.500 -6.500 -17.500 C-7.500 -28 -8 -42 -7 -54 Z',
  seam: 'M-6.300 -21.500 C-3 -19.800 3 -19.800 6.400 -21.800', hatch: 'M-4.700 -49 C-5.300 -43 -5.200 -37 -4.700 -31 M-2.600 -46.500 C-3 -42.500 -3 -39.500 -2.700 -36',
};
const forearm: Cut = { reach: 38, d: 'M-5 -18.500 C-4.800 -23 4.800 -23 5 -18 C5.300 -8 4.300 4 3.500 14 L-3.500 14 C-4.500 4 -5.300 -8 -5 -18.500 Z' };
const hand: Cut = { reach: 40, d: 'M-3.700 10 C-6 13 -6.500 18.500 -5.300 23 C-3.700 27 2.600 27.500 4.500 24.200 C5.400 22.300 5.500 20.500 5.700 19 C7.700 19.300 9 17.500 8 15.700 C6.800 13.300 5 12 3.700 10 Z' };
const thigh: Cut = {
  reach: 58, d: 'M-10.500 -2 C-11 -10 10.500 -10 11 -1 C11.500 16 9.700 34 8.300 49 C5.500 53.500 -5.500 53.500 -8 49 C-9.500 34 -11.500 16 -10.500 -2 Z',
  hatch: 'M-7.600 7 C-7.800 17 -7 27 -6 37 M-5.200 11 C-5.300 18 -4.800 25 -4.200 31 M-2.900 15.500 C-2.900 19.500 -2.700 22.500 -2.400 26',
};
const shin: Cut = {
  reach: 50, d: 'M-7.800 48 C-7.500 42.500 8 42.500 8.300 48 C8.200 60 6.800 74 5.800 87 L-5.500 87 C-6.500 74 -7.700 60 -7.800 48 Z',
  hatch: 'M-5.300 53 C-5.300 60 -4.700 67 -4.100 74 M-3 56.500 C-3 61 -2.700 65 -2.300 69',
};
const foot: Cut = { reach: 34, d: 'M-5.500 87 C-3 85.500 3 85.500 5.300 87 C9.500 90.500 17.500 91 22.800 93 C27 94.800 26.500 98.300 23.500 98.500 L-7 98.500 C-8.800 96 -8.300 90.500 -5.500 87 Z', cuff: 'M-8 96.300 L25.400 96.300 C25.400 98 24.700 98.500 23.700 98.500 L-7 98.500 C-7.700 98 -8 97.200 -8 96.300 Z' };
export const CUTS: readonly Cut[] = [
  { reach: 22, d: 'M-12 -8.500 L12 -8.500 C13.800 -2 13 6.500 9.500 10.500 L-10 10 C-14 5 -14.300 -2 -12 -8.500 Z' },
  {
    reach: 66, d: 'M-12.700 0.500 C-14.500 -14 -15.500 -38 -11 -52 C-7 -60 6.500 -60.500 11 -52.500 C15.500 -41 14 -16 13.300 0.500 C6 4 -6 4 -12.700 0.500 Z', seam: 'M-6 -57.300 C-3 -52.500 4 -52.500 7 -57.300',
    hatch: 'M-10.200 -36 C-10.800 -27 -10.500 -18 -9.900 -9 M-7.500 -31 C-8 -24 -7.800 -18 -7.300 -12 M-4.900 -26 C-5.200 -22 -5.100 -19 -4.800 -15.500',
  },
  { reach: 54, d: 'M-5 -50 L-4.600 -58.500 C-15 -62.500 -15 -88 1 -88 C12 -88 15.300 -80 14.400 -74 C16 -71.700 17.800 -69.600 17.300 -68.400 C16.700 -67.400 15.300 -67.500 14.800 -67 C14.900 -62 11 -59 5.300 -58.600 L5.500 -50 C3 -48.300 -3 -48.300 -5 -50 Z' },
  sleeve, forearm, hand, sleeve, forearm, hand, thigh, shin, foot, thigh, shin, foot,
];
/** Lying on your back, the bun sits higher up the head, off the floor. */
export const BUN_UP = { x: 13, y: -11 } as const;
/** Hair gathered low, with a grey streak from the temple; then ear, eye, brow and a level mouth. `smile` is for the finish. */
export const HEAD = {
  /** A grown-up's head for this body, scaled about the neck. */
  scale: 0.88, neck: -52,
  hair: 'M-3.500 -67 C-6 -63.500 -10.500 -63 -13 -66 C-17.500 -74 -15.500 -87.500 -5 -91 C5 -93.500 14.500 -89.500 15.300 -80.500 C11.500 -81.300 8 -83 5.500 -84.500 C4 -80 -0.500 -77.500 -1.700 -73.500 C-2 -71 -2.500 -69 -3.500 -67 Z',
  streak: 'M7.500 -86.500 C1 -87.500 -7 -85 -12.500 -76 C-7 -80.500 -1 -81.800 4 -82.200 C5 -83.300 5.800 -84.300 7.500 -86.500 Z',
  strands: 'M4 -89.300 C-3 -89.500 -10 -86 -13.500 -78.500 M-2.500 -78.500 C-6 -77 -9.500 -74 -11.500 -70.500',
  bun: 'M-12.500 -80.500 C-19 -83 -25 -78.500 -24.500 -72.500 C-24 -66.500 -16.500 -64 -11.800 -67.500 C-9.500 -71 -9.800 -77.500 -12.500 -80.500 Z',
  coil: 'M-14 -77.500 C-18.500 -79 -22 -76 -21.500 -72.300 C-21 -69 -17 -68 -14.800 -70.200',
  band: 'M-12.200 -80 C-10.300 -76 -10.300 -71.500 -11.900 -67.700',
  ear: 'M-4.200 -73.500 C-1.500 -75.300 0.700 -72.500 -0.500 -69.700 C-1.900 -67.700 -4.200 -68.600 -4.400 -70.500 Z',
  smile: 'M8.300 -65.400 C9.800 -63 12.300 -62.800 14 -65',
  mouth: 'M10 -64.700 C11.200 -64.100 12.600 -64.200 13.900 -65',
  brow: 'M7.700 -78 C9.200 -79 11 -79 12.300 -78.300',
} as const;
/** A dumbbell lying along x, centred on the origin. */
export const BELL = {
  handle: 'M-13 -2.200 L13 -2.200 L13 2.200 L-13 2.200 Z',
  plates: 'M-19 -7.500 C-19 -9 -13 -9 -12.500 -7.500 L-12.500 7.500 C-13 9 -19 9 -19 7.500 Z M19 -7.500 C19 -9 13 -9 12.500 -7.500 L12.500 7.500 C13 9 19 9 19 7.500 Z',
  caps: 'M-19 -4.500 C-22.500 -4.500 -22.500 4.500 -19 4.500 Z M19 -4.500 C22.500 -4.500 22.500 4.500 19 4.500 Z',
  reach: 27,
} as const;
/** The finish: how long the arms stay up, and how slowly they come down to a quiet stand. */
export const CHEER = { holdMs: 1700, calmMs: 1700 } as const;
/** Lying movements get a paper mat; the wall is the rig's own prop. */
export const SCENERY = {
  matTop: 225, matDeep: 5, matSpare: 8,
  wallTop: -4, wallTall: 232, wallDepth: 11,
} as const;
