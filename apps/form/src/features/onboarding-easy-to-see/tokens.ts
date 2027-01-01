// Easy to see (ON7): every size and measure. Lettering, colors and buttons are the app's own. What this design adds is the choice of word size and light, made by
// looking, which every page after follows. All three lights are light; none is dark. Body text is 7:1 or better on
// every page and tile (checked by tests/renderer/onboarding-easy-to-see.test.tsx).

import { palettes, type Palette, type PaletteId, type TextSize } from '../../whole/look';

export type LightId = 'daylight' | 'clear' | 'evening';
export const LIGHT_IDS: readonly LightId[] = ['daylight', 'clear', 'evening'];
export const LIGHT_NAMES: Readonly<Record<LightId, { title: string; detail: string }>> = {
  daylight: { title: 'Daylight', detail: 'Soft paper, calm colors' },
  clear: { title: 'Bold and clear', detail: 'White page, strong lines, darkest words' },
  evening: { title: 'Soft evening', detail: 'Warmer, with less glare' },
};

/** 0 is the app's own size; 1 is where everyone starts. */
export type SizeStep = 0 | 1 | 2 | 3;
export const SIZE_STEPS: readonly SizeStep[] = [0, 1, 2, 3];
/** What each size is called in the app, whose words then stay exactly as large. */
export const APP_TEXT: Readonly<Record<SizeStep, TextSize>> = { 0: 'standard', 1: 'medium', 2: 'large', 3: 'largest' };
export const SIZE_NAMES = ['Standard', 'Large', 'Larger', 'Largest'] as const;

/** Open Mat's lettering. */
export const face = { title: 'Bricolage700', number: 'Bricolage700', body: 'AtkinsonNext400', strong: 'AtkinsonNext700' } as const;
export type TextRole = 'title' | 'head' | 'lead' | 'body' | 'strong' | 'small' | 'number';

/** Font sizes per step, in points. */
export const typeSize: Readonly<Record<TextRole, readonly [number, number, number, number]>> = {
  title: [30, 33, 37, 43], head: [20, 22, 27, 36], lead: [17, 19, 23, 33], body: [17, 19, 23, 33], strong: [17, 19, 23, 33], small: [15, 17, 20, 28], number: [56, 62, 72, 84],
};
export const typeLeading: Readonly<Record<TextRole, number>> = { title: 1.12, head: 1.18, lead: 1.34, body: 1.34, strong: 1.28, small: 1.34, number: 1.08 };
/** Apple's default sizes, used to follow a larger system text setting: the page takes whichever is larger. */
export const typeBase: Readonly<Record<TextRole, number>> = { title: 23, head: 18, lead: 17, body: 17, strong: 17, small: 15, number: 50 };
export const typeMax: Readonly<Record<TextRole, number>> = { title: 46, head: 36, lead: 34, body: 34, strong: 34, small: 30, number: 92 };

export type LightPalette = Readonly<{
  page: string; ink: string; soft: string; tile: string; line: string; lineWidth: number;
  /** A chosen answer: its fill and edge. */
  chosen: string; chosenEdge: string;
  action: string; actionDown: string; onAction: string;
  /** Quiet buttons, the same while pressed, and the track of a control. */
  quiet: string; quietDown: string;
  care: string; onCare: string; scrim: string;
}>;

/** The app's own colors, so the light someone picks is the light the app stays in. Small gray words are a little darker here. */
const from = ({ page, panel, ink, soft, line, quiet, quietDown, chosen, action, actionDown, onAction, careSoft, scrim }: Palette, more: Partial<LightPalette>): LightPalette =>
  ({ page, tile: panel, ink, soft, line, lineWidth: 1.5, chosen, chosenEdge: action, action, actionDown, onAction, quiet, quietDown, care: careSoft, onCare: '#4A3205', scrim, ...more });
/** What each light is called in the app. */
export const APP_PALETTE: Readonly<Record<LightId, PaletteId>> = { daylight: 'day', clear: 'clear', evening: 'evening' };
export const lights: Readonly<Record<LightId, LightPalette>> = {
  daylight: from(palettes.day, { soft: '#2C4A44' }), clear: from(palettes.clear, { soft: '#1B3A34', lineWidth: 2 }), evening: from(palettes.evening, {}),
};

export const M = {
  gutter: 22, gap: 16, tight: 8, hair: 4, wide: 26, maxWidth: 560, frameWidth: 402, frameHeight: 874,
  target: 48, button: 56, radius: 28, tile: 20, sheet: 28, header: 48, footerMic: 63,
  bar: 6, check: 28, glyph: 24, glyphSmall: 18, glyphShare: 0.9, stroke: 2.6, ring: 2, chosenRing: 2.5, pressed: 0.97, faded: 0.45, off: 0.4,
  sheetTall: 0.9, rise: 40, row: 72, art: 76, artRoomy: 92, chipPad: 16, chipGap: 10, titleFit: 8.4,
  noteTall: 14, more: 44, label: 30, markTall: 40,
} as const;

/** Word size control: an A that is as large as the words it stands for. */
export const sizer = { height: 76, thumb: [44, 52, 60, 68], letter: [22, 27, 33, 40], thin: 4, thick: 14, press: 0.05, spring: { damping: 20, stiffness: 240, mass: 0.7 } } as const;
/** The left-to-right ruler used for weight, height, age and time. */
export const ruler = { height: 84, step: 9, minor: 20, mid: 30, major: 42, width: 2, needle: 4, needleTall: 54, labelMost: 18, labelDrop: 78, fling: 0.16, top: 6 } as const;

export const person = {
  /** From this size up a moving picture is the live person. */ live: 130, hello: 148, lightCard: 92, level: 92, limit: 84, thumb: 74, show: 112, planThumb: 84, planOpen: 210, changeThumb: 84, bodyTall: 560, bodySmall: 470, bodyShare: 0.26, bodyLeft: 0.33, moves: 58, lap: -10,
  /** The bodies stand low in their square pictures; this much of the top is air. */
  ground: 0.86,
} as const;
export const credit = { size: 13, line: 18 } as const;
/** Where each sore spot is on the standing person, as shares of the picture. */
export const spots = { size: 22, ring: 3 } as const;
export const spotAt = { neck: [0.47, 0.17], shoulder: [0.43, 0.24], 'upper-back': [0.38, 0.32], 'lower-back': [0.38, 0.46], 'elbow-wrist': [0.53, 0.42], hip: [0.43, 0.53], knee: [0.44, 0.71], 'ankle-foot': [0.43, 0.87] } as const;

export const mini = { tall: 198, radius: 18, pad: 10, title: 15, text: 10.5, button: 24, art: 74 } as const;
export const week = { day: 46, tall: 74, radius: 14, gap: 5, letter: 22, text: 15 } as const;
export const signIn = { height: 48, max: 320, radius: 8, fbBlue: '#1877F2', fbWhite: '#FFFFFF', fbLogo: 24, fbText: 17, fbGap: 10, gap: 12, appleRatio: 6, googleRatio: 6 } as const;
export const wave = { tall: 120, bars: 31, bar: 5, gap: 4, least: 0.05, radius: 3 } as const;
export const words = { lines: 4.4, least: 92, pad: 14 } as const;
export const sets = { width: 62, tall: 74, radius: 16 } as const;

export const motion = { settle: { damping: 22, stiffness: 210, mass: 0.8 }, from: 1.02, stagger: 40, riseMs: 220 } as const;
