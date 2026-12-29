// Every colour and size of the ten community layouts. Type and spacing come from the app's own tokens.
import { StyleSheet } from 'react-native';
import { t } from '../../../variants/a/theme';

export const c = {
  paper: '#fcfbf7', ink: '#193d38', soft: '#4a665f', green: '#0b6957', lip: '#084f42', mist: '#e4ecee', deep: '#d2dee1', white: '#ffffff',
  sage: '#dbe7e1', line: '#c3d0d1', clear: '#ffffff00', veil: '#193d3859', glass: '#fcfbf7eb', shadow: '#193d38',
} as const;

/** What stands behind and under the 3D body. The floor is only a shade deeper than the page. */
export const groundLook = {
  mist: { sky: ['#e4ecee', '#e4ecee'], disc: '#e4ecee', mat: '#d0dcdf', matEdge: '#bfcdd1' },
  paper: { sky: ['#fcfbf7', '#fcfbf7'], disc: '#fcfbf7', mat: '#e4ecee', matEdge: '#d2dee1' },
  sage: { sky: ['#dbe7e1', '#dbe7e1'], disc: '#dbe7e1', mat: '#c8d8d0', matEdge: '#b6c9c0' },
} as const;
/** Muted everyday training clothes. */
export const bodyLook = {
  main: ['#0b6957', '#0b6957', '#0b6957'], help: ['#0b6957', '#0b6957', '#0b6957'], halo: ['#0b6957', '#0b6957'],
  skin: '#c99072', blush: '#c5866a', hair: '#6d6762', face: '#3a302c', top: '#6f8c88', trim: '#67837f', shorts: '#41575d', sock: '#e6e8e3', shoe: '#7d8c90', sole: '#eceeea',
  shadeTint: '#94868a', shadow: '#2f4a4c', shade: 0.26, steel: '#dfe7ea', plate: '#41575d', plateInner: '#6f8c88', bench: '#41575d',
} as const;

const g = t.space;
export const z = {
  gutter: 24, target: 48, big: 58, lip: 3, mark: 44, markBig: 64, markSmall: 34, pill: 30, sheet: 28, card: 22, small: 14, tab: 58, tabMark: 30, tabWide: 56, icon: 22, iconSmall: 18, hair: 1, stroke: 2, dot: 10,
  faded: 0.45, pressed: 0.72, most: 440, tallest: 956, short: 700, shortTop: 20, shortBottom: 8, set: 76, setHigh: 64, field: 50, fieldTall: 96, underline: 3, spineDay: 52, sheetTall: '88%', desk: 296, doing: 262, list: 204, listShort: 104, words: 138, deskTall: '56%', half: '50%', full: '100%',
  lead: 26, leadMost: 1.35, leadLine: 1.27, mapRoomy: 380, stage: 0.4, stageMid: 0.29, stagePerson: 0.33, stageLow: 0.23, stageShort: 0.32, nameLeast: 20, nameLarge: 30, nameMost: 60, nameFit: 0.78, nameLead: 1.12, quote: 28, quoteHigh: 36, vast: 64, vastHigh: 64, peek: 26,
} as const;
export const ms = { quick: 180, move: 420 } as const;

export const st = StyleSheet.create({
  cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, middle: { alignItems: 'center', justifyContent: 'center' }, fill: { flex: 1 }, shrink: { flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: g.s12 }, top: { flexDirection: 'row', alignItems: 'flex-start', gap: g.s12 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: g.s8 }, between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: g.s12 },
  gutter: { paddingHorizontal: z.gutter }, soft: { color: c.soft }, green: { color: c.green }, white: { color: c.white }, center: { textAlign: 'center' },
  g4: { gap: g.s4 }, g8: { gap: g.s8 }, g12: { gap: g.s12 }, g16: { gap: g.s16 }, g20: { gap: g.s20 }, g24: { gap: g.s24 }, mt4: { marginTop: g.s4 }, mt8: { marginTop: g.s8 }, mt12: { marginTop: g.s12 }, mt16: { marginTop: g.s16 }, mt24: { marginTop: g.s24 },
  pb8: { paddingBottom: g.s8 }, pb16: { paddingBottom: g.s16 }, pb24: { paddingBottom: g.s24 }, pt8: { paddingTop: g.s8 }, pt16: { paddingTop: g.s16 }, pt24: { paddingTop: g.s24 },
  loose: { flexWrap: 'wrap' }, strike: { textDecorationLine: 'line-through' }, pressed: { opacity: z.pressed }, faded: { opacity: z.faded },
  lift: { shadowColor: c.shadow, shadowOpacity: 0.1, shadowRadius: 24, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
});
