import { StyleSheet, type TextProps } from 'react-native';

export const color = {
  surface: '#FFFFFF', ink: '#10172F', field: '#EFF3FA', blue: '#244AFF', action: '#1F45F4',
  pressed: '#1131C2', muted: '#515E76', tint: '#EAF0FF', done: '#D6FA58', rule: '#D8DFED',
  plan: '#AAC2FF', neutral: '#F4F6FA',
};
export const motion = { settle: 220, sheet: 260, stagger: 36, rise: 6, drop: -18, ease: [0.18, 0.78, 0.24, 1] } as const;

const fonts = {
  medium: 'SchibstedGrotesk_500Medium', semi: 'SchibstedGrotesk_600SemiBold',
  bold: 'SchibstedGrotesk_700Bold', heavy: 'SchibstedGrotesk_800ExtraBold',
};

function face(weight: keyof typeof fonts, fontSize: number, lineHeight: number, letterSpacing: number) {
  return { color: color.ink, fontFamily: fonts[weight], fontSize, lineHeight, letterSpacing };
}

export const type = {
  display: face('heavy', 42, 48, -1.9),
  page: face('heavy', 36, 44, -1.55),
  title: face('bold', 31, 38, -1.25),
  value: face('bold', 29, 36, -0.95),
  sub: face('bold', 22, 28, -0.65),
  body: face('medium', 17, 24, -0.25),
  label: face('semi', 17, 24, -0.35),
  action: face('bold', 18, 24, -0.35),
  detail: face('medium', 15, 20, -0.2),
  small: face('semi', 14, 20, -0.12),
  caption: face('semi', 13, 18, -0.1),
  tab: face('semi', 12, 16, -0.12),
  digit: face('semi', 18, 24, -0.4),
};
export const ramp: Record<keyof typeof type, TextProps['dynamicTypeRamp']> = {
  display: 'largeTitle', page: 'largeTitle', title: 'title1', value: 'title2', sub: 'title3',
  body: 'body', label: 'headline', action: 'headline', detail: 'subheadline', small: 'footnote',
  caption: 'caption1', tab: 'caption1', digit: 'body',
};

const round = { borderRadius: 500, borderCurve: 'continuous' } as const;
const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { alignItems: 'center', justifyContent: 'center' } as const;
const expand = { flexGrow: 1, flexBasis: 0, minWidth: 0 } as const;

