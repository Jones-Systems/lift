// The review's own measures: the stage, the marks on it, the track, the reps and the sheet. Colours and type come from
// `tone.tokens.ts`; anything here is a size, a share or a time that only the review uses.
import { tone } from './tone.tokens';

const C = tone.color;
export const review = {
  /** How the first screen is shared out: the picture takes what the rest leaves, within these limits. */
  first: { rest: 534, restCompact: 470, leastCompact: 170, least: 206, most: 430, large: 300 },
  /** Before a first film: the tabs above the body, and the least the body may shrink to. */ empty: { tabs: 60, least: 150 },
  stage: {
    /** The mid-foot line stands here, as a share of the width. */ line: 0.46,
    /** Metres of height the picture must hold: a standing person and the plate. */ metres: 1.78, top: 6, foot: 34, footCompact: 12,
    pitch: 0.035,
    lineWidth: 1.5, dash: '2 7', dashKnee: '7 6', path: 2, trail: 3.5, dot: 5, ring: 9, dotEdge: 2.5, lead: 12, tick: 5,
    /** Metres from a joint to the edge of the clothed body, so that a reading starts clear of it. */
    clear: { plate: 0.255, knee: 0.12, hip: 0.22, back: 0.37, neck: 0.3, face: 0.17 },
    label: { size: 15, compact: 14, cap: 1.35, line: 1.35, em: 0.58, gap: 6 },
    corner: 28, driftFrom: 2,
    pace: { step: 0.2, dot: 2.6, on: 3.6, from: 0.66, apart: 0.17, lift: 34 },
    limb: 2, joint: 4.5,
    /** The soft shade the body stands in: metres wide, points high. */ shade: { wide: 1.15, high: 15, opacity: 0.62 },
  },
  color: {
    guide: C.cream, path: '#efe4cf', trail: C.brass, other: C.sage, rep: C.soft, bone: C.cream, edge: C.low, ghostOpacity: 0.95, pathOpacity: 0.5, guideOpacity: 0.62,
  },
  track: { bar: 6, head: 20, headEdge: 4, height: 48, top: 9, name: 22, gap: 4, least: 46, empty: C.faint, fill: C.brass },
  /** The light that answers a finished rep: metres wide, how strong, and how long it takes to come and to go. */
  glow: { wide: 2.1, up: 1.0, strength: 0.42, comeMs: 420, goMs: 1500 },
  reps: { height: 54, heightCompact: 48, curve: 22, curveWide: 46, stroke: 2, dot: 3.4, flag: 7, gap: 4, padY: 6 },
  set: { height: 118, padTop: 10, padBottom: 12, pause: 0.5, stroke: 2.2, strokeOn: 3, dot: 4.5, least: 15, samples: 40, label: 48 },
  sheet: { button: 165, buttonCompact: 136, top: 18, gap: 4, actions: 12, minHeight: 200 },
  time: {
    /** The first replay waits until the eye has found the body. */ arriveMs: 1100, freshMs: 2000,
    foldMs: 520, restartMs: 360, ghostMs: 560, helloMs: 4200, keptMs: 420,
  },
} as const;
