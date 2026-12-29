import { Platform, StyleSheet, type TextProps, type TextStyle } from 'react-native';

export const paths = {
  today: 'M4 10.5 12 4l8 6.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2ZM9.5 20v-5.5h5V20',
  plan: 'M6 5h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3ZM8 2v6M16 2v6M3 10h18M7 15h4M15 15h2',
  library: 'M3 5v15M7 3v17M11 6v14M14 5l3-1 5 15-3 1Z',
  progress: 'M3 4v6h6M3 10a9 9 0 1 1 1 7M12 6v6l4 3',
  coach: 'M5 17q-3-2-3-6C2 5 7 3 12 3s10 2 10 8-6 9-12 8l-6 2 1-4ZM8 10h8M8 14h5',
  person: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21c0-8.5 16-8.5 16 0Z',
  time: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 5.5v6.5l4 2',
  list: 'M3 6h1m4 0h13M3 12h1m4 0h13M3 18h1m4 0h13',
  weight: 'M7 16 17 8M4 12l5 7M2 15l3 4m10-14 5 7m-1-8 3 4M6 10l5 7M13 7l5 7',
  body: 'M14 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM3 8l9 2 9-2M12 10v4M7 21l5-7 5 7',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.1',
  cues: 'M3 7h4m5 0h9M3 17h9m5 0h4M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM17 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
  next: 'm9 5 7 7-7 7', back: 'm15 5-7 7 7 7', down: 'm5 9 7 7 7-7',
  check: 'm4 12 5 5L20 6', close: 'M5.5 5.5l13 13M5.5 18.5l13-13',
  play: 'M6 5c0-1.4 1-2 2.2-1.2l11.5 7q1.8 1.2 0 2.4l-11.5 7C7 21 6 20.4 6 19Z',
  pause: 'M8 5v14M16 5v14', step: 'M5 5l10 7-10 7ZM19 5v14',
  undo: 'M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7',
  expand: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',
  replay: 'M20 4v5h-5M20 9a8.5 8.5 0 1 0 .5 5', pin: 'M9 4h6l-1 6 3 3H7l3-3ZM12 13v7',
};

export const motion = { response: 220, press: 100, patience: 700, out: [0.2, 0.75, 0.25, 1] as const };
export const size = {
  phone: 402, wide: 440, height: 874, compact: 370, smallHeight: 760, largeScale: 1.24,
  tap: 44, icon: 22, small: 18, tab: 24, stroke: 1.8, heavyStroke: 2.8, box: '0 0 24 24',
  webTop: 62, webBottom: 34, top: 12, bottom: 12, bottomInset: 8, gutter: 24,
  daysWidth: 356, fieldWidth: 320, scaleUp: 1.08,
  /** Scroll edge: how far content dissolves above a pinned footer or the tab bar. */
  fade: 24,
};
const serif = Platform.OS === 'android' ? 'serif' : 'Georgia';
const book = 'SchibstedGrotesk_400Regular';
const medium = 'SchibstedGrotesk_500Medium';
const strong = 'SchibstedGrotesk_600SemiBold';
function type(fontFamily: string, fontSize: number, lineHeight: number, letterSpacing: number,
  ramp: TextProps['dynamicTypeRamp'], tabular = false) {
  const style: TextStyle = { fontFamily, fontSize, lineHeight, letterSpacing };
  if (tabular) style.fontVariant = ['tabular-nums'];
  return { style, ramp };
}
export const text = {
  greeting: type(serif, 38, 43, -1.2, 'largeTitle'),
  title: type(serif, 36, 42, -1.05, 'title1'),
  work: type(serif, 34, 40, -1.1, 'title1'),
  wordmark: type(serif, 21, 28, -0.8, 'headline'),
  number: type(strong, 31, 38, -1, 'title2'),
  timer: type(serif, 72, 84, -2, 'largeTitle', true),
  move: type(serif, 28, 33, -0.8, 'title1'),
  moveShort: type(serif, 24, 29, -0.7, 'title1'),
  cue: type(serif, 24, 30, -0.45, 'title2'),
  cueShort: type(serif, 22, 27, -0.4, 'title2'),
  clock: type(serif, 104, 112, -3, 'largeTitle', true),
  large: type(strong, 21, 28, -0.55, 'title3'),
  body: type(book, 17, 24, -0.22, 'body'),
  label: type(strong, 17, 24, -0.28, 'headline'),
  action: type(strong, 18, 24, -0.25, 'headline'),
  small: type(medium, 15, 21, -0.16, 'subheadline'),
  detail: type(strong, 15, 21, -0.16, 'subheadline'),
  day: type(strong, 13, 18, 0, 'footnote'),
  tab: type(strong, 12, 16, -0.08, 'caption1'),
  axLabel: type(strong, 20, 26, -0.2, 'headline'),
  axStrong: type(strong, 25, 33, 0, 'headline'),
  axBody: type(book, 25, 33, 0, 'body'),
  axHeading: type(serif, 50, 55, -1.35, 'largeTitle'),
  axNumber: type(strong, 36, 42, -1, 'title2'),
};

