// Every visual value of the ten takes. One product in three close looks: standard is the app as it is, refined and clinical
// are small shifts of it (type, spacing, density, one accent). All of them are light, with one accent and neutrals.
export type Look = {
  id: 'standard' | 'refined' | 'clinical';
  paper: string; /** A quiet area on the paper. */ quiet: string; quietDown: string; /** Lifted off the paper. */ raised: string;
  ink: string; soft: string; line: string; edge: string; /** The one accent. It always means "tap" or "chosen". */ main: string; mainDown: string; onMain: string; /** A light wash of the accent. */ wash: string;
  /** Something to look at, never an alarm. */ note: string;
  title: string; text: string; strong: string; number: string; italic: string; /** Corners. */ round: number; small: number; /** Side margin. */ side: number; /** How long a change takes. */ ms: number;
};
const standard: Look = {
  id: 'standard', paper: '#fcfbf7', quiet: '#e4ecee', quietDown: '#d3dfe2', raised: '#ffffff', ink: '#193d38', soft: '#4b645f', line: '#dbe3e0', edge: '#8aa19c', main: '#0b6957', mainDown: '#08513f', onMain: '#ffffff', wash: '#e6f0eb', note: '#7d4a20',
  title: 'Bricolage700', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', number: 'AtkinsonNext700', italic: 'AtkinsonNext400', round: 16, small: 12, side: 20, ms: 220,
};
const refined: Look = {
  id: 'refined', paper: '#faf7ef', quiet: '#eeebe0', quietDown: '#e0dccd', raised: '#fffdf7', ink: '#26332f', soft: '#58635d', line: '#dedacb', edge: '#989c8d', main: '#24493f', mainDown: '#18362e', onMain: '#fdfaf2', wash: '#e6ebe0', note: '#75491f',
  title: 'TbwNewsreader400', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', number: 'TbwNewsreader500', italic: 'TbwNewsreaderItalic400', round: 14, small: 10, side: 26, ms: 380,
};
const clinical: Look = {
  id: 'clinical', paper: '#f7f9fb', quiet: '#e6edf3', quietDown: '#d5e0e9', raised: '#ffffff', ink: '#1f3040', soft: '#4c6072', line: '#d9e2ea', edge: '#8a9dae', main: '#1f5f99', mainDown: '#174a79', onMain: '#ffffff', wash: '#e3edf6', note: '#7a4a1c',
  title: 'SchibstedGrotesk_600SemiBold', text: 'SchibstedGrotesk_400Regular', strong: 'SchibstedGrotesk_600SemiBold', number: 'SchibstedGrotesk_600SemiBold', italic: 'SchibstedGrotesk_400Regular', round: 20, small: 14, side: 18, ms: 180,
};
export const looks = { standard, refined, clinical } as const;

/** Size, line height, and how far the reader's own text size may take it. */
export const type = {
  poster: [52, 56, 1.15], title: [30, 36, 1.35], head: [24, 30, 1.45], lead: [20, 28, 1.7], name: [18, 24, 2], body: [17, 25, 2], small: [16, 22, 2], number: [28, 33, 1.4], sentence: [28, 46, 1.3],
} as const;
export type Size = keyof typeof type;
export const size = { programInset: 12, page: 440, target: 44, step: 48, icon: 22, edge: 72, scrollBy: 9, press: 0.65, off: 0.38, rise: 12, low: 740, big: 1.4 } as const;
/** The fixed bits of style the controls are built from. */
export const sheet = {
  page: { flex: 1, width: '100%', maxWidth: 440, overflow: 'hidden' }, fill: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, center: { textAlign: 'center' }, tight: { letterSpacing: -0.5 }, strike: { textDecorationLine: 'line-through' }, under: { textDecorationLine: 'underline' },
  tap: { justifyContent: 'center' }, pressed: { opacity: 0.65 }, off: { opacity: 0.38 }, input: { minHeight: 44, padding: 0 }, tab: { fontSize: 11, lineHeight: 14 }, day: { fontSize: 13, lineHeight: 17 },
  aside: { gap: 8 }, atLeft: { position: 'absolute', left: 0 }, atRight: { position: 'absolute', right: 0 }, corner: { position: 'absolute', right: 10, bottom: 6 }, slot: { flexDirection: 'row', gap: 3 }, share: { borderRadius: 5, height: 10 }, column: { width: '84%', borderRadius: 8, paddingTop: 5 }, limit: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1.5, borderStyle: 'dashed' }, limitName: { position: 'absolute', right: 0, top: -24 }, mark: { paddingHorizontal: 10, paddingVertical: 4 },
  grip: { width: 44, minHeight: 48, marginRight: -12, alignItems: 'center', justifyContent: 'center' }, lifted: { zIndex: 5, borderRadius: 14, boxShadow: '0 6px 22px #1c2c3b24' },
} as const;
/** A usual phone, until the screen has been measured. */
export const phone = { w: 402, h: 874, top: 52, bottom: 24, low: false, big: false, still: false };
export const time = { shift: 170 } as const;
export const shadow = '0 6px 22px #1c2c3b24';
export const clear = 'transparent';

/** A trainer's printed card as a photo would show it: plain white paper on a table. */
export const card = { paper: '#ffffff', ink: '#33403f', faint: '#77827f', table: '#dfe5e4', mono: 'IBMPlexMono_400Regular', monoStrong: 'IBMPlexMono_600SemiBold', shade: '0 8px 26px #1c2c3b2b', print: { fontSize: 16, lineHeight: 22 } } as const;

export const canvasCss = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', pointerEvents: 'none' } as const;
