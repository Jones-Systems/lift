// Measures for the pages whose answers are part of the picture: plates to load, cushions to stack, a dumbbell to flip.
export const pick = {
  /** Start: the plates grow with the answer, and the rows step in and out so nothing lines up like a form. */
  plate: [88, 106, 124], plateSmall: 0.82, plateRoomy: 0.76,
  indent: [0, 22, 6], rowGap: 2,
  hub: 38, hubEdge: 4,
  hero: 176, heroPad: 5, heroSmall: 112, barWide: 0.9, barSmall: 200,
  flagInset: 2, flagRadius: 38, flagFrom: 0.9,
  roll: 240, rollFrom: -30,
  /** Care: cushions with words on. */
  tilt: ['-1.6deg', '1.2deg', '-0.6deg', '1.8deg', '-1.2deg', '0.8deg', '-1.8deg', '1deg', '-0.8deg'],
  drop: [0, 5, 2, 7, 0, 4, 1, 6, 2],
  cushionGapX: 7, cushionGapY: 5, cushionPadX: 12, cushionPadY: 9,
  tagRadius: 15, tagPadX: 8, tagPadY: 5, cushionMin: 64,
  pile: 118, pileSmall: 77, pileWide: 0.62, pileCheck: 0.8,
  noneRadius: 22,
  checkArt: 98,
  /** The bed the resting moves sleep in. */
  bedRadius: 26, bedPad: 14, bedTop: 40, bedTuck: 20, blanket: 76, bedTagRadius: 22, bedTilt: ['-2deg', '1.6deg', '-1deg', '2.2deg', '-1.6deg', '1.2deg'],
  moon: 54, notice: 26,
  /** You: the dumbbell with a stamp. */
  headTall: 128, handle: 38, cap: 9, show: 13, stampPad: 10, stampRadius: 20, numberSpace: 0.6, stampMin: 88, stampTuck: -26,
  /** An unchosen end in evening light: lighter than any page, dark enough for the words on it. */
  dusk: '#2C4A50',
  stampSize: 1.02, stampMax: 46, stampFrom: 78, perspective: 600, stampTilt: '-3deg',
  nameMin: 16, nameWide: 0.56, titleWide: 0.6, wordWide: 0.62,
  badge: 28, badgeOut: -9,
  quietRadius: 30, quietPad: 20,
  footMin: 60,
} as const;