/** Web only: the last points of a list fade out before the bar below it. */
export const dissolve = { maskImage: `linear-gradient(to bottom, #000 calc(100% - ${size.fade}px), transparent)` } as object;

export const s = StyleSheet.create({
  page: { flex: 1 },
  fill: { flex: 1 },
  grow: { flexGrow: 1 },
  // The last line scrolls clear of the fade above a pinned footer or the tab bar.
  clearance: { paddingBottom: size.fade },
  shrink: { flexShrink: 1, minWidth: 0 },
  keep: { flexShrink: 0 },
  center: { textAlign: 'center' },
  press: { opacity: 0.6 },
  down: { ...StyleSheet.absoluteFill, borderRadius: 19, borderCurve: 'continuous' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  wrap: { flexWrap: 'wrap' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  compactStack: { gap: 4 },
  stack: { gap: 8 },
  group: { gap: 16 },
  block: { marginTop: 16 },
  after: { marginTop: 8 },
  inset: { paddingHorizontal: size.gutter },
  link: { minHeight: size.tap, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  button: { minHeight: 60, borderRadius: 19, borderCurve: 'continuous', paddingVertical: 10, paddingHorizontal: 16, flexDirection: 'row', gap: 8, justifyContent: 'center', alignItems: 'center' },
  footer: { paddingTop: 8, paddingHorizontal: size.gutter, gap: 8 },
  circle: { height: size.tap, width: size.tap, alignItems: 'center', justifyContent: 'center', borderRadius: 100 },
  topBar: { minHeight: size.tap, flexDirection: 'row', alignItems: 'center', gap: 12 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10,
    borderTopWidth: 1 },
  listTitle: { flexGrow: 1, flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center',
    justifyContent: 'space-between', columnGap: 12, rowGap: 4 },
  tabBar: { marginHorizontal: 16, padding: 4, minHeight: 64,
    borderRadius: 100, flexDirection: 'row' },
  tab: { flex: 1, minWidth: size.tap, minHeight: 56, borderRadius: 100, justifyContent: 'center', alignItems: 'center', gap: 2 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  brandRule: { width: 1, height: 16 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 6 },
  factsStack: { flexDirection: 'column' },
  weekTitle: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
    minHeight: size.tap, columnGap: 8 },
  days: { flexDirection: 'row' },
  day: { flex: 1, alignItems: 'center', minHeight: 60, justifyContent: 'center', gap: 6 },
  date: { borderRadius: 100, width: 32, height: 32, justifyContent: 'center', alignItems: 'center' },
  today: { borderWidth: 2 },
  planned: { borderWidth: 1, borderStyle: 'dashed' },
  stats: { marginVertical: 24, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  statsStack: { flexDirection: 'column', marginVertical: 16 },
  stat: { gap: 4 },
  statStack: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 12 },
  stage: { width: '100%', alignItems: 'center' },
  editors: { marginTop: 6, gap: 12, flexDirection: 'row', alignItems: 'flex-start' },
  editorsStack: { flexDirection: 'column', gap: 12, alignItems: 'stretch' },
  reps: { flex: 1 },
  weight: { flex: 1.16 },
  quantity: { minHeight: 58, borderRadius: 18, borderCurve: 'continuous', justifyContent: 'center', overflow: 'hidden' },
  axQuantity: { minHeight: 76, width: 200, maxWidth: '100%' },
  sideBySide: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  hint: { marginTop: 10, gap: 6 },
  choice: { flex: 1, minWidth: 72 },
});
