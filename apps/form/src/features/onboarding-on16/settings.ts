// One place for the look of "Know your starting point": lettering, tones, sizes and the two reading looks.
// Swap TYPEFACE to change every title and number at once.
import { MAX_WIDTH } from './tokens';
export const TYPEFACES = {
  /** A composed newspaper grotesk for titles and readings (Schibsted Grotesk, OFL). */
  measured: { display: 'SchibstedGrotesk_500Medium', strong: 'SchibstedGrotesk_600SemiBold', figure: 'SchibstedGrotesk_500Medium', track: -0.022 },
  /** The app's own headline face (Bricolage Grotesque, OFL). */
  house: { display: 'Bricolage700', strong: 'Bricolage700', figure: 'Bricolage700', track: -0.012 },
} as const;
export const TYPEFACE: keyof typeof TYPEFACES = 'measured';
export const face = { ...TYPEFACES[TYPEFACE], body: 'AtkinsonNext400', bodyStrong: 'AtkinsonNext600', bodyBold: 'AtkinsonNext700' };

export type ToneId = 'deep' | 'paper' | 'mist' | 'sand';
export type Tone = Readonly<{
  id: ToneId; dark: boolean;
  /** The still room, and the soft light that falls into it. */ room: string; light: string; glow: number;
  ink: string; soft: string; line: string; faint: string;
  /** A quiet surface that lifts a group off the room without a border. */ lift: string; liftOn: string;
  action: string; onAction: string; actionDown: string; mark: string; sheet: string; notice: string;
}>;

const light = {
  dark: false, ink: '#193d38', soft: '#4a655f', line: '#b9cac3', faint: '#dfe7e1', action: '#0b6957', onAction: '#ffffff', actionDown: '#084f42',
  mark: '#0b6957', sheet: '#fcfbf7', notice: '#fff3d6',
} as const;

const TONES: Record<ToneId, Tone> = {
  deep: {
    id: 'deep', dark: true, room: '#12332e', light: '#3f7468', glow: 0.72, ink: '#fbf8ef', soft: '#c9dad2', line: '#5f877c', faint: '#2f574e',
    lift: '#ffffff12', liftOn: '#ffffff26', action: '#fff3d6', onAction: '#163a34', actionDown: '#ecdcb4', mark: '#ffe3a0', sheet: '#fcfbf7', notice: '#ffffff1c',
  },
  paper: { id: 'paper', room: '#fcfbf7', light: '#fff3d6', glow: 0.95, lift: '#f0f2ea', liftOn: '#dcebe4', ...light },
  mist: { id: 'mist', room: '#f3f8f6', light: '#d3ebeb', glow: 0.9, lift: '#e5efec', liftOn: '#cfe5de', ...light },
  sand: { id: 'sand', room: '#faf5e9', light: '#ffe9bd', glow: 0.8, lift: '#f1ead9', liftOn: '#dfe8d9', ...light },
};

/** Easier to see: larger letters, near-black on plain white or cream on near-black, thicker marks and firm outlines. */
const EASY: Record<ToneId, Partial<Tone>> = {
  deep: { room: '#0a211d', light: '#16403a', glow: 0.5, ink: '#ffffff', soft: '#f0f5f1', line: '#a9c6bc', faint: '#4f7a6f', lift: '#ffffff1c', liftOn: '#ffffff38', mark: '#ffe08f' },
  paper: { room: '#ffffff', light: '#fffaf0', glow: 0.6 }, mist: { room: '#ffffff', light: '#edf7f6', glow: 0.6 }, sand: { room: '#ffffff', light: '#fff8e8', glow: 0.6 },
};
const EASY_LIGHT: Partial<Tone> = { ink: '#0b2521', soft: '#26443e', line: '#5f7d75', faint: '#aebfb9', lift: '#eaf0ed', liftOn: '#c6e0d7', action: '#07493d', mark: '#07493d', actionDown: '#04332a' };

export type LookId = 'standard' | 'easy';
export function toneOf(id: ToneId, look: LookId): Tone {
  if (look === 'standard') return TONES[id];
  return { ...TONES[id], ...(id === 'deep' ? {} : EASY_LIGHT), ...EASY[id] };
}

export const type = {
  hero: { size: 38, line: 42, face: 'display' },
  title: { size: 30, line: 35, face: 'display' },
  heading: { size: 21, line: 27, face: 'strong' },
  body: { size: 18, line: 26, face: 'body' },
  strong: { size: 18, line: 25, face: 'bodyStrong' },
  small: { size: 16, line: 23, face: 'body' },
  smallStrong: { size: 16, line: 22, face: 'bodyStrong' },
  button: { size: 18, line: 24, face: 'bodyBold' },
  reading: { size: 34, line: 40, face: 'figure' },
  clock: { size: 148, line: 156, face: 'figure' },
} as const;
export type TypeRole = keyof typeof type;
/** Titles and numbers grow less than reading text at the largest sizes, so a line still holds a few words. */
export const cappedRoles: readonly TypeRole[] = ['hero', 'title', 'reading', 'clock'];
export const CAP = 1.35, EASY_SCALE = 1.16;

export const gap = { s4: 4, s8: 8, s12: 12, s16: 16, s20: 20, s24: 24, s32: 32, s40: 40 } as const;
export const size = { gutter: 24, target: 48, header: 56, button: 58, maxWidth: MAX_WIDTH, round: 22, sheet: 28 } as const;

/** Everything settles the way a well-damped needle does: quickly there, one small overshoot, then still. */
export const needle = { damping: 17, stiffness: 170, mass: 0.9 } as const;
export const settle = { damping: 24, stiffness: 190, mass: 1 } as const;
export const ms = { light: 900, open: 260, draw: 900 } as const;
