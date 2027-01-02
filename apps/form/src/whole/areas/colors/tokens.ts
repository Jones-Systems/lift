// The body-part colors. Each has a soft tint for large areas (the movement library's own), a strong tone for a dot, and an edge.
// Dots are small, so the tint alone would be too pale to see. The six strong tones were chosen by measuring: every pair stays
// apart for people who can't tell red from green, and every edge has at least 3 to 1 against the app's backgrounds.
import { light } from '../../../movements/library.tokens';

export const colors = {
  yellow: { name: 'Yellow', soft: light.areas.legs, strong: '#EFB63E', edge: '#8C6000' },
  orange: { name: 'Orange', soft: light.areas.hips, strong: '#B0502A', edge: '#8A3A1A' },
  purple: { name: 'Purple', soft: light.areas.chest, strong: '#A06CC8', edge: '#7E49A6' },
  teal: { name: 'Teal', soft: light.areas.back, strong: '#3FC0CE', edge: '#0F7580' },
  blue: { name: 'Blue', soft: light.areas.arms, strong: '#2B4C95', edge: '#2B4C95' },
  green: { name: 'Green', soft: light.areas.middle, strong: '#6A9C30', edge: '#447214' },
  red: { name: 'Red', soft: '#F0C9C5', strong: '#D2404B', edge: '#A82733' },
  pink: { name: 'Pink', soft: '#F3CEDF', strong: '#E58BB8', edge: '#A83A75' },
} as const;
export type ColorId = keyof typeof colors;

/** The shape of each part is drawn in a 100 by 100 box. The edge needs a little room around it. */
export const view = '-7 -7 114 114', stroke = { done: 11, plan: 9 } as const;
export const sizes = {
  mark: 13, markSmall: 11, markKey: 15, markBig: 30, grow: 1.5, gap: 3, group: { columnGap: 9, rowGap: 3 }, dots: { columnGap: 3, rowGap: 4 },
  partRow: { minHeight: 30 }, dayRow: { minHeight: 40 }, name: { width: 52 }, day: { width: 42 }, count: { minWidth: 44 }, key: { columnGap: 12, rowGap: 8 }, third: { width: '30%' }, beside: { paddingTop: 3 },
  heap: { across: 5, dot: 11, dotNarrow: 9, gap: 2, least: 112 }, label: 1.3, disc: 46, number: { lineHeight: 20 }, low: { paddingTop: 8 }, round: { width: 48, height: 48, borderRadius: 24 },
  swatch: { minHeight: 76 }, quarter: { width: '23%' }, half: { width: '47%' }, trail: { most: 14, mostShort: 10, least: 5, gap: 2, between: 9 }, plateEdge: 1.5, plateBest: 2.5, faint: { opacity: 0.7 },
} as const;
