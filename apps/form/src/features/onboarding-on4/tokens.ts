// ON4 "Move first, ask later": one bold stripe on sunny full-bleed colour. The stripe is made during the first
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
  marigold: '#FFCE5B', glow: '#FFC98A', peach: '#FFE7C9', aqua: '#D3EFF1', mint: '#CFEBDC',
  butter: '#FFE9A8', dawn: '#FFDDC6', mist: '#D6EEEF', cream: '#FFF3D9', paper: '#FFFCF3',
} as const;
export type Field = keyof typeof field;

/** Stripe colours. Graphics only, never text. */
export const stripe = {
  ember: '#F0643A', pine: '#2E9A78', apricot: '#F8A06E', denim: '#345E78', lagoon: '#5FB8AE', gold: '#F6B638', cream: '#FFF8E4',
} as const;

export const person = {
  skin: '#C27A54', skinFar: '#A56443', cheek: '#B86F4A', hair: '#EFECE4', hairShade: '#BFBFB2', top: '#FFFDF6', topFar: '#E4DCC9',
  legs: '#2F566F', legsFar: '#234357', shoe: '#C95A33', shoeFar: '#9E4124', sole: '#FFF8E4', iron: '#193D38',
  chair: '#0F7A65', chairDark: '#0A5B4C', seat: '#FFF3D9',
} as const;

export const state = { good: '#0B6957', goodSoft: '#E6F1EC', care: '#8A3A1C', careSoft: '#FFE7D9', scrim: 'rgba(25, 61, 56, 0.46)', veil: 'rgba(255, 254, 250, 0.74)', line: 'rgba(25, 61, 56, 0.16)', clear: 'transparent' } as const;

export const sp = { s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s16: 16, s20: 20, s24: 24, s28: 28, s32: 32, s40: 40, s48: 48, s56: 56, s64: 64, s72: 72, s88: 88 } as const;
export const round = { s: 14, m: 22, l: 32, pill: 999 } as const;
export const size = { gutter: 22, header: 56, button: 60, small: 48, dot: 44, dotFace: 26, option: 60, maxWidth: 560, bead: 10, s76: 76 } as const;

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
