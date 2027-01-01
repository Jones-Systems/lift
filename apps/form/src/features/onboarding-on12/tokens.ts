// ON12, "The next twelve weeks": every colour, size and typeface of this onboarding.
//
// FACE is the one place that decides the lettering. Change DEFAULT_FACE, or open the page with `&face=form`,
// to swap it: nothing else names a font.
import { Platform, StyleSheet } from 'react-native';

export const FACES = {
  /** Schibsted Grotesk for headings: a newspaper face, formal but warm. Atkinson Hyperlegible Next for reading. */
  press: { head: 'SchibstedGrotesk_600SemiBold', headTrack: -0.55, strong: 'AtkinsonNext600', body: 'AtkinsonNext400', mark: 'SchibstedGrotesk_700Bold' },
  /** Form's own pairing. */
  form: { head: 'Bricolage700', headTrack: -0.5, strong: 'AtkinsonNext600', body: 'AtkinsonNext400', mark: 'Bricolage700' },
} as const;
export type FaceId = keyof typeof FACES;
export type Face = (typeof FACES)[FaceId];
export const DEFAULT_FACE: FaceId = 'press';

/** The two grounds. A question is asked by day; a look ahead is shown on a deeper, still light green. */
export type GroundId = 'light' | 'deep';
export type Tone = {
  top: string; bottom: string; glow: string; ink: string; soft: string; action: string; onAction: string; actionPressed: string;
  /** Fill of something you can choose, resting, pressed and chosen. */ rest: string; press: string; chosen: string; onChosen: string; chosenSoft: string;
  /** Outline of a control: only drawn in the easier to see look. */ line: string;
  edge: string; help: string; onHelp: string;
  /** Path: session marks, the chosen week, the spread of results and its thread lines. */
  mark: string; markStrong: string; spread: string; thread: string; level: string; column: string; /** A session that has been done. */ gold: string; warn: string; warnInk: string;
};
export const TONES: Record<GroundId, Tone> = {
  light: {
    top: '#dcebe7', bottom: '#f3f3ec', glow: '#fff3d6', ink: '#193d38', soft: '#48655f', action: '#0b6957', onAction: '#ffffff', actionPressed: '#084f42',
    rest: '#ffffff', press: '#e6f1ee', chosen: '#0b6957', onChosen: '#ffffff', chosenSoft: '#dcece7', line: 'transparent', edge: '#c9d9d3', help: '#d3e6e1', onHelp: '#0b5546',
    mark: '#4f8478', markStrong: '#0b6957', spread: '#f2c470', thread: '#a67f34', level: '#7f9a93', column: '#ffffff', gold: '#b9801f', warn: '#fbe9cf', warnInk: '#6a3f08',
  },
  deep: {
    top: '#c3dbd2', bottom: '#dcebe4', glow: '#f7f5e4', ink: '#193d38', soft: '#3b5953', action: '#0b6957', onAction: '#ffffff', actionPressed: '#084f42',
    rest: '#f8fbf8', press: '#e6f1ee', chosen: '#0b6957', onChosen: '#ffffff', chosenSoft: '#cbe0d8', line: 'transparent', edge: '#9dbdb1', help: '#f1f7f3', onHelp: '#0b5546',
    mark: '#4a7e72', markStrong: '#0b6957', spread: '#f0bd60', thread: '#8a6624', level: '#5f7f77', column: '#ffffff', gold: '#a8700f', warn: '#fbe9cf', warnInk: '#6a3f08',
  },
};
/** Easier to see: the same two grounds with the greatest contrast. */
export const CLEAR_TONES: Record<GroundId, Tone> = {
  light: { ...TONES.light, top: '#ffffff', bottom: '#ffffff', glow: '#ffffff', ink: '#0c2723', soft: '#1f423b', action: '#07493c', actionPressed: '#05372d', chosen: '#07493c', edge: '#4c6d65', line: '#4c6d65', mark: '#2f6a5d', markStrong: '#053b30', thread: '#7a5610', spread: '#e2a63c', level: '#3c5e56', chosenSoft: '#d5e9e3' },
  deep: { ...TONES.deep, top: '#d9eae3', bottom: '#e9f3ee', glow: '#e9f3ee', ink: '#0c2723', soft: '#1f423b', action: '#07493c', actionPressed: '#05372d', chosen: '#07493c', edge: '#4c6d65', line: '#4c6d65', mark: '#2f6a5d', markStrong: '#053b30', thread: '#7a5610', spread: '#e2a63c', level: '#3c5e56' },
};

/** Spacing scale. */
export const sp = { n2: 2, n4: 4, n6: 6, n8: 8, n10: 10, n12: 12, n14: 14, n16: 16, n20: 20, n24: 24, n28: 28, n32: 32, n40: 40 } as const;

/** Text roles: size, line height. Multiplied by the look (1 or 1.18) and by the review bar's large text. */
export const TYPE = {
  display: [36, 40], displayShort: [30, 34], title: [27, 32], lead: [18, 26], body: [17, 24], strong: [17, 23], small: [15, 21], tiny: [15, 20],
} as const;
export type TypeRole = Exclude<keyof typeof TYPE, 'displayShort'>;
export const CLEAR_SCALE = 1.17;

