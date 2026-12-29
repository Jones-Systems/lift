// Every colour, size and style of the ten layouts, the person's clothes and light included.
import { StyleSheet } from 'react-native';
import type { Exercise } from '../../shared/figure3d/exercise';

export const TONES = {
  paper: { bg: '#fcfbf7', ink: '#193d38', soft: '#48635e', fill: '#e4ecee', press: '#d3dfe1', line: '#193d3826', main: '#0b6957', onMain: '#fcfbf7', link: '#0b6957', lip: '#07493d' },
  mist: { bg: '#e4ecee', ink: '#193d38', soft: '#43605b', fill: '#fcfbf7', press: '#cfdcdf', line: '#193d3829', main: '#0b6957', onMain: '#fcfbf7', link: '#0b6957', lip: '#07493d' },
  /** The one calm full-screen tone, for a side or a person that is chosen or working. */
  sage: { bg: '#cfe1da', ink: '#193d38', soft: '#365a52', fill: '#fcfbf7', press: '#bcd3ca', line: '#193d3829', main: '#0b6957', onMain: '#fcfbf7', link: '#0b5a4a', lip: '#07493d' },
} as const;

export const TYPE = {
  hero: ['Bricolage700', 104, 104, 1.15], big: ['Bricolage700', 40, 43, 1.35], title: ['Bricolage700', 32, 36, 1.45], small: ['Bricolage700', 25, 30, 1.5],
  read: ['AtkinsonNext400', 23, 33, 1.7], strong: ['AtkinsonNext600', 18, 24, 2.35], body: ['AtkinsonNext400', 18, 25, 2.35], note: ['AtkinsonNext400', 16, 22, 2.35], label: ['AtkinsonNext600', 16, 21, 2.35],
} as const;

export const s = StyleSheet.create({
  fill: { flex: 1 }, fit: { flexGrow: 0, flexShrink: 1 }, over: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }, center: { textAlign: 'center' }, right: { textAlign: 'right' }, shrink: { flexShrink: 1 }, under: { textDecorationLine: 'underline' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, col: { gap: 12 }, mid: { alignItems: 'center', justifyContent: 'center' }, spread: { justifyContent: 'space-between', alignItems: 'center' },
  /** Quiet ways on, side by side; at large text they take a second row. */
  links: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 },
  page: { flexGrow: 1 }, main: { minHeight: 56, borderRadius: 28, paddingHorizontal: 24, paddingVertical: 12, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' }, lip: { minHeight: 60, borderRadius: 30, borderBottomWidth: 4 }, soft: { paddingHorizontal: 20 },
  link: { minHeight: 44, minWidth: 44, flexDirection: 'row', alignItems: 'center', gap: 4 }, linkEnd: { justifyContent: 'flex-end' }, choice: { minHeight: 52, borderRadius: 26, paddingHorizontal: 18, paddingVertical: 12, justifyContent: 'center', alignItems: 'center' },
  round: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' }, off: { opacity: 0.3 }, dim: { opacity: 0.6 },
  undo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44 }, care: { gap: 10 },
});

/* ---------------- the person ---------------- */
export type LookId = 'paper' | 'mist' | 'white' | 'sage' | 'split' | 'splitLeft' | 'splitRight';
type Room = { sky: readonly [string, string]; shadow: string; shade: number; tint: string; mark: string; rim: string };
export const ROOMS: Record<LookId, Room> = {
  paper: { sky: ['#fcfbf7', '#fcfbf7'], shadow: '#6d7f7f', shade: 0.3, tint: '#96898a', mark: '#12a07f', rim: '#f4f3ee' },
  mist: { sky: ['#e4ecee', '#e4ecee'], shadow: '#5b7377', shade: 0.34, tint: '#8d8287', mark: '#0d9a79', rim: '#eef3f4' },
  white: { sky: ['#f1f5f5', '#f1f5f5'], shadow: '#5b7377', shade: 0.16, tint: '#8d8287', mark: '#0d9a79', rim: '#ffffff' },
  sage: { sky: ['#cfe1da', '#cfe1da'], shadow: '#466a60', shade: 0.36, tint: '#84807f', mark: '#0b8a6c', rim: '#eef5f1' },
  /** Two colours that meet under the middle of the person; `sky` is the left one, then the right one. */
  split: { sky: ['#fcfbf7', '#e4ecee'], shadow: '#5b7377', shade: 0.32, tint: '#8d8287', mark: '#0d9a79', rim: '#f4f3ee' },
  splitLeft: { sky: ['#cfe1da', '#e4ecee'], shadow: '#5b7377', shade: 0.32, tint: '#8d8287', mark: '#0d9a79', rim: '#f4f3ee' },
  splitRight: { sky: ['#fcfbf7', '#cfe1da'], shadow: '#5b7377', shade: 0.32, tint: '#8d8287', mark: '#0d9a79', rim: '#f4f3ee' },
};

