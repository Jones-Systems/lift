// The look of the ten versions. Standard is the app as it is (Open Mat's own type, green and paper). Refined and clinical
// are small shifts of it: type, spacing and one accent. Every visual value of the set lives here.
import { tokens as openMat } from '../../../variants/a/tokens';

export type Role = 'title' | 'head' | 'body' | 'strong' | 'small' | 'button' | 'num' | 'numM' | 'numS' | 'tab';
type Type = { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing: number };
const type = (fontFamily: string, fontSize: number, lineHeight: number, letterSpacing = 0): Type => ({ fontFamily, fontSize, lineHeight, letterSpacing });

export type Skin = {
  id: 'standard' | 'refined' | 'clinical';
  paper: string; panel: string; quiet: string; ink: string; soft: string; accent: string; pressed: string; onAccent: string; line: string; edge: string; band: string;
  gutter: number; gap: number; radius: number; button: number; type: Record<Role, Type>;
};

const B = 'Bricolage700', A4 = 'AtkinsonNext400', A6 = 'AtkinsonNext600', A7 = 'AtkinsonNext700';

export const skins: Record<Skin['id'], Skin> = {
  standard: {
    id: 'standard', paper: '#fcfbf7', panel: '#ffffff', quiet: '#e4ecee', ink: '#193d38', soft: '#506d65', accent: '#0b6957', pressed: '#084f42', onAccent: '#ffffff',
    line: '#e2e6e0', edge: '#759087', band: '#cfe3dc', gutter: 24, gap: 16, radius: 28, button: 58,
    type: { title: type(B, 34, 38, -0.4), head: type(B, 24, 29, -0.2), body: type(A4, 17, 24), strong: type(A6, 17, 24), small: type(A4, 16, 22), button: type(A7, 18, 24), num: type(B, 56, 60, -1), numM: type(A7, 32, 38), numS: type(A7, 21, 26), tab: type(A6, 11, 14) },
  },
  refined: {
    id: 'refined', paper: '#faf6ee', panel: '#fffdf8', quiet: '#eee8db', ink: '#26343a', soft: '#5b6568', accent: '#23505c', pressed: '#193b44', onAccent: '#ffffff',
    line: '#e5dece', edge: '#8a8f88', band: '#d9e2df', gutter: 28, gap: 20, radius: 24, button: 60,
    type: { title: type('Newsreader500', 38, 44, -0.4), head: type('Newsreader500', 27, 34, -0.2), body: type(A4, 19, 28), strong: type(A6, 19, 28), small: type(A4, 17, 24), button: type(A6, 19, 26), num: type('Newsreader400', 64, 70, -1), numM: type('Newsreader500', 36, 42), numS: type('Newsreader500', 25, 32), tab: type(A6, 11, 14) },
  },
  clinical: {
    id: 'clinical', paper: '#f7fafc', panel: '#ffffff', quiet: '#e5edf3', ink: '#1c3242', soft: '#51687a', accent: '#23638f', pressed: '#1a4c6e', onAccent: '#ffffff',
    line: '#dbe5ec', edge: '#7890a1', band: '#cfe0ec', gutter: 20, gap: 12, radius: 20, button: 54,
    type: { title: type(A7, 28, 34, -0.3), head: type(A7, 20, 26), body: type(A4, 16, 22), strong: type(A6, 16, 22), small: type(A4, 16, 21), button: type(A7, 17, 22), num: type(A7, 60, 64, -1.5), numM: type(A7, 30, 36, -0.4), numS: type(A7, 20, 25), tab: type(A6, 11, 14) },
  },
};

export const k = {
  target: 48, icon: 22, iconBig: 24, iconSmall: 18, stroke: 1.5, hair: 1, pill: 999, tabs: 62, tabPill: 56, tabPillHigh: 32, homeWide: 144, homeHigh: 5,
  safeTop: openMat.layout.viewport.safeTop, safeBottom: openMat.layout.viewport.safeBottom, shortTop: 14, shortBottom: 10, short: 740,
  island: [125, 36, 11], status: 40, faded: 0.42, rise: 10, moveMs: 260, settleMs: 60, revealTop: 96, fadeMs: 160, large: 1.35, numberCap: 1.5, tabCap: 1.2, display: 44, displayCap: 1.12,
  key: 58, keyShort: 46, dot: 12, field: 88, screen: '#dfe6dd', screenInk: '#232b28', desk: '#d8dcd6', cuff: '#f3f4f1', cuffLine: '#b9c0ba', paperLine: '#d9d6cc', clear: '#00000000',
  shadow: '0 6px 24px #193d3814', lcd: 'BarlowSemiCondensed700', island0: '#000000', sheet: '#ffffff',
} as const;

