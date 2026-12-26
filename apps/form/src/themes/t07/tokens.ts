// Motion Color: one flat hue per movement, a deep indigo ink, white, and big round shapes. The hues are printed-poster hues, a shade below pure. Every value a screen uses.
import type { ExerciseId } from '../core/library';

export const sp = {
  0: 0, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 8: 8, 10: 10, 12: 12, 14: 14, 16: 16, 18: 18, 20: 20, 22: 22, 24: 24, 26: 26, 28: 28, 30: 30, 32: 32, 36: 36, 40: 40, 44: 44, 48: 48,
  52: 52, 56: 56, 60: 60, 64: 64, 68: 68, 72: 72, 76: 76, 80: 80, 88: 88, 96: 96, 104: 104, 112: 112, 120: 120, 132: 132, 140: 140, 150: 150, 160: 160, 180: 180, 200: 200, 210: 210, 220: 220, 240: 240,
  260: 260, 280: 280, 300: 300, 320: 320, 340: 340, 360: 360, 380: 380, 400: 400, 440: 440,
} as const;

export const c = {
  ink: '#15133C',
  /** Quieter text on white; 7:1. */
  soft: '#4C4A73',
  white: '#FFFFFF',
  paper: '#FFFFFF',
  /** A barely tinted resting surface for neutral pills and tracks. */
  mist: '#F1F0F8',
  mistDeep: '#DEDCEE',
  scrim: '#15133C66',
  shadow: '#15133C',
  clear: '#15133C00',
  island: '#000000',
} as const;

export type Hue = Readonly<{ name: string; base: string; on: string; deep: string; wash: string; tint: string }>;
/** base: the field. on: text on the field. deep: text on white or on wash. wash: pale ground. tint: echoes on the field. */
export const hue = {
  tangerine: { name: 'tangerine', base: '#F26A32', on: c.ink, deep: '#9C3608', wash: '#FCE6DA', tint: '#F9B993' },
  cobalt: { name: 'cobalt', base: '#2C44D6', on: c.white, deep: '#2136B4', wash: '#E1E6FB', tint: '#8E9CF0' },
  pink: { name: 'pink', base: '#E8678F', on: c.ink, deep: '#9C1549', wash: '#FBE1E9', tint: '#F5B3C7' },
  green: { name: 'green', base: '#2BAF82', on: c.ink, deep: '#0B5E40', wash: '#D8F1E7', tint: '#97DCC3' },
  sun: { name: 'sun', base: '#F3BA35', on: c.ink, deep: '#6F5000', wash: '#FCF0CF', tint: '#FAE0A0' },
  sky: { name: 'sky', base: '#3FADD6', on: c.ink, deep: '#0B5A78', wash: '#DBF0F8', tint: '#A5DAEE' },
  violet: { name: 'violet', base: '#6A4AD0', on: c.white, deep: '#5230B4', wash: '#E8E2FA', tint: '#B3A2EC' },
  red: { name: 'red', base: '#EA6156', on: c.ink, deep: '#9C231B', wash: '#FBE3E0', tint: '#F6B7B1' },
} as const satisfies Record<string, Hue>;
/** People are never a movement's colour: four depths of the ink. `on` is the text on each. */
export const people = {
  you: { base: c.ink, on: c.white }, kit: { base: '#4C4A73', on: c.white }, robin: { base: '#6E6A9A', on: c.white }, sol: { base: '#A09CC6', on: c.ink },
} as const;
export type HueName = keyof typeof hue;

const HUE_OF: Record<ExerciseId, HueName> = {
  'goblet-squat': 'tangerine', 'split-squat': 'red', 'floor-press': 'cobalt', 'push-up': 'cobalt', 'wall-push-up': 'cobalt', 'overhead-press': 'sky',
  'one-arm-row': 'pink', 'bicep-curl': 'violet', 'romanian-deadlift': 'green', 'glute-bridge': 'green', 'calf-raise': 'sun', 'dead-bug': 'violet', plank: 'violet',
};
export const hueOf = (id: ExerciseId): Hue => hue[HUE_OF[id]];

type Role = { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing: number; cap: number };
/** `cap` limits how far a role grows with the person's text size, so the biggest type stays on the screen. */
export const type = {
  giant: { fontFamily: 'Lexend800', fontSize: 64, lineHeight: 68, letterSpacing: -3, cap: 1.25 },
  number: { fontFamily: 'Lexend800', fontSize: 44, lineHeight: 50, letterSpacing: -2, cap: 1.35 },
  title: { fontFamily: 'Lexend800', fontSize: 32, lineHeight: 36, letterSpacing: -1.4, cap: 1.5 },
  heading: { fontFamily: 'Lexend800', fontSize: 22, lineHeight: 27, letterSpacing: -0.7, cap: 1.6 },
  lead: { fontFamily: 'Lexend600', fontSize: 18, lineHeight: 24, letterSpacing: -0.3, cap: 2 },
  button: { fontFamily: 'Lexend800', fontSize: 18, lineHeight: 24, letterSpacing: -0.3, cap: 1.8 },
  body: { fontFamily: 'Lexend400', fontSize: 16, lineHeight: 23, letterSpacing: -0.1, cap: 3 },
  strong: { fontFamily: 'Lexend600', fontSize: 16, lineHeight: 22, letterSpacing: -0.2, cap: 3 },
  small: { fontFamily: 'Lexend400', fontSize: 14, lineHeight: 19, letterSpacing: 0, cap: 3 },
  smallStrong: { fontFamily: 'Lexend600', fontSize: 14, lineHeight: 19, letterSpacing: 0, cap: 3 },
  /** Tab labels and chart axes only. */
  tiny: { fontFamily: 'Lexend600', fontSize: 12, lineHeight: 15, letterSpacing: 0, cap: 1.35 },
} as const satisfies Record<string, Role>;
export type TypeRole = keyof typeof type;

export const radius = { pill: 999, blob: 40, card: 32, chip: 24 } as const;

/** Momentum: everything overshoots a little and settles. Pick by weight, not by screen. */
export const spring = {
  /** Small things: balls, digits, chips. */
  bounce: { stiffness: 420, damping: 17, mass: 1 },
  /** Bands, bars and the figure's field. */
  swing: { stiffness: 210, damping: 18, mass: 1 },
  /** Press squash and nav blob. */
  snap: { stiffness: 620, damping: 26, mass: 1 },
  /** Large shapes that must not wobble for long. */
  heavy: { stiffness: 150, damping: 21, mass: 1 },
} as const;
export const time = { flood: 520, ribbon: 900, stagger: 55, calm: 140 } as const;

export const shadow = {
  float: '0 10px 30px rgba(21, 19, 60, 0.16), 0 2px 6px rgba(21, 19, 60, 0.08)',
  lift: '0 6px 18px rgba(21, 19, 60, 0.14)',
} as const;
export const layer = { nav: 20, notice: 25, sheet: 40, chrome: 60 } as const;
export const fade = { ghost: 0.35, faint: 0.16, off: 0.45, full: 1 } as const;
/** Shares of the parent, for shapes that size to whatever holds them. */
export const share = { half: '50%', words: '56%', full: '100%' } as const;
