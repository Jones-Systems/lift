// Every visual value of the arrange-a-workout flow: colours, type, sizes and the style sheet built from them.
import { StyleSheet } from 'react-native';

export const c = {
  paper: '#fcfbf7', ink: '#193d38', soft: '#4b645f', green: '#0b6957', greenDown: '#08513f', quiet: '#e4ecee', quietDown: '#d3dfe2', line: '#dfe4de',
  onGreen: '#ffffff', onDeep: '#fcfbf7', onDeepSoft: '#bcd0ca', deep: '#193d38', deepDown: '#28504a', lifted: '#ffffff', tint: '#eaf2ed', attention: '#9a4210', scrim: '#193d3866', none: 'transparent',
} as const;
/** One tone per kind of work, from the same family. The words beside them carry the meaning. */
export const kindTone = { legs: '#193d38', push: '#3b8a79', pull: '#87b1ba', core: '#bfa77f' } as const;

/** What the 3D person wears here, and the still light round them. There is no mat colour, disc or scenery to notice. */
const clothes = {
  main: ['#e2a58f', '#cf7a62', '#b9553f'], help: ['#a9c4c0', '#7fa8a3', '#5a8c87'], halo: ['#b9553f', '#5a8c87'],
  skin: '#c79474', blush: '#c48a70', hair: '#3a3230', face: '#2b2523', top: '#5d7a80', trim: '#5d7a80', shorts: '#2c3f45', sock: '#e9e8e2', shoe: '#e4e3dc', sole: '#c9cbc6',
  shadeTint: '#8d7f80', shadow: '#1f3b3d', shade: 0.22, steel: '#cfd6d8', plate: '#33474c', plateInner: '#4a6066', bench: '#3d5257',
} as const;
export const personLook = {
  quiet: { ...clothes, sky: ['#e4ecee', '#e4ecee'], disc: '#e4ecee', mat: '#dae4e7', matEdge: '#cfdbdf' },
  deep: { ...clothes, sky: ['#193d38', '#193d38'], disc: '#193d38', mat: '#214740', matEdge: '#1c423c', shadow: '#0a1f1c', shade: 0.4, plate: '#7d9599', plateInner: '#93aaae', top: '#8fa9ad', trim: '#8fa9ad', shorts: '#5c757b' },
} as const;

export const font = { regular: 'AtkinsonNext400', semi: 'AtkinsonNext600', bold: 'AtkinsonNext700', display: 'Bricolage700' } as const;
/** Size and line height, before the reader's own text size. */
export const type = {
  number: [44, 46, font.display], unit: [20, 26, font.semi], title: [24, 30, font.bold], name: [18, 24, font.semi], body: [17, 24, font.regular], strong: [17, 24, font.semi],
  small: [16, 22, font.regular], smallStrong: [16, 22, font.semi], value: [21, 26, font.bold], big: [34, 40, font.display],
} as const;
export type TypeRole = keyof typeof type;

export const size = { page: 440, gutter: 20, target: 44, step: 48, tile: 68, strip: 14, stripGap: 2, icon: 24, iconSmall: 20, iconGrows: 0.5, person: 236, footLow: 14, headHigh: 14, edge: 72, scrollBy: 9, longText: 1.45, sheetMost: 0.9, press: 0.6 } as const;
export const time = { shift: 170, strip: 260, sheet: 220, delta: 1600, mark: 1400, repeatAfter: 420, repeatEach: 110 } as const;
export const shadow = '0 6px 20px #193d3829';

