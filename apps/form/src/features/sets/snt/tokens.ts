// Every colour, type size and space of the ten versions: one look in three small shifts, and one scale of sizes.
export type StyleName = 'standard' | 'refined' | 'clinical';
type Face = { font: string; size: number; line: number; cap: number; track?: number };
export type Role = 'title' | 'head' | 'lead' | 'body' | 'strong' | 'label' | 'num' | 'button';
export type Theme = { name: StyleName; paper: string; ink: string; soft: string; accent: string; down: string; tint: string; deep: string; white: string; line: string; gap: number; type: Record<Role, Face> };
const R = 'AtkinsonNext400', S = 'AtkinsonNext600', B = 'AtkinsonNext700';
const base: Record<Role, Face> = {
  title: { font: 'Bricolage700', size: 34, line: 39, cap: 1.45, track: -0.4 }, head: { font: B, size: 21, line: 27, cap: 1.7 }, lead: { font: R, size: 20, line: 28, cap: 1.9 }, body: { font: R, size: 17, line: 24, cap: 2.35 },
  strong: { font: S, size: 17, line: 24, cap: 2.35 }, label: { font: R, size: 16, line: 22, cap: 2.35 }, num: { font: 'Bricolage700', size: 56, line: 60, cap: 1.3, track: -1 }, button: { font: B, size: 18, line: 24, cap: 1.9 },
};
export const THEMES: Record<StyleName, Theme> = {
  standard: { name: 'standard', paper: '#fcfbf7', ink: '#193d38', soft: '#4b665f', accent: '#0b6957', down: '#084f42', tint: '#e4ecee', deep: '#d3dfe2', white: '#ffffff', line: '#d5e0dd', gap: 24, type: base },
  refined: { name: 'refined', paper: '#faf7f0', ink: '#25332f', soft: '#5a635c', accent: '#23514a', down: '#183b36', tint: '#efeae0', deep: '#e2dbcc', white: '#fffdf9', line: '#e2dbcc', gap: 28, type: {
    ...base, title: { font: 'SntSerif', size: 34, line: 41, cap: 1.45, track: -0.2 }, head: { font: 'SntSerif', size: 24, line: 31, cap: 1.7 }, lead: { font: R, size: 20, line: 30, cap: 1.9 }, body: { font: R, size: 18, line: 27, cap: 2.2 }, strong: { font: S, size: 18, line: 27, cap: 2.2 }, label: { font: R, size: 17, line: 24, cap: 2.2 }, num: { font: 'SntSerif', size: 54, line: 60, cap: 1.3 } } },
  clinical: { name: 'clinical', paper: '#f8fafc', ink: '#1d3245', soft: '#4c6174', accent: '#225f8c', down: '#184867', tint: '#e5edf3', deep: '#d0dde7', white: '#ffffff', line: '#d6e0e8', gap: 20, type: {
    ...base, title: { font: 'Bricolage700', size: 29, line: 34, cap: 1.5, track: -0.3 }, head: { font: B, size: 19, line: 25, cap: 1.8 }, body: { font: R, size: 16, line: 22, cap: 2.35 }, strong: { font: S, size: 16, line: 22, cap: 2.35 }, num: { font: 'Bricolage700', size: 50, line: 54, cap: 1.3, track: -1 } } },
};

/** Sizes and spaces, in points. */
export const px = { n1: 1, n1_5: 1.5, n2: 2, n3: 3, n4: 4, n5: 5, n6: 6, n7: 7, n8: 8, n9: 9, n10: 10, n11: 11, n12: 12, n13: 13, n14: 14, n15: 15, n16: 16, n18: 18, n19: 19, n20: 20, n21: 21, n22: 22, n23: 23, n24: 24, n26: 26, n27: 27, n28: 28, n30: 30, n32: 32, n34: 34, n36: 36, n44: 44, n46: 46, n48: 48, n50: 50, n52: 52, n54: 54, n56: 56, n58: 58, n60: 60, n64: 64, n74: 74, n76: 76, n78: 78, n80: 80, n82: 82, n84: 84, n88: 88, n92: 92, n132: 132, n148: 148, n320: 320, n480: 480, n560: 560 } as const;
/** How far something fades. */
export const dimBy = { o8: 0.08, o40: 0.4, o55: 0.55, o60: 0.6 } as const;
/** Shares of the width. */
export const pct = { p84: '84%' } as const;
/** The phone's own surfaces and the mark, the same in all three looks. */
export const plain = { mark: 'Bricolage700', scrim: 'rgba(25, 45, 50, 0.32)', card: '#ffffff', font: 'AtkinsonNext700', ink: '#1f2d2b', page: '#f2f4f4' } as const;
