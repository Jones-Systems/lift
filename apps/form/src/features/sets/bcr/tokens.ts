// Every visual value of the cardio set lives here: three looks and one spacing scale.
export type LookName = 'standard' | 'refined' | 'clinical';

export const sp = {
  s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s14: 14, s16: 16, s18: 18, s20: 20, s24: 24, s28: 28, s32: 32, s40: 40, s44: 44, s48: 48, s56: 56, s64: 64, s72: 72, track: 116,
  hair: 1, line: 1.5, pressed: 0.72, off: 0.4, ghost: 0.2, rise: 10,
} as const;

/** One product, three small shifts of type, spacing, density and accent. Effort is shown by height and words, never by color. */
export const looks = {
  standard: {
    name: 'standard', paper: '#fcfbf7', raised: '#ffffff', quiet: '#e4ecee', quiet2: '#cfdcde', ink: '#193d38', soft: '#4c6a63', line: '#c9d5d3',
    accent: '#0b6957', lip: '#084f42', onAccent: '#ffffff', mid: '#7fb0a5', display: 'Bricolage700', body: 'AtkinsonNext400', strong: 'AtkinsonNext600', radius: 26, pill: 30, gutter: 22, base: 17, lead: 1.42,
  },
  refined: {
    name: 'refined', paper: '#f8f6f0', raised: '#fdfcf8', quiet: '#ebe8de', quiet2: '#dcd8ca', ink: '#26352f', soft: '#58645d', line: '#d2cdbf',
    accent: '#2b4c41', lip: '#2b4c41', onAccent: '#fbfaf5', mid: '#93a69a', display: 'Newsreader500', body: 'AtkinsonNext400', strong: 'AtkinsonNext600', radius: 18, pill: 30, gutter: 28, base: 18, lead: 1.5,
  },
  clinical: {
    name: 'clinical', paper: '#f6f9fb', raised: '#ffffff', quiet: '#e3ebf1', quiet2: '#ccd9e3', ink: '#17303f', soft: '#4b6172', line: '#c8d5df',
    accent: '#1f5f8f', lip: '#174a70', onAccent: '#ffffff', mid: '#86aac4', display: 'SchibstedGrotesk_600SemiBold', body: 'AtkinsonNext400', strong: 'AtkinsonNext600', radius: 22, pill: 28, gutter: 20, base: 16, lead: 1.4,
  },
} as const;
export type Look = (typeof looks)[LookName];

export const frame = {
  width: 402, height: 874, short: 700, top: 50, topShort: 26, foot: 18, footShort: 10, target: 48, control: 58, tab: 56, lip: 3, blob: 52, blobHigh: 32,
} as const;
export const timing = { colour: 420, rise: 260, bar: 480, tick: 500 } as const;