export const K = {
  gutter: 22, maxWidth: 520, headerH: 48, target: 48, button: 56, choice: 60, chip: 48, help: 28, helpHit: 44, day: 42,
  radius: 20, radiusSmall: 14, pill: 999, hair: 1, outline: 1.5, stroke: 2, ring: 3,
  /** Path heights: roomy phone, compact phone, very short or very large text. */
  path: { tall: 236, mid: 178, low: 132, least: 104, slim: 66, roomy: { tall: 44, mid: 16, low: 18, slim: 0 } }, veryShort: 600, tight: 340,
  pathPad: 16, weekLabel: 28, marksShare: 0.34, markWide: 3, markWideMost: 5.4, markGap: 2.1, columnR: 14,
  sheetTop: 26, sheetMax: 0.88, grab: 40, grabH: 4, figure: 250, figureLow: 190, figureShort: 150, value: 64, spanW: 60, spanH: 26, endsFrom: 70, figureTall: 286, strip: 118, stripArt: 84, thumb: 26, track: 6, unitW: 132, sample: 148, caption: 66, progressH: 3, wordmark: 24, dot: 9, faded: 0.45, phone: 402, narrow: 380, reach: 30, thumbW: 66, thumbH: 72, fade: 28, phoneHigh: 874, roomyFrom: 800, sheetFrom: 520, glow: 720,
} as const;

/** Milliseconds. The path's own movement is a wave that runs from week 1 to week 12. */
export const T = { fan: 900, ground: 620, lights: 140, wave: 520, waveStep: 32, slide: 260, calm: 120, page: 340, sheet: 280, settle: 90 } as const;

/** On the web a hidden overflow can still be pushed sideways by focus; clip cannot. */
const CLIP = (Platform.OS === 'web' ? 'clip' : 'hidden') as 'hidden';

