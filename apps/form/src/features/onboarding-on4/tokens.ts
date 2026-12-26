// ON4 "Move first, ask later": one bold stripe on sunny full-bleed colour. The stripe is made during the first
// minute and every answer afterwards reshapes it. All visual literals for this design live here.
export const ink = '#35163F';
export const inkSoft = '#5A3866';
export const white = '#FFFFFF';
export const paper = '#FFF8EA';

/** Background colour of each screen. Ink and inkSoft both pass 4.5:1 on every one. */
export const field = {
  marigold: '#FFC94D', apricot: '#FFB98A', peach: '#FFE0CC', lilac: '#DDD0FF', mint: '#BDEBDB',
  butter: '#FFE48F', blush: '#FFD6DF', sky: '#CBE6FF', cream: '#FFF3DC',
} as const;
export type Field = keyof typeof field;

/** Stripe colours. Graphics only, never text. */
export const stripe = {
  tomato: '#F2542D', teal: '#0E9594', pink: '#FF7FA6', violet: '#7B4FE0', blue: '#3A93F5', sun: '#FFB000', cream: '#FFF3DC',
} as const;

export const person = {
  skin: '#C98058', skinFar: '#AE6A46', cheek: '#E58F70', hair: '#F4EEF6', hairShade: '#D9CDE0', top: '#FFFFFF', topFar: '#E9DDEE',
  legs: '#35163F', legsFar: '#55305F', shoe: '#F2542D', shoeFar: '#C8401F', sole: '#FFF3DC', iron: '#35163F',
  chair: '#0E9594', chairDark: '#0A7473', seat: '#FFF3DC',
} as const;

export const state = { good: '#0B6B5C', goodSoft: '#D5F3E8', care: '#8C2F12', careSoft: '#FFE3D3', scrim: 'rgba(53, 22, 63, 0.46)', veil: 'rgba(255, 255, 255, 0.72)', line: 'rgba(53, 22, 63, 0.16)', clear: 'transparent' } as const;

export const sp = { s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s16: 16, s20: 20, s24: 24, s28: 28, s32: 32, s40: 40, s48: 48, s56: 56, s64: 64, s72: 72, s88: 88 } as const;
export const round = { s: 14, m: 22, l: 32, pill: 999 } as const;
export const size = { gutter: 22, header: 56, button: 60, small: 48, dot: 44, dotFace: 26, option: 60, maxWidth: 560, bead: 10, s76: 76 } as const;

export const font = { display: 'SchibstedGrotesk_900Black', heavy: 'SchibstedGrotesk_800ExtraBold', body: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700' } as const;

/** Roles: [size, line height, family, letter spacing, largest text scale]. */
export const type = {
  hero: [46, 46, font.display, -1.4, 1.35],
  title: [32, 35, font.display, -0.8, 1.45],
  number: [64, 64, font.display, -2, 1.3],
  heading: [21, 26, font.heavy, -0.2, 1.7],
  lead: [18, 26, font.body, 0, 2],
  body: [17, 24, font.body, 0, 2],
  strong: [17, 23, font.bold, 0, 2],
  button: [18, 23, font.bold, 0, 1.8],
  meta: [15, 21, font.strong, 0, 2],
} as const;
export type Role = keyof typeof type;

/** "Easier to see": larger words, stronger edges, a plain pale field and quieter stripes. */
export const easy = { scale: 1.2, field: '#FFFDF7', ink: '#1E0A26', inkSoft: '#3B2145', edge: 2.5 } as const;
export const edge = { thin: 1.5, bold: 3 } as const;
export const shadow = { lift: '0 10px 28px rgba(53, 22, 63, 0.16)', low: '0 3px 10px rgba(53, 22, 63, 0.12)' } as const;
