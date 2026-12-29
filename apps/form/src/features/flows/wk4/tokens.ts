// The log leads (WK4): every visual value of this flow. One quiet skin: paper, ink, one green, one blue-grey.
import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';

export const c = { paper: '#fcfbf7', ink: '#193d38', soft: '#48645e', green: '#0b6957', greenDown: '#08523f', quiet: '#e4ecee', deep: '#d3dfe2', white: '#ffffff', line: '#193d3824' } as const;
export const face = { text: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700', title: 'Bricolage700' } as const;

/** Size and line height, then the face. `cap` stops the largest text size from pushing numbers off the screen. */
export const type = {
  title: { size: 32, line: 38, face: face.title, cap: 1.35 },
  heading: { size: 21, line: 27, face: face.bold, cap: 1.7 },
  body: { size: 18, line: 25, face: face.text, cap: 2.35 },
  strong: { size: 18, line: 25, face: face.strong, cap: 2.35 },
  label: { size: 16, line: 21, face: face.text, cap: 1.9 },
  labelStrong: { size: 16, line: 21, face: face.strong, cap: 1.9 },
  set: { size: 19, line: 25, face: face.bold, cap: 1.5 },
  button: { size: 20, line: 26, face: face.bold, cap: 1.5 },
  clock: { size: 44, line: 48, face: face.strong, cap: 1.2 },
  clockTall: { size: 76, line: 80, face: face.strong, cap: 1.1 },
  setLater: { size: 19, line: 25, face: face.text, cap: 1.5 },
  small: { size: 15, line: 20, face: face.text, cap: 1.6 },
  tag: { size: 14, line: 18, face: face.strong, cap: 1.3 },
} as const satisfies Record<string, { size: number; line: number; face: string; cap: number }>;
export type TypeName = keyof typeof type;

export const k = {
  gutter: 22, target: 48, button: 62, wide: 480, /** Screens shorter than this get the closer layout. */ tall: 760, /** From this text size the page scrolls. */ roomy: 1.3,
  topPhone: 16, footPhone: 14, slotMin: 98, slotPad: 6, restEdge: 220, marker: 3,
  icon: 22, iconSmall: 18, iconTiny: 15, slipMs: 500, noteMax: 120, pressed: 0.6,
} as const;

/** The number line. Offsets are from the middle: the neighbour, then the one past it. */
export const line = {
  tall: { row: 74, size: 60, beside: 28, near: 102, far: 172 }, close: { row: 56, size: 48, beside: 25, near: 88, far: 156 },
  /** A word in the middle ("Bodyweight") needs more room than a number. */ word: { size: 34, near: 142, far: 206 },
  /** Weights run to five characters, so their line is a little wider, and the longest are set smaller in the middle. */ weightTall: { near: 110, far: 176 }, weightClose: { near: 96, far: 162 }, long: 5, longShare: 0.74,
  nearFade: 0.86, farFade: 0.62, give: 0.35, flingMs: 150, stillMs: 60, flingMost: 5, settleMs: 240, tapMs: 170, moved: 4, window: 8,
} as const;
export const motion = { settle: 240, fill: 420, out: [0.16, 1, 0.3, 1] } as const;

/** The 3D person: plain clothes in the skin's own colours, even light, no mat and nothing behind. */
export const look = {
  sky: [c.quiet, c.quiet], disc: '#f4f8f8', mat: c.quiet, matEdge: c.quiet,
  main: [c.green, c.green, c.green], help: [c.green, c.green, c.green], halo: [c.green, c.green],
  skin: '#c99a7d', blush: '#c08a72', hair: '#4a403c', face: '#3a302d', top: '#5f7f7a', trim: '#5f7f7a', shorts: '#2f4a4c', sock: '#8fa3a3', shoe: '#3d5557', sole: '#b9c6c6',
  shadeTint: '#a9b3b2', shadow: '#193d38', shade: 0.2, steel: '#aeb9bb', plate: '#47605f', plateInner: '#5c7674', bench: '#5c7674',
} as const;

/** The field has its own green edge, so the browser's outline is not added to it. */
export const plainFocus = { outlineStyle: 'none' } as unknown as TextStyle;
export const dragCss = { touchAction: 'pan-y', userSelect: 'none', cursor: 'grab' } as unknown as ViewStyle;
export const tabular: TextStyle = { fontVariant: ['tabular-nums'] };
export const canvasCss = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', cursor: 'grab', transition: 'opacity 260ms ease-out' } as const;
export const stage = { speed: 0.75, reps: 2, turn: 0.011, zoom: { 'bench-press': 0.93 } as Readonly<Record<string, number>>, /** Squats are watched from further round, where the depth shows and the bar stays in the picture. */ yaw: { 'back-squat': 0.98 } as Readonly<Record<string, number>> } as const;

export const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.paper, overflow: 'hidden' },
  light: { position: 'absolute', left: 0, right: 0, top: 0, height: '100%' }, lightEdge: { position: 'absolute', left: 0, right: 0, top: -k.restEdge, height: k.restEdge }, lightFull: { flex: 1, backgroundColor: c.quiet },
  column: { flex: 1, width: '100%', maxWidth: k.wide, alignSelf: 'center' },
  grow: { flexGrow: 1 }, flex: { flex: 1 }, shrink: { flexShrink: 1 },
  gutter: { paddingHorizontal: k.gutter },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: k.target, paddingLeft: k.gutter - 6, paddingRight: k.gutter },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: k.target, paddingRight: 12 },
  pressed: { opacity: k.pressed },
  cueLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: k.target },
  zone: { flex: 1, justifyContent: 'center', minHeight: 72 }, zoneRoomy: { paddingVertical: 16, minHeight: 72 },
  how: { flex: 1, flexDirection: 'row', backgroundColor: c.quiet, minHeight: 116 }, howRoomy: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', flexDirection: 'column', marginTop: 8 }, figureRoomy: { width: '100%', height: 260 }, cuesRoomy: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', paddingLeft: k.gutter, paddingRight: k.gutter, paddingTop: 0, paddingBottom: 20 }, keep: { flexShrink: 0 },
  figure: { width: '46%', overflow: 'hidden' },
  cues: { flex: 1, justifyContent: 'center', gap: 10, paddingRight: k.gutter, paddingLeft: 10, paddingVertical: 8 }, cuesClose: { gap: 4 }, cuesAlone: { paddingLeft: k.gutter },
  row: { flexDirection: 'row', alignItems: 'center' }, between: { justifyContent: 'space-between' }, wrap: { flexWrap: 'wrap' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 24, flexWrap: 'wrap' },
  text: { minHeight: k.target, justifyContent: 'center' },
  lineBox: { overflow: 'hidden' },
  input: { height: 78, borderRadius: 14, borderWidth: 1.5, borderColor: c.green, backgroundColor: c.white, paddingHorizontal: 14, paddingVertical: 12, color: c.ink },
  strip: { flexGrow: 0 }, stripIn: { paddingHorizontal: k.gutter - k.slotPad, flexGrow: 1 },
  marker: { position: 'absolute', left: 0, bottom: 0, height: k.marker, borderRadius: 2, backgroundColor: c.green },
  slot: { alignItems: 'flex-start' }, slotTop: { justifyContent: 'center', alignItems: 'flex-start', paddingHorizontal: k.slotPad, minHeight: 56, alignSelf: 'stretch' },
  slotFoot: { height: 44, justifyContent: 'center', paddingHorizontal: k.slotPad, alignSelf: 'stretch' },
  add: { width: k.target, alignItems: 'center', justifyContent: 'center' }, addTop: { width: k.target, height: 56, alignItems: 'center', justifyContent: 'center' },
  lineHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 12, flexWrap: 'wrap' },
  item: { position: 'absolute', left: '50%', top: 0, width: 280, marginLeft: -140 }, tagSpot: { position: 'absolute', top: '100%', left: 0, right: 0, alignItems: 'center' },
  button: { minHeight: k.button, borderRadius: 18, backgroundColor: c.green, borderWidth: 2, borderColor: c.green, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 8 },
  buttonDown: { backgroundColor: c.greenDown, borderColor: c.greenDown }, buttonQuiet: { backgroundColor: c.paper }, buttonQuietDown: { backgroundColor: c.deep },
  center: { textAlign: 'center' },
  setName: { flexDirection: 'row', alignItems: 'center', gap: 3 }, under: { textDecorationLine: 'underline' }, howWord: { flexDirection: 'row', alignItems: 'center', gap: 4 }, restDo: { gap: 24 },
  noteEdit: { flexDirection: 'row', alignItems: 'center', gap: 16 }, rowItem: { minHeight: 76, paddingVertical: 14, justifyContent: 'center' }, doneTall: { minHeight: 240 }, doneClose: { minHeight: 194 },
  list: { gap: 4, paddingTop: 16 }, chosen: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, nameDone: { justifyContent: 'flex-start', gap: 8 },
  foot: { paddingHorizontal: k.gutter, paddingTop: 8, gap: 4 }, footLinks: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' },
  gap4: { height: 4 }, gap8: { height: 8 }, gap14: { height: 14 }, gap20: { height: 20 },
  done: { justifyContent: 'center', gap: 6 },
});
