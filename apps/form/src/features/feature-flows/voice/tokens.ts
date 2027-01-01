// Voice coaching token module: the app's own paper, ink and one green. Quiet blue-grey areas carry what is raised, solid
// green marks what is chosen or next, and a pale green belongs to the coach. Views never write a visual literal; every
// value comes from here.
import { flow, L, light, t, type GradientStops } from '../tokens';

export { flow, L, light, t };

const paper = '#fcfbf7';
const white = '#ffffff';
const ink = '#193d38';
const soft = '#4c6660';
const green = '#0b6957';
const greenDeep = '#08594a';
/** The coach's own pale green. */
const mint = '#d7e9e1';
const quiet = '#e4ecee';

/** Lettering: the app's own two faces. Bricolage Grotesque for titles and large numbers, Atkinson for everything read. */
export const lettering = {
  name: 'form',
  display: { fontFamily: 'Bricolage700' },
  text: { fontFamily: 'AtkinsonNext400' },
  strong: { fontFamily: 'AtkinsonNext600' },
  bold: { fontFamily: 'AtkinsonNext700' },
} as const;

/** The two grounds words can stand on, and the colours that read on each. Contrast is at least 4.5 to 1 throughout. */
export const grounds = {
  /** The page, everything raised on it, and the coach's sheet. What is raised is a clear blue-grey tint, so a button on a raised area still shows. */
  page: {
    ink, soft, accent: green, action: green, line: '#193d3824', raised: '#70abcf1a', raisedStrong: '#70abcf2e', pressed: '#70abcf4d', good: green,
  },
  /** Solid green: whatever is chosen. */
  chosen: {
    ink: white, soft: '#dcece6', accent: white, action: white, line: '#ffffff3d', raised: '#ffffff1f', raisedStrong: '#ffffff33', pressed: '#ffffff3d', good: white,
  },
} as const;

