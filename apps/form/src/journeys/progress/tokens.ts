import { Platform, StyleSheet } from 'react-native';
import type { Direction } from '../port';
import { fonts, moods, type Mood } from '../shared/tokens';

export const chart = {
  width: 320, height: 132, short: 92, single: 52, inset: 12, grid: 1, dash: '3 5', dot: 3,
  body: 72, bodySpread: 2, startKg: 70, startLb: 155,
  cursor: 7, halo: 12, maxDots: 24, haloOpacity: 0.16, fade: 0.4, none: 0, full: 1,
  rise: 4, stretch: '100%',
  /** Harbor: one thin bar for each workout, and small points on a straight line. */
  bar: 14, share: 0.56, corner: 4, rest: 0.42, point: 2.5, picked: 5.5,
};
export const art = {
  tempo: { width: 52, height: 36, box: '0 0 52 36', blue: 'M0 31L13 5H24L11 31ZM15 31L28 5H39L26 31Z',
    lime: 'M30 31L43 5H52L39 31Z' },
  chevron: { size: 18, box: '0 0 18 18', stroke: 2, right: 'M6 3L12 9L6 15', back: 'M12 3L6 9L12 15',
    down: 'M3 6L9 12L15 6', up: 'M3 12L9 6L15 12' },
};
type Colors = Record<'canvas' | 'ink' | 'muted' | 'action' | 'onAction' | 'rule' | 'tint' | 'soft' | 'accent' | 'line' | 'area', string>;
/** Harbor stands on the page color, so its charts use one accent and no background of their own. */
const calm = (mood: Mood): Colors => {
  const p = moods[mood];
  return { canvas: p.page, ink: p.ink, muted: p.muted, action: p.action, onAction: p.white, rule: p.rule,
    tint: p.tint, soft: p.light, accent: p.action, line: p.action, area: p.action };
};
const bright: Colors = { canvas: '#FFFFFF', ink: '#10172F', muted: '#515E76', action: '#1F45F4', onAction: '#FFFFFF', rule: '#D8DFED',
  tint: '#EAF0FF', soft: '#EFF3FA', accent: '#D6FA58', line: '#244AFF', area: '#AAC2FF' };
const serif = Platform.OS === 'android' ? 'serif' : 'Georgia';
const heavy = 'SchibstedGrotesk_800ExtraBold';
const font = (fontFamily: string, fontSize: number, lineHeight: number, letterSpacing: number) =>
  ({ fontFamily, fontSize, lineHeight, letterSpacing });