const fillAll = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;
export const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexGrow: 0, flexShrink: 1 }, over: { ...fillAll },
  stage: { flex: 1, alignItems: 'center', backgroundColor: c.quiet },
  page: { flex: 1, width: '100%', maxWidth: size.page, backgroundColor: c.paper, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center' }, wrap: { flexWrap: 'wrap' }, grow: { flex: 1, minWidth: 0 }, end: { alignItems: 'flex-end' }, between: { justifyContent: 'space-between' }, center: { alignItems: 'center' },
  // the summary
  head: { backgroundColor: c.quiet, paddingHorizontal: size.gutter, paddingTop: 14, paddingBottom: 6 },
  headTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  timeButton: { alignItems: 'flex-end', minHeight: size.target, borderRadius: 10 },
  baseline: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  delta: { position: 'absolute', right: '100%', top: 14, marginRight: 8, width: 60, alignItems: 'flex-end' },
  strip: { height: size.strip, marginTop: 10, marginBottom: 8 },
  stripRoom: { ...fillAll, backgroundColor: c.lifted, borderRadius: 4, opacity: 0.75 },
  segment: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: 3 },
  limit: { position: 'absolute', top: -5, bottom: -5, width: 3, backgroundColor: c.attention, borderRadius: 2 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 2 },
  dot: { width: 11, height: 11, borderRadius: 3, marginRight: 6 },
  verdict: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignContent: 'center', columnGap: 12, flexWrap: 'wrap' },
  // the list
  list: { paddingTop: 6, paddingBottom: 20 },
  item: { backgroundColor: c.paper },
  itemOpen: { backgroundColor: c.lifted, paddingBottom: 10 },
  itemLifted: { backgroundColor: c.lifted, zIndex: 5, boxShadow: shadow },
  itemRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: size.gutter, paddingRight: 8 },
  itemMain: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 66, paddingVertical: 9, gap: 12, minWidth: 0 },
  tick: { width: 4, alignSelf: 'stretch', marginVertical: 4, borderRadius: 2 },
  grip: { width: 48, minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  note: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: size.gutter + 16, paddingRight: 10, minHeight: 46, backgroundColor: c.tint, columnGap: 10 },
  noteTop: { paddingLeft: size.gutter, paddingVertical: 6 },
  hint: { paddingHorizontal: size.gutter, paddingTop: 2 },
  addRow: { flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingHorizontal: size.gutter, gap: 12 },
  // one exercise, open
  panel: { paddingHorizontal: size.gutter, gap: 12, paddingTop: 2 },
  tileLine: { flexGrow: 0, marginHorizontal: -size.gutter }, tiles: { flexDirection: 'row', gap: 6, paddingHorizontal: size.gutter },
  tile: { minWidth: 56, minHeight: 56, paddingHorizontal: 9, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: c.quiet },
  tileOn: { backgroundColor: c.ink },
  steps: { flexDirection: 'row', gap: 10 }, stepsStacked: { flexDirection: 'column', gap: 10 },
  stepper: { flex: 1, minWidth: 0 },
  stepperRow: { flexDirection: 'row', borderRadius: 14, backgroundColor: c.quiet, overflow: 'hidden' },
  step: { flex: 1, minHeight: size.step, alignItems: 'center', justifyContent: 'center' },
  stepDown: { backgroundColor: c.quietDown }, off: { opacity: 0.38 },
  stepText: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', flexWrap: 'wrap', columnGap: 5, minHeight: 34 },
  planned: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: size.target, columnGap: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -10 },
  // buttons
  button: { minHeight: 56, borderRadius: 16, paddingHorizontal: 20, paddingVertical: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: c.green },
  buttonDown: { backgroundColor: c.greenDown }, buttonPlain: { backgroundColor: c.quiet }, buttonPlainDown: { backgroundColor: c.quietDown }, buttonOnDeep: { backgroundColor: c.onDeep },
  link: { minHeight: size.target, minWidth: size.target, paddingHorizontal: 10, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  linkDown: { backgroundColor: c.quietDown }, linkFlush: { marginRight: -10 },
  foot: { paddingHorizontal: size.gutter, paddingTop: 10, paddingBottom: 14, backgroundColor: c.paper, borderTopWidth: 1, borderTopColor: c.line },
  // sheets
  scrim: { ...fillAll, backgroundColor: c.scrim },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '92%', backgroundColor: c.paper, borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: 'hidden' },
  sheetFull: { top: 0, maxHeight: '100%', borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: size.gutter, paddingRight: 10, paddingTop: 12, gap: 8 },
  sheetBody: { paddingHorizontal: size.gutter, paddingBottom: 12 },
  sheetFoot: { paddingHorizontal: size.gutter, paddingTop: 12, paddingBottom: 18, gap: 10, borderTopWidth: 1, borderTopColor: c.line },
  changeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 62, columnGap: 8, paddingVertical: 6 },
  choice: { borderRadius: 16, minHeight: 68, paddingHorizontal: 18, paddingVertical: 11, justifyContent: 'center' },
  choiceMain: { backgroundColor: c.green }, later: { alignSelf: 'flex-start', marginLeft: size.gutter - 10 }, above: { zIndex: 5 },
  // the library
  search: { flexDirection: 'row', alignItems: 'center', marginHorizontal: size.gutter, marginTop: 6, borderRadius: 14, backgroundColor: c.quiet, paddingLeft: 14, minHeight: 52, gap: 10 },
  input: { flex: 1, minWidth: 0, minHeight: 52, color: c.ink, fontFamily: font.regular, outlineWidth: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: size.gutter, paddingTop: 12, paddingBottom: 8 },
  chip: { minHeight: size.target, minWidth: 50, paddingHorizontal: 13, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: c.quiet },
  chipOn: { backgroundColor: c.ink },
  groupNote: { paddingHorizontal: size.gutter }, linkStart: { marginLeft: -10 },
  groupTitle: { paddingHorizontal: size.gutter, paddingTop: 14, paddingBottom: 2 },
  found: { flexDirection: 'row', alignItems: 'center', paddingLeft: size.gutter, paddingRight: size.gutter, minHeight: 66, columnGap: 10 },
  foundMain: { flex: 1, minWidth: 0, paddingVertical: 9, minHeight: 60, justifyContent: 'center' },
  addButton: { minHeight: size.target, minWidth: 68, borderRadius: 13, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: c.quiet },
  person: { height: size.person, backgroundColor: c.quiet },
  foundCue: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: 8, flexWrap: 'wrap' },
  replay: { position: 'absolute', right: 8, bottom: 6 },
  about: { paddingHorizontal: size.gutter, paddingTop: 10, paddingBottom: 14, gap: 4 },
  none: { paddingHorizontal: size.gutter, paddingVertical: 26, gap: 8, alignItems: 'flex-start' },
  // the first set
  deep: { ...fillAll, backgroundColor: c.deep },
  deepTop: { paddingHorizontal: size.gutter, paddingTop: 18 }, deepFoot: { paddingHorizontal: size.gutter, paddingBottom: 20, gap: 10 },
  // spacing
  gap4: { gap: 4 }, gap8: { gap: 8 }, gap10: { gap: 10 }, top6: { marginTop: 6 }, top10: { marginTop: 10 }, textCenter: { textAlign: 'center' }, tabular: { fontVariant: ['tabular-nums'] },
});