export const s = StyleSheet.create({
  root: { flex: 1, width: '100%', maxWidth: 440, alignSelf: 'center', backgroundColor: color.surface },
  page: { flexGrow: 1, paddingHorizontal: 22 },
  scroll: { flex: 1, minHeight: 0 },
  fill: { flex: 1, minWidth: 0 },
  expand,
  grow: { flexGrow: 1 },
  fit: { flexGrow: 0 },
  wrap: { flexWrap: 'wrap' },
  shrink: { flexShrink: 1 },
  inline: { ...row, gap: 8 },
  spread: { ...row, justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  pair: { flexDirection: 'row', gap: 12 },
  stack: { flexDirection: 'column', gap: 12 },
  centered: { textAlign: 'center' },
  start: { alignSelf: 'flex-start' },
  middle: { alignItems: 'center' },
  muted: { color: color.muted },
  accent: { color: color.action },
  white: { color: color.surface },
  tabular: { fontVariant: ['tabular-nums'] },
  // Steady digits, natural punctuation: the tabular colon in this grotesk is a full digit wide.
  colon: { fontVariant: ['proportional-nums'] },
  gap4: { gap: 4 },
  gap8: { gap: 8 },
  top8: { marginTop: 8 },
  top12: { marginTop: 12 },
  top16: { marginTop: 16 },
  top20: { marginTop: 20 },
  top24: { marginTop: 24 },
  endSpace: { paddingBottom: 12 },
  header: { ...row, minHeight: 60, gap: 8, justifyContent: 'space-between', paddingVertical: 8 },
  brand: { ...row, gap: 5 },
  button: { ...row, ...center, ...round, minWidth: 44, minHeight: 44, gap: 8 },
  primary: { minHeight: 60, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: color.action, gap: 10 },
  secondary: { minHeight: 60, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: color.tint },
  chip: { paddingHorizontal: 14, paddingVertical: 8, backgroundColor: color.tint },
  link: { paddingVertical: 6 },
  circle: { ...round, ...center, minWidth: 44, minHeight: 44, backgroundColor: color.neutral },
  pressed: { opacity: 0.6 },
  primaryPressed: { backgroundColor: color.pressed },
  disabled: { backgroundColor: color.field, borderColor: color.rule, borderWidth: 1 },
  why: { marginTop: 4, color: color.muted, textAlign: 'center' },
  nav: { flexDirection: 'row', ...round, marginTop: 12, marginHorizontal: 16, padding: 6,
    backgroundColor: color.surface, boxShadow: '0 3px 14px 0 #132C6D12, 0 0 1px 1px #15245812' },
  navTab: { ...expand, ...center, ...round, minHeight: 56, paddingVertical: 6, gap: 2 },
  navLarge: { flexWrap: 'wrap', borderRadius: 28 },
  navTabLarge: { flexBasis: '50%', borderRadius: 24, paddingHorizontal: 4 },
  tint: { backgroundColor: color.tint },
  track: { ...row, gap: 4 },
  tick: { width: 22, height: 8, ...round, backgroundColor: color.rule },
  active: { backgroundColor: color.action },
  done: { backgroundColor: color.done },
  line: { borderTopWidth: 0.67, borderTopColor: color.rule },
  status: { ...row, ...center, paddingHorizontal: 16, paddingVertical: 2, minHeight: 48,
    borderRadius: 18, borderCurve: 'continuous', gap: 8, backgroundColor: color.done },
});

type StopSpec = readonly [number, string, number?];
export const pigments = {
  blue: [[0, '#0B21AA'], [.035, '#2544EC'], [.12, '#5877FF'], [.24, '#345EFF'],
    [.56, '#1545FF'], [.82, '#1639FA'], [.94, '#041CCA'], [1, '#07169E']],
  blueWell: [[0, '#4867FF'], [.13, '#071FB6'], [.58, '#112FE3'], [.85, '#3E66FA'], [1, '#94AFFF']],
  lime: [[0, '#89AF1B'], [.06, '#C4EE27'], [.17, '#EBFF91'], [.42, '#D4FF3A'],
    [.76, '#C4FA1D'], [.92, '#ACDE18'], [1, '#7DA70C']],
  limeWell: [[0, '#DAFA7C'], [.1, '#91B617'], [.6, '#84B20C'], [.97, '#CFF55A']],
  ice: [[0, '#567AE2'], [.075, '#95B4FE'], [.18, '#D3E3FF'], [.43, '#A8C4FF'],
    [.8, '#83A5FF'], [.96, '#577DEB'], [1, '#4562BE']],
  iceWell: [[0, '#A6C4FF'], [.24, '#456CE4'], [.7, '#658AFF'], [1, '#BBD2FF']],
  shine: [[0, color.surface, .68], [.12, color.surface, .04], [.8, color.surface, 0], [.96, '#0B1853', .08], [1, '#172158', .27]],
  rim: [[0, color.surface, .25], [.16, color.surface, .88], [.56, color.surface, .38], [.92, color.surface, .1], [1, color.surface, .52]],
  contact: [[0, '#0A2062', .24], [.5, '#294BAC', .13], [1, '#617ECF', 0]],
} satisfies Record<string, StopSpec[]>;
export const band = { grip: '#10183B', detail: '#E9FF8F' };

export const setupStyle = StyleSheet.create({
  hero: { minHeight: 164, maxHeight: 280, flexGrow: 1, flexBasis: 164 },
  schedule: { gap: 4, paddingBottom: 8, paddingTop: 8 },
  block: { marginTop: 16, gap: 10 },
  choices: { padding: 4, ...row, alignItems: 'stretch', ...round, backgroundColor: color.neutral },
  choicesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { ...center, ...round, ...expand, minHeight: 48, paddingVertical: 6, paddingHorizontal: 2 },
  chip: { ...center, ...round, minWidth: 48, minHeight: 48, paddingVertical: 8, paddingHorizontal: 16,
    maxWidth: '100%', flexShrink: 1, backgroundColor: color.neutral },
  selected: { backgroundColor: color.ink },
  weekday: { minWidth: 44, paddingHorizontal: 0 },
  dayTimes: { flexDirection: 'row', paddingHorizontal: 4, marginTop: -4 },
  dayTime: { ...expand, minWidth: 44 },
  rail: { flexDirection: 'row', gap: 6, marginTop: 4 },
  railStep: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: color.rule },
  railOn: { width: '100%', height: '100%', backgroundColor: color.action },
  reviewRow: { ...row, justifyContent: 'space-between', minHeight: 64, gap: 12, paddingVertical: 10 },
  reviewNumber: { ...center, ...round, minWidth: 32, minHeight: 32, backgroundColor: color.tint },
  footer: { marginTop: 24, gap: 8 },
  practice: { paddingVertical: 8, gap: 12 },
  practiceFlag: { ...round, backgroundColor: color.tint, paddingVertical: 8, paddingHorizontal: 14, alignSelf: 'flex-start' },
});