/** Sizes that belong to one place only. Kept here so that every visual value of the set can be read, and changed, together. */
export const look = {
  lockClock: { fontSize: 84, lineHeight: 92 }, goRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }, cuffDesk: { borderRadius: 24, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, cuffEdge: { borderWidth: 1 }, nameLine: { flex: 1, borderBottomWidth: 1, minHeight: 20 }, half: { flexGrow: 1, flexShrink: 1 },
  foldRow: { flexDirection: 'row', alignItems: 'center', gap: 8 }, addRow: { flexDirection: 'row', alignItems: 'center', gap: 10 }, oneLine: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, minHeight: 60 }, twoLines: { minHeight: 48 },
  planDay: { width: 46 }, dateRow: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 58 }, dateNumber: { width: 54 }, stripDay: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 12, borderRadius: 20, borderWidth: 2 }, stripRoomy: { fontSize: 15, lineHeight: 20 }, visitRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }, stripGap: { marginRight: 18 },
  noteSend: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' }, quietWeeks: { paddingVertical: 22 }, noteLine: { justifyContent: 'center', paddingVertical: 4 }, noteOpen: { borderLeftWidth: 2 },
  sheet: { width: 168, minHeight: 208, borderRadius: 10, padding: 16, gap: 6 }, sheetOn: { borderWidth: 2 }, sheetOff: { borderWidth: 1 }, haveRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72 }, desk: { borderRadius: 24, padding: 22 }, lab: { padding: 18, gap: 10, borderRadius: 3 }, labRow: { borderTopWidth: 1, paddingTop: 8 },
  glare: { position: 'absolute', opacity: 0.96, transform: [{ rotate: '14deg' }] },
  topRule: { borderTopWidth: 1 }, restClock: { fontSize: 92, lineHeight: 100 }, fill: { position: 'absolute', left: 0, right: 0, bottom: 0 }, skip: { flex: 1.7 },
  letter: { fontFamily: 'Newsreader400', fontSize: 22, lineHeight: 33 }, letterCard: { padding: 24, gap: 8 }, sentence: { paddingVertical: 8, borderRadius: 10, marginHorizontal: -10, paddingHorizontal: 10 }, letterFirst: { marginTop: 10 }, letterHead: { marginTop: 18 }, barLink: { paddingRight: 8 },
  question: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, borderTopWidth: 1, paddingVertical: 8 }, answer: { fontSize: 32, lineHeight: 39 }, pinned: { padding: 22, gap: 8 },
  leave: { justifyContent: 'center', minWidth: 48 }, segment: { minHeight: 44, borderRadius: 22, paddingHorizontal: 18, justifyContent: 'center' }, keySide: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 24 }, keys: { gap: 6 }, keyRow: { flexDirection: 'row', gap: 6 }, key: { flex: 1, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1 }, keyOff: { opacity: 0.3 }, keyNote: { alignSelf: 'stretch', marginTop: 8 }, bigDigits: { fontSize: 76, lineHeight: 80 }, bigDigitsShort: { fontSize: 58, lineHeight: 62 },
  track: { height: 22, justifyContent: 'center' }, rail: { height: 2, borderRadius: 1 }, band: { position: 'absolute', height: 12, borderRadius: 6 }, mark: { position: 'absolute', width: 4, height: 22, borderRadius: 2, marginLeft: -2 },
  listRow: { borderTopWidth: 1, paddingVertical: 12, gap: 6 }, listHead: { borderBottomWidth: 1, paddingBottom: 6 }, listFound: { padding: 18, gap: 4 },
  weekDay: { width: 58 }, moveDay: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16, alignItems: 'center' }, seconds: { fontSize: 120, lineHeight: 132, marginTop: 20 },
} as const satisfies Record<string, object>;
