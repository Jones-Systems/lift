// "Your week takes shape": palette, type, geometry and motion for this design only, in its standard look and in the
// look that is easier to see. Text pairs meet WCAG AA in both looks (checked by the renderer test).
import { StyleSheet } from 'react-native';
import type { GoalId } from './model';

export const font = { display: 'Bricolage700', body: 'AtkinsonNext400', strong: 'AtkinsonNext600', heavy: 'AtkinsonNext700' } as const;

export type Palette = Readonly<{
  page: string; ink: string; soft: string; action: string; onAction: string; actionPressed: string; quiet: string; quietPressed: string;
  edge: string; scrim: string; skyTop: string; skyMid: string; skyLow: string; sun: string; sunCore: string; dot: string; numberInk: string; silkEdge: string;
  pick: string; good: string; care: string; careInk: string;
}>;

export const standard: Palette = {
  page: '#FCFBF7', ink: '#173D37', soft: '#48645E', action: '#0B6957', onAction: '#FFFFFF', actionPressed: '#08594A', quiet: '#E9F2EC', quietPressed: '#D7E7DF',
  edge: '#6E8880', scrim: '#0D1F1C', skyTop: '#F8F1E3', skyMid: '#F5E7CF', skyLow: '#EFD8BB', sun: '#DFA04A', sunCore: '#EFC683', dot: '#FFFFFF', numberInk: '#173D37', silkEdge: 'transparent',
  pick: '#FFFFFF', good: '#0B6957', care: '#F6E8C8', careInk: '#573A05',
};

export const clear: Palette = {
  page: '#FFFFFF', ink: '#06231E', soft: '#24453E', action: '#064A3C', onAction: '#FFFFFF', actionPressed: '#03332A', quiet: '#E8F3EE', quietPressed: '#CFE4DB',
  edge: '#24453E', scrim: '#06231E', skyTop: '#FFFFFF', skyMid: '#FFFFFF', skyLow: '#FFF6E0', sun: '#D98A12', sunCore: '#EDB75A', dot: '#FFFFFF', numberInk: '#06231E', silkEdge: '#06231E',
  pick: '#FFFFFF', good: '#064A3C', care: '#FFF1CF', careInk: '#432A00',
};

/** Where someone trains sets the light: warm at home, cool and even in a gym, open air outside. */
export const placeSky = {
  home: ['#F8F1E3', '#F5E7CF', '#EFD8BB'], gym: ['#F1F2EC', '#E5EBE5', '#D8E1DB'], outside: ['#E3EDEF', '#E6ECE2', '#F1E3C6'],
} as const;

/** Evening light for the reminder step. */
export const eveningSky = ['#D3DFE2', '#EBDDCB', '#EBC6A1'] as const;

/** Each goal is a silk: main, lighter and palest tone, plus the deep tone that carries white marks in the clear look. */
export const silks: Record<GoalId, { main: string; light: string; pale: string; deep: string }> = {
  everyday: { main: '#DBA64C', light: '#E9C687', pale: '#F6E9CD', deep: '#7A4B00' },
  people: { main: '#C97B5A', light: '#E0A88C', pale: '#F3DFD3', deep: '#93401A' },
  joints: { main: '#5E9586', light: '#98BFB2', pale: '#DDEAE4', deep: '#1B5C4E' },
  muscle: { main: '#6E99AB', light: '#A6C3CE', pale: '#DFE9ED', deep: '#1F5468' },
  comeback: { main: '#8C9E66', light: '#B9C59B', pale: '#E7ECDA', deep: '#40611D' },
};
/** Undyed silk, before any goal is chosen. */
export const undyed = ['#EBD8B6', '#F1E2C6', '#F6EAD4', '#FAF2E3', '#FCF7ED'] as const;
export const welcomeSilk = ['#2C6A5E', '#5E9586', '#AFCBC3', '#DFB365', '#CB8463'] as const;

export function bandsFor(goals: readonly GoalId[], easier: boolean): readonly string[] {
  const g = goals.map((id) => silks[id]);
  if (easier) {
    // One plain hill in the leading colour with a dark edge; the other goals lie flat along its foot.
    if (!g.length) return ['#FFFFFF', '#FFFFFF', '#FFFFFF', '#FFFFFF', '#FFFFFF'];
    return [g[0].light, g[0].light, g[0].light, g[1 % g.length].main, g[2 % g.length].main];
  }
  if (!g.length) return undyed;
  if (g.length === 1) return [g[0].main, g[0].light, g[0].main, g[0].light, g[0].pale];
  if (g.length === 2) return [g[0].main, g[1].main, g[0].light, g[1].light, g[1].pale];
  return [g[0].main, g[1].main, g[2].main, g[0].light, g[1].pale];
}

