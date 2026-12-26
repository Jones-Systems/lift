/** Measures for the workout pages. Colours come from the version's palette. */
export const wk = {
  bare: { paddingHorizontal: 0, paddingBottom: 0 },
  bar: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 6, paddingLeft: 12, paddingRight: 14, zIndex: 4 },
  time: { flexDirection: 'row', alignItems: 'baseline', gap: 7, flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  timer: { minWidth: 62 },
  empty: { flex: 1, justifyContent: 'center', gap: 16, paddingBottom: 60 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowEnd: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  half: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
} as const;

/** The vine: large marks for movements, a leaf for each set. */
export const vine = {
  cell: 48, height: 68, mark: 42, pad: 3, leaf: 27, leafWidth: 8.4, ring: 2.4, strip: { flexGrow: 0, flexShrink: 0 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 3 },
  slot: { height: 68, alignItems: 'center', justifyContent: 'center' },
  number: { position: 'absolute', left: 0, right: 0, textAlign: 'center' },
  bead: { width: 15, height: 15, borderRadius: 8, borderWidth: 2 },
  beadNow: { width: 23, height: 23, borderRadius: 12, borderWidth: 6 },
  track: { position: 'absolute', height: 32, top: 18, left: 3, right: 3, borderRadius: 16 },
  mound: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 2.5 },
} as const;

export const setPage = {
  upper: { flexGrow: 1, minHeight: 200 },
  head: { paddingHorizontal: 24, paddingTop: 4, gap: 3 },
  stage: { flexGrow: 1, minHeight: 130, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 30 },
  glow: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  how: { position: 'absolute', left: 14, bottom: 32 },
  panel: { marginTop: -8, paddingTop: 20, paddingHorizontal: 24 },
  panelTight: { marginTop: -8, paddingTop: 12, paddingHorizontal: 20 },
  cloth: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden', borderTopLeftRadius: 8, borderTopRightRadius: 42 },
  seal: { position: 'absolute', right: 24, top: -48, width: 104, height: 104, borderRadius: 52, alignItems: 'center', justifyContent: 'center', zIndex: 3 },
  sealSize: 96,
  title: { paddingRight: 116, minHeight: 34, justifyContent: 'center' },
  dials: { flexDirection: 'row', gap: 20, marginTop: 8 },
  dial: { flexGrow: 1, flexShrink: 1, flexBasis: 0, gap: 8 },
  read: { flexDirection: 'row', alignItems: 'baseline', gap: 8, minHeight: 64 },
  keys: { flexDirection: 'row', gap: 8 },
  key: { minHeight: 54, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  keyFill: '#FFFFFF1C', keyEdge: '0 0 0 1px #FFFFFF24 inset',
  noWeight: { minHeight: 64, justifyContent: 'center' },
  main: { marginTop: 16 }, foot: { paddingBottom: 18 },
  extra: { marginTop: 14, gap: 8 }, effort: { flexDirection: 'row', gap: 6 },
  effortMark: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  under: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 48, paddingHorizontal: 14, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 7 },
} as const;

/** Friendly's own working set: a figure in the sun, and wide soft counters. */
export const sunSet = {
  stage: { flexGrow: 1, minHeight: 150, alignItems: 'center', justifyContent: 'center' },
  words: { paddingHorizontal: 24, gap: 2, paddingBottom: 12 },
  card: { borderTopLeftRadius: 34, borderTopRightRadius: 34, paddingHorizontal: 20, paddingTop: 14, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 60, paddingLeft: 4 },
  counter: { minHeight: 64, borderRadius: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 6 },
  press: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  read: { flexDirection: 'row', alignItems: 'baseline', gap: 7 },
  light: 'radial-gradient(circle at 42% 32%, #FFF3D6 0%, #FBDD9A 52%, #F6C96B 100%)',
  ring: { position: 'absolute', borderWidth: 3 }, flower: 62,
} as const;

/** The combed endpaper: ribbons of ink from top to bottom, then the comb that is drawn through them. */
export const marble = {
  /** Height and colour of each ribbon, repeated. */
  ribbons: [[5, 'raised'], [15, 'rest'], [8, 'chart2'], [19, 'deep'], [4, 'raised'], [13, 'restHi'], [9, 'sunk'], [20, 'restLo'], [6, 'accent'], [12, 'chart2'], [4, 'raised'], [17, 'deepHi'], [9, 'accent'], [16, 'rest']] as const,
  tooth: 39, comb: 46, sway: 24, swayWide: 300, lean: 13, leanTall: 210, thick: 3.2, drift: 7,
} as const;

