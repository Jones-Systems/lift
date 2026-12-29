// Sizes that only the workout, rest and finish screens use. Everything else comes from ../tokens.
import { d } from '../tokens';

export const w = {
  type: {
    /** Exercise names step down on a small phone so a long name keeps its set number beside it. */
    name: { fontSize: 32, lineHeight: 37, letterSpacing: -0.8 },
    nameSmall: { fontSize: 25, lineHeight: 30, letterSpacing: -0.5 },
    value: { fontSize: 36, lineHeight: 42, letterSpacing: -0.8 },
    valueSmall: { fontSize: 25, lineHeight: 36, letterSpacing: -0.4 },
    stat: { fontSize: 27, lineHeight: 32, letterSpacing: -0.6 },
    rest: { fontSize: 104, lineHeight: 110, letterSpacing: -4.5 },
  },
  /** A page lower than this, or narrower, cannot hold the person and the numbers at once. */
  tiny: 600, narrow: 340,
  /** The least height the moving person keeps, whatever else is on the page. */
  stage: { least: 200, leastSmall: 140, leastTiny: 100, leastLarge: 176, sheet: 0.32 },
  /** Milliseconds a step stays when no live person sets the pace. */
  cue: { alone: 9000, fade: 180 },
  tile: { width: 108, height: 58 },
  stepper: { side: 52, sideSmall: 48, value: 44 },
  rest: { pill: 84, bar: 8, least: 190, leastSmall: 120, person: 170, personSmall: 104 },
  help: { swap: 148, swapLarge: 212, still: 116 },
  finish: { person: 0.22, personSmall: 0.17, bars: 74, barsSmall: 50, bar: 13, past: 7, barLeast: 10, number: 22, sweep: 0.9 },
  /** The least room the words of a note keep before its button drops to a line of its own. */
  noteWords: 148,
} as const;

/** The swell of light behind a rest and across a finish: the app's own light color, see-through. */
export const swell = { color: '#f3dcb3', rest: 0.24, finish: 0.26 } as const;

export { d };