export const type = {
  hero: { fontFamily: font.display, fontSize: 40, lineHeight: 42, letterSpacing: -0.9 },
  title: { fontFamily: font.display, fontSize: 28, lineHeight: 32, letterSpacing: -0.5 },
  head: { fontFamily: font.display, fontSize: 21, lineHeight: 26, letterSpacing: -0.2 },
  body: { fontFamily: font.body, fontSize: 17, lineHeight: 24, letterSpacing: 0 },
  strong: { fontFamily: font.strong, fontSize: 17, lineHeight: 23, letterSpacing: 0 },
  note: { fontFamily: font.body, fontSize: 16, lineHeight: 22, letterSpacing: 0 },
  noteStrong: { fontFamily: font.strong, fontSize: 16, lineHeight: 21, letterSpacing: 0 },
  day: { fontFamily: font.heavy, fontSize: 15, lineHeight: 20, letterSpacing: 0 },
  number: { fontFamily: font.display, fontSize: 20, lineHeight: 22, letterSpacing: -0.3 },
  button: { fontFamily: font.heavy, fontSize: 18, lineHeight: 24, letterSpacing: 0 },
} as const;
export type TypeRole = keyof typeof type;

/** Display sizes stop growing at 1.5 times; reading text follows the full setting. */
export const scaleCap: Partial<Record<TypeRole, number>> = { hero: 1.35, title: 1.45, head: 1.5, number: 1.4, day: 1.3 };
export const clearScale = 1.15;

export const geo = {
  weekInset: 11, gutter: 20, header: 52, footer: 88, maxWidth: 560, labels: 30, tap: 48,
  /** Silk under a day with no session, by scene. */
  rest: { welcome: 150, hero: 34, compact: 26 },
  sun: { small: 11, sky: 21, short: 13, welcome: 78 },
  /** Hills keep a soft slope: never taller than this share of the screen's width. */
  hill: 0.34,
  moonRoom: 40, numberHalf: 18, numberRoom: 34, callout: 72, calloutHalf: 84,
  loose: { welcome: 170, week: 15 },
} as const;

export const space = { xxs: 2, xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 28, xxxl: 40 } as const;

