// Every visual value of the set: three skins, one spacing scale and the type sizes.
export type SkinId = 'standard' | 'refined' | 'clinical';

export type Skin = {
  id: SkinId;
  paper: string; /** A second paper, a little deeper. */ quiet: string; /** Raised or written on. */ sheet: string;
  ink: string; soft: string; line: string;
  action: string; onAction: string; /** A tint of the action colour for something chosen. */ tint: string;
  /** One calm full-screen tone for a single moment. Always light. */ calm: string;
  /** Needs a look, but nothing is lost. */ care: string; careTint: string;
  title: string; text: string; strong: string; bold: string;
  radius: number; button: number;
};

export const skins: Record<SkinId, Skin> = {
  standard: {
    id: 'standard', paper: '#fcfbf7', quiet: '#e4ecee', sheet: '#ffffff', ink: '#193d38', soft: '#48635f', line: '#d3dedd',
    action: '#0b6957', onAction: '#fcfbf7', tint: '#dcebe5', calm: '#d2e3dd',
    care: '#7a4a12', careTint: '#f6ecd9', title: 'Bricolage700', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700', radius: 24, button: 27,
  },
  refined: {
    id: 'refined', paper: '#fbf8f1', quiet: '#efebe0', sheet: '#fffdf8', ink: '#1f3631', soft: '#50625c', line: '#ddd9cb',
    action: '#24564b', onAction: '#fffdf8', tint: '#e4e8dc', calm: '#dfe3d6',
    care: '#74481a', careTint: '#f4e9d4', title: 'MlvNewsreader500', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700', radius: 14, button: 14,
  },
  clinical: {
    id: 'clinical', paper: '#f5f9fc', quiet: '#e2ebf2', sheet: '#ffffff', ink: '#1c2f41', soft: '#4b6175', line: '#cbd8e3',
    action: '#17639c', onAction: '#ffffff', tint: '#d6e7f5', calm: '#cfdfec',
    care: '#8a4b0f', careTint: '#f8ecd9', title: 'Bricolage700', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700', radius: 18, button: 18,
  },
};
/** Newsreader for running text in the letters. */
export const serif = 'MlvNewsreader400';

export const u = {
  1: 1, 2: 2, 3: 3, 4: 4, 6: 6, 8: 8, 10: 10, 12: 12, 14: 14, 16: 16, 18: 18, 20: 20, 22: 22, 24: 24, 28: 28, 32: 32, 36: 36, 40: 40, 44: 44, 48: 48, 52: 52, 54: 54, 56: 56,
  60: 60, 64: 64, 68: 68, 72: 72, 76: 76, 80: 80, 88: 88, 96: 96, 104: 104, 112: 112, 120: 120, 132: 132, 144: 144, 160: 160, 176: 176, 184: 184, 200: 200, 220: 220, 240: 240, 280: 280, 320: 320, 440: 440,
} as const;

/** Size, line height and how far large text may take it, per skin. */
export type Kind = 'huge' | 'title' | 'head' | 'lead' | 'body' | 'strong' | 'note' | 'credit';
export const type: Record<SkinId, Record<Kind, readonly [number, number, number]>> = {
  standard: { huge: [52, 54, 1.35], title: [32, 36, 1.45], head: [22, 28, 1.6], lead: [20, 28, 1.8], body: [18, 25, 2.1], strong: [18, 25, 2.1], note: [16, 22, 2.1], credit: [11, 14, 1.4] },
  refined: { huge: [54, 58, 1.35], title: [35, 40, 1.45], head: [25, 31, 1.6], lead: [21, 31, 1.8], body: [18, 27, 2.1], strong: [18, 27, 2.1], note: [16, 23, 2.1], credit: [11, 14, 1.4] },
  clinical: { huge: [56, 58, 1.35], title: [28, 34, 1.5], head: [20, 26, 1.7], lead: [19, 26, 1.8], body: [17, 24, 2.1], strong: [17, 24, 2.1], note: [16, 22, 2.1], credit: [11, 14, 1.4] },
};
export const tight = { huge: -1.2, title: -0.5, none: 0 } as const;
export const fade = { pressed: 0.68, scrim: '#22303459', off: 0.5, clear: '#ffffff00' } as const;
export const move = { arriveMs: 260, sheetMs: 240, rise: 14, sheetRise: 60 } as const;
/** Apple's page is a plain stand-in and looks the same in every version, because it isn't ours. */
export const apple = { sheet: '#ffffff', ink: '#1c1c1e', soft: '#55555b', line: '#d8d8dc', action: '#1c1c1e', onAction: '#ffffff', quiet: '#f1f1f4' } as const;
/** How much of the width or height something may take. */
export const share = { most: '88%', /** The squat picture, wide by high. */ squat: 400 / 464 } as const;
