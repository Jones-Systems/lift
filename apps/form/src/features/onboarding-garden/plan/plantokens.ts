// Numbers and extra tones that only the plan, the first workout and the guided first set use. Shared ones are in ../tokens.ts.
export const plan = {
  /** The plant label and day stakes stuck in the ground of the picture. */
  sign: { postW: 5, postH: 20, postTall: 44, spare: 0.4, padX: 10, padY: 5, edge: 1.5, side: 8 },
  stake: { postW: 4, postH: 11, padX: 7, padY: 2, radius: 8, minW: 34, tuck: 6 },
  /** The weeks ahead: a plain round marker slides along a stem, one stop per week. */
  ahead: { row: 48, marker: 32, ring: 6, stops: [20, 25, 30, 35, 40], line: 5 },
  /** A workout, on a slip of seed-packet paper. Closed ones have uneven corners and lie a little to one side. */
  slip: { corners: [24, 30, 38, 26], closed: [[26, 16, 30, 18], [18, 28, 16, 30], [28, 20, 22, 32]], pad: 16, top: 4, bleed: 5, head: 72, flower: 50, bud: 38, aside: 16 },
  /** A movement on the vine. */
  row: { minHeight: 58, gutter: 46, leaf: 44, padY: 6, stem: 3.5, push: -22, pushStep: 26 },
  panel: { corners: [10, 34, 26, 34], pad: 14, figure: 172, figureWide: 230, gap: 14 },
  /** Set steps are leaves: two round corners, two tight ones, and each a little bigger than the last. */
  set: { padX: 10, padY: 8, grow: 4, round: 26, tight: 7, step: 60, wide: 120 },
  cue: { dot: 9, drop: 7 },
  /** First workout: leaves on both sides of one vine. */
  vine: { column: 40, drop: 34, gap: 12, stem: 4.5, leaf: 30, pad: 12, tail: 26 },
  /** The guided first set. */
  set1: { flowerShare: 0.64, flowerShareLarge: 0.48, flowerTall: 252, flowerMedium: 196, flowerShort: 150, act: 72, bow: 0.96, away: 3000, poseLabel: 0.1, timed: 8000 },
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
  standard: { sky: '#CFE8E9', skyDeep: '#B8DFE2', ground: '#9CC98F', groundDeep: '#7FB98A', floor: '#E9CB9C', floorDeep: '#D2AE7A', skirting: '#F3F8F4', stone: '#D9D3C3', stoneDeep: '#BDB6A4', bark: '#9A7355', barkDeep: '#7B583F', wood: '#D99A5B', woodDeep: '#A9683A', wall: '#F3D9BE', wallDeep: '#DDB592', iron: '#193D38', ironLight: '#5B8D83', band: '#0B6957',
    skin: '#DCA07D', skinDeep: '#BF8060', hair: '#6B5D54', hairLight: '#A2968B', top: '#BF6448', topLight: '#CC7454', topDeep: '#984A34',
    trousers: '#355B70', trousersDeep: '#27475A', shoe: '#2C4B49', shoeDeep: '#213B3A', sole: '#F3EBDA', soleDeep: '#D8CDB6' },
  clear: { sky: '#F1FAFB', skyDeep: '#D9EFF2', ground: '#9CCBA2', groundDeep: '#1F6A3F', floor: '#EBD0A0', floorDeep: '#8A5A33', skirting: '#FFFFFF', stone: '#D5DCD8', stoneDeep: '#6D7A74', bark: '#7B583F', barkDeep: '#4A3324', wood: '#B9793C', woodDeep: '#6E3F1C', wall: '#F0D8BD', wallDeep: '#8A5A33', iron: '#0A2420', ironLight: '#3F6B62', band: '#07503F',
    skin: '#D2906B', skinDeep: '#A8694A', hair: '#4A3D36', hairLight: '#8E8178', top: '#A84A2F', topLight: '#BC5C3E', topDeep: '#7D3420',
    trousers: '#264A5E', trousersDeep: '#183546', shoe: '#132E2C', shoeDeep: '#0A2420', sole: '#FFFFFF', soleDeep: '#D5DCD8' },
} as const;

export const planMotion = {
  /** Day labels and the look-ahead come up just as the view settles. */
  planted: { early: 60, rise: 260, depth: 12 },
  /** A leaf unfolding from its stem. */
  unfold: { damping: 20, stiffness: 170, mass: 0.7 },
  /** Slips below a leaf that has just opened are nudged down and settle. */
  push: { damping: 20, stiffness: 210, mass: 0.6 },
  roll: { damping: 22, stiffness: 190, mass: 0.7 },
  sprout: { damping: 20, stiffness: 190, mass: 0.6 },
  nod: { damping: 19, stiffness: 220, mass: 0.6 },
  /** The marker moves a little once so it looks like something you can slide. */
  hint: { wait: 1100, out: 420, reach: 0.14 },
  /** The finished flower turns as it settles, then breathes while you catch yours. */
  proud: { turn: 9, breathe: 3200, swell: 0.02, sway: 1 },
} as const;
