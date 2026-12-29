// Sizes, spaces and movement for Measurements, beyond what every screen of this design shares (`tone.tokens.ts`).
import { tone } from './tone.tokens';

const C = tone.color;

export const measure = {
  color: {
    clear: C.clear, cream: C.cream, soft: C.soft, faint: C.faint, brass: C.brass, low: C.low, mid: C.mid, sage: C.sage,
    raised: C.raised, raisedPressed: C.raisedPressed, inkSoft: C.inkSoft, inkLine: C.inkLine, pine: C.pine, sheetLow: C.sheetLow, onPine: C.cream,
    /** The tape on a picture, as the light falls on the live one. */ tape: '#e4b35c',
    /** The chart's level lines. */ grid: '#a7b4a9',
    /** The ground's own colour where the picture of the body ends. */ seam: '#21332b',
  },
  space: { ...tone.space, s0: 0 },
  target: tone.target,
  radius: tone.radius,
  hair: tone.hair,
  opacity: { pressed: tone.opacityPressed },
  /** The part of the screen the body stands in. The tape always lies at `tapeAt` of its height. */
  stage: {
    least: 208, leastLarge: 246, guess: 480, tapeAt: 0.55, tapeAtTight: 0.57,
    /** Room needed under the tape for the second line of help. */ holdFrom: 142,
    /** The number's column: how far from the left it starts, as a share of the width. */ column: 0.565, columnCompact: 0.53, columnLarge: 0.45,
    /** Clear space between the body and the words or the line. */ clear: 9, /** Where a small body stands in its half. */ middle: 0.5, /** An arm this near the tape's height, in points, is beside it. */ beside: 14,
    dot: 3.5, line: 1.25, lineTyping: 2.25,
    /** The tape on a picture of the body, where the live one cannot run: its thickness in points at least, and in metres. */ tape: 3.5, tapeWide: 0.019, /** How far it dips in the middle, as a share of its width. */ sag: 0.045,
    headroom: 9, fadeBottom: 0.18, linkTop: 4,
  },
  number: { cap: 1.2, capCompact: 1.02, lift: 7, from: 1.07, /** Shown where there is no number yet. */ none: '\u2013', /** How wide four and five characters are against their size. */ wide: 2.19, widest: 2.82 },
  unit: { width: 48 },
  /** The parts share the row between them, each at least this wide. */ part: { width: 48, cap: 1.35, capTight: 1.18 },
  /** The number while it is being typed. */ typing: { pencil: 17, note: 1.3 },
  rule: {
    middle: '50%',
    step: 7, height: 80, tickTop: 23, minor: 12, half: 18, major: 27, tickWidth: 1.25, majorWidth: 1.75, numberTop: 54, numberBox: 64, numberCap: 1.12,
    ahead: 5, /** The ends of the rule fade over this share of it. */ fade: 12, /** A number is shown only where it fits whole. */ numberIn: 9, needle: 3, needleTop: 19, needleLength: 34,
    /** A saved number: its day above, and a stronger tick. */ mark: 2.5, markBox: 80, markLength: 27,
  },
  /** How far off its number the rule starts when the screen opens. */ openSteps: 9, /** The most ticks it glides over to another number. */ rollFrom: 36,
  /** Holding a step button: ticks a second at first, how much faster every second, and the most. */ steps: { size: 52, repeatDelay: 380, repeatEvery: 80, hapticRepeats: 6, rate: 10, faster: 16, most: 90 },
  slot: { height: 56 },
  /** `roomyFrom`: the screen height from which what saving means is always in view. */
  consent: { roomyFrom: 760, switchWidth: 58, switchHeight: 32 },
  chart: {
    most: 330, least: 180, share: 0.34, padTop: 34, padBottom: 34, left: 26, leftLong: 41, right: 20, halo: 5, grid: 1, line: 2.5, dot: 4, ring: 3, bead: 7.5, beadRing: 3.5, guide: 1.25,
    labelGap: 9, labelAside: 13, labelBox: 60, labelLine: 20, labelCap: 1.3, /** Empty room above and below the digits in their line. */ labelTrim: 2, dateBox: 72, dateGap: 10, reach: 24, apart: 5,
  },
  entries: { row: 64, trash: 48 },
  motion: { glideMs: 760, drawMs: 1150, morphMs: 420, leaderMs: 420, leaderWaitMs: 420, rollMs: 620, /** A flick: a slow one travels a little way, a fast one far. Speeds are in ticks a millisecond. */ slowMs: 90, fastMs: 500, fastFrom: 0.2, flickFrom: 0.02, flickOverMs: 90, rest: 0.4, guardMs: 600, markMs: 420, liftMs: 130, countMs: 560, settleInMs: 520 },
  spring: { settle: { damping: 22, stiffness: 240, mass: 0.7 }, land: { damping: 15, stiffness: 190, mass: 0.8 } },
} as const;
