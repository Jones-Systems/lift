// Exact sizes of "Say it". Colors come from the shared Daylight tokens, type from the shared roles.
import { round } from '../shared/tokens';

/** The say line: menu, words, microphone. */
export const bar = { pill: 56, side: 44, gutter: 12, lift: 4 } as const;
export const k = {
  gutter: 20, hair: 1, under: 2, markRadius: 9, markPad: 7, markGap: 7, markTop: 1, rowGap: 7, smallGap: 4,
  panel: { borderTopLeftRadius: round.sheet, borderTopRightRadius: round.sheet, paddingTop: 12, paddingHorizontal: 12 },
  actionGap: 10, head: 44, wide: 560,
  menuBar: { width: 20, height: 2.5, borderRadius: 2 }, menuGap: 6,
  line: { borderRadius: round.card, padding: 8 }, lineGap: 8,
  face: { width: 44, height: 44, borderRadius: 22 }, faceLap: -8, faceEdge: 3,
  row: 68, rowTight: 60, pic: 56, picBig: 132, picHuge: 212, mini: 34, miniLap: -10,
  dayWord: 62, restLine: 30, tick: 26,
  track: { height: 64, borderRadius: 32 }, knob: { width: 56, height: 56, borderRadius: 28, borderWidth: 7 }, knobIn: 4, thin: { height: 44, borderRadius: 22 }, thinKnob: { width: 38, height: 38, borderRadius: 19, borderWidth: 6 }, thinIn: 3,
  corner: 92, cornerShort: 76, cornerRadius: 24,
  step: { height: 6, borderRadius: 3 }, stepGap: 3, setGap: 2,
  wave: 120, waveLow: 40, waveBar: { width: 6, borderRadius: 3 }, waveGap: 5,
  chart: 168, chartShort: 120, cap: 7, barGap: 5, barLeast: 3,
  week: { width: 30, height: 30, borderRadius: 15 },
  body: 190, person: 320, personShort: 210, figure: 300,
  scrim: { opacity: 0.6 }, dim: { opacity: 0.28 }, gone: { opacity: 0 }, pressed: { opacity: 0.65 },
  noRing: { outlineWidth: 0, outlineColor: 'transparent' }, effect: 64, breath: { width: 250, height: 250, borderRadius: 125 }, breathSpot: { left: -52, top: -62 }, breathSmall: { width: 150, height: 150, borderRadius: 75 }, breathSmallSpot: { left: -34, top: -38 },
  picSmall: 46, sliver: 96,
  input: { minHeight: 44 }, inputBig: { minHeight: 132 },
} as const;
/** The few words that are larger than any role: a set's two numbers, a rest, an answer. */
export const huge = {
  number: { fontSize: 68, lineHeight: 72, letterSpacing: -2 }, numberSmall: { fontSize: 50, lineHeight: 54, letterSpacing: -1.5 },
  rest: { fontSize: 104, lineHeight: 104, letterSpacing: -5 }, restSmall: { fontSize: 64, lineHeight: 66, letterSpacing: -3 },
  word: { fontSize: 76, lineHeight: 80, letterSpacing: -3 }, wordSmall: { fontSize: 56, lineHeight: 60, letterSpacing: -2 },
} as const;
