// Colours, sizes and type for this flow. Two lights: paper while the workout is as it was kept, and a quiet blue-grey
// while changes are waiting. Changed rows stay light, so what is different is what stands out.
import type { Look } from '../../../variants/d/body/looks';

export const c = {
  paper: '#fcfbf7', mist: '#e4ecee', card: '#fcfbf7', ink: '#193d38', soft: '#47605b', green: '#0b6957', greenDown: '#08503f', onGreen: '#ffffff',
  /** Coach while it is listening or working. */ deep: '#163732', onDeep: '#fcfbf7', onDeepSoft: '#b9ccc7', deepButton: '#2b504a',
  /** Only where something needs attention. */ alert: '#9a3f1c',
  field: '#ffffff', fieldLine: '#7d938e', wash: '#e4ecee', washDown: '#d3dfe1', clear: 'transparent',
} as const;

export const s = {
  s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s16: 16, s20: 20, s24: 24,
  target: 44, button: 54, field: 50, icon: 20, iconSmall: 18, line: 1.5,
  cardRadius: 20, stripRadius: 26, pill: 27, chip: 22, stage: 196, message: 30, maxWidth: 480, status: 20, statusSmallest: 700, faint: 0.42, pressed: 0.6, aside: 0.5, arriving: 0.15,
  undoWidth: 84,
} as const;

/** One title face, used once a screen for the minutes; everything else is the reading face. */
export const type = {
  number: { fontFamily: 'Bricolage700', fontSize: 40, lineHeight: 46, letterSpacing: -0.8 },
  title: { fontFamily: 'Bricolage700', fontSize: 30, lineHeight: 35, letterSpacing: -0.4 },
  name: { fontFamily: 'AtkinsonNext600', fontSize: 19, lineHeight: 24 },
  say: { fontFamily: 'AtkinsonNext600', fontSize: 18, lineHeight: 24 },
  hear: { fontFamily: 'AtkinsonNext600', fontSize: 21, lineHeight: 28 },
  body: { fontFamily: 'AtkinsonNext400', fontSize: 17, lineHeight: 23 },
  button: { fontFamily: 'AtkinsonNext600', fontSize: 18, lineHeight: 24 },
  chip: { fontFamily: 'AtkinsonNext600', fontSize: 16, lineHeight: 22 },
} as const;
export type TypeName = keyof typeof type;
/** The number is large already, so it grows less than reading text does. */
export const growth: Record<TypeName, number> = { number: 1.35, title: 1.35, name: 1.6, say: 1.6, hear: 1.6, body: 1.7, button: 1.5, chip: 1.5 };

export const time = { think: 520, step: 260, steps: 1500, word: 210, settle: 260, afterWords: 800, noMicrophone: 6000, hold: 6000 } as const;
export const easing = 'cubic-bezier(0.2, 0.7, 0.2, 1)';

/** The 3D person in plain clothes and even light, on a floor the colour of the room. */
export const look: Look = {
  sky: ['#cfdcdc', '#cfdcdc'], disc: '#cfdcdc', mat: '#cfdcdc', matEdge: '#cfdcdc',
  main: ['#e2a48c', '#d47f66', '#c4654c'], help: ['#a9c6c4', '#7fa9a6', '#5d8d8a'], halo: ['#d47f66', '#7fa9a6'],
  skin: '#c08a6c', blush: '#c08a6c', hair: '#3a302d', face: '#2b2523', top: '#3f5f63', trim: '#3f5f63', shorts: '#26403f', sock: '#dfe3df', shoe: '#55686a', sole: '#e9ece8',
  shadeTint: '#8a8582', shadow: '#254a4a', shade: 0.24,
  steel: '#c9d1d2', plate: '#2f4446', plateInner: '#56696b', bench: '#4b6063',
};
