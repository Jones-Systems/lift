// Colours, sizes and styles of this flow. One quiet, deep tone fills the screen while you move; paper when you are done.
import { StyleSheet } from 'react-native';

export const c = {
  paper: '#fcfbf7', ink: '#193d38', soft: '#4d645f', green: '#0b6957', quiet: '#e4ecee', line: '#d3dedd', clear: '#ffffff00',
  /** On a deep tone. */ light: '#fcfbf7', dim: '#cfdcd8', veil: '#ffffff1f', veilOn: '#fcfbf7', track: '#ffffff40',
  night: '#24343a', message: '#f7f8f5', accent: '#a4411f',
} as const;
/** The tone behind each movement in turn: top of the screen, foot of the screen, and the floor. */
export const tones = [
  { top: '#2c5a52', foot: '#173a34', mat: '#2f6157', edge: '#1f4a43' },
  { top: '#2f5668', foot: '#193541', mat: '#315d70', edge: '#224655' },
  { top: '#435068', foot: '#222c3e', mat: '#485671', edge: '#333f55' },
] as const;
/** The person's clothes and light: plain, muted, the same in every movement. */
export const person = {
  skin: '#c48f6e', blush: '#b98063', hair: '#5a524c', face: '#33261f', top: '#d9d5c9', trim: '#cbc6b8', shorts: '#4e6468', sock: '#c9c5b9', shoe: '#e6e2d8', sole: '#f6f4ee',
  shadeTint: '#76858a', shadow: '#06110f', shade: 0.42, steel: '#c3cbcc', plate: '#20292c', plateInner: '#20292c', bench: '#20292c',
  main: ['#c48f6e', '#c48f6e', '#c48f6e'], help: ['#c48f6e', '#c48f6e', '#c48f6e'], halo: ['#ffffff', '#ffffff'],
} as const;
/** Where the camera stands for each movement: turn, height, closeness. */
export const views: Record<string, readonly [number, number, number]> = { 'calf-raise': [0.95, 0.12, 1.04], 'reverse-lunge': [1.0, 0.14, 1.04], 'push-up': [0.86, 0.2, 1.08], 'lateral-raise': [0.62, 0.12, 1.04], 'biceps-curl': [0.6, 0.12, 1.04] };
/** How the figure is shown: an easy pace, a few repetitions, then it stands still until you ask again. */
export const show = { speed: 0.7, reps: 3, glideMs: 130, turnPerPixel: 0.011, tiltPerPixel: 0.006, gone: [0.5, 0.4, -1] as [number, number, number], least: 90, /** Less room than this is too little to see a movement in. */ crowded: 170 } as const;
export const canvasCss = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'none', cursor: 'grab' } as const;
export const phone = { width: 402, height: 874, short: 740 } as const;
export const motion = { tray: 160, /** A second tap on Done sooner than this is taken for a slip. */ settle: 450 } as const;
/** Phone edges: the notch and the home bar, or neither on a short phone. */
export const edges = (height: number) => (height < phone.short ? { top: 16, bottom: 14 } : { top: 54, bottom: 30 });

const px = { read: 17, target: 48 };
export const type = {
  read: { fontFamily: 'AtkinsonNext400', fontSize: px.read, lineHeight: 24 }, strong: { fontFamily: 'AtkinsonNext600', fontSize: px.read, lineHeight: 24 },
  cue: { fontFamily: 'AtkinsonNext400', fontSize: 21, lineHeight: 28 }, item: { fontFamily: 'AtkinsonNext600', fontSize: 20, lineHeight: 26 },
  button: { fontFamily: 'AtkinsonNext700', fontSize: 20, lineHeight: 26 }, title: { fontFamily: 'Bricolage700', fontSize: 34, lineHeight: 40 },
  big: { fontFamily: 'Bricolage700', fontSize: 46, lineHeight: 52 }, sentence: { fontFamily: 'Bricolage700', fontSize: 31, lineHeight: 46 },
  clock: { fontFamily: 'AtkinsonNext600', fontSize: 84, lineHeight: 92 }, value: { fontFamily: 'AtkinsonNext600', fontSize: 20, lineHeight: 26 },
} as const;
export type TypeName = keyof typeof type;
/** Past this text size the layout lets go of side-by-side things. */
export const LARGE = 1.3;
/** Large lettering grows less than reading text, so a title never takes the whole screen. */
export const most: Partial<Record<TypeName, number>> = { title: 1.3, big: 1.2, sentence: 1.35, clock: 1, button: 1.35, value: 1.3 };

