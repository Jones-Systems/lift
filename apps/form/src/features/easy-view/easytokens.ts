// Big view: the one place its colour, type and size come from. Every text pair is 7:1 or better, and every shape that
// carries meaning is 3:1 or better against what it sits on (tests/renderer/easy-view.test.tsx measures them).
//
// The colours are the family Open Mat, Harbor, Dawn and Grove already share: warm paper, deep green, sunrise gold, sea and
// clay. Greens, gold, sea and paper are taken as they are. Three are darkened because the originals fall short here: ink
// (7:1 was met, but older eyes lose contrast first), coral (3:1 on gold and sea) and matDeep.
import { t } from '../shared/tokens';

export const ez = {
  ink: '#0b2723',
  paper: '#fffdf5',
  white: '#ffffff',
  leaf: '#075a47',
  leafPressed: '#054335',
  sun: '#ffd266',
  sunPale: '#ffeab9',
  mat: '#aee0df',
  matDeep: '#17606c',
  coral: '#b93a14',
  coralPale: '#ffcfb5',
  mint: '#c1e5cf',
  clear: 'transparent',
} as const;
export type EzColor = keyof typeof ez;

/** The bold figure: dark enough to stand off every field, with a pale cut edge between limbs. */
export const ezFigure = { skin: '#8a4b32', shirt: '#b93a14', trousers: '#123a4c', shoe: '#0b2723', weight: '#0b2723', edge: '#fffdf5' } as const;

/** Text on field, checked at 7:1. */
export const TEXT_PAIRS: readonly (readonly [text: EzColor, field: EzColor])[] = [
  ['ink', 'paper'], ['ink', 'white'], ['ink', 'sun'], ['ink', 'sunPale'], ['ink', 'mat'], ['ink', 'coralPale'], ['ink', 'mint'],
  ['white', 'leaf'], ['white', 'leafPressed'], ['leaf', 'paper'], ['leaf', 'white'],
];
/** Shapes that carry meaning, checked at 3:1 against their field. */
export const SHAPE_PAIRS: readonly (readonly [shape: EzColor, field: EzColor])[] = [
  ['leaf', 'paper'], ['leaf', 'sun'], ['leaf', 'mat'], ['leaf', 'mint'], ['leaf', 'coralPale'], ['ink', 'sun'], ['sun', 'leaf'], ['coral', 'paper'], ['coral', 'mat'],
  ['matDeep', 'mat'], ['matDeep', 'paper'], ['coral', 'coralPale'],
];

/**
 * Type in points. `floor` is the smallest a role is ever drawn in Big view; `base` is the same role in the standard view,
 * which the iPhone's text size multiplies; `cap` keeps the longest word on one line of a 320 pt phone.
 *
 * Lettering is Open Mat's: its display face for words and for numbers of 60 points and up, its reading face for sentences
 * and for smaller numbers. Blurred by a tenth of their height, the display face's 9 runs into 8, 6 and 5, which are
 * neighbouring rep counts; the reading face keeps them apart. At 60 points the same eyes see a third of that blur. Change a
 * face here and every screen follows; nothing measures a word, so lines just wrap.
 */
export type EzRole = 'giant' | 'number' | 'value' | 'title' | 'heading' | 'body' | 'button' | 'label';
export const ezType: Record<EzRole, { family: string; floor: number; base: number; cap: number; leading: number; track: number }> = {
  giant: { family: t.font.display, floor: 128, base: 56, cap: 128, leading: 1, track: -4 },
  number: { family: t.font.display, floor: 60, base: 40, cap: 72, leading: 1.05, track: -1.5 },
  value: { family: t.font.textBold, floor: 30, base: 24, cap: 50, leading: 1.14, track: -0.4 },
  title: { family: t.font.display, floor: 40, base: 34, cap: 56, leading: 1.08, track: -0.8 },
  heading: { family: t.font.display, floor: 30, base: 24, cap: 50, leading: 1.14, track: -0.4 },
  body: { family: t.font.textSemibold, floor: 23, base: 17, cap: 48, leading: 1.26, track: 0 },
  button: { family: t.font.textBold, floor: 27, base: 18, cap: 46, leading: 1.18, track: 0 },
  // Tab words stay put, as Apple asks: people enlarge what they came to read, not the tabs.
  label: { family: t.font.textBold, floor: 20, base: 11, cap: 22, leading: 1.2, track: 0 },
};
/** At or above this text scale a screen stacks, lets its middle scroll, and keeps its picture and main action in place. */
export const ROOMY_SCALE = 1.6;

export const ezSize = {
  gutter: 20, gap: 12, tight: 6, loose: 20, wide: 28,
  /** Smallest thing anyone has to hit, and the main action. */
  target: 60, action: 76, step: 84,
  capsule: 999, mat: 34, card: 26,
  icon: 30, iconLarge: 40, iconStroke: 3,
  outline: 3, heavy: 4,
  tabs: 76, tabBlob: 62, tabsMax: 440,
  edge: 26, fold: 78,
  figureMin: 140, figureMax: 380, figureLeast: 118, asking: 196, matLeast: 208, shortPhone: 780,
  stone: 34, stoneSmall: 22, bead: 15, beadGap: 5, trailStep: 2, pillPad: 16, cutLine: 5,
  chart: 250, chartMin: 170, column: 60, columnValue: 42, columnLabel: 30, stoneRound: 18, stoneGap: 5,
  ring: 268, ringStroke: 26, ringMin: 190,
  block: 58, dayMark: 46, stoneText: 34, sampleTitle: 40, sampleName: 30, confetti: 22, sampleFigure: 96, stoneWidth: '86%',
  /** The most a total may measure, so the longest of its kind stays on one line. */
  totals: { workouts: 128, weight: 84, minutes: 68 },
} as const;
export const ezOpacity = { off: 0, dim: 0.4, on: 1 } as const;
/** What the same words look like in the standard view, for the side-by-side question. */
const sample = ({ fontFamily, fontSize, lineHeight, letterSpacing }: { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing: number }) => ({ fontFamily, fontSize, lineHeight, letterSpacing });
export const standardSample = { title: sample(t.type.bodyStrong), meta: sample(t.type.meta), caption: sample(t.type.caption) };
