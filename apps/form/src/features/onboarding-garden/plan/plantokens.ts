// Numbers and extra tones that only the plan, the first workout and the guided first set use. Shared ones are in ../tokens.ts.
export const plan = {
  /** The plant label and day stakes stuck in the ground of the picture. */
  sign: { postW: 5, postH: 26, padX: 12, padY: 7, tilt: -3, edge: 1.5 },
  stake: { postW: 4, postH: 11, padX: 7, padY: 2, radius: 8, minW: 34, tuck: 6 },
  /** See it grow: the sun rolls along a stem, one stop per week. */
  ahead: { row: 48, sun: 46, sunHalo: 66, stop: 26, line: 5, labelGap: 0 },
  /** The opened workout, a slip of seed-packet paper. */
  slip: { corners: [30, 20, 38, 24], pad: 16, flower: 58, wave: 9, bleed: 6 },
  /** A movement on the vine. */
  row: { minHeight: 58, gutter: 46, leaf: 44, padY: 6, stem: 3.5, push: -22, pushStep: 26 },
  panel: { corners: [10, 34, 26, 34], pad: 14, figure: 188, figureSmall: 158, gap: 14 },
  /** Set steps are leaves: two round corners, two tight ones, and each a little bigger than the last. */
  set: { padX: 14, padY: 9, minW: 82, grow: 5, round: 24, tight: 7, step: 60 },
  cue: { dot: 9 },
  packet: { width: 168, pad: 14, lap: -10, flower: 46, corners: [[26, 16, 30, 18], [18, 28, 16, 30], [28, 20, 22, 32]], tilts: [-2.2, 1.6, -1.1, 2.1] },
  /** First workout: leaves on both sides of one vine. */
  vine: { column: 40, drop: 34, gap: 12, stem: 4.5, leaf: 30, pad: 12, tail: 26 },
  /** The guided first set. */
  set1: {
    flowerShare: 0.62, flowerMax: 268, flowerMin: 132, countGap: 2, timer: 48, window: 0.27, moundW: 1.36, ringPad: 8,
    pulse: 1.05, bow: 0.94, away: 620,
  },
  fig: { line: 3, shadow: 0.2 },
  help: { input: 88, inputRadius: 20, inputPad: 14 },
  mark: { small: 26, mid: 32, big: 40 },
  key: { mark: 44, rowGap: 14 },
  hair: 1.5,
  strong: 2.5,
  faint: 0.6,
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
} as const;
