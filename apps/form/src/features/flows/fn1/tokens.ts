// Every colour, size and layout value of this flow. The skin is quiet on purpose: paper, ink, one green and one deep tone.
import { StyleSheet } from 'react-native';
import type { Look } from '../../../variants/d/body/looks';

export const c = {
  paper: '#fcfbf7', ink: '#193d38', soft: '#4a655f', green: '#0b6957', greenPressed: '#084f42', mist: '#e4ecee', mistPressed: '#d3dfe2', line: '#c3d0d2',
  deep: '#143f38', onDeep: '#fcfbf7', onDeepSoft: '#c9dad4', onDeepPressed: '#e4ecee', white: '#ffffff', clear: '#ffffff00', scrim: '#193d3866',
} as const;
/** The full-screen colour behind each part of the flow. */
export type Tone = 'mist' | 'deep' | 'paper';
export const toneColor: Record<Tone, string> = { mist: c.mist, deep: c.deep, paper: c.paper };

export const toneOf = { workout: 'mist', left: 'mist', done: 'deep', changes: 'paper', history: 'paper' } as const satisfies Record<string, Tone>;

export const font = { text: 'AtkinsonNext400', strong: 'AtkinsonNext600', title: 'Bricolage700' } as const;
export type TypeRole = 'title' | 'figure' | 'heading' | 'name' | 'body' | 'small';
/** Size, line height, face, and how far it may grow with larger text. */
export const type: Record<TypeRole, { size: number; line: number; face: string; most: number }> = {
  title: { size: 38, line: 42, face: font.title, most: 1.35 }, figure: { size: 46, line: 50, face: font.title, most: 1.3 }, heading: { size: 24, line: 30, face: font.strong, most: 1.5 },
  name: { size: 18, line: 24, face: font.strong, most: 2.35 }, body: { size: 17, line: 24, face: font.text, most: 2.35 }, small: { size: 16, line: 21, face: font.text, most: 2.35 },
};
export const ms = { person: 420, tone: 520, rise: 240, guard: 700 } as const;
export const REP_SPEED = 0.6;
export const riseBy = 10;

/* The 3D person: slate and ink clothes, even light, nothing round it. */
export const personView = { zoom: 1.02 } as const;
/** The foot of the picture fades, so a shadow never ends in a straight line. */
const fade = 'linear-gradient(to bottom, #000 88%, transparent)';
export const canvasCss = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', maskImage: fade, webkitMaskImage: fade } as const;
const dressed = {
  main: ['#b98769', '#b98769', '#b98769'], help: ['#b98769', '#b98769', '#b98769'], halo: ['#ffffff', '#ffffff'],
  skin: '#b98769', blush: '#b98769', hair: '#3a332f', face: '#3a332f', top: '#6f858b', trim: '#6f858b', shorts: '#2c444a', sock: '#dfe3e0', shoe: '#39494d', sole: '#d9dedb',
  shadow: '#0c2723', steel: '#c4cccd', plate: '#36474b', plateInner: '#55686c', bench: '#36474b',
} as const;
export const lookOn = (tone: Tone): Look => {
  const back = toneColor[tone];
  return { ...dressed, sky: [back, back], disc: tone === 'deep' ? '#7fa399' : back, mat: back, matEdge: back, shadeTint: tone === 'deep' ? '#77807f' : '#8f9296', shade: tone === 'deep' ? 0.42 : 0.2 };
};

/* The small line of past days. */
export const chart = { high: 92, top: 26, bottom: 10, side: 26, dot: 4.5, ring: 2, line: 2, tap: 44, label: 32, roomy: 26 } as const;
export const icon = { size: 22, small: 18, stroke: 2.2 } as const;

