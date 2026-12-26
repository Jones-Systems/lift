// Precision Grid: every colour, size, spacing and movement value this design uses. Screens take values from here only.
// The idea: the grid is alive. It is a field of dots, never of lines or boxes. Dots stand for real things (a set, a
// second, some weight), they swell and ripple, and one red dot is always where you are.
const ink = '#151515';
const white = '#FFFFFF';
const red = '#D92A1E';

export const C = {
  ink, white, red, clear: '#00000000', page: white,
  redDeep: '#A8261C', redPale: '#FFE7E3', redSoft: '#FF9C90',
  /** Quiet text, 6.6:1 on white; a dot at rest; a dot that is planned; the softest ground. */
  quiet: '#5A5A56', rest: '#E2E2DD', planned: '#B9B9B2', mist: '#F5F5F2', haze: '#ECECE7',
  onRedQuiet: '#FFF0EE', onInkQuiet: '#C9C9C4', scrim: '#15151552', focus: '#1256B0',
} as const;

const semi = 'AtkinsonNext600';
const bold = 'AtkinsonNext700';
const regular = 'AtkinsonNext400';
/** `cap` is the largest this style may grow with a bigger text setting; reading text has no cap. */
export type TypeSpec = { family: string; size: number; line: number; tracking: number; cap?: number };
export const TYPE = {
  /** The one large number on a screen. */
  numeral: { family: semi, size: 96, line: 92, tracking: -4.5, cap: 1.15 },
  figure: { family: semi, size: 52, line: 54, tracking: -2, cap: 1.25 },
  title: { family: semi, size: 34, line: 37, tracking: -1.1, cap: 1.4 },
  heading: { family: semi, size: 23, line: 28, tracking: -0.45, cap: 1.6 },
  lead: { family: semi, size: 19, line: 25, tracking: -0.2, cap: 1.8 },
  strong: { family: semi, size: 17, line: 23, tracking: 0 },
  body: { family: regular, size: 17, line: 24, tracking: 0 },
  small: { family: regular, size: 15, line: 20, tracking: 0 },
  smallStrong: { family: bold, size: 15, line: 20, tracking: 0 },
  tab: { family: semi, size: 12, line: 15, tracking: 0.1, cap: 1.25 },
} as const satisfies Record<string, TypeSpec>;
export type TypeName = keyof typeof TYPE;

/** One module is 8; the page is four columns wide. Uneven pacing comes from skipping whole modules, not from new numbers. */
export const G = { m1: 4, m2: 8, m3: 12, m4: 16, m5: 20, m6: 24, m8: 32, m10: 40, m12: 48, m16: 64, gutter: 24, columns: 4 } as const;
export const R = { soft: 20, sheet: 32, full: 999 } as const;
export const SIZE = {
  target: 48, button: 60, buttonSmall: 50, icon: 24, iconSmall: 20, tabBar: 66, tabDot: 8, note: 52, offOpacity: 0.35,
  /** The set dot in the score, and the distance between dots. */
  dot: 14, dotGap: 8, dotSmall: 8, dotSmallGap: 5,
} as const;

/**
 * How things move here: precisely, and in waves. Dots swell from nothing past their size and settle, each a beat after
 * the one nearer the start of the wave. The red dot glides, never jumps. Pages do not slide or fade; their dots arrive.
 */
export const M = {
  press: 90, swell: 420, waveStep: 26, glide: 520, draw: 900, count: 800, breath: 5200, calm: 160, sheet: 380,
  swellCurve: [0.34, 1.7, 0.5, 1], glideCurve: [0.65, 0, 0.15, 1], out: [0.16, 0.9, 0.3, 1],
  glideSpring: { stiffness: 170, damping: 21, mass: 1 },
  pressSpring: { stiffness: 380, damping: 20, mass: 1 },
} as const;