export const todayStyle = StyleSheet.create({
  week: { flexDirection: 'row', marginTop: 12, gap: 2 },
  day: { ...center, ...round, ...expand, minWidth: 44, minHeight: 84, paddingVertical: 8, gap: 4 },
  dayWide: { flexBasis: 'auto', paddingHorizontal: 12 },
  marks: { height: 16, ...center },
  dot: { ...round, width: 8, height: 8, backgroundColor: color.action },
  pale: { backgroundColor: color.surface },
  check: { ...round, ...center, width: 16, height: 16, backgroundColor: color.done },
  skipped: { width: 10, height: 3, ...round, backgroundColor: color.muted },
  hero: { minHeight: 165, maxHeight: 196, flexGrow: 1, flexBasis: 165 },
  title: { marginTop: 16, marginBottom: 24, gap: 6 },
  wideTitle: { marginTop: 20, marginBottom: 32 },
  details: { ...row, flexWrap: 'wrap', columnGap: 20, rowGap: 4 },
  shorter: { minHeight: 52, justifyContent: 'center' },
  first: { ...row, gap: 14, marginTop: 12, paddingVertical: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.rule },
  intro: { paddingTop: 12, paddingBottom: 8, gap: 4 },
});

export const workoutStyle = StyleSheet.create({
  track: { flexDirection: 'row', gap: 6, marginTop: 8 },
  segment: { ...expand, ...round, height: 5, backgroundColor: color.rule },
  exercise: { marginTop: 16, marginBottom: 4, gap: 4 },
  stage: { minHeight: 232, maxHeight: 328, flexGrow: 1, flexBasis: 232 },
  wideStage: { maxHeight: 380, minHeight: 272, flexBasis: 272 },
  practice: { minHeight: 228, maxHeight: 304 },
  shoulders: { position: 'absolute', top: '25%', left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between' },
  athlete: { position: 'absolute', top: 0, bottom: 0, left: 84, right: 52 },
  setTick: { height: 6, width: 30 },
  steps: { gap: 8, paddingVertical: 16 },
  cue: { ...center, minHeight: 48, gap: 2, paddingVertical: 6 },
  cueHead: { ...row, gap: 6 },
  dots: { ...row, gap: 4, marginLeft: 4 },
  dot: { width: 6, height: 6, ...round, backgroundColor: color.rule },
  dotOn: { width: 16, backgroundColor: color.action },
  transport: { ...row, alignSelf: 'center', flexWrap: 'wrap', justifyContent: 'center', gap: 4, padding: 4,
    marginTop: 8, ...round, backgroundColor: color.neutral },
  key: { ...row, ...center, ...round, minWidth: 44, minHeight: 44, paddingHorizontal: 10, gap: 4 },
  keyOn: { backgroundColor: color.ink },
  poseKey: { backgroundColor: color.surface, paddingLeft: 14, flexShrink: 1 },
  constraints: { gap: 4, paddingBottom: 8, alignItems: 'center' },
  compare: { paddingVertical: 12 },
  fields: { paddingTop: 4, paddingBottom: 18, gap: 12 },
  well: { borderRadius: 22, borderCurve: 'continuous', paddingVertical: 6, backgroundColor: color.field },
  rest: { gap: 8, paddingBottom: 8 },
  clock: { ...row, ...center, flexWrap: 'wrap', gap: 18 },
  receipt: { alignItems: 'center', gap: 12, marginTop: 20, marginBottom: 20 },
  complete: { alignSelf: 'center', ...center, ...round, backgroundColor: color.done, minWidth: 64, minHeight: 64 },
});

export const receiptStyle = StyleSheet.create({
  art: { height: 148, flexGrow: 1, maxHeight: 180, marginVertical: 12 },
  content: { paddingTop: 20, gap: 8 },
  // The row fits its tallest week; bars keep the same minutes-to-height scale.
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginVertical: 16 },
  column: { ...expand, alignItems: 'center', gap: 8 },
  bar: { width: 32, borderRadius: 8, backgroundColor: color.plan },
  currentBar: { backgroundColor: color.blue },
  split: { gap: 6, paddingVertical: 8 },
  history: { gap: 8 },
  footer: { marginTop: 28, marginBottom: 12 },
  kinetic: { gap: 8, marginTop: 16 },
  liftedRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 8 },
  underline: { height: 6, width: 72, borderRadius: 500, backgroundColor: color.done },
  pr: { borderRadius: 500, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: color.done },
});
export const measures = { phone: 402, largeScale: 1.28, chartHeight: 124, minPeak: 32, perMinute: 2, barThickness: 8,
  /** Scroll edge: how far content dissolves above the tab bar. */
  fade: 20 };