const gutter = 20, target = 48;
export const s = StyleSheet.create({
  page: { flex: 1, alignItems: 'center' }, phone: { flex: 1, width: '100%', maxWidth: 480, overflow: 'hidden' }, fill: { flex: 1 }, grow: { flexGrow: 1 }, shrink: { flexShrink: 1 },
  screen: { flex: 1, paddingHorizontal: gutter }, screenWide: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: target, gap: 12 },
  textButton: { minHeight: target, minWidth: target, flexDirection: 'row', alignItems: 'center', gap: 4 },
  textButtonEnd: { justifyContent: 'flex-end' },
  under: { textDecorationLine: 'underline' }, centre: { textAlign: 'center' }, end: { textAlign: 'right' }, tabular: { fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 }, wrap: { flexWrap: 'wrap' }, between: { justifyContent: 'space-between' }, tight: { gap: 6 }, snug: { rowGap: 0 }, wide: { gap: 20 },
  gap4: { marginTop: 4 }, gap8: { marginTop: 8 }, gap12: { marginTop: 12 }, gap16: { marginTop: 16 }, gap24: { marginTop: 24 },
  button: { minHeight: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 12, backgroundColor: c.green },
  buttonPressed: { backgroundColor: c.greenPressed }, light: { backgroundColor: c.paper }, lightPressed: { backgroundColor: c.onDeepPressed }, quiet: { backgroundColor: c.mist }, quietPressed: { backgroundColor: c.mistPressed },
  foot: { paddingTop: 12, paddingBottom: 12, gap: 4 },
  body: { flex: 1, marginHorizontal: -gutter }, bodyIn: { flexGrow: 1, paddingHorizontal: gutter },
  /* workout */
  stage: { flex: 1, minHeight: 120, marginHorizontal: -gutter }, stageTap: { flex: 1 },
  sets: { flexDirection: 'row', gap: 10 },
  setTab: { flex: 1, minHeight: 56, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, justifyContent: 'center', backgroundColor: c.clear },
  setTabNow: { backgroundColor: c.paper }, setTabDone: { backgroundColor: '#d3e2df' }, setTabOn: { backgroundColor: c.ink },
  steppers: { flexDirection: 'row', gap: 16, marginTop: 14, marginBottom: 14 }, stack: { flexDirection: 'column', gap: 8 },
  stepper: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  round: { width: target, height: target, borderRadius: target / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: c.paper }, roundPressed: { backgroundColor: c.mistPressed },
  roundOnPaper: { backgroundColor: c.white },
  value: { alignItems: 'center', flexShrink: 1 },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: c.scrim, justifyContent: 'flex-end' }, scrimTap: { flex: 1 },
  sheet: { backgroundColor: c.paper, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 26, maxHeight: '92%' },
  /* finished */
  words: { gap: 8 }, person: { flex: 1, minHeight: 140, marginHorizontal: -gutter },
  /* what changed */
  scroll: { paddingHorizontal: gutter, paddingBottom: 20 }, scrollBar: { paddingHorizontal: gutter },
  headline: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, marginTop: 8 }, headlineStack: { flexDirection: 'column', alignItems: 'flex-start', gap: 8 },
  minutes: { minHeight: target, alignItems: 'flex-end', justifyContent: 'flex-end' }, minutesStart: { alignItems: 'flex-start' },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: gutter }, chipsBox: { marginHorizontal: -gutter, marginTop: 4, flexGrow: 0 },
  chip: { minHeight: 44, minWidth: 64, borderRadius: 22, paddingHorizontal: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: c.mist }, chipOn: { backgroundColor: c.ink }, chipPressed: { backgroundColor: c.mistPressed },
  moves: { marginTop: 8, marginHorizontal: -12 }, move: { borderRadius: 22, paddingHorizontal: 12 }, moveOpen: { backgroundColor: c.mist, paddingBottom: 14, marginVertical: 4 },
  moveTall: { minHeight: 78 }, headTall: { marginTop: 22, marginBottom: 8 },
  moveHead: { minHeight: 62, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', gap: 10 }, moveHeadStack: { flexDirection: 'column', alignItems: 'flex-start', gap: 2 },
  detail: { minHeight: 148, justifyContent: 'center' }, setStrip: { gap: 8, paddingRight: 12 }, setStripBox: { flexGrow: 0, marginRight: -12 },
  setPill: { minHeight: 52, minWidth: 82, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 5, justifyContent: 'center', backgroundColor: c.white },
  addPill: { minWidth: 52, alignItems: 'center' },
  fixRow: { minHeight: target, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
  panel: { backgroundColor: c.mist, borderRadius: 22, padding: 16, marginTop: 8 },
  noteRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  input: { minHeight: 96, borderRadius: 16, backgroundColor: c.white, padding: 14, textAlignVertical: 'top', color: c.ink, fontFamily: font.text, borderWidth: 1.5, borderColor: c.line },
  tick: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: c.ink, alignItems: 'center', justifyContent: 'center' }, tickOn: { backgroundColor: c.green, borderColor: c.green },
  tickRow: { minHeight: target, flexDirection: 'row', alignItems: 'center', gap: 12 },
  chartTap: { position: 'absolute', top: 0, bottom: 0, width: chart.tap, alignItems: 'center' }, chartLabel: { position: 'absolute', left: -20, right: -20, top: 0, textAlign: 'center' },
  chartDays: { flexDirection: 'row', justifyContent: 'space-between' },
  /* history */
  week: { marginTop: 20, marginBottom: 2 }, past: { borderRadius: 22, paddingVertical: 11, paddingHorizontal: 12, marginHorizontal: -12, gap: 1 }, pastNew: { backgroundColor: c.mist, marginVertical: 4 },
});
export const safeTop = 14, safeBottom = 12;
/** From this window height on, the page of changes spreads out. */
export const TALL = 780;
/** Points scrolled before the total at the top is out of sight. */
export const PASSED = 72;
