import { Platform, StyleSheet } from 'react-native';
import type { Direction } from '../port';

export const chart = {
  width: 320, height: 132, short: 92, single: 52, inset: 12, grid: 1, dash: '3 5', dot: 3,
  body: 72, bodySpread: 2, startKg: 70, startLb: 155,
  cursor: 7, halo: 12, maxDots: 24, haloOpacity: 0.16, fade: 0.4, none: 0, full: 1,
  rise: 4, stretch: '100%',
};
export const art = {
  harbor: { width: 124, height: 92, box: '0 0 124 92',
    sun: { cx: 66, cy: 41, r: 28 }, glow: { cx: 66, cy: 41, r: 36 },
    shore: 'M1 61Q26 39 51 52T94 50Q109 44 124 49V68H1Z',
    bay: 'M0 59Q17 53 44 61Q58 66 89 55Q108 49 124 56V76L32 72Z',
    tide: 'M2 65H83M24 70H48M56 70H73M42 75H61M65 75H85M57 80H68',
    stem: 'M110 90Q78 63 95 14M90 64Q82 47 71 41M91 49Q91 34 104 28M97 75Q95 62 108 50M109 89Q85 75 68 75',
    leaves: 'M93 26Q89 12 103 2Q103 15 93 26ZM90 38Q77 31 81 16Q89 22 90 38ZM98 33Q102 20 117 21Q112 31 98 33ZM80 49Q64 49 59 35Q73 38 80 49ZM90 60Q93 42 104 40Q102 54 90 60ZM100 61Q101 48 118 44Q113 57 100 61ZM98 75Q103 60 120 60Q113 71 98 75ZM86 79Q70 85 60 72Q74 70 86 79Z',
    fine: 1.2, opacity: 0.72 },
  tempo: { width: 52, height: 36, box: '0 0 52 36', blue: 'M0 31L13 5H24L11 31ZM15 31L28 5H39L26 31Z',
    lime: 'M30 31L43 5H52L39 31Z' },
  chevron: { size: 18, box: '0 0 18 18', stroke: 2, right: 'M6 3L12 9L6 15', back: 'M12 3L6 9L12 15',
    down: 'M3 6L9 12L15 6', up: 'M3 12L9 6L15 12' },
};
const colors = {
  harbor: { canvas: '#FFFEFA', ink: '#123D35', muted: '#49665E', action: '#075A47', rule: '#D9E3DD',
    tint: '#E6F2ED', soft: '#F5F6EF', accent: '#FFAB69', glow: '#FFE7C9', line: '#075A47', area: '#659082' },
  tempo: { canvas: '#FFFFFF', ink: '#10172F', muted: '#515E76', action: '#1F45F4', rule: '#D8DFED',
    tint: '#EAF0FF', soft: '#EFF3FA', accent: '#D6FA58', glow: '#EAF0FF', line: '#244AFF', area: '#AAC2FF' },
};
const serif = Platform.OS === 'android' ? 'serif' : 'Georgia';
const heavy = 'SchibstedGrotesk_800ExtraBold';
const font = (fontFamily: string, fontSize: number, lineHeight: number, letterSpacing: number) =>
  ({ fontFamily, fontSize, lineHeight, letterSpacing });

function theme(variant: Direction, large: boolean) {
  const c = colors[variant];
  const harbor = variant === 'harbor';
  const edge = harbor ? 24 : 22;
  const display = harbor ? serif : heavy;
  const regular = harbor ? 'AtkinsonNext400' : 'SchibstedGrotesk_500Medium';
  const strong = harbor ? 'AtkinsonNext700' : 'SchibstedGrotesk_700Bold';
  const label = harbor ? 'AtkinsonNext600' : 'SchibstedGrotesk_600SemiBold';
  const styles = StyleSheet.create({
    page: { flex: 1, backgroundColor: c.canvas },
    content: { alignSelf: 'center', width: '100%', maxWidth: 600, paddingHorizontal: edge,
      paddingBottom: 40, paddingTop: 8, gap: 24 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4,
      minHeight: harbor ? 92 : 72 },
    title: { ...font(display, harbor ? 46 : 42, 48, harbor ? -1.65 : -1.9), color: c.ink, flexShrink: 1 },
    detailTitle: { ...font(display, 36, harbor ? 42 : 44, harbor ? -1.05 : -1.55), color: c.ink, flexShrink: 1 },
    section: { ...font(harbor ? serif : strong, harbor ? 28 : 22, harbor ? 36 : 28, -0.65), color: c.ink, flexShrink: 1 },
    // Proportional figures: tabular digits set a wide comma in the heavy grotesk ("1 , 821").
    figure: { ...font(display, large ? 34 : 42, large ? 40 : 48, -1.25), color: harbor ? c.ink : c.action, flexShrink: 1 },
    digit: { ...font(harbor ? label : strong, 22, 28, -0.55), fontVariant: ['tabular-nums'], color: c.ink, flexShrink: 1 },
    body: { ...font(regular, large ? 21 : 17, large ? 28 : 24, -0.22), color: c.ink, flexShrink: 1 },
    label: { ...font(label, large ? 21 : 17, large ? 28 : 24, -0.28), color: c.ink, flexShrink: 1 },
    meta: { ...font(regular, large ? 18 : 15, large ? 24 : 21, -0.16), color: c.muted, flexShrink: 1 },
    small: { ...font(label, large ? 18 : 15, large ? 24 : 21, -0.16), color: c.ink, flexShrink: 1 },
    link: { color: c.action },
    muted: { color: c.muted },
    centered: { textAlign: 'center' },
    activeText: { color: harbor ? c.ink : c.canvas },
    periods: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, padding: 4,
      backgroundColor: c.soft, borderRadius: harbor ? 19 : 28, borderCurve: 'continuous' },
    period: { flexGrow: 1, flexBasis: large ? '42%' : 0, minHeight: 44, paddingVertical: 8,
      justifyContent: 'center', alignItems: 'center', borderRadius: harbor ? 15 : 24, borderCurve: 'continuous' },
    selected: { backgroundColor: harbor ? c.glow : c.action },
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
    note: { borderLeftWidth: 4, borderColor: c.accent, paddingLeft: 12, gap: 4 },
    plot: { gap: 8, padding: harbor ? 0 : 16, backgroundColor: harbor ? c.canvas : c.tint,
      borderRadius: harbor ? 0 : 24, borderCurve: 'continuous' },
    pick: { backgroundColor: harbor ? c.tint : c.canvas, paddingHorizontal: 14, paddingVertical: 12,
      borderRadius: harbor ? 14 : 16, borderCurve: 'continuous', minHeight: 52 },
    mark: { width: 10, height: 10, borderRadius: 5, borderColor: c.line, backgroundColor: c.accent, borderWidth: 2 },
    option: { minHeight: 48, paddingVertical: 10, paddingHorizontal: 12,
      borderRadius: 14, borderCurve: 'continuous', justifyContent: 'center', gap: 2, backgroundColor: c.soft },
    chosen: { backgroundColor: c.tint, borderLeftWidth: 4, borderLeftColor: c.action },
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

const themes = {
  harbor: [theme('harbor', false), theme('harbor', true)],
  tempo: [theme('tempo', false), theme('tempo', true)],
};
export const stylesFor = (variant: Direction, large: boolean, width: number, scale: number) =>
  themes[variant][large || width / scale < 330 ? 1 : 0];
export type Styles = ReturnType<typeof theme>;
