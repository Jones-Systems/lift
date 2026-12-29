import { Platform, StyleSheet, type TextProps } from 'react-native';

/**
 * One deep spruce, one quiet stone, one honey accent. The screen is deep while you move and light while you plan or read.
 * `surface` is the paper of a raised part and the light text on spruce; `ground` is what the page itself is made of.
 */
export const color = {
  surface: '#FDFCF9', ground: '#F1F0EA', groundTop: '#DDE5DF', ink: '#1C2B2A', field: '#E6E9E2', blue: '#2F6A64', action: '#1D5650',
  pressed: '#133E3B', muted: '#4D5E5A', tint: '#DAE4DE', done: '#E3B062', rule: '#CFD6CE',
  plan: '#8CB0A7', neutral: '#E6E7DF', ice: '#DAE4DE', deep: '#17393A', limeSoft: '#F3E7CF', limeInk: '#6B4A12',
  peach: '#E3B062', peachSoft: '#F3E7CF', peachInk: '#7A4B14', alert: '#8C3B1E', alertSoft: '#F4E0D5', veil: '#0F262799',
};
/** The deep screens: a soft fall of light from the top, and what sits on it. */
export const deep = {
  top: '#2E5B56', middle: '#1D4543', low: '#143435', ink: '#FDFCF9', soft: '#C9D7D1', honey: '#E9BC74',
  /** Raised parts, wells and hairlines on spruce. */
  card: '#FFFFFF17', cardStrong: '#FFFFFF26', well: '#0B252640', rule: '#FFFFFF2E',
} as const;
export const motion = { settle: 220, sheet: 260, stagger: 36, rise: 6, drop: -18, ease: [0.18, 0.78, 0.24, 1] } as const;

/** One calm grotesk for words, and a narrower instrument face for the numbers Tempo is about: time, weight, reps and dates. */
export const fonts = {
  headline: 'SchibstedGrotesk_700Bold', regular: 'SchibstedGrotesk_400Regular', semi: 'SchibstedGrotesk_600SemiBold', bold: 'SchibstedGrotesk_700Bold',
  number: 'BarlowSemiCondensed600',
};

function face(weight: keyof typeof fonts, fontSize: number, lineHeight: number, letterSpacing = 0) {
  return { color: color.ink, fontFamily: fonts[weight], fontSize, lineHeight, letterSpacing };
}

export const type = {
  giant: face('number', 76, 80, -1),
  display: face('headline', 38, 44, -0.9),
  page: face('headline', 31, 38, -0.6),
  title: face('headline', 27, 33, -0.5),
  value: face('number', 32, 36, -0.2),
  sub: face('headline', 20, 26, -0.2),
  body: face('regular', 17, 25),
  label: face('semi', 17, 24),
  action: face('bold', 18, 24),
  detail: face('regular', 16, 23),
  small: face('semi', 16, 21),
  caption: face('semi', 15, 19),
  tab: face('semi', 14, 18),
  digit: face('number', 21, 25),
  credit: face('regular', 13, 18),
};
export const ramp: Record<keyof typeof type, TextProps['dynamicTypeRamp']> = {
  display: 'largeTitle', page: 'largeTitle', title: 'title1', value: 'title2', sub: 'title3',
  body: 'body', label: 'headline', action: 'headline', detail: 'subheadline', small: 'footnote',
  caption: 'caption1', tab: 'caption1', digit: 'body', giant: 'largeTitle', credit: 'caption2',
};

const round = { borderRadius: 500, borderCurve: 'continuous' } as const;
const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { alignItems: 'center', justifyContent: 'center' } as const;
const expand = { flexGrow: 1, flexBasis: 0, minWidth: 0 } as const;

