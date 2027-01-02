// Exact sizes of Quiet pages. One thin line with one heavier piece on it is the whole look, so most of this is lines and large type.
// Colors come from `useLook().c` and the shared Daylight tokens.
import { rich } from '../shared/tokens';

const { chart, wash } = rich;

/** One soft color at the top of each part of the app, clearing to white further down. Green is for training, warm for resting and being done, aqua for looking back. */
export const paper = { today: wash.leaf, plan: wash.leaf, progress: wash.aqua, people: wash.sand, more: wash.sand, workout: wash.leaf, rest: wash.sun, finish: wash.glow } as const;
/** How far down that color stays full, and where the page is white. */
export const clears = { from: '38%', to: '80%' } as const;
/** The thin line in rows, and the one that something heavier sits on. Green at two strengths, so they belong to any paper. */
export const hair = `${chart.bar}59`, rail = `${chart.bar}a6`;
/** A soft wash of a color behind a word that acts. It sits on any paper. */
export const tintOf = (hex: string) => `${hex}1f`;
/** The paper shows through. */
export const clear = 'transparent';
export const SAFE = { top: 62, bottom: 34 } as const;
export const gutter = 24, gutterNarrow = 20;
/** Large serif type of this version's own, beside the roles every version shares. */
export const type = {
  huge: { fontSize: 78, lineHeight: 80, letterSpacing: -2.4 }, clock: { fontSize: 112, lineHeight: 112, letterSpacing: -4 }, clockShort: { fontSize: 76, lineHeight: 78, letterSpacing: -2.4 },
  count: { fontSize: 60, lineHeight: 62, letterSpacing: -1.8 }, countShort: { fontSize: 44, lineHeight: 46, letterSpacing: -1.2 },
  title: { fontSize: 42, lineHeight: 46, letterSpacing: -0.9 }, titleShort: { fontSize: 32, lineHeight: 36, letterSpacing: -0.6 },
  lead: { fontSize: 34, lineHeight: 38, letterSpacing: -0.6 }, leadShort: { fontSize: 28, lineHeight: 32, letterSpacing: -0.4 },
  cue: { fontSize: 23, lineHeight: 29, letterSpacing: -0.2 }, cueShort: { fontSize: 19, lineHeight: 24, letterSpacing: -0.1 }, name: { fontSize: 21, lineHeight: 26, letterSpacing: -0.15 }, day: { fontSize: 22, lineHeight: 26, letterSpacing: -0.2 }, step: { fontSize: 20, lineHeight: 24, letterSpacing: -0.1 },
} as const;
export type TypeId = keyof typeof type;
export const line = { thin: 1, heavy: 4, heavyRound: 2, mid: 2 } as const;
export const k = {
  /** The line of words at the foot of every page. */ foot: 56, /** The Workout button on that line. */ work: 38, /** A word that acts. */ word: 36, head: 44, tap: 48, small: 44, dayRow: 70,
  /** How much of a page's width the next name shows, so it is clear that it slides. */ slide: 36, flick: 0.35, slack: 8,
  /** Everything on Today but the person: the days, the movement being shown, Start and the menu. One more row of the list shows too. */ aroundBig: 508, aroundLarge: 500, aroundSmall: 446, figureLeast: 96, figureMost: 640, overLine: 36, /** A month's pins: the tallest is a long workout. */ pin: 46, pinShort: 32,
  corner: 136, cornerShort: 92, restFigure: 260, personLeast: 52, /** How much wider than the height of their picture a person is, with some room: lying or leaning, and standing. */ long: 2.15, upright: 1.3, close: 1, moves: 460, settle: 260, peek: 0.5,
  /** First launch: everything but the person, and how long an answer shows before the page moves on. */ hello: { tall: 462, short: 312, roomy: 500 }, answered: 260,
  pic: 52, picMid: 64, picBig: 88, picOpen: 200, face: 46, tick: 18, ring: 7, mark: 9, dot: 10, goal: 74, spark: { width: 72, height: 26 },
  /** The scale to pull: how far apart its marks are, and how high they stand. */ notch: 10, scale: { box: 84, top: 14, high: 30, low: 46, foot: 72 },
  half: '50%', needle: 3, needleOn: 4, head1: 11, headOn: 17, chart: 216, chartShort: 130, stair: 132, stairShort: 104, hit: 30, stroke: 2.5, strokeThin: 1.5,
  dateWide: 56, dateNarrow: 46, setName: 52, factName: 96, notice: 52, sheet: 24, grab: { width: 36, height: 4, borderRadius: 2 }, wave: 44, seg: 5, segOn: 7, minus: 52, minusShort: 44, start: 56, startShort: 52,
} as const;
/** The letters that show each text size, in Settings. */
export const letters = { standard: { fontSize: 26, lineHeight: 60 }, medium: { fontSize: 33, lineHeight: 60 }, large: { fontSize: 43, lineHeight: 60 }, largest: { fontSize: 58, lineHeight: 60 } } as const;
export const fade = { dim: 0.55, enter: 0.3, off: 0.32, press: 0.6 } as const;
/** One full button on a page; everything else that acts is an underlined word. */
export const shape = { word: { borderRadius: 18 }, work: { borderRadius: 19 }, bar: { borderRadius: 28 }, notice: { borderRadius: 8 }, day: { borderRadius: 6 }, face: { borderRadius: 23 }, badge: { width: 18, height: 18, borderRadius: 9 } } as const;
