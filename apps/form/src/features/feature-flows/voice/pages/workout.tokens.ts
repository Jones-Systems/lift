// Workout page token module: sizes, paper shapes and pace for the ready list, the running workout, the rest and
// the finish. Colours resolve to Open Mat roles, the paper figure's tones or the `light` layer; no new hue here.
import { light, t, voice } from '../tokens';

export const workout = {
  color: {
    path: t.color.line, pathDone: t.color.action,
    markDone: t.color.action, markNow: t.color.art.shirt, markNext: light.color.surface, markEdge: t.color.line, markSeen: t.color.ink,
    stepDone: t.color.action, stepNow: t.color.art.shirt, stepNext: light.color.surface, stepEdge: t.color.controlBorder, stepNowEdge: t.color.ink,
    blob: light.color.glowAqua, blobCalm: t.color.selection, sun: light.color.glowWarm, sunSoft: light.color.glowSun, sunCore: t.color.art.shirt,
    ring: t.color.action, ringTrack: light.color.surface,
    cardDone: t.color.successSurface, cardNow: light.color.surface, cardNext: light.color.surfaceTint, cardChanged: light.color.glowWarm,
    tape: t.color.art.shirt, stamp: t.color.success, onStamp: t.color.onAction, badge: t.color.ink, onBadge: t.color.art.shirt,
    pill: t.color.atmosphere, round: light.color.surface, roundPressed: t.color.selection,
    stoneWarm: t.color.art.shirt, stoneAqua: light.color.glowAqua, stoneGreen: t.color.selection,
    paper: [t.color.art.shirt, t.color.action, t.color.art.skin, light.color.glowAqua, t.color.art.trousers, light.color.glowWarm],
  },
  shadow: { round: light.elevation.e1, now: light.elevation.e2, card: light.elevation.e1, warm: light.glow.warm },
  capsule: t.radius.capsule,

  /** Point in one rep where a still picture of each movement says the most. */
  held: { squat: 0.66, hinge: 0.61, push: 0.3 },

  /** Below this height the journey and the stage shorten, so the set in hand shows above the button. */
  shortBelow: 660,

  gap: { page: t.space.s12, pageCompact: t.space.s8, tight: t.space.s8, hair: t.space.s4, tiny: t.space.s2, wide: t.space.s20 },

  top: { round: 48, minHeight: 48 },

  /** The path of marks and steps. Marks keep one slot size and the current one grows in place. */
  journey: {
    mark: 48, markCompact: 44, height: 92, heightCompact: 78, heightShort: 60, arcShort: 26, figure: 0.94, nowScale: 1.24, nowScaleCompact: 1.14,
    /** How far marks sit above or below the middle, and how high the path arcs between them. */
    offset: 5, arc: 44, arcCompact: 40, arcPer: 96, tail: 16, stroke: 3, clear: 7, clearCompact: 4, samples: 48,
    step: 11, stepMin: 7, stepMinCompact: 6, stepGap: 3, stepRest: 0.8, stepNow: 1.3, edge: 1.5, nowEdge: 2,
  },

  stage: {
    /** Share of the row for the figure's paper shape; the words take the rest. */
    share: 0.57, shareCompact: 0.53, shareShort: 0.42, bleed: 26, bleedShort: 20, height: 230, heightCompact: 208, heightShort: 148, gap: t.space.s8,
    /** The figure stands taller than its paper, so its head breaks over the edge. */
    figure: { squat: 1.14, hinge: 1.12, push: 1.02, stand: 1.14 }, large: 132, largeCompact: 104,
    /** One rep of each clip (ms), as authored; the stage keeps its own time so a pause can hold any pose. */
    cycle: { squat: 3650, hinge: 3650, push: 2850 },
    /** Where in a rep a newly landed figure starts: just before it moves. */
    start: 0.17,
    /** The change of figure: up, swap in the air, land. */
    hopUp: 100, hopHeight: 16, hopSquash: 0.03,
    /** The small sun at rest beside the figure: its size and centre, as shares of the picture. */
    sun: { size: 0.29, x: 0.82, y: 0.13, roll: -70 },
    blobs: {
      squat: 'M34 34 C76 -8 160 -2 200 36 C242 76 244 140 222 186 C200 232 128 244 74 230 C20 216 -4 172 2 116 C6 80 12 58 34 34 Z',
      hinge: 'M22 62 C46 6 116 -6 168 10 C226 28 248 90 236 146 C226 200 178 240 114 238 C52 236 6 208 2 148 C0 112 8 92 22 62 Z',
      push: 'M16 92 C28 40 88 22 140 24 C200 26 240 62 238 122 C236 184 196 228 128 232 C62 236 8 214 2 160 C0 136 8 116 16 92 Z',
    },
    box: 240,
  },

  rest: {
    /** Shares of the picture: the rayed sun, the round paper on it, the figure and the ring of light. */
    rays: 1.04, sun: 0.74, figure: 0.78, ring: 7, ringShare: 0.8, button: 48, buttonShort: 44, raysTucked: 0.8, ringFrom: 0.55,
    points: 11, pointDepth: 0.075, box: 200,
    /** One breath: in, then a slower way out (ms). */
    breathIn: 4000, breathOut: 5000, raysRest: 0.82, raysGrow: 0.18, raysTurn: 26, sunRest: 0.94, sunGrow: 0.07, figureGrow: 0.024, tick: 250, refill: 420,
    /** A second tap this soon after logging is the same tap, not a wish to skip the rest. */
    guard: 450, add: 30,
  },

  sets: {
    /** How long a finished exercise's tickets stay before the next ones are dealt (ms). */
    linger: 1300,
    gap: 7, done: 66, doneWords: 84, now: 112, next: 76, nextWords: 99, minFit: 0.94, maxFit: 1.25, growWithText: 0.9, growWide: 0.68,
    heightDone: 126, heightNext: 142, heightNow: 158, lift: -4, padX: 6, padXNow: 10, padY: t.space.s12,
    figure: 66, figureTop: -16, figureBottom: -5, stamp: 36, stampFrom: 2.1, stampTurn: -14, tapeW: 44, tapeH: 14, tapeTop: -6, tapeTurn: '-4deg',
    badge: 26, badgeTop: -7, badgeRight: -5, peek: 34,
    /** Room round the tickets in their strip, so neither tape, badge nor a landing overshoot is cut off. */
    roomTop: 18, roomBottom: 34,
    /** Four hand-cut outlines, so no two neighbours share the same corners: [top left, top right, bottom right, bottom left]. */
    cuts: [[30, 22, 28, 20], [22, 32, 22, 30], [32, 26, 34, 24], [24, 34, 26, 32]],
    tilt: ['-1.6deg', '1.2deg', '0deg', '1.4deg'],
  },

  extras: { step: 30, least: 30, most: 300, button: 48, sprout: 0.5, endFade: 0.4, minHeight: 48, padX: t.space.s16, stone: 60, figure: 0.92, cut: [30, 24, 32, 22] },

  ready: {
    stone: 90, stoneCompact: 66, figure: 0.94, weave: 38, weaveCompact: 22, gap: t.space.s16, stroke: 3, hero: 138, heroCompact: 92, heroFigure: 1.14,
    cuts: [[40, 34, 42, 30], [32, 42, 32, 40], [42, 32, 38, 36], [36, 40, 30, 42]],
  },

  finish: {
    stage: 276, stageCompact: 188, figure: 248, figureCompact: 168, sun: 226, sunCompact: 158, pieces: 34, piece: 14,
    /** Flight and settle of the paper pieces, and the stagger between number stones (ms). */
    flight: 1900, spread: 0.49, rise: 0.52, floor: 0.47, band: 0.15, stonePause: 160, stoneStep: 110, count: 1100,
    stones: [{ size: 132, drop: 0 }, { size: 108, drop: 24 }, { size: 98, drop: 4 }],
    stonesCompact: [{ size: 106, drop: 0 }, { size: 88, drop: 16 }, { size: 82, drop: 2 }],
    growWithText: 0.38,
    /** Stopping early: a sun that comes up slowly behind a paper hill, and nothing else moves but the numbers. */
    dawn: {
      rise: 2400, share: 0.92, shareShort: 0.84, wide: 1.5, from: 0.7, horizon: 0.86, middle: 0.46, sun: 0.74, glow: 0.92, low: 0.42, hill: 0.26, crest: 0.42, sink: 0.05,
      box: [360, 60], ground: 'M4 44 C40 18 104 6 176 8 C254 10 318 20 356 40 C362 52 330 58 290 58 C200 60 92 60 36 57 C10 56 -2 52 4 44 Z',
    },
  },

  motion: { hop: voice.motion.hop, turn: voice.motion.turn, soft: voice.motion.soft, hopIn: 0.9, stepPop: 1.9 },
} as const;