export const restPage = {
  field: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 190, alignItems: 'center', justifyContent: 'center' },
  picture: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' },
  strip: { zIndex: 3 },
  shade: 'linear-gradient(180deg, #1E1F12B3 0%, #1E1F1200 16%, #1E1F1200 84%, #1E1F128C 100%)',
  plate: { borderTopLeftRadius: 8, borderBottomLeftRadius: 8, borderTopRightRadius: 34, borderBottomRightRadius: 34, alignItems: 'center', paddingTop: 16, paddingBottom: 14, paddingHorizontal: 20, minWidth: 244 },
  plateTight: { paddingTop: 8, paddingBottom: 8 },
  rim: { position: 'absolute', left: 6, right: 6, top: 6, bottom: 6, borderWidth: 1.3, borderTopLeftRadius: 5, borderBottomLeftRadius: 5, borderTopRightRadius: 29, borderBottomRightRadius: 29 },
  time: { fontSize: 88, lineHeight: 92, letterSpacing: -1.5 }, timeTight: { fontSize: 60, lineHeight: 62 }, timeSun: { fontSize: 66, lineHeight: 72 },
  breath: { minHeight: 30 },
  card: { paddingHorizontal: 24, paddingTop: 20, gap: 14 },
  sheet: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden', borderTopLeftRadius: 8, borderTopRightRadius: 42 },
  sheetSoft: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderTopLeftRadius: 34, borderTopRightRadius: 34 },
  next: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 104 },
  figure: 124, figureTight: 84, words: { flexGrow: 1, flexShrink: 1, flexBasis: 0, gap: 3 },
  pair: { flexDirection: 'row', gap: 10 }, soft: { paddingHorizontal: 12, minHeight: 52 },
  foot: { paddingBottom: 18 },
} as const;
export const water = {
  sun: 214, sunTight: 150, halo: 26,
  waves: [{ height: 74, amp: 8, wide: 240, ms: 9000, color: '#BFE4EA' }, { height: 52, amp: 9, wide: 320, ms: 13000, color: '#A9D8E1' }, { height: 28, amp: 7, wide: 200, ms: 7600, color: '#8FC9D6' }],
  sky: 'linear-gradient(180deg, #FFF3D6 0%, #EAF8F8 58%, #DDF3F5 100%)', light: 'radial-gradient(circle at 42% 32%, #FFF6DF 0%, #FBDD9A 52%, #F6C96B 100%)', haze: '#F6C96B',
  wave: { position: 'absolute', left: 0, bottom: 0 }, ring: { position: 'absolute' },
} as const;

export const confirmPage = {
  head: { minHeight: 132, justifyContent: 'center', paddingRight: 118, gap: 3 },
  ornament: { position: 'absolute', right: -34, top: -6 }, size: 158,
  frieze: { marginTop: 10 }, shelf: { flexDirection: 'row' }, cell: { alignItems: 'center', paddingBottom: 6 },
  stem: 30, leaf: 21, leafWidth: 6.6, name: { minHeight: 26, paddingHorizontal: 2 },
  figure: 0.92, figureMost: 118, figureTight: 0.78, disc: { alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 5, height: 20, alignItems: 'center' }, dot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.6 },
  sun: 'radial-gradient(circle at 50% 40%, #FFF3D6 0%, #FCE3AE 100%)', pool: 'radial-gradient(circle at 50% 40%, #EAF8F8 0%, #C9E9EC 100%)',
  edit: { alignSelf: 'flex-start', marginLeft: -14, minHeight: 48, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  buttons: { gap: 4 },
} as const;

export const pausePage = {
  head: { minHeight: 200, justifyContent: 'center', paddingRight: 96, gap: 8 }, headTight: { gap: 4 },
  ornament: { position: 'absolute', right: -64, top: 4 }, size: 208,
  help: { gap: 12, marginTop: 8 },
  first: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, minHeight: 92 },
  pair: { flexDirection: 'row', gap: 12 }, second: { padding: 16, minHeight: 128, justifyContent: 'space-between', gap: 10 },
  mark: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  sheet: { gap: 14, paddingTop: 6 }, urgent: { padding: 18, gap: 8, overflow: 'hidden' }, buttons: { gap: 8, marginTop: 4 },
  swaps: { flexDirection: 'row', gap: 12 }, swap: { padding: 12, alignItems: 'center', gap: 4 }, swapFigure: 104,
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, minHeight: 76 },
} as const;

export const finishPage = {
  cover: { marginHorizontal: 18, marginTop: 4, alignItems: 'center', paddingTop: 16, paddingBottom: 18, paddingHorizontal: 22 },
  coverSoft: { marginHorizontal: 20, marginTop: 0, alignItems: 'center', paddingBottom: 8 },
  line: { maxWidth: 290, marginTop: 4 }, ornament: 220, ornamentTight: 150,
  frame: { outer: 1.7, inner: 0.9, gap: 6, spine: 8, open: 38 },
  counts: { flexDirection: 'row', paddingHorizontal: 24, paddingVertical: 14, justifyContent: 'space-between' }, count: { alignItems: 'center', flexGrow: 1 },
  card: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, gap: 12 },
  bars: { gap: 10 }, bar: { height: 16, borderTopRightRadius: 8, borderBottomRightRadius: 8, borderTopLeftRadius: 2, borderBottomLeftRadius: 2, transformOrigin: 'left center' },
  barSoft: { height: 16, borderRadius: 8, transformOrigin: 'left center' }, legend: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  buttons: { gap: 6, marginTop: 'auto', paddingTop: 8 }, foot: { paddingBottom: 14 },
  /** Gilt, from the side that catches the light to the side in shade. */
  gilt: { light: '#FBEBBE', high: '#EBC671', low: '#A9792A', shade: '#76521B', line: '#DDB25A' },
  petal: { light: '#4FB295', high: '#1D8A72', low: '#0B6957', shade: '#084F42', line: '#F0BC52' },
  halo: 'radial-gradient(50% 50% at 50% 50%, #E2B75F4D 0%, #E2B75F00 100%)', sun: 'radial-gradient(50% 50% at 50% 50%, #FFE9B8 0%, #FBDD9A 58%, #F6C96B00 60%)',
} as const;
