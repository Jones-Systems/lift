// Voice coaching token module: one deep evergreen page with a soft change of light in it, warm light words, a brass
// coach, and the pale sheet the coach talks on. Views never write a visual literal; every value comes from here.
import { flow, L, light, t, type GradientStops } from '../tokens';

export { flow, L, light, t };

const deep = '#1a3830';
const deepLow = '#142d26';
const lift = '#34594c';
const chalk = '#f6f4ed';
const mist = '#c9d6cd';
const brass = '#ecc78f';
const paper = '#f6f7f2';
const pine = '#17332b';

/** Lettering: Schibsted Grotesk throughout, so numbers and words belong together and a zero is a plain zero. */
export const lettering = {
  name: 'form',
  display: { fontFamily: 'SchibstedGrotesk_600SemiBold' },
  displayBold: { fontFamily: 'SchibstedGrotesk_700Bold' },
  text: { fontFamily: 'SchibstedGrotesk_400Regular' },
  strong: { fontFamily: 'SchibstedGrotesk_600SemiBold' },
  bold: { fontFamily: 'SchibstedGrotesk_700Bold' },
} as const;

/** The two grounds words can stand on, and the colours that read on each. Contrast is at least 4.5 to 1 throughout. */
export const grounds = {
  deep: {
    ink: chalk, soft: mist, accent: brass, action: chalk, line: '#f6f4ed29', raised: '#f6f4ed14', raisedStrong: '#f6f4ed24', pressed: '#f6f4ed33', good: '#a9d8bd',
  },
  paper: {
    ink: pine, soft: '#4a5f56', accent: '#7a5012', action: '#1c5a48', line: '#17332b24', raised: '#e5ebe3', raisedStrong: '#d9e2d9', pressed: '#cfdad0', good: '#1c5a48',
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
  option: { minHeight: 64, minHeightPlain: 52, radius: 20, paddingX: t.space.s14, paddingY: t.space.s8, gap: t.space.s8, shown: 4, shownShort: 2, brief: 12, border: 1.5, fill: '#dceae0', fillPressed: '#c6dccd', edge: '#4d8a72' },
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
  fade: { edge: 28, stops: [[0, deepLow, 0], [1, deepLow, 1]] as GradientStops },

  /** The edge of light round whatever the coach is looking at. */
  target: { radius: 24, reach: 5, line: 2, dim: 0.35, sweepWidth: 120, sweep: [[0, brass, 0], [0.5, brass, 0.42], [1, brass, 0]] as GradientStops },

  /** The page's own light: where it falls, and the warm light that rises behind the coach. */
  backdrop: {
    base: deep,
    top: { cx: '50%', cy: '18%', rx: '95%', ry: '46%', stops: [[0, lift, 1], [0.55, lift, 0.5], [1, lift, 0]] as GradientStops },
    low: { cx: '50%', cy: '100%', rx: '90%', ry: '34%', stops: [[0, deepLow, 1], [1, deepLow, 0]] as GradientStops },
    warm: { cx: '62%', cy: '68%', rx: '95%', ry: '42%', stops: [[0, brass, 0.34], [0.6, brass, 0.1], [1, brass, 0]] as GradientStops },
    /** How strong the warm light is while the coach is in each state. */
    glow: { rest: 0, ready: 0.35, listening: 0.8, thinking: 0.45, doing: 1, done: 0.6, answer: 0.35, undone: 0.35, offline: 0 },
    glowWord: 0.2,
  },

  color: { page: deep, pageLow: deepLow, lift, paper, brass, brassPressed: '#dfb678', brassInk: '#2b2413', chalk, chalkPressed: '#e4e6dc', pine, action: '#1c5a48', actionPressed: '#154638', onAction: '#ffffff', field: '#ffffff', fieldLine: '#6b7f75', live: '#1c5a48', liveHalo: '#1c5a4833', clear: '#00000000' },
  shadow: {
    sheet: '0 -10px 40px 0 #0a1a1559', coach: '0 6px 18px 0 #0a1a154d', main: '0 6px 18px 0 #0a1a1540',
  },

  /** Conversation pace in milliseconds: how long a sample state lasts, not how long anything animates. */
  pace: { back: 5000, look: [60, 420],
    /** The self-playing screen waits this long before it taps the coach. */
    curtain: 1500,
    /** Long enough to read the suggestions and tap one before the sample voice speaks. */
    firstWord: 2300, heldWord: 650,
    word: 190, settle: 900, think: 1600,
    /** From one change to the next. A change lands `land` after the light reaches it. */
    step: 1350, land: 520, finish: 700,
  },
  motion: {
    out: 110, inAfter: 70, inFrom: 0, swap: 130, travel: 16, arrive: 22, wave: 1500, breathe: 3600, sweep: 900, look: 900, halo: 1400, stagger: 55, staggerMost: 6,
    /** Everything settles softly: at most one small overshoot, then still. */
    soft: { stiffness: 210, damping: 26, mass: 1 },
    settle: { stiffness: 260, damping: 24, mass: 1 },
    sheet: { stiffness: 230, damping: 30, mass: 1 },
  },
} as const;

/** The two placements drawn side by side as small working pictures of the app. */
export const places = {
  phone: { width: 390, height: 700, radius: 30, scale: 0.42, scaleCompact: 0.35, border: 1, edge: '#f6f4ed4d' },
  gap: t.space.s12, iconTop: t.space.s2,
} as const;
