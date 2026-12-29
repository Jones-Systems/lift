// Every visual value of this flow, styles included.
import { StyleSheet } from 'react-native';
import type { Look } from '../../../variants/d/body/looks';

export const TONE = '#1f4a44';
const none = ['#000000', '#000000', '#000000'] as const;
/** The 3D person: plain clothes, even light and one flat tone behind. */
export const LOOK: Look = {
  sky: [TONE, TONE], disc: '#9fbab4', mat: TONE, matEdge: TONE, main: none, help: none, halo: ['#000000', '#000000'],
  skin: '#c39275', blush: '#a8705c', hair: '#8f8a84', face: '#3a302c', top: '#dbe3e0', trim: '#c9d3d0', shorts: '#64808c',
  sock: '#c39275', shoe: '#e6e7e2', sole: '#dfe0db', shadeTint: '#76797f', shadow: '#0b2521', shade: 0.42,
  steel: '#c9d2d2', plate: '#8fa39f', plateInner: '#a9b9b5', bench: '#8fa39f',
};

export const c = {
  paper: '#fcfbf7', ink: '#193d38', soft: '#48655f', green: '#0b6957', greenDown: '#085244', quiet: '#e4ecee', quietDown: '#d3dfe2',
  deep: TONE, onDeep: '#fcfbf7', onDeepSoft: '#cfdedb', onDeepQuiet: '#fcfbf71f', onDeepDown: '#fcfbf73d', changed: '#d9ebe3', alert: '#9a3f1d', alertDown: '#7d3216', clear: '#00000000',
} as const;

export const type = {
  title: { fontFamily: 'Bricolage700', fontSize: 34, lineHeight: 38, letterSpacing: -0.4 },
  number: { fontFamily: 'AtkinsonNext700', fontSize: 34, lineHeight: 38 },
  clock: { fontFamily: 'AtkinsonNext700', fontSize: 22, lineHeight: 26 },
  answer: { fontFamily: 'AtkinsonNext700', fontSize: 23, lineHeight: 28 },
  head: { fontFamily: 'AtkinsonNext600', fontSize: 19, lineHeight: 25 },
  body: { fontFamily: 'AtkinsonNext400', fontSize: 17, lineHeight: 24 },
  strong: { fontFamily: 'AtkinsonNext600', fontSize: 17, lineHeight: 24 },
  note: { fontFamily: 'AtkinsonNext400', fontSize: 16, lineHeight: 21 },
} as const;
/** How far each role grows with the reader's text size. */
export const most = { title: 1.5, number: 1.5, clock: 1.6, answer: 1.7, head: 2.35, body: 2.35, strong: 2.35, note: 2.35 } as const;

/** Sizes the layout decides by, in points. */
export const k = { side: 20, target: 48, step: 52, button: 58, radius: 18, round: 29, panel: 28, slot: 48, tall: 760, tiny: 700, picture: 76, pictureTall: 124, largePerson: 260, largeText: 1.4, slide: 14 } as const;
export const ms = { tone: 380, number: 260 } as const;