export const CLOTHES = {
  skin: '#c79678', blush: '#bd8468', hair: '#5d5450', face: '#46332c', top: '#9db0b3', trim: '#91a5a8', shorts: '#3a4f55', sock: '#a3adad', shoe: '#59666a', sole: '#697679',
  steel: '#c3cbcd', plate: '#3f4b50', plateInner: '#5a676c', bench: '#4b585d',
} as const;

/** Angles of the arms, in degrees: at rest, and bent for drawing the shoulder blades together. */
export const REST_ARMS: Exercise['hands'] = { mode: 'free', elevation: 9, plane: 8, rotation: 4, bend: 14, pronation: 82 };
export const BLADE_ARMS: Exercise['hands'] = { mode: 'free', elevation: 14, plane: [24, 2], rotation: [-6, 44], bend: 84, pronation: 84 };

export const v1 = StyleSheet.create({
  pad: { paddingHorizontal: 22 },
  back: { marginLeft: -6 }, line: { marginTop: 4, minHeight: 25 }, stage: { flexDirection: 'row', height: '56%', marginTop: 10 }, stageAll: { flex: 1, height: undefined, minHeight: 190 }, stageShort: { height: '50%', marginTop: 4 }, stageOne: { backgroundColor: TONES.mist.bg }, pair: { gap: 2 },
  one: { flex: 1 }, solo: { flex: 1, minHeight: 200 }, name: { minHeight: 56, paddingHorizontal: 6, paddingBottom: 10, justifyContent: 'center' }, below: { minHeight: 96, paddingTop: 14 }, middle: { alignSelf: 'center' }, panel: { paddingTop: 12, gap: 10 }, gap: { gap: 8 },
});

export const v2 = StyleSheet.create({
  atLeft: { left: 14 }, atRight: { right: 14 },
  stage: { flex: 1, minHeight: 150 }, stageLarge: { minHeight: 240 }, head: { paddingHorizontal: 20, minHeight: 44 }, back: { marginLeft: -6 }, sides: { position: 'absolute', left: 22, right: 22, minHeight: 40, alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }, spot: { position: 'absolute', minHeight: 48, paddingHorizontal: 14, paddingVertical: 8 },
  pair: { flexDirection: 'row' }, crown: { position: 'absolute', left: 0, right: 0, alignItems: 'center' }, under: { paddingBottom: 10 }, tray: { borderTopLeftRadius: 28, borderTopRightRadius: 28 }, trayOpen: { maxHeight: '64%' }, trayIn: { padding: 22, paddingTop: 20, gap: 10 }, gap: { gap: 8 }, move: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 12, marginHorizontal: -14, minHeight: 48 }, middle: { alignSelf: 'center' },
});

/** How far one fold lies over the next. */
export const LAP = 28;
export const v3 = StyleSheet.create({
  sheet: { overflow: 'hidden', borderTopLeftRadius: LAP, borderTopRightRadius: LAP }, lap: { marginTop: -LAP }, closed: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, paddingHorizontal: 24 }, top: { paddingHorizontal: 24, paddingBottom: 4 },
  split: { flexDirection: 'row' }, figure: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }, ask: { marginLeft: '46%', paddingRight: 22, justifyContent: 'center', paddingVertical: 6 }, askBig: { marginLeft: 0, paddingLeft: 24 }, gap: { gap: 10 }, trail: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 24, paddingBottom: 6 }, middle: { alignSelf: 'center' }, move: { minHeight: 52, justifyContent: 'center', gap: 2 }, stacked: { flexWrap: 'wrap', gap: 0 },
  foot: { paddingHorizontal: 22, paddingBottom: 8, gap: 4 }, last: { paddingHorizontal: 24, paddingTop: 8, justifyContent: 'center' }, day: { fontFamily: 'AtkinsonNext600' }, two: { flexDirection: 'row', height: 270, marginHorizontal: -10 }, twoShort: { height: 170 },
});

