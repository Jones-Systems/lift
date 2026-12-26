// Measures for the pages whose answers are part of the picture: plates to load, cushions to stack, a dumbbell to flip.
export const pick = {
  /** Start: plates standing on one floor, a little larger with each answer. Drawn in a square box. */
  plateSize: 102, plateSmall: 0.86, plateRoomy: 0.94, plateBox: 108, plateFloor: 102, plateRound: [38, 41, 44], plateStep: 8.5, platePrint: 0.48, printSpace: 0, plateKg: ['2', '5', '10'],
  rowGap: 4,
  hub: 34, hubEdge: 3,
  hero: 190, heroPad: 5, heroSmall: 112, barWide: 0.9, barSmall: 200,
  flagInset: 2, flagRadius: 22, flagFrom: 1.02,
  /** Care: even chips with a swatch of their cushion, and the still lifes. */
  swatch: 32, chipLeft: 8, chipRight: 13, chipGapX: 6, chipGapY: 5,
  pile: 74, pileSmall: 77, pileWide: 0.6, pileShape: 0.53,
  answerTall: 70, answerRadius: 28, answerGap: 9,
  stillPile: 132, stillWide: 350, stillShort: 260, mug: 0.6, mugFoot: -1, bench: 30,
  restPile: 78, restWide: 158, restSink: -4, restName: 0.72, restLead: 1.18, blankets: 44,
  notice: 26,
  /** You: the kit-bag tag, the dumbbell with a label, and body weight. */
  tagTall: 128, strap: 20, tagCut: 24, tagEye: 24, tagLeft: 44, tagInset: 14, tagPad: 10, lineTall: 54, lineEdge: 1.5,
  headTall: 134, bevel: 16, handle: 22, cap: 11, show: 15, stampPad: 8, stampRadius: 6, stampEdge: 2, numberSpace: 0.6, stampMin: 84, stampTuck: -14,
  /** An unchosen end in evening light: lighter than any page, dark enough for the words on it. */
  dusk: '#2C4A50',
  stampSize: 0.94, stampMax: 42, stampFrom: 70, perspective: 600,
  nameMin: 16, nameWide: 0.56, titleWide: 0.6, wordWide: 0.62,
  quietRadius: 22, quietPad: 20, footMin: 60, fieldRadius: 12, fieldEdge: 1.5, weightDigits: 4, weightMax: 40,
} as const;
