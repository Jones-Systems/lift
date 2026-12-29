// Sizes, spaces and movement for Measurements, beyond what every screen of this design shares (`tone.tokens.ts`).
import { tone } from './tone.tokens';

const C = tone.color;

export const measure = {
  color: {
    clear: C.clear, cream: C.cream, soft: C.soft, faint: C.faint, line: C.line, brass: C.brass, low: C.low, mid: C.mid, sage: C.sage,
    raised: C.raised, raisedPressed: C.raisedPressed, ink: C.ink, inkSoft: C.inkSoft, inkLine: C.inkLine, pine: C.pine, sheetLow: C.sheetLow, onPine: C.cream,
  },
  space: { ...tone.space, s0: 0 },
  target: tone.target,
  radius: tone.radius,
  hair: tone.hair,
  opacity: { pressed: tone.opacityPressed, whole: 1, none: 0 },
  /** The part of the screen the body stands in. `head` and `reach` choose between the whole head and a closer crop. */
  stage: {
    least: 176, leastLarge: 246, guess: 480, tapeAt: 0.52, tapeAtLarge: 0.55,
    /** The body is shown with its head when that leaves it this large, as a share of the width a metre. */ wholeFrom: 0.58, cropFrom: 1.1, /** Room needed under the tape for the second line of help. */ holdFrom: 142,
    /** The number's column: how far from the left it starts, as a share of the width. */ column: 0.565, columnCompact: 0.53, columnLarge: 0.45,
    /** Clear space between the tape and the start of the line. */ dot: 3.5, line: 1.25,
    fadeTop: 0.12, fadeBottom: 0.24, linkTop: 4,
  },
  number: { cap: 1.2, capCompact: 1.02, lift: 7, from: 1.07, long: 0.8 },
  unit: { width: 48, gap: 2 },
  rule: {
    step: 7, height: 80, tickTop: 23, minor: 12, half: 18, major: 27, tickWidth: 1.25, majorWidth: 1.75, tickOpacity: 0.72, numberTop: 54, numberBox: 64, numberCap: 1.12,
    ahead: 4, fade: 26, needle: 3, needleTop: 19, needleLength: 34,
    /** A saved number: its day above, and a stronger tick. */ mark: 2.5, markBox: 80, markLength: 21,
  },
  /** How far off its number the rule starts when the screen opens. */ openSteps: 9,
  steps: { size: 52, repeatDelay: 380, repeatEvery: 90, hapticRepeats: 6 },
  slot: { height: 52 },
  /** `roomyFrom`: the screen height from which what saving means is always in view. */
  consent: { roomyFrom: 760, switchWidth: 58, switchHeight: 32 },
  chart: {
    most: 330, least: 180, share: 0.36, padTop: 34, padBottom: 34, left: 40, right: 20, grid: 1, line: 2.5, dot: 4, ring: 3, bead: 7.5, beadRing: 3.5, guide: 1.25,
    labelGap: 9, labelAside: 13, labelBox: 60, labelLine: 20, labelCap: 1.3, dateBox: 72, dateGap: 10, reach: 24, curve: 12, apart: 5,
  },
  entries: { row: 64, trash: 48 },
  dock: { room: 116, shadow: '0 -10px 24px rgba(8, 16, 13, 0.28)' },
  motion: { glideMs: 760, drawMs: 1150, morphMs: 420, swapMs: 220, leaderMs: 420, leaderWaitMs: 420, rollMs: 620, decayMs: 160, flickFrom: 0.02, rest: 0.4, guardMs: 600, markMs: 420, liftMs: 130, countMs: 560, settleInMs: 520 },
  spring: { settle: { damping: 22, stiffness: 240, mass: 0.7 }, land: { damping: 15, stiffness: 190, mass: 0.8 } },
} as const;