export const v4 = StyleSheet.create({
  high: { paddingTop: 6 }, lower: { paddingTop: 12 },
  halves: { flexDirection: 'row' }, half: {}, inside: { alignItems: 'center', paddingHorizontal: 12, gap: 4 }, fact: { position: 'absolute', width: '29%' }, factLeft: { left: 20 }, factRight: { right: 20 }, person: { position: 'absolute', left: 0, right: 0 },
  top: { paddingHorizontal: 20 }, back: { marginLeft: -6 }, words: { alignItems: 'center' }, plate: { maxWidth: 350, gap: 4 }, wide: { paddingHorizontal: 22, gap: 12 }, picture: { height: 270, marginHorizontal: -20 }, pictureShort: { height: 170 }, move: { flexDirection: 'row', alignItems: 'center' }, thumb: { width: '54%', height: 152, marginLeft: -22, paddingRight: 0 }, thumbShort: { height: 126 }, moveWords: { flex: 1, paddingLeft: 26 },
  saved: { flex: 1, justifyContent: 'center', gap: 14 }, onPaper: { backgroundColor: '#ffffffb8' }, onTop: { backgroundColor: '#ffffff' }, bottom: { paddingHorizontal: 22, gap: 6 }, quiet: { height: 56 }, gap: { gap: 6 }, middle: { alignSelf: 'center' },
});

export const v5 = StyleSheet.create({
  stage: { flex: 1, minHeight: 170 }, head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 22, minHeight: 44 }, backLink: { marginLeft: -6 }, arrow: { position: 'absolute', top: '46%', backgroundColor: '#fcfbf7' }, arrowLeft: { left: 14 }, arrowRight: { right: 14 },
  panel: { paddingHorizontal: 22, paddingTop: 12, gap: 10 }, gap: { gap: 10 }, row: { gap: 6 }, three: { flexDirection: 'row', gap: 8 }, stack: { flexDirection: 'column' }, third: { flex: 1, paddingHorizontal: 8 }, middle: { alignSelf: 'center' },
  bar: { flexDirection: 'row', gap: 4, marginHorizontal: 22, marginTop: 6, padding: 4, borderRadius: 30, backgroundColor: '#fcfbf7' }, clear: { backgroundColor: 'transparent' },
});

export const v6 = StyleSheet.create({
  tight: { letterSpacing: -1.5 },
  picture: { flex: 1, minHeight: 150 }, page: { paddingHorizontal: 22, paddingTop: 8, gap: 10 }, gap: { gap: 10 }, gapSmall: { gap: 2 }, aloud: { alignSelf: 'flex-start' }, middle: { alignSelf: 'center' }, kept: { height: 0 },
  answers: { flexDirection: 'row', flexGrow: 1, alignItems: 'flex-end', minHeight: 190 }, answersShort: { minHeight: 96 }, me: { width: 160, alignSelf: 'stretch', marginRight: -14 }, meShort: { width: 96 }, asks: { gap: 10 }, row: { gap: 4 }, three: { flexDirection: 'row', gap: 8 }, stack: { flexDirection: 'column' }, third: { flex: 1, minHeight: 48, paddingHorizontal: 6 },
  words: { paddingHorizontal: 22 }, fig: { flex: 1, minHeight: 0 }, count: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 22, paddingTop: 12, gap: 16, backgroundColor: TONES.paper.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28 }, unit: { paddingBottom: 14, flexShrink: 1 }, pause: { backgroundColor: TONES.paper.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 22, paddingTop: 20, gap: 8 },
});

export const v7 = StyleSheet.create({
  head: { paddingHorizontal: 22, gap: 10 }, stage: { paddingHorizontal: 22, paddingTop: 14, paddingBottom: 8 }, gap: { gap: 10 }, set: { justifyContent: 'center', gap: 12 }, three: { flexDirection: 'row', gap: 8, marginTop: 8 }, third: { flex: 1, minHeight: 60, borderRadius: 30, paddingHorizontal: 8 }, picture: { minHeight: 200, marginHorizontal: -22 }, pictureShort: { minHeight: 120 }, over: { position: 'absolute', right: 22, top: 0 }, middle: { alignSelf: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 }, setMark: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#193d3814' }, setNow: { backgroundColor: '#fcfbf7', borderWidth: 2, borderColor: TONES.paper.main }, past: { backgroundColor: TONES.paper.main }, restMark: { flex: 1, minHeight: 28, borderRadius: 14, justifyContent: 'center' }, wire: { position: 'absolute', left: 0, right: 0, height: 3, borderRadius: 2, backgroundColor: '#193d381f' }, wirePast: { backgroundColor: TONES.paper.main }, restPast: {}, restNow: {}, restWord: { alignSelf: 'center', overflow: 'hidden', borderRadius: 14, paddingVertical: 3, paddingHorizontal: 12, backgroundColor: '#fcfbf7' }, restDone: { backgroundColor: TONES.paper.main },
  log: { paddingHorizontal: 22, paddingTop: 14, gap: 12, borderTopLeftRadius: 28, borderTopRightRadius: 28 }, logSet: { borderTopLeftRadius: 0, borderTopRightRadius: 0 }, logTop: { minHeight: 44 }, numbers: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 }, numbersBig: { flexDirection: 'column' }, number: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flex: 1 }, value: { minWidth: 58 },
  end: { paddingHorizontal: 22, gap: 14 }, endPicture: { height: 214 }, endShort: { height: 96 }, switch: { minHeight: 56 }, track: { width: 58, height: 34, borderRadius: 17, backgroundColor: '#a9bcb9', padding: 4 }, knob: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#ffffff' }, knobOn: { marginLeft: 24 },
});