export const s = StyleSheet.create({
  // Parts
  tap: { minHeight: k.target, minWidth: k.target, borderRadius: k.radius, borderCurve: 'continuous', justifyContent: 'center' },
  button: { minHeight: k.button, borderRadius: k.round, alignItems: 'center', paddingHorizontal: 20, paddingVertical: 10 },
  middle: { textAlign: 'center' }, tabular: { fontVariant: ['tabular-nums'] },
  stepper: { flex: 1, flexDirection: 'row', alignItems: 'center', borderRadius: k.radius, borderCurve: 'continuous', backgroundColor: c.quiet, minHeight: 76 },
  bright: { backgroundColor: c.changed },
  step: { width: k.step, minHeight: 76, alignItems: 'center' },
  value: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  sign: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  bar: { position: 'absolute', width: 18, height: 2.5, borderRadius: 2, backgroundColor: c.ink }, up: { transform: [{ rotate: '90deg' }] },
  // The screen: what is happening above, the log below. The log never moves.
  fill: { flex: 1 }, above: { flexGrow: 1 }, onDeep: { backgroundColor: c.deep }, onPaper: { backgroundColor: c.paper },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: k.side, gap: 8, minHeight: 56 },
  headWords: { flex: 1 }, more: { paddingHorizontal: 14, borderRadius: 24 }, clock: { alignItems: 'flex-end' },
  stage: { flex: 1, minHeight: 150 }, stageLarge: { height: k.largePerson }, cue: { paddingHorizontal: k.side, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 },
  cueWords: { flex: 1 }, again: { paddingHorizontal: 16, borderRadius: 24 }, gone: { opacity: 0 },
  ask: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: k.side, gap: 14 }, askWords: { gap: 4 },
  answers: { gap: 8 }, answersAcross: { flexDirection: 'row', gap: 8 },
  answer: { minHeight: 70, paddingHorizontal: 20, paddingVertical: 10 }, answerAcross: { flex: 1, minHeight: 88, paddingHorizontal: 6, paddingVertical: 8, alignItems: 'center' },
  other: { minHeight: k.target, alignItems: 'flex-start' }, otherTap: { paddingHorizontal: 18, borderRadius: 24 },
  ways: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8, paddingBottom: 6 }, waysLarge: { flexDirection: 'column' }, way: { paddingHorizontal: 12, borderRadius: 24 }, cueLarge: { flexDirection: 'column', alignItems: 'flex-start' }, cueWordsLarge: { alignSelf: 'stretch' },
  panel: { backgroundColor: c.paper, borderTopLeftRadius: k.panel, borderTopRightRadius: k.panel, paddingHorizontal: k.side, paddingTop: 10 },
  sets: { flexGrow: 1, gap: 4 }, set: { flexGrow: 1, flexBasis: 0, minWidth: 74, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14, minHeight: 50 }, setLarge: { flexBasis: 'auto', minWidth: 120 },
  slot: { minHeight: k.slot, flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 2 }, slotWords: { flex: 1 }, undo: { paddingHorizontal: 14, borderRadius: 24 },
  steppers: { flexDirection: 'row', gap: 10, marginBottom: 12 }, steppersLarge: { flexDirection: 'column' },
  // Choices, pause and finish
  cover: { ...StyleSheet.absoluteFill, backgroundColor: c.paper }, coverIn: { flexGrow: 1, paddingHorizontal: k.side },
  back: { alignSelf: 'flex-start', paddingHorizontal: 12, marginLeft: -12, borderRadius: 24 }, coverWords: { gap: 6, marginTop: 6, marginBottom: 14 },
  places: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }, place: { paddingHorizontal: 16, borderRadius: 24 },
  choices: { gap: 2, marginHorizontal: -12 }, choice: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 12, paddingVertical: 10, minHeight: 62 }, choiceWords: { flex: 1 },
  first: { marginBottom: 4 }, picture: { width: k.picture, height: k.picture, borderRadius: 14 }, pictureTall: { width: k.pictureTall, height: k.pictureTall },
  grow: { flexGrow: 1, minHeight: 12 }, helpLine: { marginHorizontal: -12, paddingHorizontal: 12 }, foot: { gap: 10 },
  center: { flexGrow: 1, justifyContent: 'center', gap: 10, paddingVertical: 20 },
  did: { gap: 14, marginBottom: 28 }, line: { gap: 2 }, twoWays: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }, half: { flexGrow: 1, paddingHorizontal: 16, borderRadius: 24, alignItems: 'center' },
  note: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 12, paddingVertical: 8, marginTop: 8 }, noteBox: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: c.green, alignItems: 'center', justifyContent: 'center' }, noteOn: { backgroundColor: c.green },
  tick: { width: 7, height: 13, borderRightWidth: 2.5, borderBottomWidth: 2.5, borderColor: c.paper, transform: [{ translateY: -1.5 }, { rotate: '42deg' }] },
  still: { overflow: 'hidden', backgroundColor: c.deep }, /** An asset brings its own size on web unless it is given one. */ art: { width: '100%', height: '100%' },
});
