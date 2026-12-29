// Family membership: ten takes. Every visual value of the set lives here. Standard is the Form app as it is; refined and
// clinical are small shifts of it in type, spacing and one accent.

/** Steps on the app's 4-point grid. */
export const u = (steps: number) => steps * 4;

type TypeSpec = { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing: number };
const type = (fontFamily: string, fontSize: number, lineHeight: number, letterSpacing = 0): TypeSpec => ({ fontFamily, fontSize, lineHeight, letterSpacing });

export type Role = 'number' | 'title' | 'head' | 'lead' | 'body' | 'strong' | 'small' | 'smallStrong' | 'button' | 'tab';
export type Tone = 'ink' | 'soft' | 'accent' | 'onAccent';
export type SkinId = 'standard' | 'refined' | 'clinical';
export type Skin = {
  id: SkinId; paper: string; raised: string; ink: string; soft: string; accent: string; accentLip: string; onAccent: string;
  /** Quiet fill, a deeper quiet fill for its lip, and hairlines. */ tint: string; tintLip: string; wash: string; line: string; edge: string;
  gutter: number; radius: number; button: number; lip: number; type: Record<Role, TypeSpec>;
};

const text = (body: number, line: number) => ({
  lead: type('AtkinsonNext400', body + 2, line + 3), body: type('AtkinsonNext400', body, line), strong: type('AtkinsonNext600', body, line),
  small: type('AtkinsonNext400', 16, 22), smallStrong: type('AtkinsonNext600', 16, 22), button: type('AtkinsonNext700', 18, 24), tab: type('AtkinsonNext600', 11, 14),
});

export const skins: Record<SkinId, Skin> = {
  standard: {
    id: 'standard', paper: '#fcfbf7', raised: '#ffffff', ink: '#193d38', soft: '#4c6a63', accent: '#0b6957', accentLip: '#084f42', onAccent: '#ffffff',
    tint: '#e4ecee', tintLip: '#cfdcdf', wash: '#f1f5f4', line: '#dde5e2', edge: '#759087',
    gutter: 22, radius: 26, button: 30, lip: 4,
    type: { number: type('Bricolage700', 56, 60, -1), title: type('Bricolage700', 32, 36, -0.4), head: type('Bricolage700', 23, 28, -0.2), ...text(17, 24) },
  },
  refined: {
    id: 'refined', paper: '#faf7f0', raised: '#fffdf8', ink: '#2a2d2a', soft: '#5d5f58', accent: '#1f4b45', accentLip: '#1f4b45', onAccent: '#fffdf8',
    tint: '#ede8dc', tintLip: '#ede8dc', wash: '#f4f0e6', line: '#e2dccd', edge: '#8a8779',
    gutter: 28, radius: 20, button: 28, lip: 0,
    type: { number: type('Newsreader500', 54, 58, -0.6), title: type('Newsreader500', 35, 41, -0.4), head: type('Newsreader500', 25, 31, -0.1), ...text(18, 27) },
  },
  clinical: {
    id: 'clinical', paper: '#f6f9fb', raised: '#ffffff', ink: '#1b2c38', soft: '#4d606e', accent: '#275d84', accentLip: '#275d84', onAccent: '#ffffff',
    tint: '#e2ebf2', tintLip: '#e2ebf2', wash: '#edf3f7', line: '#d6e1e9', edge: '#7a8f9e',
    gutter: 20, radius: 20, button: 18, lip: 0,
    type: { number: type('SchibstedGrotesk_600SemiBold', 46, 50, -1.2), title: type('SchibstedGrotesk_700Bold', 27, 32, -0.5), head: type('SchibstedGrotesk_700Bold', 20, 25, -0.3), ...text(16, 23) },
  },
};

export const size = {
  phoneWidth: 402, phoneHeight: 874, top: 56, topShort: 50, bottom: 30, bottomShort: 22, nav: 44, tab: 56, target: 48, field: 56, icon: 22, iconSmall: 18, iconLarge: 26,
  hair: 1, line: 1.5, bold: 2, pressed: 0.6, faded: 0.42, displayCap: 1.35, shortPhone: 720, rise: 10, scrim: '#1b2c3852', homeBar: 5, lane: 34, laneBar: 28, bar: 18, dot: 10,
} as const;
/** From this text size up, things that sit side by side go under each other. */
export const ROOMY = 1.3;
export const motionMs = { move: 240, calm: 120, sheet: 280 } as const;
/** How much of the width a message or a sheet may take, and the few type settings that belong to one place. */
export const share = { bubble: '88%', sheet: '86%', tile: '45%' } as const;
export const serif = { fontFamily: 'Newsreader400' } as const;
export const codeType = { letterSpacing: 3 } as const;
export const axisType = { fontSize: 14, lineHeight: 19 } as const;
export const barType = { fontSize: 15, lineHeight: 19 } as const;
export const tallyType = { fontSize: 34, lineHeight: 40 } as const;