export const v8 = StyleSheet.create({
  atLeft: { left: 20 }, atRight: { right: 20 }, dotLeft: { left: -4 }, dotRight: { right: -4 },
  head: { paddingHorizontal: 22, minHeight: 44 }, back: { marginLeft: -6 }, read: { position: 'absolute', left: '47%', right: 0, top: 0, bottom: 0 }, readLarge: { left: 22 }, readIn: { paddingRight: 20, justifyContent: 'center' }, gap: { gap: 10 }, move: { minHeight: 52, justifyContent: 'center', gap: 2 },
  thread: { position: 'absolute', height: 58, overflow: 'visible' }, words: { height: 46, justifyContent: 'flex-end' }, wordsRight: { alignItems: 'flex-end' }, wire: { position: 'absolute', top: 48, height: 1.5, width: '100%', backgroundColor: '#193d3840' }, wireOn: { backgroundColor: '#0b6957', height: 2.5 }, dot: { position: 'absolute', top: 44.5, width: 9, height: 9, borderRadius: 5, backgroundColor: '#f1f5f5', borderWidth: 1.5, borderColor: '#193d3880' }, dotOn: { backgroundColor: '#0b6957', borderColor: '#0b6957' },
  crown: { position: 'absolute', minHeight: 48, justifyContent: 'center' }, under: { height: 1.5, backgroundColor: '#193d3840', marginTop: 3 }, underOn: { height: 2.5, backgroundColor: '#0b6957' }, foot: { paddingHorizontal: 22, paddingTop: 6, gap: 8, maxHeight: '56%' }, say: { minHeight: 50, justifyContent: 'center' }, sayUndo: { justifyContent: 'center' }, middle: { alignSelf: 'center' }, air: { height: 0 },
});

export const v9 = StyleSheet.create({
  halves: { flexDirection: 'row' }, seam: { borderRightWidth: 1, borderRightColor: '#193d3826' }, fill: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: TONES.sage.bg }, mark: { position: 'absolute', left: 0, right: 0, borderTopWidth: 2, borderTopColor: '#0b695766' }, markWord: { paddingHorizontal: 14, paddingTop: 4 }, inside: { alignItems: 'center', gap: 2 },
  top: { paddingHorizontal: 22 }, bar: { minHeight: 44 }, back: { marginLeft: -6 }, foot: { paddingHorizontal: 22, gap: 8 }, hold: { minHeight: 60 }, middle: { alignSelf: 'center' }, page: { paddingHorizontal: 24, gap: 12 }, gap: { gap: 12 }, picture: { flexGrow: 1, minHeight: 250, marginHorizontal: -24 }, pictureShort: { minHeight: 170 }, mover: { position: 'absolute', left: 0, right: 0 },
});

export const v10 = StyleSheet.create({
  head: { backgroundColor: TONES.paper.bg, paddingBottom: 6 }, names: { paddingLeft: 22, paddingRight: 220, gap: 22, alignItems: 'flex-end' }, name: { minHeight: 48, justifyContent: 'flex-end' }, band: { marginHorizontal: 12, borderRadius: 30, backgroundColor: '#fcfbf7f2', maxHeight: '62%', overflow: 'hidden' }, bandShort: { marginHorizontal: 8, borderRadius: 26 }, bandBig: { maxHeight: '78%' }, bandIn: { padding: 18, paddingBottom: 16 }, gap: { gap: 10 }, three: { flexDirection: 'row', gap: 8 }, stack: { flexDirection: 'column' }, third: { flex: 1, paddingHorizontal: 6 }, middle: { alignSelf: 'center' },
});
