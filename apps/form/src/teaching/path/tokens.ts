// Exact sizes of Step by step. Colors come from `useLook().c` and `daylight/shared/tokens`.
export const k = {
  /** The box the person is drawn in, for each part of its width, and how many meters it holds. */ tall: 1.17, boxWide: 1.3, metersHigh: 2.12, /** How tall the person is, and how high the camera looks. */ person: 1.78, aim: 0.86,
  /** Shares of the room between the top line and the button. */ full: 0.92, under: 0.62, near: 0.6, onStage: 0.88, sheetAt: 0.68, sheetShort: 0.58, low: 700, tight: 360, pairTall: 0.52, pairFloor: 0.88, /** Shares of the width. */ leftAt: 0.27, rightAt: 0.74, leftWords: 0.515, rightWords: 0.5, endAt: 0.87, endWords: 0.63, pairLeft: 0.25, pairRight: 0.74, pairDisc: 0.23, closeFoot: 0.62, closeHip: 0.5,
  corner: 184, cornerSmall: 118, cornerIn: 8, toes: 22, head: 116, headShort: 108, roomyFloor: 0.375, roomyTall: 0.185, roomyLower: 0.44, roomyTaller: 0.3, roomyFoot: 16, fades: 60, panelMarks: 1.8, disc: 0.5, discMost: 0.46, discSeen: 0.6,
  /** One step to the next, and a small change on the spot. */ go: 900, turn: 560, /** How long the person stays at the moment that matters. */ rest: 2600, frame: 31, /** When one drawing of the person takes over from the other. */ hands: 0.86,
  ring: 17, ringLine: 3.5, halo: 8, line: 3, thin: 2, dash: '5 6', dot: 5, arc: 36, level: 36, known: 6, tagGap: 8, tagHalf: 15, tagRoom: 240, letter: 8.4, heel: 0.05,
  /** How far a finger goes to reach the next step, as a share of the width, and where letting go is enough. */ swipe: 0.72, enough: 0.24, flick: 0.45, slip: 52,
  /** Marks keep their size on a small person, down to here. */ small: 0.5, top: 76, topShort: 74, large: 52, long: 112,
  panel: 0.3, panelShort: 0.25, panelRoomy: 0.16, panelPerson: 1.06, panelWords: 0.47, panelStay: 4200,
  course: 0.37, courseShort: 0.6, courseRoomy: 0.28, courseFit: 1.12, courseAt: 0.71, courseDisc: 0.44,
  /** The drawing of time. */ time: 290, timeShort: 96, timeDot: 6, timeLine: 4, timeName: 52, closer: 0.54,
  /** The soft shape around the body, as shares of how tall the person is. */ shapeSeen: 0.75, shapeHead: 0.095, shapeBody: 0.19, shapeArm: 0.1, shapeLeg: 0.13,
} as const;
export const sizes = {
  tag: { height: 30, borderRadius: 15 }, bit: { height: 4, borderRadius: 2 }, round: { width: 56, height: 56, borderRadius: 28 }, pick: { minHeight: 52, borderRadius: 26 }, lit: { borderRadius: 22 }, next: { borderRadius: 13, minHeight: 26 }, wide: { minWidth: 88 }, side: { width: 52 }, when: { minWidth: 72 }, away: { left: -4000 }, answer: { minHeight: 64, borderRadius: 32 }, corner: { minHeight: 194, paddingRight: 186 }, cornerSmall: { minHeight: 126, paddingRight: 116 }, edge: { borderWidth: 1 }, two: { width: 150, marginLeft: -75 }, names: { width: '56%' as const }, round2: { borderBottomLeftRadius: 32, borderBottomRightRadius: 32 }, part: { minHeight: 48, borderRadius: 24 },
} as const;