export const voice = {
  /** Widest the phone column grows in a desktop browser. */
  columnMax: flow.columnMaxWidth,

  frame: { gutter: t.space.s20, gutterCompact: t.space.s16, top: t.space.s12, gap: t.space.s16, tight: t.space.s8, hair: t.space.s4 },

  /** The row above the tabs. The page's main action fills it and the coach always holds its right-hand end. */
  seat: { height: 80, gap: t.space.s12, button: 56, radius: 28 },
  bar: { height: 60, icon: 24, pillW: 60, pillH: 32, pillRadius: 16, labelGap: t.space.s2 },
  /** The other place for the coach: the middle of the tab bar, standing a little above it. */
  centre: { rise: 0, slot: 132, slotCompact: 116, lift: 10 },

  coach: {
    width: 128, widthCompact: 112, height: 56, radius: 28, gap: t.space.s8, paddingX: t.space.s8, icon: 24,
    /** The voice: five fine bars. Their heights in each mood, how far each sways, and how far a heard word lifts it. */
    bars: {
      width: 3, gap: 3, high: 28, least: 3,
      word: [5, 10, 14, 9, 6],
      shape: { ready: [7, 14, 21, 14, 7], listening: [8, 13, 18, 13, 8], thinking: [6, 6, 6, 6, 6], working: [8, 12, 16, 20, 24], caring: [6, 9, 12, 9, 6], asleep: [3, 3, 3, 3, 3] },
      sway: { ready: 0, listening: 4, thinking: 5, working: 2, caring: 0, asleep: 0 },
    },
    halo: 10, haloStill: 0.35, press: 0.96,
  },

  sheet: { radius: 30, paddingX: t.space.s20, paddingXCompact: t.space.s16, paddingTop: t.space.s4, gap: t.space.s8, bottom: t.space.s4, headHeight: 44 },
  field: { height: 56, radius: 28, lines: 3, paddingY: t.space.s12, paddingX: t.space.s20, paddingXCompact: t.space.s16, border: t.stroke.control },
  option: { minHeight: 64, minHeightPlain: 52, radius: 20, paddingX: t.space.s14, paddingY: t.space.s8, gap: t.space.s8, shown: 4, shownShort: 2, brief: 12, border: 1.5, fill: '#eaf3ef', fillPressed: '#d3e5dd', edge: '#5f9485' },
  action: { height: 56, radius: 28, paddingX: t.space.s16, gap: t.space.s8 },
  round: { size: 48, radius: 24 },
  /** The "You said" line is a full-size target drawn as a single line of text. */
  quote: { height: 44, pull: -t.space.s8 },
  /** What the coach changed, beside the change itself. */
  change: { minHeight: 52, wordsLeast: 120, radius: 26, paddingLeft: t.space.s16, paddingRight: t.space.s4, button: 44, buttonX: t.space.s16 },
  card: { radius: 26, padding: t.space.s16, gap: t.space.s12 },
  mark: { high: 6, gap: t.space.s8 },
  none: t.space.s0,
  /** Only heard, never seen. */
  status: { size: 1 },
  wordGap: 6,
  /** Something that cannot be used right now. */
  off: 0.4,
  /** Screens shorter than this get the smaller conversation type and fewer suggestions. */
  shortScreen: 700,
  textCap: t.accessibility.displayMaxMultiplier,
  /** A soft edge where the page slides under the bottom row. */
  fade: { edge: 28, stops: [[0, paper, 0], [1, paper, 1]] as GradientStops },

  /** The edge of light round whatever the coach is looking at. */
  target: { radius: 24, reach: 5, line: 2, dim: 0.35, sweepWidth: 120, sweep: [[0, green, 0], [0.5, green, 0.16], [1, green, 0]] as GradientStops },

  /** The page is plain paper. While the coach is open its pale green rises a little behind the sheet. */
  backdrop: {
    near: { cx: '62%', cy: '68%', rx: '95%', ry: '42%', stops: [[0, mint, 0.9], [0.6, mint, 0.35], [1, mint, 0]] as GradientStops },
    /** How strong that is while the coach is in each state. */
    glow: { rest: 0, ready: 0.35, listening: 0.8, thinking: 0.45, doing: 1, done: 0.6, answer: 0.35, undone: 0.35, offline: 0 },
    glowWord: 0.2,
  },

  color: {
    page: paper, sheet: white, ink, clear: '#00000000',
    /** The one main colour: the main action, what is chosen, and the coach while it is open. */
    action: green, actionPressed: greenDeep, onAction: white, liveHalo: '#0b695733',
    /** The coach at rest and every way back: pale, so the main action beside it stays the strongest thing. */
    coach: mint, coachPressed: '#c2dbd0', onCoach: greenDeep,
    /** The note that says what the coach changed, and its way back. */
    note: quiet, noteButton: white, noteButtonPressed: '#f1f6f5',
    /** Finished things in a picture or chart, beside the green of the one in hand. */
    past: '#5f9485',
    field: white, fieldLine: '#64807a',
  },
  shadow: {
    sheet: '0 0 0 1px #193d3814, 0 -12px 40px 0 #193d3829', coach: '0 2px 8px 0 #193d381f', main: '0 4px 14px 0 #0b695733', card: '0 0 0 1px #193d380d, 0 6px 20px 0 #193d3817',
  },

  /** Conversation pace in milliseconds: how long a sample state lasts, not how long anything animates. */
  pace: { back: 5000, look: [60, 420], settled: [500, 700, 1000],
    /** The self-playing screen waits this long before it taps the coach. */
    curtain: 1500,
    /** Long enough to read the suggestions and tap one before the sample voice speaks. */
    firstWord: 2300, heldWord: 650,
    word: 190, settle: 900, think: 1600,
    /** From one change to the next. A change lands `land` after the light reaches it. */
    step: 1350, land: 520, finish: 700,
  },
  motion: {
    arrive: 22, wave: 1500, breathe: 3600, sweep: 900, look: 900, halo: 1400, stagger: 55, staggerMost: 6,
    /** Everything settles softly: at most one small overshoot, then still. */
    soft: { stiffness: 210, damping: 26, mass: 1 },
    settle: { stiffness: 260, damping: 24, mass: 1 },
    sheet: { stiffness: 230, damping: 30, mass: 1 },
  },
} as const;

/** The two placements drawn side by side as small working pictures of the app. */
export const places = {
  phone: { width: 390, height: 700, radius: 30, scale: 0.42, scaleCompact: 0.35, border: 1, edge: '#193d3833' },
  gap: t.space.s12, iconTop: t.space.s2,
} as const;
