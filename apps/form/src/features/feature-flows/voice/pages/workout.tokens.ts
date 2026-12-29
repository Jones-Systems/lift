// Workout page token module: sizes, surfaces and pace for the ready list, the running workout, the rest and the finish.
import type { GradientStops } from '../../tokens';
import { grounds, t, voice } from '../tokens';

const { deep, paper } = grounds;

export const workout = {
  capsule: t.radius.capsule,
  color: {
    track: deep.raisedStrong, done: deep.good, now: voice.color.brass, onDone: voice.color.pageLow, mark: deep.raised, markSeen: deep.ink, clear: voice.color.clear,
    card: deep.raised, cardDone: deep.raised, cardNow: voice.color.paper, changed: voice.color.brass, bar: deep.good, barNow: voice.color.brass,
    halo: paper.raised, line: deep.line,
  },
  shadow: { now: voice.shadow.main },
  /** Below this height the journey and the stage shorten, so the set in hand shows above the button. */
  shortBelow: 700,
  /** From this height there is room for taller set cards. */
  tallFrom: 800,

  gap: { none: t.space.s0, page: t.space.s16, pageCompact: t.space.s12, tight: t.space.s8, hair: t.space.s4, tiny: t.space.s2, wide: t.space.s24 },

  top: { minHeight: 48 },

  /** One level line: a large mark for each exercise, and its sets as short steps on the way to the next. */
  journey: { mark: 52, markCompact: 48, figure: 0.92, room: 6, roomShort: 2, clear: 6, step: 5, stepNow: 11, stepRadius: 6, stepGap: 4, stepMin: 4, stepMax: 20, edge: 2.5, from: 0.2 },

  /** The movement. The words stand on the left, the person fills the right and runs off the edge of the page. */
  stage: {
    height: 262, heightTall: 302, heightShort: 176, heightLarge: 150, heightLargeShort: 104, personLarge: 0.52, cueLarge: 0.54, words: 0.47, wordsShort: 0.5, person: 0.64, personShort: 0.6, reach: 8, gap: t.space.s8, cue: t.space.s4,
    light: { cx: '50%', cy: '52%', rx: '50%', ry: '50%', stops: [[0, '#8fb7a2', 0.5], [0.6, '#8fb7a2', 0.16], [1, '#8fb7a2', 0]] as GradientStops },
    /** How strong the light behind the person is while they work, and at the ends of a breath. */
    lit: 0.55, breathLow: 0.35, breathHigh: 1, breathFrom: 0.92, breathTo: 1.08,
  },

  sets: {
    gap: t.space.s8, now: 112, nowWords: 124, next: 78, words: 104, swapped: 96, letter: 8.7, nameRoom: 22, slim: 62, height: 118, heightTall: 132, heightShort: 96, radius: 24, padX: t.space.s4, padY: t.space.s12, padYShort: t.space.s8, edge: 2, still: 48, tick: 24,
    growWithText: 0.7, room: 6,
    /** The least a card may shrink to: what its words measure at the usual text size, and clear room beside them. */
    least: {
      room: 8, roomEdged: 12, was: 64,
      card: { head: 36, done: 50, digit: 14.6, reps: 35, kgDigit: 9.5, kg: 18, bodyweight: 83 }, now: { head: 36, done: 50, digit: 18, reps: 35, kgDigit: 10.5, kg: 21, bodyweight: 98 },
    },
    linger: 1100, loggedLight: 0.9, loggedMs: 1100,
  },
  after: { still: 60 },
  editor: { radius: 26, padding: t.space.s12, gap: t.space.s8, least: 1, most: 40, stepKg: 2, mostKg: 200 },

  rest: { step: 15, least: 30, most: 300, add: 30, tick: 250, guard: 300, breathIn: 3200, breathOut: 4200, line: 6, refill: 500 },

  ready: { hero: 250, heroShort: 176, heroWords: 0.54, row: 80, still: 64, radius: 24, padX: t.space.s8, gap: t.space.s12 },

  finish: {
    stage: 250, stageShort: 180, bar: 10, count: 780, after: 100, spread: 320, grow: 360, person: 0.62, roomyFrom: 390,
  },
} as const;
