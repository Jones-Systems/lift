// Every visual value of the ten "Easier to see" versions. The three skins are small shifts of the same app.
export type SkinId = 'standard' | 'refined' | 'clinical';
export type Skin = Readonly<{
  id: SkinId; paper: string; panel: string; mist: string; mistDeep: string; ink: string; soft: string; accent: string; onAccent: string; picked: string;
  /** The edge of a quiet control. Clear until darker words are chosen. */ edge: string; line: string;
  title: string; text: string; bold: string; radius: number; button: number;
}>;

const clear = '#ffffff00';
const atkinson = { text: 'AtkinsonNext400', bold: 'AtkinsonNext600' } as const;
export const skins: Record<SkinId, Skin> = {
  standard: { id: 'standard', paper: '#fcfbf7', panel: '#ffffff', mist: '#e4ecee', mistDeep: '#d3dfe2', ink: '#193d38', soft: '#4c6a63', accent: '#0b6957', onAccent: '#ffffff', picked: '#dcebe5', edge: clear, line: '#d9ded9', title: 'Bricolage700', ...atkinson, radius: 24, button: 30 },
  refined: { id: 'refined', paper: '#faf8f3', panel: '#fffefb', mist: '#ebe9e1', mistDeep: '#dedbd0', ink: '#24393a', soft: '#566766', accent: '#24535a', onAccent: '#ffffff', picked: '#e0e9e7', edge: clear, line: '#dcd9cf', title: 'CezNewsreader', ...atkinson, radius: 18, button: 16 },
  clinical: { id: 'clinical', paper: '#f6f9fb', panel: '#ffffff', mist: '#e3ebf1', mistDeep: '#cfdce6', ink: '#1d3340', soft: '#4d6474', accent: '#1f6288', onAccent: '#ffffff', picked: '#d8e8f2', edge: clear, line: '#d3dee6', title: 'SchibstedGrotesk_700Bold', text: 'SchibstedGrotesk_400Regular', bold: 'SchibstedGrotesk_600SemiBold', radius: 20, button: 18 },
};
/** Darker words and clearer edges on the same light paper. */
const darker: Record<SkinId, Partial<Skin>> = {
  standard: { ink: '#06211d', soft: '#1f413b', accent: '#06473a', edge: '#1f413b', line: '#7f938d', mistDeep: '#b9cacf' },
  refined: { ink: '#0e2021', soft: '#2b4141', accent: '#123b41', edge: '#2b4141', line: '#8b9390', mistDeep: '#c6c2b4' },
  clinical: { ink: '#081a24', soft: '#24404f', accent: '#0c4364', edge: '#24404f', line: '#7d95a4', mistDeep: '#b2c6d4' },
};
export const skinFor = (id: SkinId, dark: boolean): Skin => (dark ? { ...skins[id], ...darker[id] } : skins[id]);

/** Steps of space. */
export const sp = { 2: 2, 4: 4, 6: 6, 8: 8, 10: 10, 12: 12, 14: 14, 16: 16, 20: 20, 24: 24, 28: 28, 32: 32, 40: 40 } as const;

export const k = {
  /** The phone a version is drawn for until its real size is known, and the largest one it fills. */
  phone: { width: 402, height: 874, most: 440, tallest: 956 },
  gutter: 20, clear, hair: 1, edge: 2, pressed: 0.7, faded: 0.45, off: 0.4,
  /** A press longer than this many milliseconds is a hold, not a tap. */
  holdFor: 300,
  /** Heights that never change with the words, so a hand finds the same control in the same place. */
  top: 56, stop: 48, row: 60, log: 64, step: 52, stepBig: 58, tabs: 66,
  touch: 52, touchBig: 62, least: 44, corner: 48, round: 24,
  /** Windows shorter than this have no notch to clear. */
  tall: 740, topTall: 54, topShort: 14, footTall: 26, footShort: 8,
  /** A picture smaller than this helps nobody, so it steps aside. */
  leastPicture: 120, picture: 250, art: 1.256, halfArt: '50%',
  icon: 22, iconBig: 30, stroke: 2.1, dot: 9, dotNow: 26, sheet: 0.5, handle: 56, wide: 460,
  chip: 48, meter: 6, field: 96, note: 44,
} as const;

/** How long a change takes to settle, how faint it starts and how far it travels. */
export const motion = { change: 280, settle: 240, faint: 0.25, travel: 28 } as const;
export const layer = { over: 5, top: 9 } as const;
export const cast = { boxShadow: '0 -6px 24px #193d3814' } as const;
export const lift = { boxShadow: '0 4px 18px #193d381f' } as const;
