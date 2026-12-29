import { StyleSheet } from 'react-native';
import type { Direction } from '../port';

export const fonts = {
  book: 'SchibstedGrotesk_400Regular', medium: 'SchibstedGrotesk_500Medium',
  strong: 'SchibstedGrotesk_600SemiBold', bold: 'SchibstedGrotesk_700Bold',
  heavy: 'SchibstedGrotesk_800ExtraBold', serif: 'Georgia', mono: 'IBMPlexMono_500Medium',
};
const base = {
  white: '#FFFFFF', alert: '#A63529', shadow: '#141C28', transparent: 'transparent',
  backdrop: '#14232259', errorBg: '#FFF0E8',
};
export const palettes = {
  harbor: {
    // `page` is clear: Harbor's screens stand on one shared color that changes with the workout.
    ...base, page: 'transparent', paper: '#F3F1E6', ink: '#16382F', muted: '#465C53', action: '#0B5747', down: '#073F33',
    tint: '#0B574717', light: '#FFFDF6A8', rule: '#16382F29', pop: '#B8863C', pale: '#F3E3C2', shadow: '#16382F',
    headline: fonts.serif, title: fonts.serif, titleSpacing: -1.15, subtitleSpacing: -0.65, buttonRadius: 19, inset: 24, radius: 22,
  },
  tempo: {
    ...base, page: '#FFFFFF', paper: '#FFFFFF', ink: '#10172F', muted: '#515E76', action: '#1F45F4', down: '#1131C2',
    tint: '#EAF0FF', light: '#F4F6FA', rule: '#D8DFED', pop: '#D6FA58', pale: '#F0FAC6',
    headline: fonts.heavy, title: fonts.bold, titleSpacing: -1.55, subtitleSpacing: -0.9, buttonRadius: 32, inset: 22, radius: 16,
  },
};
export type Palette = (typeof palettes)[Direction];
/** Where a page stands in a workout. Only Harbor changes color with it. */
export type Mood = 'day' | 'work' | 'rest' | 'done';
const deep = { ...palettes.harbor, white: '#17352E', ink: '#F7F3E8', muted: '#D0DDD5', action: '#F4E3BF', down: '#DDC899',
  tint: '#F4E3BF26', light: '#F7F3E817', rule: '#F7F3E830', pop: '#E9B872', pale: '#F4E3BF2E', paper: '#1D4A42',
  alert: '#FFC9BC', errorBg: '#5A2F2A', shadow: '#06201B' };
/** Harbor's shared pages opened from a workout keep the color of the workout. */
export const moods: Record<Mood, typeof deep> = {
  day: palettes.harbor as typeof deep, work: deep, rest: { ...deep, paper: '#17394A', muted: '#C6D5DA' },
  done: { ...palettes.harbor, muted: '#52584A' } as typeof deep,
};

export const type = {
  hero: { size: 36, line: 42, space: -1.2, face: fonts.heavy },
  title: { size: 27, line: 33, space: -0.75, face: fonts.bold },
  heading: { size: 20, line: 26, space: -0.45, face: fonts.bold },
  action: { size: 17, line: 23, space: -0.25, face: fonts.strong },
  body: { size: 16, line: 23, space: -0.14, face: fonts.book },
  label: { size: 15, line: 21, space: -0.15, face: fonts.strong },
  note: { size: 14, line: 20, space: -0.05, face: fonts.medium },
  micro: { size: 13, line: 18, space: 0, face: fonts.strong },
  digit: { size: 25, line: 30, space: -0.7, face: fonts.bold },
} as const;
export const d = {
  hair: StyleSheet.hairlineWidth, gap: 12, top: 12, space: 20, bottom: 28, compact: 8, tiny: 4,
  disabled: 0.48, touch: 44, rest: 1, active: 0.72, none: 0, hide: 0, scale: 0.975, large: 1.28,
  short: 88, medium: 184, tall: 296, graph: 150, hero: 352,
};
/** Scroll edge: content dissolves into the surface before it meets a pinned bar. */
export const edge = [{ at: 0, opacity: 0 }, { at: 0.45, opacity: 0.58 }, { at: 1, opacity: 1 }];
/** Harbor on the web: room for the status bar in a tall preview, and lists that fade out before a pinned bar. */
export const harborWeb = { tall: 760, top: 62,
  dissolve: { maskImage: 'linear-gradient(to bottom, #000 calc(100% - 24px), transparent)' } as object };