export const S = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  fill: { flex: 1 },
  abs: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  center: { alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  header: { position: 'absolute', left: 0, right: 0, height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, zIndex: 30 },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  wordmark: { height: 48, justifyContent: 'center', paddingLeft: 12 },
  aa: { minWidth: 48, height: 48, paddingHorizontal: 12, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  step: { flex: 1, alignItems: 'center' },
  sky: { position: 'absolute', left: 20, right: 20, zIndex: 20 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start' },
  help: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginTop: -8, marginRight: -10 },
  helpDot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  lower: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  scroll: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 24, gap: 14, width: '100%', maxWidth: 560, alignSelf: 'center', flexGrow: 1 },
  footer: { zIndex: 5, paddingHorizontal: 20, paddingTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8, width: '100%', maxWidth: 560, alignSelf: 'center' },
  footerStack: { flexDirection: 'column-reverse', alignItems: 'stretch' },
  button: { minHeight: 58, borderRadius: 29, paddingHorizontal: 24, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, flexGrow: 1, flexShrink: 1 },
  textButton: { maxWidth: '100%', minHeight: 52, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  small: { minHeight: 48, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  shrink: { flexShrink: 1 },
  whole: { maxWidth: '100%' },
  chip: { maxWidth: '100%', minHeight: 50, borderRadius: 25, borderWidth: 1.5, paddingHorizontal: 18, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  column: { position: 'absolute', top: 0, alignItems: 'center' },
  sessionInk: { position: 'absolute', top: 0, left: 0, alignItems: 'center' },
  stage: { position: 'absolute', left: 0, right: 0, top: 0 },
  stageTouch: { position: 'absolute', left: 0, right: 0 },
  dayTouch: { position: 'absolute', top: 0, bottom: 0 },
  labels: { position: 'absolute', left: 11, right: 11, flexDirection: 'row', height: 30 },
  label: { alignItems: 'center', justifyContent: 'center' },
  labelPill: { minWidth: 38, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 14, alignItems: 'center', borderWidth: 1.5, borderColor: 'transparent' },
  off: { opacity: 0.4 },
  tight: { gap: 8 },
  stack: { gap: 10 },
  bell: { position: 'absolute', top: -20 },
  callout: { position: 'absolute', borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 12, paddingVertical: 4, zIndex: 6 },
  centred: { alignItems: 'center' },
  selfStart: { alignSelf: 'flex-start' },
  silkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8 },
  silkCloth: { position: 'absolute', left: 0, right: 0, top: -14, bottom: -20, overflow: 'hidden' },
  silkLast: { bottom: -200 },
  mark: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  tuner: { borderRadius: 28, paddingLeft: 16, paddingRight: 8, paddingVertical: 8, gap: 2 },
  tunerHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tunerRow: { flexDirection: 'row', justifyContent: 'space-between' },
  tunerWrap: { flexWrap: 'wrap', rowGap: 6 },
  tunerHalf: { flexBasis: '50%', flexGrow: 0 },
  key: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 6, alignItems: 'center' },
  keyItem: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  tunerKey: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 4, borderRadius: 20 },
  tunerDisc: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  hills: { flexDirection: 'row', alignItems: 'flex-start' },
  hill: { alignItems: 'center', gap: 6, paddingBottom: 8 },
  underline: { width: 34, height: 5, borderRadius: 3 },
  trio: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  trioRow: { width: '100%' },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 64 },
  thirds: { flexDirection: 'row', gap: 8 },
  third: { flex: 1, minHeight: 50, borderRadius: 25, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, paddingVertical: 10 },
  fade: { position: 'absolute', left: 0, right: 0, top: -26, height: 26 },
  trioItem: { width: '33.33%', alignItems: 'center' },
  pick: { alignItems: 'center', gap: 6, minWidth: 48, minHeight: 48 },
  tick: { position: 'absolute', right: -5, top: -3, width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  change: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  changeFrom: { textDecorationLine: 'line-through', flexShrink: 1 },
  care: { borderRadius: 28, paddingHorizontal: 20, paddingVertical: 16 },
  looks: { flexDirection: 'row', justifyContent: 'space-between' },
  arch: { borderRadius: 84, overflow: 'hidden', borderWidth: 4, alignItems: 'center' },
  archText: { marginTop: 28, textAlign: 'center' },
  play: { position: 'absolute', left: 0, right: 0, zIndex: 10 },
  goalScroll: { flexGrow: 1, width: '100%' },
  goalHead: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 10, gap: 2 },
  helpLine: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, alignSelf: 'flex-start' },
  bleedHead: { gap: 2 },
  strip: { paddingHorizontal: 20, alignItems: 'flex-start' },
  stripBleed: { marginHorizontal: -20, flexGrow: 0 },
  stripItem: { flexDirection: 'row', alignItems: 'flex-start' },
  moveMark: { alignItems: 'center', gap: 6 },
  moveRound: { width: 88, height: 88, borderRadius: 44, borderWidth: 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  setSteps: { flexDirection: 'row', gap: 4, marginTop: 38, marginHorizontal: 0 },
  setDot: { width: 6, height: 6, borderRadius: 3 },
  reason: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, minHeight: 56 },
  hairline: { borderTopWidth: 1 },
  setsRow: { flexDirection: 'row', gap: 14, paddingHorizontal: 22 },
  sheetBleed: { marginHorizontal: -22, flexGrow: 0 },
  setItem: { alignItems: 'center', gap: 4 },
  setRound: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  swap: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66, borderRadius: 33, paddingHorizontal: 18, paddingVertical: 6 },
  taste: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  repButton: { minHeight: 128, borderRadius: 32, borderWidth: 2, alignItems: 'center', justifyContent: 'center', padding: 14 },
  nudge: { height: 96, borderRadius: 30, alignItems: 'center', justifyContent: 'center', gap: 6 },
  footerRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  source: { minHeight: 48, justifyContent: 'center' },
  link: { textDecorationLine: 'underline' },
  sheetPage: { marginTop: -1, flexShrink: 1 },
  sheetHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingLeft: 22, paddingRight: 14, paddingBottom: 6, width: '100%', maxWidth: 560, alignSelf: 'center' },
  sheetStack: { flex: 1, gap: 10 },
  sheetFoot: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16, flexDirection: 'row', gap: 8, width: '100%', maxWidth: 560, alignSelf: 'center' },
  sheetTail: { height: 80, marginBottom: -80 },
  sheetWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 50 },
  sheetBody: { paddingHorizontal: 22, paddingBottom: 12, gap: 14, width: '100%', maxWidth: 560, alignSelf: 'center' },
  layer: { zIndex: 40 },
});

export const motion = {
  /** One spring for heights, one for sideways, one for the scene around them. */
  rise: { k: 130, c: 19 }, slide: { k: 180, c: 23 }, scene: { k: 90, c: 18 }, sun: { k: 30, c: 10.5 },
  field: { c2: 1100, k: 14, d: 3.4 },
  hush: 0.36, unsaid: 0.42,
  /** The week read out day by day when the questions are done. */
  readOut: 400, readLift: 1.18, tone: 240,
  /** A second press straight after a page change is a slip, not a choice. */
  settle: 400,
  dye: 900, ghost: 420, sheet: 420, content: 460, reduced: 160,
} as const;

export const fallbackWidth = 390;
export const sheetMax = '88%' as const;
/** Headlines step down a little on short phones, so the week keeps its room. */
export const shortTitle = 0.86;
export const shortHeight = 680;