export const st = StyleSheet.create({
  fill: { flex: 1 },
  abs: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.n8 },
  center: { alignItems: 'center', justifyContent: 'center' },
  page: { width: '100%', maxWidth: K.maxWidth, alignSelf: 'center', paddingHorizontal: K.gutter },
  scroll: { paddingTop: sp.n12, paddingBottom: sp.n24 },
  stack4: { gap: sp.n4 }, stack8: { gap: sp.n8 }, stack12: { gap: sp.n12 }, stack16: { gap: sp.n16 }, stack20: { gap: sp.n20 }, stack24: { gap: sp.n24 },
  header: { flexDirection: 'row', alignItems: 'center', height: K.headerH, paddingHorizontal: sp.n8, width: '100%', maxWidth: K.maxWidth, alignSelf: 'center' },
  headerSide: { width: 92, flexDirection: 'row', alignItems: 'center' }, headerEnd: { justifyContent: 'flex-end' },
  iconHit: { width: K.target, height: K.target, alignItems: 'center', justifyContent: 'center', borderRadius: K.pill },
  footer: { paddingTop: sp.n10, gap: sp.n4 },
  button: { minHeight: K.button, borderRadius: K.pill, paddingHorizontal: sp.n24, paddingVertical: sp.n12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.n10 },
  quiet: { minHeight: K.target, paddingHorizontal: sp.n16, alignItems: 'center', justifyContent: 'center', borderRadius: K.pill, flexDirection: 'row', gap: sp.n8 },
  choice: { minHeight: K.choice, borderRadius: K.radius, paddingHorizontal: sp.n16, paddingVertical: sp.n10, flexDirection: 'row', alignItems: 'center', gap: sp.n12 },
  chip: { minHeight: K.chip, borderRadius: K.pill, paddingHorizontal: sp.n16, paddingVertical: sp.n10, flexDirection: 'row', alignItems: 'center', gap: sp.n8 },
  helpHit: { width: K.helpHit, height: K.helpHit, alignItems: 'center', justifyContent: 'center', marginVertical: -sp.n8 },
  helpDotLarge: { width: K.helpHit, height: K.helpHit },
  helpDot: { width: K.help, height: K.help, borderRadius: K.pill, alignItems: 'center', justifyContent: 'center' },
  caption: { minHeight: K.caption, flexDirection: 'row', alignItems: 'flex-start', gap: sp.n10, paddingTop: sp.n4 },
  undo: { minHeight: 44, borderRadius: K.pill, paddingHorizontal: sp.n14, flexDirection: 'row', alignItems: 'center', gap: sp.n6 },
  seg: { flexDirection: 'row', borderRadius: K.pill, padding: sp.n4 },
  segItem: { flexGrow: 1, flexBasis: 'auto', minHeight: 44, borderRadius: K.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: sp.n6 },
  days: { flexDirection: 'row', gap: sp.n6 }, daysWrap: { flexWrap: 'wrap' }, dayWide: { flex: 0, flexGrow: 1, flexBasis: '22%', maxWidth: '24%' },
  day: { flex: 1, maxWidth: K.day + sp.n8, height: K.target, borderRadius: K.radiusSmall, alignItems: 'center', justifyContent: 'center' },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#06201bB8' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: sp.n8, width: '100%', maxWidth: K.maxWidth, alignSelf: 'center' },
  grab: { width: K.grab, height: K.grabH, borderRadius: K.pill, alignSelf: 'center' },
  sheetHead: { flexDirection: 'row', alignItems: 'flex-start', gap: sp.n8, paddingLeft: K.gutter, paddingRight: sp.n8, paddingTop: sp.n8 },
  sheetBody: { paddingHorizontal: K.gutter, paddingBottom: sp.n24, paddingTop: sp.n4, gap: sp.n16 },
  notice: { borderRadius: K.radius, padding: sp.n16, gap: sp.n8 },
  figure: { height: K.figure, width: '100%' }, figureLow: { height: K.figureLow, width: '100%' }, figureTall: { height: K.figureTall, width: '100%' },
  progress: { height: K.progressH, borderRadius: K.pill, overflow: 'hidden' }, progressFill: { height: K.progressH, borderRadius: K.pill },
  value: { minWidth: K.value, paddingHorizontal: sp.n6, textAlign: 'center' },
  stepBtn: { width: K.target, height: K.target, borderRadius: K.pill, alignItems: 'center', justifyContent: 'center' },
  dot: { width: K.dot, height: K.dot, borderRadius: K.pill },
  setPill: { minHeight: 44, minWidth: 76, paddingVertical: sp.n6, borderRadius: K.radiusSmall, paddingHorizontal: sp.n12, justifyContent: 'center' },
  sideScroll: { gap: sp.n8, paddingRight: K.gutter },
  edged: { borderWidth: K.outline },
  figureShort: { height: K.figureShort, width: '100%' }, strip: { gap: sp.n8, paddingRight: K.gutter }, stripItem: { width: K.strip, borderRadius: K.radiusSmall, padding: sp.n8, gap: sp.n4 }, stripArt: { width: '100%', height: K.stripArt }, bleed: { marginHorizontal: -K.gutter, paddingLeft: K.gutter },
  countersWide: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.n12 }, wrapRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: sp.n12 },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: sp.n8, minHeight: K.target },
  move: { borderRadius: K.radius, overflow: 'hidden' }, moveHead: { minHeight: 64, paddingHorizontal: sp.n16, paddingVertical: sp.n10, flexDirection: 'row', alignItems: 'center', gap: sp.n12 },
  moveOpen: { paddingHorizontal: sp.n16, paddingBottom: sp.n16, gap: sp.n12 },
  pathBox: { width: '100%', maxWidth: K.maxWidth, alignSelf: 'center', userSelect: 'none' }, pinned: { position: 'absolute', left: 0, right: 0, top: 0 }, top: { alignItems: 'flex-start' }, shrink: { flexShrink: 1 },
  sheetFrame: { flex: 1, width: '100%', maxWidth: K.phone, maxHeight: K.phoneHigh, margin: 'auto', overflow: 'hidden' }, sheetMost: { maxHeight: '90%' }, sheetTitle: { paddingTop: sp.n8 }, link: { minHeight: 44, gap: sp.n8 },
  why: { paddingHorizontal: sp.n16, paddingBottom: sp.n14 }, figureBox: { width: '100%', overflow: 'hidden' }, tight: { gap: sp.n2 }, grow: { flexGrow: 1 },
  clip: { overflow: CLIP }, glow: { position: 'absolute', top: -K.glow * 0.32, left: 0, width: K.glow, height: K.glow }, captionLow: { minHeight: 54 },
  lookButton: { minWidth: 52, height: 44, borderRadius: K.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: sp.n12, marginRight: sp.n6 },
  creditHit: { minHeight: 44, justifyContent: 'center' }, box: { width: 26, height: 26, borderRadius: 8, borderWidth: K.stroke, alignItems: 'center', justifyContent: 'center' },
  fade: { position: 'absolute', left: 0, right: 0, top: -K.fade, height: K.fade, pointerEvents: 'none' }, thumb: { width: K.thumbW, height: K.thumbH, marginVertical: -sp.n4, marginLeft: -sp.n8 },
  pathInPage: { paddingBottom: sp.n20 },
  center2: { textAlign: 'center' }, right: { textAlign: 'right' }, under: { textDecorationLine: 'underline' },
  sliderHit: { height: K.target, justifyContent: 'center' }, sliderTrack: { height: K.track, borderRadius: K.pill },
  sliderHollow: { borderWidth: K.ring }, unit: { width: K.unitW }, sample: { minHeight: K.sample, borderRadius: K.radius, padding: sp.n16, gap: sp.n10, borderWidth: K.stroke }, sampleShort: { minHeight: 0, gap: sp.n2, paddingVertical: sp.n12 }, sampleMark: { minHeight: K.help },
  sliderFill: { position: 'absolute', left: 0, height: K.track, borderRadius: K.pill },
  sliderThumb: { position: 'absolute', width: K.thumb, height: K.thumb, borderRadius: K.pill, marginLeft: -K.thumb / 2 },
});