/** Harbor chooser veil: keeps the name and description calm, then clears before the sun. */
export const veil = [{ at: 0, opacity: 0.97 }, { at: 0.44, opacity: 0.86 }, { at: 0.8, opacity: 0 }];
export const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 }, hidden: { display: 'none' },
  fade: { position: 'absolute', left: 0, right: 0 },
  // Page transitions slide content sideways; the journey root clips it so a browser never widens the page.
  clip: { overflow: 'hidden' },
  grow: { flexGrow: 1 }, shrink: { flexShrink: 1, minWidth: 0 },
  center: { alignItems: 'center', justifyContent: 'center' },
  centerText: { textAlign: 'center' }, right: { textAlign: 'right' },
  stack: { gap: 12 }, close: { gap: 6 }, group: { gap: 22 }, section: { gap: 18 }, tiny: { gap: 3 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  rowTop: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  pair: { flexDirection: 'row', gap: 12, alignItems: 'center', justifyContent: 'space-between' },
  wrap: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 54, paddingVertical: 5, gap: 10 },
  bottom: { gap: 8, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  scroll: { paddingTop: 4, paddingBottom: 32, gap: 22 },
  round: { borderRadius: 32, minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  index: { width: 29, height: 29, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  action: { minHeight: 56, paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', gap: 9, alignItems: 'center', justifyContent: 'center' },
  slim: { minHeight: 44, paddingHorizontal: 13, paddingVertical: 8 },
  link: { minHeight: 44, gap: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexShrink: 1, minWidth: 44 },
  chip: { minHeight: 44, borderRadius: 25, paddingHorizontal: 15, paddingVertical: 9, flexShrink: 1, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  pill: { borderRadius: 16, paddingVertical: 5, paddingHorizontal: 11, alignSelf: 'flex-start' },
  rule: { height: StyleSheet.hairlineWidth },
  list: { minHeight: 62, paddingVertical: 13, flexDirection: 'row', gap: 12, alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  tile: { gap: 10, padding: 18 },
  pressed: { opacity: 0.7 }, dim: { opacity: 0.48 },
  padded: { padding: 16 },
  line: { borderWidth: 1 },
  inset: { paddingHorizontal: 20 }, zero: { paddingHorizontal: 0 },
  textInput: { borderRadius: 16, minHeight: 48, fontFamily: fonts.medium, fontSize: 16, paddingHorizontal: 14, paddingVertical: 10 },
  search: { paddingLeft: 42, paddingRight: 42 },
  searchIcon: { position: 'absolute', left: 13 }, clear: { position: 'absolute', right: 0 },
  noticeActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  notice: { padding: 14, borderRadius: 18, shadowRadius: 16, shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.12, elevation: 4 },
  alertDock: { flexGrow: 0, flexShrink: 1, maxHeight: '35%' },
  alertInset: { paddingHorizontal: 16, paddingTop: 6 },
  // Confirmations sit under the top safe area, clear of footers, primary actions and inline Retry.
  toast: { position: 'absolute', top: 0, left: 16, right: 16, zIndex: 50, gap: 8 },
  handle: { alignSelf: 'center', width: 38, height: 4, borderRadius: 2 },
  floating: { position: 'absolute', zIndex: 20, right: 10, top: 8 },
  capsule: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 20, alignSelf: 'center' },
  adjust: { maxWidth: 222, minWidth: 144, flexGrow: 1 },
  crop: { overflow: 'hidden' },
  block: { borderRadius: 22, overflow: 'hidden', minHeight: 142, padding: 18, gap: 7 },
  read: { gap: 8, paddingVertical: 8 },
  trainer: { height: 293, width: '100%', alignSelf: 'center' },
  demo: { height: 216, width: '100%', alignSelf: 'center' },
  control: { minHeight: 46, minWidth: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  thumb: { width: 52, height: 58, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  mark: { width: 8, height: 8, borderRadius: 8 },
  tabular: { fontVariant: ['tabular-nums'] },
  journalDay: { flex: 1, minHeight: 62, paddingVertical: 7, borderRadius: 22, gap: 3, alignItems: 'center', justifyContent: 'space-between' },
  days: { flexDirection: 'row', justifyContent: 'space-between', gap: 3 },
  sectionTitle: { marginTop: 5, marginBottom: 3 },
  hairline: { borderBottomWidth: StyleSheet.hairlineWidth },
  chart: { gap: 8, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', minHeight: 84 },
  starter: { paddingHorizontal: 22, paddingTop: 16, paddingBottom: 26, gap: 20 },
  option: { backgroundColor: '#F8F9FE', borderRadius: 30, overflow: 'hidden' },
  // Keep padding off the containing block. Native percentage-sized art uses its content box.
  optionContent: { minHeight: 205, padding: 22, justifyContent: 'space-between', gap: 28 },
  quietArt: { opacity: 0.18 },
  shade: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  horizon: { width: '100%', height: '100%', position: 'absolute', right: 0, bottom: 0 },
  loop: { position: 'absolute', height: 160, width: '45%', right: 4, top: 20 },
  brand: { fontFamily: fonts.heavy, fontSize: 31, lineHeight: 36, color: '#111C30', letterSpacing: -1.4 },
  chooser: { backgroundColor: '#FFFFFF' },
  chooserText: { maxWidth: '63%' },
  quote: { paddingLeft: 16, borderLeftWidth: 3, gap: 9, paddingVertical: 4 },
});
