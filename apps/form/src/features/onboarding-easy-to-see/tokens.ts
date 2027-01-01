// Easy to see (ON7): every size, colour and measure. The look is the app's own (Open Mat 3D): its lettering, paper,
// ink, one green and its pressed-in buttons. What this design adds is the choice of word size and light, made by
// looking, which every page after follows. All three lights are light; none is dark. Body text is 7:1 or better on
// every page and tile (checked by tests/renderer/onboarding-easy-to-see.test.tsx).

export type LightId = 'daylight' | 'clear' | 'evening';
export const LIGHT_IDS: readonly LightId[] = ['daylight', 'clear', 'evening'];
export const LIGHT_NAMES: Readonly<Record<LightId, { title: string; detail: string }>> = {
  daylight: { title: 'Daylight', detail: 'Soft paper, calm colors' },
  clear: { title: 'Bold and clear', detail: 'White, black and strong edges' },
  evening: { title: 'Soft evening', detail: 'Warmer, with less glare' },
};

/** 0 is the app's own size; 1 is where everyone starts. */
export type SizeStep = 0 | 1 | 2 | 3;
export const SIZE_STEPS: readonly SizeStep[] = [0, 1, 2, 3];
export const SIZE_NAMES = ['Standard', 'Large', 'Larger', 'Largest'] as const;

/** Open Mat's lettering. */
export const face = { title: 'Bricolage700', number: 'Bricolage700', body: 'AtkinsonNext400', strong: 'AtkinsonNext700' } as const;
export type TextRole = 'title' | 'head' | 'lead' | 'body' | 'strong' | 'small' | 'number';

/** Font sizes per step, in points. */
export const typeSize: Readonly<Record<TextRole, readonly [number, number, number, number]>> = {
  title: [28, 31, 36, 42], head: [20, 22, 26, 31], lead: [17, 19, 23, 28], body: [17, 19, 23, 28], strong: [17, 19, 23, 28], small: [15, 17, 20, 24], number: [60, 66, 74, 82],
};
export const typeLeading: Readonly<Record<TextRole, number>> = { title: 1.12, head: 1.18, lead: 1.34, body: 1.34, strong: 1.28, small: 1.34, number: 1.08 };
/** Apple's default sizes, used to follow a larger system text setting: the page takes whichever is larger. */
export const typeBase: Readonly<Record<TextRole, number>> = { title: 23, head: 18, lead: 17, body: 17, strong: 17, small: 15, number: 50 };
export const typeMax: Readonly<Record<TextRole, number>> = { title: 46, head: 36, lead: 34, body: 34, strong: 34, small: 30, number: 92 };

export type LightPalette = Readonly<{
  page: string; ink: string; soft: string; tile: string; line: string; lineWidth: number;
  /** A chosen answer: its fill and edge. */
  chosen: string; chosenEdge: string;
  action: string; lip: string; onAction: string;
  /** Quiet buttons and the track of a control. */
  quiet: string; quietLip: string;
  care: string; onCare: string; scrim: string;
}>;

export const lights: Readonly<Record<LightId, LightPalette>> = {
  daylight: {
    page: '#FFFDF8', ink: '#193D38', soft: '#35564F', tile: '#FFFFFF', line: '#DDD6C6', lineWidth: 1.5,
    chosen: '#E4F4EE', chosenEdge: '#0F7A63', action: '#0F7A63', lip: '#095646', onAction: '#FFFFFF', quiet: '#E4F4EE', quietLip: '#C5E2D7', care: '#FFF1D2', onCare: '#4A3205', scrim: '#193D3873',
  },
  clear: {
    page: '#FFFFFF', ink: '#0A1F1B', soft: '#1B3A34', tile: '#FFFFFF', line: '#0A1F1B', lineWidth: 2,
    chosen: '#D5EFE5', chosenEdge: '#053F33', action: '#053F33', lip: '#01241D', onAction: '#FFFFFF', quiet: '#FFFFFF', quietLip: '#0A1F1B', care: '#FFF1D2', onCare: '#0A1F1B', scrim: '#0A1F1B99',
  },
  evening: {
    page: '#F8ECD4', ink: '#2F3626', soft: '#484632', tile: '#FFF8E9', line: '#DCC9A4', lineWidth: 1.5,
    chosen: '#E6E9CC', chosenEdge: '#3F6A4B', action: '#3F6A4B', lip: '#2A4C34', onAction: '#FFFFFF', quiet: '#EFE3C4', quietLip: '#D9C79D', care: '#FFE3B0', onCare: '#4A3205', scrim: '#2F362673',
  },
};

