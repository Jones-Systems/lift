// Shapes and colours of the Bold Block figure, in the shared rig's own units.
import { C } from './tokens';

export type FigurePaint = Record<'skin' | 'skinFar' | 'shirt' | 'shirtFar' | 'trousers' | 'trousersFar' | 'shoe' | 'shoeFar' | 'hair' | 'weight' | 'weightBar' | 'floor', string>;
const base = { skin: '#B86B3F', skinFar: '#9A5630', hair: '#151515', weight: '#151515', weightBar: '#6B6B66' } as const;

const THIGH = 'M-13 0 C-14 -14 14 -14 13 0 L10.5 48 A10.5 10.5 0 0 1 -10.5 48 Z';
const SHIN = 'M-10.5 48 A10.5 10.5 0 0 1 10.5 48 L8.5 88 A8.5 8.5 0 0 1 -8.5 88 Z';
const FOOT = 'M-10 88 A10 10 0 0 1 8 82 C16 83 29 87 29.5 95 A3.5 3.5 0 0 1 26 98.5 H-7 A4 4 0 0 1 -11 95 Z';
const UPPER = 'M-10 -52 A10 10 0 0 1 10 -52 L8.5 -18 A8.5 8.5 0 0 1 -8.5 -18 Z';
const FORE = 'M-7.5 -18 A7.5 7.5 0 0 1 7.5 -18 L6 12 A6 6 0 0 1 -6 12 Z';
const HAND = 'M-8 17 A8 8 0 0 1 8 17 A8 8 0 0 1 -8 17 Z';

export const FIGURE = {
  pad: 16, fat: 14, ground: 226, floorWidth: 210, floorHeight: 22, floorLift: 9, wallHeight: 178, wallWidth: 20,
  standingBox: { x: 22, y: 6, width: 190, height: 246 },
  parts: {
    pelvis: 'M-15 -6 C-15 -14 15 -14 15 -6 L13 6 C11 15 -11 15 -13 6 Z',
    torso: 'M-15 -4 L-17 -46 C-17 -64 17 -64 17 -46 L15 -4 C14 4 -14 4 -15 -4 Z',
    head: 'M0 -93 A17 17 0 0 1 17 -76 A17 17 0 0 1 0 -59 A17 17 0 0 1 -17 -76 A17 17 0 0 1 0 -93 Z',
    upperArmNear: UPPER, forearmNear: FORE, handNear: HAND, upperArmFar: UPPER, forearmFar: FORE, handFar: HAND,
    thighNear: THIGH, shinNear: SHIN, footNear: FOOT, thighFar: THIGH, shinFar: SHIN, footFar: FOOT,
  } as Record<string, string>,
  /** A round cap of hair at the back of the head, and one dot for an eye so it is clear which way the figure faces. */
  hair: 'M5 -92 C-8 -98 -22 -88 -18.5 -72 C-17.5 -65 -12 -61 -8 -61 C-12 -72 -6 -80 5 -82 C10 -83 10 -90 5 -92 Z',
  eye: [9, -76], eyeSize: 1.9,
  grip: 6, weightBox: 60, weight: { bar: 26, barThick: 6, plate: 13, plateTall: 26, round: 5 },
  onCream: { ...base, shirt: C.tomato, shirtFar: '#E0472A', trousers: C.cobalt, trousersFar: C.cobaltDeep, shoe: C.ink, shoeFar: C.inkSoft, floor: C.sun },
  onCobalt: { ...base, shirt: C.sun, shirtFar: '#EDB20F', trousers: C.cream, trousersFar: '#DAD2B8', shoe: C.tomato, shoeFar: '#E0472A', floor: '#1733B4' },
  onBright: { ...base, shirt: C.cream, shirtFar: '#E2DAC0', trousers: C.cobalt, trousersFar: C.cobaltDeep, shoe: C.ink, shoeFar: C.inkSoft, floor: '#15151522' },
} as const;
/** The figure's clothes for a given background colour, so it always stands out. */
export const paintOn = (fill: string): FigurePaint => (fill === C.cobalt || fill === C.ink ? FIGURE.onCobalt : fill === C.cream ? FIGURE.onCream : FIGURE.onBright);
