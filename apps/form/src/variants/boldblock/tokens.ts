// Bold Block: every colour, size, shape and movement value this design uses. Screens take values from here only.
// The idea: a workout is something you build out of big, bright toy blocks. Boldness comes from scale, colour and
// weight in the movement. Nothing has an outline, a ruled line or a tight corner.
const ink = '#151515';
const cream = '#F6F1DF';
const cobalt = '#2146E8';
const tomato = '#FF6242';
const sun = '#FFC933';
const leaf = '#2FC48D';
const pink = '#FFB4D2';

export const C = {
  ink, cream, cobalt, tomato, sun, leaf, pink, white: '#FFFFFF', clear: '#00000000',
  /** Page, a slightly deeper cream for resting shapes, and quieter text (7:1 on cream). */
  page: cream, dune: '#E9E2CB', duneDeep: '#D9D0B4', quiet: '#4B4B43',
  /** Quieter text on cobalt and on ink (both above 4.5:1). */
  onCobaltQuiet: '#DCE3FF', onInkQuiet: '#D2CDBB', cobaltDeep: '#1733B4', inkSoft: '#2C2C29', scrim: '#15151599', danger: '#A3231A',
} as const;

/** The five blocks. An exercise takes the block at its place in the workout, so colour and shape always mean the same thing. */
export type ShapeName = 'arch' | 'disc' | 'twin' | 'quarter' | 'clover' | 'hill' | 'slab';
export type BlockStyle = { shape: ShapeName; fill: string; on: string; quiet: string; deep: string; name: string };
export const BLOCKS: readonly BlockStyle[] = [
  { shape: 'arch', fill: cobalt, on: '#FFFFFF', quiet: '#DCE3FF', deep: '#1733B4', name: 'blue arch' },
  { shape: 'disc', fill: tomato, on: ink, quiet: '#3A1A12', deep: '#E0472A', name: 'red circle' },
  { shape: 'twin', fill: sun, on: ink, quiet: '#4A3A0A', deep: '#EDB20F', name: 'yellow twin hill' },
  { shape: 'quarter', fill: leaf, on: ink, quiet: '#0D3B2A', deep: '#1FA877', name: 'green quarter' },
  { shape: 'clover', fill: pink, on: ink, quiet: '#4F2537', deep: '#F58FB8', name: 'pink clover' },
];
export const blockFor = (index: number): BlockStyle => BLOCKS[index % BLOCKS.length];

/** Shapes in a 100 by 100 box with a flat or round foot at the bottom, so they can stand on each other. */
export const SHAPES: Record<ShapeName, string> = {
  arch: 'M0 92 V50 A50 50 0 0 1 100 50 V92 A8 8 0 0 1 92 100 H74 A8 8 0 0 1 66 92 V54 A16 16 0 0 0 34 54 V92 A8 8 0 0 1 26 100 H8 A8 8 0 0 1 0 92 Z',
  disc: 'M50 0 A50 50 0 0 1 50 100 A50 50 0 0 1 50 0 Z',
  twin: 'M0 90 V26 A25 26 0 0 1 50 26 A25 26 0 0 1 100 26 V90 A10 10 0 0 1 90 100 H10 A10 10 0 0 1 0 90 Z',
  quarter: 'M0 90 V12 A12 12 0 0 1 13 0 C62 3 97 38 100 87 A12 12 0 0 1 88 100 H10 A10 10 0 0 1 0 90 Z',
  clover: 'M50 8.6 A29.3 29.3 0 0 1 91.4 50 A29.3 29.3 0 0 1 50 91.4 A29.3 29.3 0 0 1 8.6 50 A29.3 29.3 0 0 1 50 8.6 Z',
  hill: 'M0 92 C0 38 22 6 50 6 C78 6 100 38 100 92 A8 8 0 0 1 92 100 H8 A8 8 0 0 1 0 92 Z',
  slab: 'M22 30 H78 A22 22 0 0 1 78 74 H22 A22 22 0 0 1 22 30 Z',
};

const black = 'SchibstedGrotesk_900Black';
const heavy = 'SchibstedGrotesk_800ExtraBold';
const bold = 'SchibstedGrotesk_700Bold';
const medium = 'SchibstedGrotesk_500Medium';
/** `cap` is the largest this style may grow with a bigger text setting; reading text has no cap. */
export type TypeSpec = { family: string; size: number; line: number; tracking: number; cap?: number };
export const TYPE = {
  /** One enormous number or word per screen, at most. */
  colossal: { family: black, size: 104, line: 96, tracking: -5, cap: 1.15 },
  giant: { family: black, size: 60, line: 56, tracking: -2.4, cap: 1.2 },
  title: { family: black, size: 40, line: 40, tracking: -1.3, cap: 1.35 },
  heading: { family: black, size: 26, line: 29, tracking: -0.6, cap: 1.5 },
  lead: { family: heavy, size: 20, line: 25, tracking: -0.25, cap: 1.7 },
  strong: { family: bold, size: 17, line: 23, tracking: 0 },
  body: { family: medium, size: 17, line: 24, tracking: 0 },
  small: { family: medium, size: 15, line: 20, tracking: 0 },
  smallStrong: { family: bold, size: 15, line: 20, tracking: 0 },
  tab: { family: bold, size: 12, line: 15, tracking: 0, cap: 1.25 },
} as const satisfies Record<string, TypeSpec>;
export type TypeName = keyof typeof TYPE;

export const S = { x2: 2, x4: 4, x6: 6, x8: 8, x10: 10, x12: 12, x16: 16, x20: 20, x24: 24, x32: 32, x40: 40, x56: 56, gutter: 20 } as const;
export const R = { chip: 24, tile: 30, sheet: 40, full: 999 } as const;
export const SIZE = {
  target: 48, button: 64, buttonSmall: 52, play: 44, icon: 24, iconSmall: 20, tabBar: 70, tabBlobWidth: 56, tabBlobHeight: 38,
  note: 52, offOpacity: 0.4,
} as const;

/**
 * How things move here: blocks have weight. They fall fast, flatten when they land, spring back past themselves and
 * settle. Presses squash. Colour floods. Times are in milliseconds.
 */
export const M = {
  press: 90, drop: 620, dropStep: 70, pop: 420, flood: 520, slide: 460, count: 700, calm: 160,
  squash: { sx: 1.04, sy: 0.92 },
  hopSpring: { stiffness: 420, damping: 22, mass: 1 },
  heavySpring: { stiffness: 240, damping: 17, mass: 1.1 },
  overshoot: [0.3, 1.6, 0.5, 1], fall: [0.5, 0, 0.9, 0.55], out: [0.2, 0.8, 0.2, 1],
} as const;
