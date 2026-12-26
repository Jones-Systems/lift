// ON4 "Move first, ask later": one bold stripe on warm full-bleed colour. The stripe is made during the first
// minute and every answer afterwards reshapes it. All visual literals for this design live here.
// Colour family: pine ink and green action, paper and aqua, sunny golds, ember and denim. Lettering: Bricolage
// headlines over Atkinson Next, always through `type`, so one edit changes every headline.
export const ink = '#193D38';
export const inkSoft = '#3E5A52';
export const action = '#0B6957';
export const white = '#FFFFFF';
export const paper = '#FFFEFA';

/** Background colour of each screen. Ink and inkSoft both pass 4.5:1 on every one. */
export const field = {
  marigold: '#F2CB76', glow: '#F1CDA2', peach: '#F8E8D2', aqua: '#DBE9E7', mint: '#D8E7DC',
  butter: '#F5E7BF', dawn: '#F4E1D3', mist: '#DEEAE9', cream: '#F9F0DE', paper: '#FFFCF5',
} as const;
export type Field = keyof typeof field;

/** Stripe colours. Graphics only, never text. */
export const stripe = {
  ember: '#D65A33', pine: '#3A8A6E', apricot: '#E6A06F', denim: '#2F5269', lagoon: '#79B5AA', gold: '#DDA63F', cream: '#FCF5E4',
} as const;

export const person = {
  skin: '#BD7853', skinFar: '#A06242', cheek: '#B86F4A', hair: '#E6E3DB', hairShade: '#95978F', top: '#FEFCF5', topFar: '#E0D8C6',
  legs: '#2F5269', legsFar: '#243F52', shoe: '#A9523A', shoeFar: '#843D2A', sole: '#FBF4E5', iron: '#193D38',
  chair: '#2C6B5B', chairDark: '#1F5044', seat: '#F6ECD6',
} as const;

export const state = { good: '#0B6957', goodSoft: '#E6F1EC', care: '#8A3A1C', careSoft: '#FFE7D9', scrim: 'rgba(25, 61, 56, 0.46)', veil: 'rgba(255, 254, 250, 0.74)', line: 'rgba(25, 61, 56, 0.16)', clear: 'transparent' } as const;

export const sp = { s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s16: 16, s20: 20, s24: 24, s28: 28, s32: 32, s40: 40, s48: 48, s56: 56, s64: 64, s72: 72, s88: 88 } as const;
export const round = { s: 12, m: 18, l: 24, pill: 999 } as const;
export const size = { gutter: 22, header: 56, button: 60, small: 48, dot: 44, dotFace: 26, option: 60, maxWidth: 560, bead: 10, s76: 76, fade: 16 } as const;

export const font = { display: 'Bricolage700', body: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700' } as const;

/** Roles: [size, line height, family, letter spacing, largest text scale]. */
export const type = {
  hero: [44, 47, font.display, -0.9, 1.35],
  title: [32, 37, font.display, -0.4, 1.45],
  number: [60, 64, font.display, -1, 1.3],
  heading: [22, 27, font.display, -0.2, 1.7],
  /** The name, casually: always lowercase. */
  wordmark: [26, 31, font.display, -0.4, 1.3],
  lead: [18, 26, font.body, 0, 2],
  body: [17, 24, font.body, 0, 2],
  strong: [17, 23, font.bold, 0, 2],
  button: [18, 23, font.bold, 0, 1.8],
  meta: [15, 21, font.strong, 0, 2],
} as const;
export type Role = keyof typeof type;

/** "Easier to see": larger words, stronger edges, a plain pale field and quieter stripes. */
export const easy = { scale: 1.2, field: '#FFFEFA', ink: '#0C2A26', inkSoft: '#24463F', action: '#084F42', edge: 2.5 } as const;
export const edge = { thin: 1.5, bold: 3 } as const;
export const shadow = { lift: '0 10px 28px rgba(25, 61, 56, 0.16)', low: '0 3px 10px rgba(25, 61, 56, 0.12)' } as const;

/** The phone every stripe is drawn for first. */
export const phone = { width: 390, height: 844, safe: 0, large: false, short: false, scale: 1 } as const;
