// Progress page token module: the weight chart, the minutes chart and the history list. Bars and lines are a pale
// green, the running period is the design's brass, and whatever is tapped turns to chalk.
import { grounds, lettering, t, voice } from '../tokens';
import type { GradientStops } from '../../tokens';

export { grounds, lettering, t, voice };

const { brass, chalk } = voice.color;
const leaf = '#a3c6b3';
const moss = '#8db8a2';

export const progress = {
  none: t.space.s0, hair: t.space.s2, tight: t.space.s4, small: t.space.s8, gap: t.space.s12, wide: t.space.s16, group: t.space.s24, section: t.space.s32,

  /** Words used as a control: the chosen one is bright, with a short line under it that slides across. `reach` makes the shortest word wide enough to tap. */
  words: { height: 48, gap: t.space.s24, gapCompact: 22, reach: 11, line: 3, lineDrop: 6, textMax: 1.3 },

  /** The total. It is the largest thing on the page. */
  total: { size: 68, line: 72, compactSize: 56, compactLine: 60, unitGap: t.space.s8, spacing: -1.5 },

  /** The coach's light runs round the total and the chart together, a little outside their words. */
  frame: { out: t.space.s8, paddingY: t.space.s4 },

  chart: {
    /** The plot takes the height that is left once the words and controls have theirs. */
    chrome: 676, plotMin: 116, plotMax: 220, plotLarge: 176, plotLargeShort: 136, short: 640,
    number: 26, numberLarge: 44, numberGap: 4, label: 28, labelLarge: 46,
    barShare: 0.64, barMax: 36, barRadius: 12, base: 1,
    line: 3, dot: 6, ring: 3, guide: 1.5, slide: 8, side: 8, tagWidth: 120, markWidth: 220,
    /** A line that ends exactly on the edge of the page still shows its whole end dot. */
    grid: 1, ticks: 4,
  },

  lift: { minHeight: 60, radius: 26, paddingX: t.space.s8, paddingY: t.space.s8, gap: t.space.s8 },

  minutes: {
    plot: 104, plotLarge: 112, number: 24, numberLarge: 42, label: 28, labelLarge: 46, stem: 14, radius: 7, gap: 3, least: 7, rest: 5,
    keyW: 14, keyH: 14, keyRadius: 7, seenShare: 0.62, most: 7, half: '46%',
  },

  history: {
    /** Weeks shown before "Show earlier weeks". */
    first: 3, group: t.space.s32, rowMin: 48, moves: t.space.s16,
    /** An open or just finished workout stands on a raised area that reaches outside the words, so they never move. */
    radius: 26, out: t.space.s12, paddingTop: t.space.s8, paddingBottom: t.space.s16,
    /** Under each workout, a slim bar as long as the weight it added up to. The heaviest one reaches this share across. */
    bar: 6, barTop: t.space.s8, barLeast: 0.03, barMost: 0.62,
    set: 48, setRadius: 24, setX: t.space.s14, setScaleMax: 1.7, value: { size: 22, line: 28 }, title: { size: 20, line: 26 },
  },

  opacity: { planned: 0.22, quiet: 0.45, pressed: 0.1 },
  color: {
    grid: '#f6f4ed1f', base: '#f6f4ed3d', guide: '#f6f4ed66', line: leaf, now: brass, chosen: chalk, long: moss, snack: chalk, page: voice.color.page, clear: voice.color.clear,
    pineSoft: grounds.paper.soft,
    bar: [[0, leaf, 1], [1, moss, 0.55]] as GradientStops,
    barNow: [[0, brass, 1], [1, brass, 0.8]] as GradientStops,
    barChosen: [[0, chalk, 1], [1, chalk, 0.78]] as GradientStops,
    area: [[0, leaf, 0.42], [1, leaf, 0]] as GradientStops,
  },

  motion: {
    /** The chart is there at once, part grown. Bars rise one after another and their numbers ride up on them. */
    from: 0.3, start: 60, stagger: 55, morphStagger: 30, rise: { stiffness: 120, damping: 19, mass: 1 }, line: 900,
    stemStagger: 45, snackAfter: 180, seenEvery: 160,
  },
} as const;
