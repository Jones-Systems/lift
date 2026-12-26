// Workout page token module: sizes, paper shapes and pace for the ready list, the running workout, the rest and
// the finish. Colours resolve to Open Mat roles, the paper figure's tones or the `light` layer; no new hue here.
import { light, t } from '../tokens';

export const workout = {
  color: {
    path: t.color.line, stepNext: t.color.controlBorder,
    markDone: t.color.action, markNow: t.color.art.shirt, markNext: light.color.surface, markEdge: t.color.line, markSeen: t.color.ink,
    stepDone: t.color.action, stepNow: t.color.art.shirt, stepNowEdge: t.color.ink,
    blob: light.color.glowAqua, blobCalm: t.color.selection, sun: light.color.glowWarm, sunSoft: light.color.glowSun,
    ring: t.color.action, ringTrack: light.color.surface,
    cardDone: t.color.successSurface, cardNow: light.color.surface, cardNext: light.color.surfaceTint, cardChanged: light.color.glowWarm,
    stamp: t.color.success, onStamp: t.color.onAction, badge: light.color.surface, onBadge: t.color.ink,
    now: t.color.art.shirt, ray: t.color.art.shirt, badgeEdge: t.color.line,
    pill: t.color.atmosphere, round: light.color.surface,
    stoneWarm: light.color.glowWarm, stoneAqua: light.color.glowAqua, stoneGreen: t.color.selection,
  },
  shadow: { round: light.elevation.e1, now: light.elevation.e2, card: light.elevation.e1, warm: light.glow.warm },
  capsule: t.radius.capsule,

  /** Point in one rep where a still picture of each movement says the most. */
  held: { squat: 0.66, hinge: 0.61, push: 0.3 },

  /** Below this height the journey and the stage shorten, so the set in hand shows above the button. */
  shortBelow: 660,
  /** From this height there is room for larger numbers on the set in hand and more air between the rows. */
  roomyFrom: 780,

  gap: { page: t.space.s12, pageRoomy: t.space.s16, pageCompact: t.space.s8, tight: t.space.s8, hair: t.space.s4, tiny: t.space.s2, wide: t.space.s20 },

  /** With text larger than `titleUntil`, the room beside the clock goes to the movement and its sets instead. */
  top: { round: 48, minHeight: 48, titleUntil: 2 },

  /** One level line: a large mark for each exercise, and its sets as short steps on the way to the next. */
  journey: {
    mark: 48, markCompact: 44, figure: 0.94, nowScale: 1.12, room: 6, roomShort: 3,
    clear: 7, clearCompact: 5, step: 3, stepDone: 5, stepNow: 13, stepRadius: 1.5, stepGap: 3, stepGapCompact: 2, stepMin: 4, stepMax: 22, edge: 1.5, nowEdge: 2,
  },

  stage: {
    /** Share of the row for the figure's paper shape; the words take the rest. */
    share: 0.57, shareCompact: 0.53, shareShort: 0.42, bleed: 26, bleedShort: 20, height: 230, heightCompact: 208, heightShort: 148, gap: t.space.s8,
    /** The figure stands taller than its paper, so its head breaks over the edge. */
    figure: { squat: 1.14, hinge: 1.14, push: 1.02, stand: 1.14 }, large: 132, largeCompact: 104,
    /** One rep of each clip (ms), as authored; the stage keeps its own time so a pause can hold any pose. */
    cycle: { squat: 3650, hinge: 3650, push: 2850 },
    /** Where in a rep a newly landed figure starts: just before it moves. */
    start: 0.17,
    /** A change of movement (ms): the figure stands up, then goes into the new one. The floor has no standing pose, so
     *  to or from it the two pictures cross instead. */
    rise: 240, cross: 200, settle: 620,
    /** The small sun at rest beside the figure: its size and centre, as shares of the picture. */
    sun: { size: 0.29, x: 0.82, y: 0.13 },
    blobs: {
      squat: 'M34 34 C76 -8 160 -2 200 36 C242 76 244 140 222 186 C200 232 128 244 74 230 C20 216 -4 172 2 116 C6 80 12 58 34 34 Z',
      hinge: 'M22 62 C46 6 116 -6 168 10 C226 28 248 90 236 146 C226 200 178 240 114 238 C52 236 6 208 2 148 C0 112 8 92 22 62 Z',
      push: 'M16 92 C28 40 88 22 140 24 C200 26 240 62 238 122 C236 184 196 228 128 232 C62 236 8 214 2 160 C0 136 8 116 16 92 Z',
    },
    box: 240,
  },

  rest: {
    /** Shares of the picture: the sun's glow, the round paper on it, the figure and the ring of light. */
    glow: 1.02, sun: 0.74, figure: 0.78, ring: 7, ringShare: 0.8, button: 48, buttonShort: 44, glowTucked: 0.8, ringFrom: 0.55,
    /** One breath: in, then a slower way out (ms). */
    breathIn: 4000, breathOut: 5000, glowRest: 0.84, glowGrow: 0.16, sunRest: 0.94, sunGrow: 0.07, figureGrow: 0.024, tick: 250, refill: 420,
    /** A second tap this soon after logging is the same tap, not a wish to skip the rest. */
    guard: 450, add: 30,
  },

  sets: {
    /** How long a finished exercise's tickets stay before the next ones are dealt (ms). */
    linger: 1300,
    gap: 7, done: 66, doneWords: 84, now: 112, next: 76, nextWords: 99, minFit: 0.94, maxFit: 1.25, growWithText: 0.9, growWide: 0.68,
    heightDone: 126, heightNext: 142, heightNow: 158, roomy: 1.08, lift: -4, padX: 6, padY: t.space.s12,
    figure: 66, figureTop: -16, figureBottom: -5, stamp: 36, stampFrom: 0.6, press: 0.03, label: 28, labelX: 12,
    badge: 26, badgeTop: -8, badgeRight: -4, peek: 34,
    /** Room round the tickets in their strip, so neither a shadow, a badge nor a settling card is cut off. */
    roomTop: 18, roomBottom: 34,
    radius: 24,
  },

  extras: { step: 30, least: 30, most: 300, button: 48, sprout: 0.85, endFade: 0.4, minHeight: 48, padX: t.space.s16, stone: 56, figure: 0.92 },

  ready: {
    stone: 90, stoneCompact: 66, figure: 0.94, gap: t.space.s16, stroke: 3, hero: 138, heroCompact: 92, heroFigure: 1.14,
  },

  finish: {
    /** Height of the sunrise, and the figure standing in it. */
    stage: 270, stageCompact: 188, stageShort: 164, figure: 0.9, count: 1400,
    /** The sun comes up slowly behind a paper hill. Shares of the height, times in ms. */
    dawn: {
      rise: 2200, wide: 1.5, from: 0.7, horizon: 0.86, middle: 0.47, sun: 0.74, sunRayed: 0.6, glow: 0.92, low: 0.42, hill: 0.26, crest: 0.42, sink: 0.05,
      box: [360, 60], ground: 'M4 44 C40 18 104 6 176 8 C254 10 318 20 356 40 C362 52 330 58 290 58 C200 60 92 60 36 57 C10 56 -2 52 4 44 Z',
    },
    /** A finished workout opens one ray for each set, left to right, once: degrees either side of straight up. */
    rays: { spread: 112, from: 0.345, long: 0.095, width: 6, widthCompact: 4.5, after: 650, step: 95, draw: 520, bloom: 0.05, bloomIn: 420, bloomOut: 900 },
    /** The three numbers, side by side: the weight gets the most room. */
    tally: { radius: 24, minHeight: 92, minHeightCompact: 80, wide: 1.35, rise: 14, after: 260, step: 90 },
  },

  /** One small overshoot, then still. */
  motion: {
    settle: { stiffness: 260, damping: 23, mass: 1 },
    glide: { stiffness: 210, damping: 22, mass: 1 },
    nowIn: 0.96, stepIn: 1.25,
  },
} as const;
