// Measures for the pages whose answers are part of the picture: plates to load, cushions to stack, a dumbbell to flip.
export const pick = {
  /** Start: the plates grow with the answer, and the rows step in and out so nothing lines up like a form. */
  plate: [88, 106, 124], plateSmall: 0.82, plateRoomy: 0.76,
  indent: [0, 22, 6], rowGap: 2,
  hub: 38, hubEdge: 4,
  hero: 176, heroPad: 5, heroSmall: 112, barWide: 0.9, barSmall: 200,
  flagInset: 2, flagRadius: 38, flagFrom: 0.9,
  roll: 240, rollFrom: -30,
  /** Care: even chips with a swatch of their cushion, and the still lifes. */
  swatch: 32, chipLeft: 8, chipRight: 13, chipGapX: 6, chipGapY: 5,
  pile: 100, pileSmall: 77, pileWide: 0.6, pileShape: 0.53,
  answerTall: 70, answerRadius: 28, answerGap: 9,
  stillPile: 132, stillWide: 350, stillShort: 260, mug: 0.6, mugFoot: -1, bench: 30,
  restPile: 78, restWide: 158, restSink: -4, restName: 0.72, restLead: 1.18, blankets: 44,
  notice: 26,
  /** You: the dumbbell with a stamp. */
  headTall: 128, handle: 38, cap: 9, show: 13, stampPad: 10, stampRadius: 20, numberSpace: 0.6, stampMin: 88, stampTuck: -14,
  /** An unchosen end in evening light: lighter than any page, dark enough for the words on it. */
  dusk: '#2C4A50',
  stampSize: 1.02, stampMax: 46, stampFrom: 78, perspective: 600, stampTilt: '-3deg',
  nameMin: 16, nameWide: 0.56, titleWide: 0.6, wordWide: 0.62,
  quietRadius: 30, quietPad: 20,
  footMin: 60,
} as const;