export const M = {
  gutter: 22, gap: 16, tight: 8, hair: 4, wide: 26, maxWidth: 560, frameWidth: 402, frameHeight: 874,
  target: 48, button: 58, lipHeight: 5, radius: 30, tile: 20, sheet: 28, header: 48, footerMic: 63,
  bar: 6, check: 28, glyph: 24, glyphSmall: 18, stroke: 2.6, ring: 2, chosenRing: 2.5, pressed: 0.97, faded: 0.45, off: 0.4,
  sheetTall: 0.9, rise: 40, row: 72, art: 76, artRoomy: 92, chipPad: 16, chipGap: 10, titleFit: 8.4,
  noteTall: 14, more: 44, label: 30, markTall: 40,
} as const;

/** Word size control: an A that is as large as the words it stands for. */
export const sizer = { height: 76, thumb: [44, 52, 60, 68], letter: [22, 27, 33, 40], thin: 4, thick: 14, press: 0.05, spring: { damping: 20, stiffness: 240, mass: 0.7 } } as const;
/** The left-to-right ruler used for weight, height, age and time. */
export const ruler = { height: 84, step: 9, minor: 20, mid: 30, major: 42, width: 2, needle: 4, needleTall: 54, label: 14, labelDrop: 77, fling: 0.16, top: 6 } as const;

export const person = {
  swapMs: 1500, fadeMs: 260, hello: 148, lightCard: 92, level: 92, limit: 84, thumb: 74, show: 112, planThumb: 84, planOpen: 210, changeThumb: 84, bodyTall: 560, bodySmall: 470, bodyShare: 0.26, bodyLeft: 0.33, moves: 58, lap: -10,
  /** The bodies stand low in their square pictures; this much of the top is air. */
  ground: 0.86,
} as const;
export const credit = { size: 12, line: 16 } as const;
/** Where each sore spot is on the standing person, as shares of the picture. */
export const spots = { size: 22, ring: 3 } as const;
export const spotAt = { neck: [0.47, 0.17], shoulder: [0.43, 0.24], 'upper-back': [0.38, 0.32], 'lower-back': [0.38, 0.46], 'elbow-wrist': [0.53, 0.42], hip: [0.43, 0.53], knee: [0.44, 0.71], 'ankle-foot': [0.43, 0.87] } as const;

export const mini = { tall: 198, radius: 18, pad: 10, title: 15, text: 10.5, button: 24, art: 74 } as const;
export const week = { day: 46, tall: 74, radius: 14, gap: 5, letter: 22, text: 15 } as const;
export const signIn = { height: 48, max: 320, radius: 8, fbBlue: '#1877F2', fbWhite: '#FFFFFF', fbLogo: 24, fbText: 17, fbGap: 10, gap: 12, appleRatio: 6, googleRatio: 6 } as const;
export const wave = { tall: 120, bars: 31, bar: 5, gap: 4, least: 0.05, radius: 3 } as const;
export const words = { least: 92, pad: 14 } as const;
export const sets = { width: 62, tall: 74, radius: 16 } as const;

export const motion = { settle: { damping: 22, stiffness: 210, mass: 0.8 }, from: 1.02, stagger: 40, riseMs: 220 } as const;
