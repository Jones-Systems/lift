// Every visual value of the flow: the quiet shared skin, the two lights of the workout, and the calm clothes of the person.
import { Platform, StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';
import type { Look } from '../../../variants/d/body/looks';
import type { MoveId } from './model';

export const color = {
  paper: '#fcfbf7', ink: '#193d38', soft: '#48625d', green: '#0b6957', mist: '#e4ecee', mistDeep: '#d3dfe1', ask: '#9c4a1c', white: '#ffffff',
  deep: '#193d38', deepSoft: '#bdd0cc', deepLift: '#2b524b', deepLine: '#8fb0a9', clear: 'transparent',
} as const;
/** Day while you lift, dusk while you rest. The controls keep their places; only their colours follow. */
export type Light = { back: string; ink: string; soft: string; fill: string; onFill: string; quiet: string; done: string; onDone: string; line: string };
export const lights: Record<'lift' | 'rest' | 'page', Light> = {
  lift: { back: color.mist, ink: color.ink, soft: color.soft, fill: color.green, onFill: color.white, quiet: color.paper, done: color.green, onDone: color.white, line: color.ink },
  rest: { back: color.deep, ink: color.paper, soft: color.deepSoft, fill: color.paper, onFill: color.ink, quiet: color.deepLift, done: color.deepLift, onDone: color.paper, line: color.deepLine },
  page: { back: color.paper, ink: color.ink, soft: color.soft, fill: color.green, onFill: color.white, quiet: color.mist, done: color.green, onDone: color.white, line: color.ink },
};

/** Plain training clothes in blue-grey, grey hair, and equipment without colour. The backdrop is the page's own. */
export const look: Look = {
  sky: [color.mist, color.mist], disc: color.mist, mat: color.mist, matEdge: color.mist,
  main: ['#8fa3a5', '#8fa3a5', '#8fa3a5'], help: ['#8fa3a5', '#8fa3a5', '#8fa3a5'], halo: [color.mist, color.mist],
  skin: '#c79274', blush: '#c08a6c', hair: '#77756f', face: '#3a302c', top: '#6d8a92', trim: '#64818a', shorts: '#2f474c', sock: '#d9dfdc', shoe: '#3f5054', sole: '#cfd6d4',
  shadeTint: '#8d9aa2', shadow: '#2a4a50', shade: 0.2, steel: '#c3cccd', plate: '#3b4e52', plateInner: '#52676b', bench: '#4b6064',
};
/** Turn, height and closeness of the camera for each movement. */
export const views: Record<MoveId, readonly [number, number, number]> = { 'back-squat': [0.72, 0.14, 1.06], 'bench-press': [2.45, 0.42, 1.12], 'bent-over-row': [0.95, 0.14, 1.06] };
/** Plain CSS (web only). */
export const canvasCss = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' } as const;

export type Role = 'title' | 'timer' | 'head' | 'body' | 'strong' | 'small' | 'number';
/** `most` is how far a role grows with the reader's text size. Reading text grows all the way. */
export const type: Record<Role, { font: string; size: number; line: number; most: number }> = {
  title: { font: 'Bricolage700', size: 32, line: 37, most: 1.35 }, timer: { font: 'Bricolage700', size: 68, line: 72, most: 1.15 },
  head: { font: 'AtkinsonNext700', size: 20, line: 26, most: 1.6 }, body: { font: 'AtkinsonNext400', size: 17, line: 24, most: 2.35 },
  strong: { font: 'AtkinsonNext600', size: 17, line: 24, most: 2.35 }, small: { font: 'AtkinsonNext400', size: 16, line: 22, most: 2 }, number: { font: 'AtkinsonNext700', size: 24, line: 28, most: 1.3 },
};
/** How far words grow inside controls that must keep their places. */
export const CONTROL_MOST = 1.3;
export const small = { height: 740, top: 20, bottom: 12 } as const;
export const icon = { size: 22, small: 18 } as const;
export const laneHigh = 24;

const ease = (what: string, ms: number): ViewStyle => (Platform.OS === 'web' ? ({ transitionProperty: what, transitionDuration: `${ms}ms`, transitionTimingFunction: 'cubic-bezier(.3,.7,.2,1)' } as unknown as ViewStyle) : {});
export const motion = { light: ease('background-color', 120), slide: ease('left', 420) };
export const pressed: ViewStyle = { opacity: 0.7 };
export const laneAt = (column: number, columns: number, row: number, high: number): ViewStyle => ({ position: 'absolute', left: `${(column / columns) * 100}%`, width: `${100 / columns}%`, top: row * high, height: high, justifyContent: 'center' });

type Named = Record<string, ViewStyle | TextStyle | ImageStyle>;
const sheet = <T extends Named>(s: T): T => StyleSheet.create(s) as T;
export const styles = sheet({
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as ViewStyle,
  flex: { flex: 1, minHeight: 0 } as ViewStyle, grow: { flex: 1, minWidth: 0 } as ViewStyle,
  still: { width: '100%', height: '100%' } as ImageStyle,
  // Pages on paper.
  page: { flex: 1, backgroundColor: color.paper } as ViewStyle,
  bar: { minHeight: 48, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' } as ViewStyle,
  content: { paddingHorizontal: 24, paddingBottom: 24, gap: 26 } as ViewStyle,
  foot: { paddingHorizontal: 24, paddingTop: 10, gap: 6 } as ViewStyle,
  section: { gap: 10 } as ViewStyle, tight: { gap: 4 } as ViewStyle, block: { gap: 14 } as ViewStyle,
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as ViewStyle,
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 } as ViewStyle, between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 } as ViewStyle,
  person: { minHeight: 48, justifyContent: 'center', gap: 2 } as ViewStyle,
  invite: { backgroundColor: color.mist, borderRadius: 24, padding: 20, gap: 14 } as ViewStyle,
  // Controls.
  button: { minHeight: 56, borderRadius: 28, paddingHorizontal: 22, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' } as ViewStyle,
  outline: { borderWidth: 2 } as ViewStyle,
  plain: { minHeight: 44, minWidth: 44, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 } as ViewStyle,
  plainStart: { marginLeft: -8, alignSelf: 'flex-start' } as ViewStyle,
  under: { textDecorationLine: 'underline' } as TextStyle, centre: { textAlign: 'center' } as TextStyle,
  chip: { minHeight: 48, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8 } as ViewStyle,
  option: { minHeight: 60, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 12, justifyContent: 'center', gap: 2 } as ViewStyle,
  input: { flex: 1, minWidth: 0, minHeight: 52, borderRadius: 26, paddingHorizontal: 18, backgroundColor: color.mist, color: color.ink, fontFamily: 'AtkinsonNext400', fontSize: 17 } as TextStyle,
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' } as ViewStyle,
  stepper: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' } as ViewStyle,
  stepperWords: { flex: 1, minWidth: 0, alignItems: 'center' } as ViewStyle,
  stepperSmall: { width: 190, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' } as ViewStyle,
  off: { opacity: 0.35 } as ViewStyle,
  // The workout.
  stage: { flex: 1, minHeight: 0 } as ViewStyle, stageWords: { paddingHorizontal: 24, gap: 4 } as ViewStyle, stageScroll: { flexGrow: 1, justifyContent: 'space-between', paddingHorizontal: 24, paddingBottom: 18, gap: 12 } as ViewStyle, others: { gap: 6 } as ViewStyle,

  panel: { paddingHorizontal: 24 } as ViewStyle, lanes: { marginBottom: 6 } as ViewStyle,
  cells: { flexDirection: 'row', height: 54, marginHorizontal: -3 } as ViewStyle, cellSpot: { paddingHorizontal: 3 } as ViewStyle,
  cell: { flex: 1, borderRadius: 18, borderWidth: 2, alignItems: 'center', justifyContent: 'center' } as ViewStyle,
  caption: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' } as ViewStyle,
  steppers: { flexDirection: 'row', gap: 20, height: 60 } as ViewStyle, logButton: { marginTop: 10 } as ViewStyle,
  // Marks for the sets of a whole workout.
  marks: { flexDirection: 'row', gap: 12, paddingTop: 4 } as ViewStyle, group: { flexDirection: 'row', gap: 3 } as ViewStyle, mark: { width: 16, height: 6, borderRadius: 3 } as ViewStyle,
});
