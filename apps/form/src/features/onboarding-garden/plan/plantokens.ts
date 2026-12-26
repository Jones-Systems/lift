// Numbers and extra tones that only the plan, the first workout and the guided first set use. Shared ones are in ../tokens.ts.
export const plan = {
  /** The label on the picture that opens the key, and the day labels under the flowers. */
  sign: { padX: 12, padY: 7, radius: 12, side: 10, lift: 34, spare: 0.4, spareClear: 0.65 },
  stake: { padX: 7, padY: 2, radius: 8, minW: 34, tuck: 6 },
  /** The weeks ahead: a round marker slides along a plain line, one stop per week. */
  ahead: { row: 40, marker: 28, ring: 5, stop: 9, line: 3 },
  /** A workout sheet. Every sheet and panel shares one soft corner. */
  slip: { radius: 18, pad: 16, top: 4, bleed: 6, head: 68, flower: 44, bud: 34 },
  /** A movement on the stem. */
  row: { minHeight: 56, gutter: 38, leaf: 20, padY: 6, stem: 2, sway: 3, push: -10, pushStep: 22 },
  panel: { radius: 14, pad: 14, figure: 172, figureWide: 230, gap: 14 },
  set: { padX: 8, padY: 9, radius: 12, step: 45, wide: 120, rise: 6 },
  cue: { dot: 6, drop: 9 },
  /** First workout: a tick of leaf for each movement down one stem. */
  vine: { minHeight: 50 },
  /** The guided first set. */
  set1: { flowerShare: 0.6, flowerShareLarge: 0.48, flowerTall: 236, flowerMedium: 188, flowerShort: 146, act: 68, press: 0.985, glow: 1.5, poseLabel: 0.1, timed: 8000 },
  /** A second choice in smaller letters, with a full-size target. */
  link: { padX: 14, radius: 24 },
  help: { input: 88, inputRadius: 14, inputPad: 14 },
  key: { mark: 40, rowGap: 14 },
  /** Lines that take turns lie on the same spot: each gives back the width it takes. */
  steady: { width: '100%', giveBack: '-100%' },
  hair: 1.5,
  strong: 2.5,
} as const;

/** Figure scenery, in the same paper family as the garden. */
export const scenery = {
  standard: { sky: '#DDE8E3', skyDeep: '#C9DAD4', ground: '#A9C39C', groundDeep: '#8BAB86', floor: '#DCC29A', floorDeep: '#C4A677', skirting: '#EFF3EC', stone: '#D9D3C3', stoneDeep: '#BDB6A4', bark: '#9A7355', barkDeep: '#7B583F', wood: '#BE8A57', woodDeep: '#8D6240', wall: '#E8DCC8', wallDeep: '#D0BC9C', iron: '#193D38', ironLight: '#5B8D83', band: '#0B6957',
    skin: '#DCA07D', skinDeep: '#BF8060', hair: '#6B5D54', hairLight: '#A2968B', top: '#AE5C44', topLight: '#BA6B50', topDeep: '#8A4835',
    trousers: '#355B70', trousersDeep: '#27475A', shoe: '#2C4B49', shoeDeep: '#213B3A', sole: '#F3EBDA', soleDeep: '#D8CDB6' },
  clear: { sky: '#EDF4F2', skyDeep: '#D5E2DE', ground: '#9CCBA2', groundDeep: '#1F6A3F', floor: '#EBD0A0', floorDeep: '#8A5A33', skirting: '#FFFFFF', stone: '#D5DCD8', stoneDeep: '#6D7A74', bark: '#7B583F', barkDeep: '#4A3324', wood: '#B9793C', woodDeep: '#6E3F1C', wall: '#F0D8BD', wallDeep: '#8A5A33', iron: '#0A2420', ironLight: '#3F6B62', band: '#07503F',
    skin: '#D2906B', skinDeep: '#A8694A', hair: '#4A3D36', hairLight: '#8E8178', top: '#A84A2F', topLight: '#BC5C3E', topDeep: '#7D3420',
    trousers: '#264A5E', trousersDeep: '#183546', shoe: '#132E2C', shoeDeep: '#0A2420', sole: '#FFFFFF', soleDeep: '#D5DCD8' },
} as const;

export const planMotion = {
  /** Day labels and the look-ahead come up just as the view settles. */
  planted: { early: 60, rise: 260, depth: 10 },
  /** A sheet opening downwards from its own top edge. */
  unfold: { duration: 300, from: 0.9 },
  /** Sheets below one that has just opened are nudged along and settle. */
  push: { damping: 26, stiffness: 210, mass: 0.7 },
  slide: { damping: 28, stiffness: 210, mass: 0.7 },
  sprout: { duration: 240 },
  /** One quiet dip of the flower for each repetition. */
  press: { down: 90, up: 320 },
  /** The marker moves a little once so it looks like something you can slide. */
  hint: { wait: 1100, out: 420, back: 520, reach: 0.12 },
  /** The light warming behind the finished flower. */
  warm: 1600,
} as const;