export const s = StyleSheet.create({
  root: { flex: 1, width: '100%', maxWidth: 440, alignSelf: 'center', backgroundColor: color.ground, overflow: 'hidden' },
  // Rows waiting beside the screen must never make the page wider.
  page: { flexGrow: 1, paddingHorizontal: 22, ...(Platform.OS === 'web' && { overflowX: 'clip' } as object) },
  flush: { paddingHorizontal: 0 },
  pinned: { paddingHorizontal: 22, paddingTop: 8, backgroundColor: color.ground },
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
  /** Secondary words on a deep screen; `muted` is for light ones. */
  soft: { color: deep.soft }, honey: { color: deep.honey }, onDeep: { color: deep.ink },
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
  button: { ...row, ...center, ...round, minWidth: 48, minHeight: 48, gap: 8 },
  primary: { minHeight: 60, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: color.action, gap: 10 },
  secondary: { minHeight: 60, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: color.tint },
  chip: { paddingHorizontal: 14, paddingVertical: 8, backgroundColor: color.tint },
  link: { paddingVertical: 6 },
  circle: { ...round, ...center, minWidth: 48, minHeight: 48, backgroundColor: color.neutral },
  pressed: { opacity: 0.6 },
  /** A raised part of a light page, and of a deep one. */
  card: { backgroundColor: color.surface, borderRadius: 24, borderCurve: 'continuous', boxShadow: '0 1px 3px 0 #17393A12, 0 6px 18px 0 #17393A0A' },
  deepCard: { backgroundColor: deep.card, borderRadius: 24, borderCurve: 'continuous' },
  primaryPressed: { backgroundColor: color.pressed },
  disabled: { backgroundColor: color.field, borderColor: color.rule, borderWidth: 1 },
  why: { marginTop: 4, color: color.muted, textAlign: 'center' },
  nav: { flexDirection: 'row', ...round, marginTop: 12, marginHorizontal: 16, padding: 6,
    backgroundColor: color.surface, boxShadow: '0 2px 12px 0 #17393A14, 0 0 0 1px #17393A0D' },
  navTab: { ...expand, ...center, ...round, minHeight: 56, paddingVertical: 6, gap: 2 },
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
  blue: [[0, '#06392E'], [.035, '#0C6652'], [.12, '#35A58B'], [.24, '#168A70'],
    [.56, '#0E7A63'], [.82, '#1D5650'], [.94, '#064A3C'], [1, '#04382D']],
  blueWell: [[0, '#2E977F'], [.13, '#06473A'], [.58, '#0A6150'], [.85, '#2F977F'], [1, '#83C9B7']],
  lime: [[0, '#B06E10'], [.06, '#F3A92F'], [.17, '#FFE3A0'], [.42, '#FFC75F'],
    [.76, '#FBB544'], [.92, '#E3942A'], [1, '#A9670F']],
  limeWell: [[0, '#FFD98A'], [.1, '#BE7C1C'], [.6, '#B4720F'], [.97, '#F8BE58']],
  ice: [[0, '#6FA9A6'], [.075, '#A9D6D2'], [.18, '#E6F7F5'], [.43, '#C3E5E1'],
    [.8, '#A2D2CC'], [.96, '#74B0AB'], [1, '#568F8A']],
  iceWell: [[0, '#BCE0DC'], [.24, '#5E9C96'], [.7, '#7DB9B2'], [1, '#CDEBE7']],
  shine: [[0, color.surface, .6], [.12, color.surface, .04], [.8, color.surface, 0], [.96, '#07382E', .08], [1, '#0A3A31', .27]],
  rim: [[0, color.surface, .25], [.16, color.surface, .88], [.56, color.surface, .38], [.92, color.surface, .1], [1, color.surface, .52]],
  contact: [[0, '#0B3B32', .22], [.5, '#2F6A5C', .12], [1, '#6E9A8D', 0]],
} satisfies Record<string, StopSpec[]>;
export const band = { grip: '#0B3028', detail: '#FFE3A0' };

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
  first: { ...row, gap: 14, marginTop: 12, paddingVertical: 16 },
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
  key: { ...row, ...center, ...round, minWidth: 48, minHeight: 48, paddingHorizontal: 10, gap: 4 },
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

/** Tempo moves at a walking pace: things travel along the week's line and arrive without bouncing. */
export const spring = {
  /** Pages and rows let go after a pull. */
  settle: { stiffness: 210, damping: 30, mass: 0.9 },
  /** Small marks: ticks, day dots, chips. */
  snap: { stiffness: 380, damping: 30, mass: 0.7 },
  /** Tall things: bars and panels. */
  stretch: { stiffness: 120, damping: 21, mass: 0.9 },
  /** Presses answer at once. */
  press: { stiffness: 700, damping: 26, mass: 0.6 },
} as const;
export const pull = { page: 26, row: 22, lean: 0, stagger: 40, grow: 60, count: 750, burst: 720, squeeze: 0.98, spread: 0.985,
  /** Things below the fold still settle even where visibility cannot be observed. */
  fallback: 900 } as const;

export const kit = StyleSheet.create({
  sheetRoot: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  veil: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: color.veil },
  // The panel continues past the bottom edge, so its stretch never shows a gap.
  sheet: { width: '100%', maxWidth: 440, maxHeight: '92%', backgroundColor: color.ground, borderTopLeftRadius: 28, borderTopRightRadius: 28,
    borderCurve: 'continuous', paddingTop: 10 },
  sheetTail: { position: 'absolute', left: 0, right: 0, bottom: -120, height: 121, backgroundColor: color.ground },
  sheetScroll: { flexGrow: 0, flexShrink: 1 },
  sheetBody: { paddingHorizontal: 22, paddingBottom: 12 },
  sheetHead: { ...row, justifyContent: 'space-between', gap: 12, paddingHorizontal: 22, paddingBottom: 8, paddingTop: 4 },
  sheetFoot: { paddingHorizontal: 22, paddingTop: 10, gap: 4 },
  grip: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: color.rule, marginBottom: 8 },
  burst: { position: 'absolute', width: 0, height: 0, zIndex: 30 },
  shard: { position: 'absolute', borderRadius: 3 },
  barBox: { justifyContent: 'flex-end', alignItems: 'center' },
  bar: { borderRadius: 12, borderCurve: 'continuous', transformOrigin: 'bottom', overflow: 'hidden', justifyContent: 'flex-end' },
  barLabel: { textAlign: 'center' },
  figure: { flex: 1, minHeight: 0 }, figureFill: { flex: 1, minHeight: 0 }, figureLive: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }, figureStill: { width: '100%', height: '100%' },
  lime: { minHeight: 60, paddingHorizontal: 20, paddingVertical: 12, backgroundColor: color.done, gap: 10 },
  tabPill: { position: 'absolute', top: 6, bottom: 6, left: 6, backgroundColor: color.tint, ...round },
  toastSpace: { height: 8 },
  credit: { marginTop: 24, marginBottom: 4 },
  dark: { backgroundColor: 'transparent' },
  darkPrimary: { backgroundColor: deep.honey },
  darkSecond: { backgroundColor: deep.cardStrong, borderWidth: 0 },
  darkPill: { backgroundColor: deep.cardStrong },
  darkDock: { backgroundColor: deep.low },
  darkNav: { backgroundColor: '#0F2A2B', boxShadow: '0 0 0 1px #FFFFFF14' },
});
/** Two-tone, so it shows on paper, evergreen and marigold alike. */
export const focusRing = `:focus-visible:not([tabindex='-1']) { outline: 3px solid ${color.done} !important; outline-offset: 2px; box-shadow: 0 0 0 7px ${color.ink} !important; } [tabindex='-1'] { outline: none; }`;
