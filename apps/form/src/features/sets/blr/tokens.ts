// Every fixed size, color and type style of the ten versions. Three looks of one app, each with its own paper, ink and accent.
export type LookName = 'standard' | 'refined' | 'clinical';
export type Role = 'title' | 'head' | 'body' | 'strong' | 'small' | 'smallStrong' | 'button' | 'label' | 'number';
export type RoleStyle = Readonly<{ fontFamily: string; fontSize: number; lineHeight: number; letterSpacing?: number }>;
const A4 = 'AtkinsonNext400', A6 = 'AtkinsonNext600', A7 = 'AtkinsonNext700';
const BR = 'Bricolage700', NR = 'BlrNewsreader500', NT = 'BlrNewsreader400', SG = 'SchibstedGrotesk_600SemiBold';

export const looks = {
  standard: {
    paper: '#fcfbf7', card: '#ffffff', ink: '#193d38', soft: '#506d65', accent: '#0b6957', on: '#ffffff', quiet: '#e4ecee', wash: '#eef3f1', faint: '#d5e0dc', edge: '#759087',
    gutter: 24, round: 22, button: 28,
    type: {
      title: { fontFamily: BR, fontSize: 34, lineHeight: 38, letterSpacing: -0.4 }, head: { fontFamily: BR, fontSize: 24, lineHeight: 29, letterSpacing: -0.2 },
      body: { fontFamily: A4, fontSize: 17, lineHeight: 24 }, strong: { fontFamily: A6, fontSize: 17, lineHeight: 24 }, small: { fontFamily: A4, fontSize: 16, lineHeight: 22 },
      smallStrong: { fontFamily: A6, fontSize: 16, lineHeight: 22 }, button: { fontFamily: A7, fontSize: 18, lineHeight: 24 }, label: { fontFamily: A6, fontSize: 14, lineHeight: 18 },
      number: { fontFamily: BR, fontSize: 64, lineHeight: 68, letterSpacing: -1.4 },
    },
  },
  refined: {
    paper: '#faf7f0', card: '#fffdf8', ink: '#2b2f2d', soft: '#5f625c', accent: '#2d4a44', on: '#fffdf8', quiet: '#ede6d9', wash: '#f3eee3', faint: '#ddd3c2', edge: '#8c7f6f',
    gutter: 28, round: 20, button: 28,
    type: {
      title: { fontFamily: NR, fontSize: 36, lineHeight: 42, letterSpacing: -0.4 }, head: { fontFamily: NR, fontSize: 25, lineHeight: 31, letterSpacing: -0.1 },
      body: { fontFamily: A4, fontSize: 18, lineHeight: 27 }, strong: { fontFamily: A6, fontSize: 18, lineHeight: 27 }, small: { fontFamily: A4, fontSize: 17, lineHeight: 25 },
      smallStrong: { fontFamily: A6, fontSize: 17, lineHeight: 25 }, button: { fontFamily: A6, fontSize: 18, lineHeight: 24 }, label: { fontFamily: A6, fontSize: 15, lineHeight: 20 },
      number: { fontFamily: NT, fontSize: 64, lineHeight: 70, letterSpacing: -1 },
    },
  },
  clinical: {
    paper: '#f7f9fc', card: '#ffffff', ink: '#1d2d40', soft: '#53657a', accent: '#28638f', on: '#ffffff', quiet: '#e3ebf3', wash: '#edf2f7', faint: '#cbd8e4', edge: '#71869b',
    gutter: 20, round: 18, button: 26,
    type: {
      title: { fontFamily: SG, fontSize: 28, lineHeight: 33, letterSpacing: -0.5 }, head: { fontFamily: SG, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
      body: { fontFamily: A4, fontSize: 16, lineHeight: 23 }, strong: { fontFamily: A6, fontSize: 16, lineHeight: 23 }, small: { fontFamily: A4, fontSize: 16, lineHeight: 22 },
      smallStrong: { fontFamily: A6, fontSize: 16, lineHeight: 22 }, button: { fontFamily: A7, fontSize: 17, lineHeight: 23 }, label: { fontFamily: A6, fontSize: 14, lineHeight: 18 },
      number: { fontFamily: SG, fontSize: 60, lineHeight: 64, letterSpacing: -2 },
    },
  },
} as const satisfies Record<LookName, { type: Record<Role, RoleStyle> } & Record<string, unknown>>;
export type Look = (typeof looks)[LookName];

/** Steps of space and size, in points. */
export const sp = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 10: 10, 11: 11, 12: 12, 14: 14, 15: 15, 16: 16, 18: 18, 20: 20, 22: 22, 24: 24, 28: 28, 30: 30, 32: 32, 34: 34, 36: 36, 40: 40, 44: 44, 48: 48, 50: 50, 52: 52, 54: 54, 56: 56, 64: 64, 72: 72, 74: 74, 76: 76, 84: 84, 130: 130, 150: 150 } as const;
/** Colors every look shares. */
export const tint = { white: '#ffffff', none: 'transparent', desk: '#e9eceb', level: '#d3dfe1', top: '#6b8a88' } as const;
export const fade = { pressed: 0.62, off: 0.45 } as const;
/** The phone a version is drawn for until its real size is known. */
export const phone = { width: 402, height: 874, top: 62, bottom: 34 } as const;
