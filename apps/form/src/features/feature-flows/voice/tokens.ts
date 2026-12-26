// Voice coaching token module: layout and motion values for the living coach button, its speech bubble and the
// everyday pages it sits on. Colours resolve to Open Mat roles, the paper figure's own tones or the luminous
// `light` layer; nothing here introduces a new hue. Views never write a visual literal.
import { flow, L, light, t, type GradientStops } from '../tokens';

export { flow, L, light, t };

/**
 * Lettering. Headlines and text come from the shared type roles that `T` and `Said` draw (Open Mat's Bricolage and
 * Atkinson by default). These are the only extra weights any page may ask for, so a change of typeface is made here
 * and in the roles, never screen by screen. The app writes its own name in lowercase.
 */
export const lettering = {
  name: 'form',
  strong: { fontFamily: t.font.textSemibold },
  bold: { fontFamily: t.font.textBold },
} as const;

export const voice = {
  /** Widest the phone column grows in a desktop browser. */
  columnMax: flow.columnMaxWidth,

  frame: {
    gutter: t.space.s20,
    gutterCompact: t.space.s16,
    top: t.space.s12,
    gap: t.space.s16,
    tight: t.space.s8,
    hair: t.space.s4,
  },

  /** The row above the tab bar. The page's main action fills it and the coach always holds its right-hand end. */
  seat: { height: 80, gap: t.space.s12, button: 56, right: t.space.s16 },
  bar: { height: 60, icon: 24, pillW: 56, pillH: 30, pillRadius: t.radius.tabPill, labelGap: t.space.s2 },
  /** Alternative placement: the coach stands in the middle of the tab bar and rises above it. */
  centre: { rise: 22, slot: 84, slotCompact: 72, bottom: 8 },

  coach: {
    size: 66,
    /** Touch target around the drawn shape. */
    target: 72,
    /** The caption overlaps the coach's chin; the whole control sits this much higher so it clears the row below. */
    raise: 4,
    label: { bottom: -5, paddingX: t.space.s8, paddingY: 1, reach: 24, cap: 1.3 },
    ringStill: 0.24, badge: 24, orbitOut: 8, orbitSeed: 11,
    ring: 66,
    ringScale: 1.75,
    hop: 8, lean: 5, check: 32,
    /** The voice: bar heights in each mood, and how far a word, a tossed change and a passing ripple stretch them. `low` keeps it above the caption. */
    bars: {
      width: 5, unit: 1, gap: 4, low: 8, most: 38, roll: 7, ripple: 7, toss: 8,
      word: [9, 14, 7, 15, 10],
      shapes: {
        ready: [9, 17, 25, 17, 9], listening: [12, 20, 28, 20, 12], thinking: [5, 5, 5, 5, 5], working: [9, 15, 22, 29, 21], caring: [7, 11, 15, 11, 7], asleep: [5, 5, 5, 5, 5],
      },
    },
  },

  bubble: {
    radius: 28, paddingX: t.space.s20, paddingTop: t.space.s16, paddingBottom: t.space.s16, gap: t.space.s8,
    gapToSeat: t.space.s16, wordGap: 6, maxShare: 0.46,
  },
  field: { height: 56, radius: 28, lines: 3, paddingY: t.space.s12, paddingX: t.space.s20, border: t.stroke.control },
  chip: { height: 48, paddingX: t.space.s16, radius: 24, gap: t.space.s8 },
  /** Speech bubble tail, in points, and its drop below the bubble. */
  tail: { width: 30, height: 20, right: 28 },
  close: { size: 44, inset: 6, top: 3, lift: -5 },
  /** The "You said" line is a full-size target drawn as a single line of text. */
  quote: { height: 44, pull: -t.space.s8 },
  note: { minHeight: 48, radius: 24, paddingLeft: t.space.s16, paddingRight: t.space.s4 },
  dots: { size: 12, gap: t.space.s8 },
  /** Screens shorter than this get the smaller conversation type. */
  shortScreen: 660,
  textCap: t.accessibility.displayMaxMultiplier,
  /** How far the page fades to paper behind the open coach, above the bubble. */
  fade: {
    rise: 56,
    /** A short soft edge where the page slides under the bottom row. */
    edge: 20,
    edgeStops: [[0, light.color.paper, 0], [1, light.color.paper, 1]] as GradientStops,
    stops: [[0, light.color.paper, 0], [0.28, light.color.paper, 0.86], [1, light.color.paper, 1]] as GradientStops,
  },

  /** A ring, never a fill, so whatever is being looked at stays readable: its reach outside the target, and its line. */
  target: { radius: 22, halo: 7, ring: 4 },

  seed: { size: 18, trail: [1, 0.72, 0.48], lag: 0.07, lift: 84, ring: 64 },

  color: {
    page: light.color.paper,
    surface: light.color.surface,
    /** The coach at rest, thinking and doing: the paper figure's own shirt yellow. */
    coach: t.color.art.shirt,
    coachSoft: light.color.glowWarm,
    coachInk: t.color.ink,
    /** Only while the microphone is live. */
    live: t.color.action,
    liveSoft: light.color.actionLight,
    liveInk: t.color.onAction,
    seed: t.color.art.shirt,
    seedAlt: t.color.art.skin,
    /** The coach's own speech: warm cream. */
    cream: light.color.glowSun,
    halo: light.color.glowWarm,
    aqua: t.color.atmosphere,
    aquaDeep: light.color.glowAqua,
    line: t.color.line,
  },
  shadow: {
    coach: light.glow.warm,
    live: light.glow.action,
    bubble: light.elevation.e3,
    card: light.elevation.e1,
    raised: light.elevation.e2,
    bar: light.elevation.sheet,
  },

  /** Conversation pace in milliseconds: how long a sample state lasts, not how long anything animates. */
  pace: {
    /** The self-playing screen waits this long before it taps the coach. */
    curtain: 1500,
    /** Long enough to read the suggestions and tap one before the sample voice speaks. */
    firstWord: 2300, heldWord: 650,
    word: 190, settle: 900, think: 1600,
    /** From one tossed seed to the next. A step's change lands `land` after its toss. */
    step: 1250, land: 460, finish: 650,
  },
  motion: {
    flight: 460, turnOut: 150, turnIn: 85, swap: 180, rippleEvery: 5200, ripple: 1100, roll: 1300, barStep: 22, orbit: 9000, orbitFast: 2600, ring: 760, sway: 620,
    /** Spring for a card turning over, and for small things arriving: one light overshoot, then still. */
    turn: { stiffness: 230, damping: 20, mass: 1 },
    hop: { stiffness: 300, damping: 21, mass: 1 },
    soft: { stiffness: 210, damping: 22, mass: 1 },
    turnDeg: 88,
    /** Paper taller than this overshoots less, so a large card never swells past its neighbours. */
    turnReach: 70,
    perspective: 700,
  },
} as const;

/** The two placements drawn side by side as small working pictures of the app. */
export const places = {
  phone: { width: 390, height: 700, radius: 44, scale: 0.42, scaleCompact: 0.35, border: 6 },
  gap: t.space.s12,
  card: { radius: 32, padding: t.space.s16, gap: t.space.s8 },
} as const;