export const s = StyleSheet.create({
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.quiet },
  phone: { flex: 1, width: '100%', maxWidth: phone.width, maxHeight: phone.height, overflow: 'hidden', backgroundColor: c.night },
  cover: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }, fill: { flex: 1 }, grow: { flexGrow: 1 }, row: { flexDirection: 'row', alignItems: 'center' }, wrap: { flexWrap: 'wrap' }, between: { justifyContent: 'space-between' },
  shrink: { flexShrink: 1 }, center: { textAlign: 'center' }, half: { flexBasis: '45%' }, middle: { alignItems: 'center' }, under: { textDecorationLine: 'underline' }, faded: { opacity: 0.35 }, pressed: { opacity: 0.65 },
  // Pressable things
  link: { minHeight: px.target, minWidth: px.target, justifyContent: 'center' }, linkPad: { paddingHorizontal: 10 },
  chip: { minHeight: px.target, paddingHorizontal: 18, borderRadius: 24, alignItems: 'center', justifyContent: 'center' }, chipGrow: { flexGrow: 1 },
  main: { minHeight: 68, borderRadius: 34, paddingHorizontal: 24, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  round: { width: px.target, height: px.target, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  // Lock screen
  lock: { backgroundColor: c.night, paddingHorizontal: 14 }, lockTop: { alignItems: 'center', paddingTop: 34, paddingBottom: 26 }, lockShort: { paddingTop: 14, paddingBottom: 10 },
  message: { backgroundColor: c.message, borderRadius: 26, overflow: 'hidden' }, messageMain: { flexDirection: 'row', gap: 12, paddingLeft: 18, paddingRight: 20, paddingVertical: 16, alignItems: 'flex-start' }, messageText: { flex: 1, gap: 2 },
  options: { backgroundColor: c.message, borderRadius: 26, marginTop: 10, paddingVertical: 6 }, option: { minHeight: 54, paddingHorizontal: 20, paddingVertical: 8, justifyContent: 'center' },
  answers: { flexDirection: 'row', flexWrap: 'wrap', paddingLeft: 54, paddingRight: 12, paddingBottom: 8, marginTop: -10 }, lockFoot: { alignItems: 'center', marginTop: 'auto' }, mark: { width: 34, height: 34, borderRadius: 9, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' },
  // Moving
  top: { paddingHorizontal: 14 }, steps: { flexDirection: 'row', gap: 8, paddingHorizontal: 10 }, step: { flex: 1, height: 44, justifyContent: 'center' }, stepBar: { height: 5, borderRadius: 3 },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 24 }, rail: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  words: { gap: 4 }, tray: { height: 176, justifyContent: 'flex-end' }, trayFree: { justifyContent: 'flex-end' }, chips: { flexDirection: 'row', gap: 8, marginTop: 14, marginBottom: 14 },
  swaps: { gap: 4 }, swapRow: { minHeight: 54, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  // Recording
  record: { gap: 6 }, sets: { flexDirection: 'row', gap: 8, paddingRight: 24 }, setsBox: { flexGrow: 0, marginBottom: 2 }, set: { minHeight: 44, minWidth: 64, paddingHorizontal: 14, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  stepper: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, stepperSide: { flexDirection: 'row', alignItems: 'center' }, stepperValue: { minWidth: 128, alignItems: 'center' },
  // Finished and settings, on paper
  paper: { backgroundColor: c.paper }, page: { paddingHorizontal: 24, flexGrow: 1 }, doneRow: { paddingVertical: 11 }, doneLine: { flexDirection: 'row', alignItems: 'center', gap: 14 }, tick: { width: px.target, height: px.target, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  tickMark: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' }, doneText: { flex: 1 }, editor: { paddingTop: 12, paddingBottom: 4 }, next: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 },
  pageFoot: { paddingHorizontal: 24, paddingTop: 10, gap: 4, backgroundColor: c.paper }, part: { textDecorationLine: 'underline', color: c.green }, partOn: { backgroundColor: c.quiet, textDecorationLine: 'none' },
  picker: { minHeight: 214, marginTop: 22, gap: 10 }, days: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 }, dayButton: { flex: 1, maxWidth: 48, minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  noteRow: { minHeight: 52 }, gap8: { gap: 8 }, gap12: { gap: 12 }, space8: { height: 8 }, space16: { height: 16 }, space28: { height: 28 },
});
export const place = { pad: (top: number, bottom: number) => ({ paddingTop: top, paddingBottom: bottom }), padTop: (paddingTop: number) => ({ paddingTop }), padEnd: (paddingBottom: number) => ({ paddingBottom }), most: (maxHeight: number) => ({ maxHeight }), tint: (backgroundColor: string) => ({ backgroundColor }), ring: (on: boolean) => ({ borderColor: on ? c.green : c.soft, backgroundColor: on ? c.green : c.clear }), fade: (opacity: number) => ({ opacity }) };
