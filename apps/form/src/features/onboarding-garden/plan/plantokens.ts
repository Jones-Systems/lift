// Numbers and extra tones that only the plan, the first workout and the guided first set use. Shared ones are in ../tokens.ts.
export const plan = {
  /** The plant label and day stakes stuck in the ground of the picture. */
  sign: { postW: 5, postH: 20, postTall: 44, padX: 9, padY: 5, tilt: -3, edge: 1.5, side: 8 },
  stake: { postW: 4, postH: 11, padX: 7, padY: 2, radius: 8, minW: 34, tuck: 6 },
  /** See it grow: the sun rolls along a stem, one stop per week. */
  ahead: { row: 48, sun: 46, stops: [20, 25, 30, 35, 40], line: 5 },
  /** The opened workout, a slip of seed-packet paper. */
  slip: { corners: [24, 26, 38, 26], pad: 16, top: 4, bleed: 5 },
  /** A movement on the vine. */
  row: { minHeight: 58, gutter: 46, leaf: 44, padY: 6, stem: 3.5, push: -22, pushStep: 26 },
  panel: { corners: [10, 34, 26, 34], pad: 14, figure: 172, figureWide: 230, gap: 14 },
  /** Set steps are leaves: two round corners, two tight ones, and each a little bigger than the last. */
  set: { padX: 10, padY: 8, grow: 4, round: 26, tight: 7, step: 60, wide: 120 },
  cue: { dot: 9, drop: 7 },
  packet: { open: 236, width: 158, slide: 34, minHeight: 78, pad: 14, lap: -4, flower: 52, share: 0.74, shareWide: 0.86, narrow: 375, small: 40, top: [28, 24, 0, 0], corners: [[26, 16, 30, 18], [18, 28, 16, 30], [28, 20, 22, 32]], tilts: [-2.2, 1.8, -1.4, 2.2] },
  /** First workout: leaves on both sides of one vine. */
  vine: { column: 40, drop: 34, gap: 12, stem: 4.5, leaf: 30, pad: 12, tail: 26 },
  /** The guided first set. */
  set1: { flowerShare: 0.64, flowerShareLarge: 0.48, flowerTall: 252, flowerMedium: 196, flowerShort: 150, act: 72, bow: 0.94, away: 1500, poseLabel: 0.2, timed: 8000 },
  /** A second choice in smaller letters, with a full-size target. */
  link: { padX: 14, radius: 24 },
  help: { input: 88, inputRadius: 20, inputPad: 14 },
  mark: { small: 26, mid: 32, big: 40 },
  key: { mark: 44, rowGap: 14 },
  hair: 1.5,
  strong: 2.5,
} as const;

/** Figure scenery, in the same paper family as the garden. */
export const scenery = {
  standard: { sky: '#CFE8E9', skyDeep: '#B8DFE2', ground: '#9CC98F', groundDeep: '#7FB98A', wood: '#D99A5B', woodDeep: '#A9683A', wall: '#F3D9BE', wallDeep: '#DDB592', iron: '#193D38', ironLight: '#5B8D83', band: '#C8432A' },
  clear: { sky: '#F1FAFB', skyDeep: '#D9EFF2', ground: '#9CCBA2', groundDeep: '#1F6A3F', wood: '#B9793C', woodDeep: '#6E3F1C', wall: '#F0D8BD', wallDeep: '#8A5A33', iron: '#0A2420', ironLight: '#3F6B62', band: '#A32E1A' },
} as const;

export const planMotion = {
  /** A leaf unfolding from its stem. */
  unfold: { damping: 14, stiffness: 170, mass: 0.7 },
  /** Slips below a leaf that has just opened are nudged down and settle. */
  push: { damping: 13, stiffness: 210, mass: 0.6 },
  roll: { damping: 17, stiffness: 190, mass: 0.7 },
  sprout: { damping: 11, stiffness: 190, mass: 0.6 },
  nod: { damping: 7, stiffness: 240, mass: 0.6 },
  /** The sun rocks once so it looks like something you can move. */
  hint: { wait: 1100, out: 260, reach: 0.16 },
  /** The finished flower turns as it settles, then breathes while you catch yours. */
  proud: { turn: 26, breathe: 2300, swell: 0.03, sway: 2.2 },
} as const;