function theme(c: Colors, harbor: boolean, large: boolean) {
  const edge = harbor ? 24 : 22;
  const display = harbor ? serif : heavy;
  const regular = harbor ? fonts.book : 'SchibstedGrotesk_500Medium';
  const strong = harbor ? fonts.strong : 'SchibstedGrotesk_700Bold';
  const label = harbor ? fonts.strong : 'SchibstedGrotesk_600SemiBold';
  const styles = StyleSheet.create({
    page: { flex: 1, backgroundColor: c.canvas },
    content: { alignSelf: 'center', width: '100%', maxWidth: 600, paddingHorizontal: edge,
      paddingBottom: 40, paddingTop: 8, gap: 24 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4,
      minHeight: harbor ? 64 : 72 },
    head: { paddingTop: 12 },
    title: { ...font(display, harbor ? 36 : 42, harbor ? 42 : 48, harbor ? -1.15 : -1.9), color: c.ink, flexShrink: 1 },
    detailTitle: { ...font(display, 36, harbor ? 42 : 44, harbor ? -1.05 : -1.55), color: c.ink, flexShrink: 1 },
    section: { ...font(harbor ? serif : strong, harbor ? 25 : 22, harbor ? 32 : 28, -0.65), color: c.ink, flexShrink: 1 },
    // Proportional figures for figure and digit: tabular digits set a wide comma in the heavy grotesk ("1 , 821").
    figure: { ...font(harbor ? strong : display, large ? 34 : harbor ? 38 : 42, large ? 40 : 48, -1.25), color: harbor ? c.ink : c.action, flexShrink: 1 },
    digit: { ...font(harbor ? label : strong, 22, 28, -0.55), color: c.ink, flexShrink: 1 },
    body: { ...font(regular, large ? 21 : 17, large ? 28 : 24, -0.22), color: c.ink, flexShrink: 1 },
    label: { ...font(label, large ? 21 : 17, large ? 28 : 24, -0.28), color: c.ink, flexShrink: 1 },
    meta: { ...font(regular, large ? 18 : 15, large ? 24 : 21, -0.16), color: c.muted, flexShrink: 1 },
    small: { ...font(label, large ? 18 : 15, large ? 24 : 21, -0.16), color: c.ink, flexShrink: 1 },
    link: { color: c.action },
    muted: { color: c.muted },
    centered: { textAlign: 'center' },
    peak: { textAlign: 'right' },
    activeText: { color: c.onAction },
    periods: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, padding: 4,
      backgroundColor: c.soft, borderRadius: harbor ? 19 : 28, borderCurve: 'continuous' },
    period: { flexGrow: 1, flexBasis: large ? '42%' : 0, minHeight: 44, paddingVertical: 8,
      justifyContent: 'center', alignItems: 'center', borderRadius: harbor ? 15 : 24, borderCurve: 'continuous' },
    selected: { backgroundColor: c.action },
    feedback: { opacity: 0.58 },
    inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    flow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 8, rowGap: 4 },
    column: { flex: 1, minWidth: 0, gap: 4 },
    stacked: { gap: 4 },
    nearby: { gap: 8 },
    block: { gap: 12 },
    split: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
    facts: { flexDirection: large ? 'column' : 'row', flexWrap: 'wrap', justifyContent: 'space-between',
      gap: 12, paddingVertical: harbor ? 16 : 4, borderTopWidth: harbor ? 1 : 0,
      borderBottomWidth: harbor ? 1 : 0, borderColor: c.rule },
    fact: { maxWidth: '100%', gap: 2 },
    ledger: { flexDirection: large ? 'column' : 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between',
      paddingVertical: 4 },
    ledgerItem: { gap: 2, flexGrow: 1, flexBasis: large ? 'auto' : 0, minWidth: 88 },
    weigh: { gap: 10 },
    weighField: { alignSelf: 'stretch', maxWidth: 320 },
    note: harbor ? { backgroundColor: c.soft, borderRadius: 14, borderCurve: 'continuous', padding: 14, gap: 4 }
      : { borderLeftWidth: 4, borderColor: c.accent, paddingLeft: 12, gap: 4 },
    plot: { gap: 8, padding: harbor ? 0 : 16, backgroundColor: harbor ? c.canvas : c.tint,
      borderRadius: harbor ? 0 : 24, borderCurve: 'continuous' },
    pick: { backgroundColor: harbor ? c.soft : c.canvas, paddingHorizontal: 14, paddingVertical: 12,
      borderRadius: harbor ? 14 : 16, borderCurve: 'continuous', minHeight: 52 },
    mark: { width: 10, height: 10, borderRadius: 5, borderColor: c.line, backgroundColor: c.accent, borderWidth: 2 },
    option: { minHeight: 48, paddingVertical: 10, paddingHorizontal: 12,
      borderRadius: 14, borderCurve: 'continuous', justifyContent: 'center', gap: 2, backgroundColor: c.soft },
    chosen: harbor ? { borderWidth: 2, borderColor: c.action } : { backgroundColor: c.tint, borderLeftWidth: 4, borderLeftColor: c.action },
    rule: { borderTopWidth: 1, borderColor: c.rule, paddingTop: 20, gap: 12 },
    line: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.rule, paddingVertical: 14, gap: 8, minHeight: 48 },
    set: { flexDirection: large ? 'column' : 'row', alignItems: 'baseline', gap: 8,
      paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.rule },
    setName: { minWidth: 48, flexShrink: 0 },
    button: { minHeight: 44, minWidth: 44, paddingVertical: 8, justifyContent: 'center', alignSelf: 'flex-start' },
    cta: { backgroundColor: c.tint, borderRadius: harbor ? 19 : 28, borderCurve: 'continuous',
      minHeight: 56, paddingHorizontal: 16, alignSelf: 'stretch', alignItems: 'center' },
    back: { marginHorizontal: edge },
    empty: { paddingTop: 24, gap: 16 },
    issue: { color: c.muted, backgroundColor: c.soft, padding: 16, borderRadius: 14 },
  });
  return { ...styles, c, harbor, large, stroke: harbor ? 2 : 3, duration: harbor ? 280 : 220 };
}

const pair = (c: Colors, harbor: boolean) => [theme(c, harbor, false), theme(c, harbor, true)];
const themes = { tempo: pair(bright, false),
  day: pair(calm('day'), true), work: pair(calm('work'), true), rest: pair(calm('rest'), true), done: pair(calm('done'), true) };
export const stylesFor = (variant: Direction, large: boolean, width: number, scale: number, mood: Mood = 'day') =>
  themes[variant === 'harbor' ? mood : 'tempo'][large || width / scale < 330 ? 1 : 0];
export type Styles = ReturnType<typeof theme>;
