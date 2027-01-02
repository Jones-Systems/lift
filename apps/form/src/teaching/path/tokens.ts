// Exact sizes of Step by step. Colors come from `useLook().c` and `daylight/shared/tokens`.
export const k = {
  /** The box the person is drawn in: as wide as the screen, this much taller. */ tall: 1.17, /** One step to the next, and a small change on the spot. */ go: 900, turn: 560, /** How long the person stays at the moment that matters. */ rest: 2600, frame: 31,
  ring: 17, ringLine: 3.5, halo: 8, line: 3, thin: 2, dash: '5 6', dot: 5, arc: 36, level: 36, known: 6, tagGap: 8, tagHalf: 15, tagRoom: 240, letter: 8.4, heel: 0.05,
  /** How far a finger goes to reach the next step, as a share of the width, and where letting go is enough. */ swipe: 0.72, enough: 0.24, flick: 0.45, slip: 52,
  /** The words keep at least this much of the screen, and never more than this. */ least: 0.33, leastShort: 0.38, most: 0.64, mostShort: 0.75, mostRoomy: 0.78, /** Marks keep their size on a small person, down to here. */ small: 0.66, grow: 1.1, top: 76, topShort: 74, glide: 460,
  panel: 0.3, panelShort: 0.25, panelRoomy: 0.16, panelPerson: 1.06, panelWords: 0.47, panelStay: 4200, long: 100,
  course: 0.42, courseShort: 0.36, courseRoomy: 0.28, goes: 0.34,
  time: 104, timeTop: 20, right: 32, left: 54, wobble: 6, grows: 86, closer: 0.54, closerLow: 0.68, timeDot: 5,
} as const;
export const sizes = {
  tag: { height: 30, borderRadius: 15 }, bit: { height: 4, borderRadius: 2 }, round: { width: 56, height: 56, borderRadius: 28 }, pick: { minHeight: 52, borderRadius: 26 }, lit: { borderRadius: 22 }, next: { borderRadius: 13, minHeight: 26 }, wide: { minWidth: 88 }, side: { width: 52 }, when: { minWidth: 72 }, away: { left: -4000 }, band: { borderRadius: 26 },
} as const;
