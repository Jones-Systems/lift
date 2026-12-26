// Layout, colour roles and motion values for the Today page: the week as a row of paper marks, today's
// workout as a warm tray with a hand of exercise cards, and the group coming up over a hill.
import { flow, light, t, voice } from '../tokens';

export const today = {
  gap: t.space.s24,
  gapCompact: t.space.s16,
  headGap: t.space.s2,

  week: {
    mark: 40, today: 50, free: 20, stroke: 2, glyph: 20, glyphBig: 24, bumps: 10,
    column: 74, gap: t.space.s4, rise: 5, paddingY: t.space.s2,
    /** Widens the mark at large text, where the row scrolls sideways. */
    largeScale: 1.35,
    done: t.color.success, doneInk: t.color.onAction,
    now: t.color.art.shirt, nowInk: t.color.ink,
    next: light.color.glowAqua, nextInk: t.color.action, nextEdge: t.color.controlBorder,
    rest: t.color.controlBorder,
  },

  tray: {
    radius: 38, radiusCompact: 32, padding: t.space.s20, paddingCompact: t.space.s16, gap: t.space.s8,
    figure: 198, figureCompact: 136, figureRise: 40, figureRiseCompact: 20, figureDone: 168, figureDoneRise: 10, figureRight: -14, textGap: t.space.s14, gapActive: t.space.s20, minHeight: 224, minHeightCompact: 178, textShare: 0.54, textShareCompact: 0.56, textShareLarge: 0.7, figureTight: 100,
    fill: [[0, light.color.glowSun, 1], [1, light.color.glowWarm, 1]],
    shadow: light.elevation.e1,
    /** How far the hand of cards reaches back up onto the tray. */
    overlap: 56,
  },
  minutes: { height: 48, paddingX: t.space.s16, gap: t.space.s8, radius: 24, glyph: 22, fill: light.color.surface },
  steps: { size: 11, gap: 4, blockGap: 6, radius: 6, done: t.color.success, now: t.color.ink, wait: light.color.surface, edge: t.color.controlBorder, stroke: 1.5 },

  hand: {
    height: 156, radius: 24, figure: 72, disc: 62, padTop: t.space.s8, padX: t.space.s8, textGap: t.space.s2,
    /** Fanned: neighbours overlap a little. Open: a small gap once there is room. */
    fanWidth: 100, fanMaxScale: 1.15, openGap: 10, pairMax: 176, fanTilt: 1.7, fanDrop: 4,
    /** A column under `compactWidth`: two by two. */
    pairHeight: 132, pairGap: t.space.s8, pairTilt: 1.2,
    /** Large text: one under another, figure at the start. */
    listFigure: 64, listGap: t.space.s8, listPad: t.space.s4, listTilt: 0.7,
    pose: 0.5, grow: 0.28, raise: 10, ring: 3, tick: 26, tickInset: -6,
    fill: light.color.surface, shadow: light.elevation.e2,
    discs: [light.color.glowWarm, light.color.glowAqua, t.color.selection, light.color.glowSun],
  },

  group: {
    hillTop: 84, hillTopCompact: 70, person: 76, personCompact: 62, paddingX: t.space.s20, paddingBottom: t.space.s14, radius: 30,
    hill: t.color.selection, peek: 58, inset: 12, sink: 9, swell: 12,
    waiting: t.color.line, waitingEdge: t.color.controlBorder, stroke: 1.5,
    /** Drawn colours only: the paper figure's own tones and the Open Mat greens. */
    shirts: [t.color.art.shirt, t.color.action, t.color.art.trousers, t.color.art.skin, t.color.art.shirt],
    hair: [t.color.art.shoe, t.color.art.trousers, t.color.art.shoe, t.color.art.shoe, t.color.art.trousers],
    /** Room below the top of the window's lower edge before the group counts as seen. */
    seenBy: 210, look: 220,
  },

  seat: { height: 56, radius: 28, paddingX: t.space.s16, gap: t.space.s8, glyph: 22, textMax: 1.3, fill: flow.gradient.action, press: flow.gradient.actionPressed, shadow: light.glow.action },

  motion: {
    /** A card folding down and tucking behind the others. */
    tuck: 350, head: 110, tuckDrop: 46, tuckTilt: 13, tuckTurn: 74,
    deal: 70, dealFrom: 54, dealTilt: 8,
    rise: 80,
    spring: voice.motion.turn, soft: voice.motion.soft, hop: voice.motion.hop,
  },
} as const;
