// A few good questions: colour, light, type and spacing for this design only.
// `DEFAULT_FACE` is the one lettering setting. On the web `?type=house` or `?type=serif` overrides it without a rebuild.

export type Face = 'serif' | 'house';
export const DEFAULT_FACE: Face = 'serif';
/** The name "form" and the question marks keep the same face whatever the page is set in. */
export const nameFace = 'Bricolage700';
export const markFace = 'AtkinsonNext700';

export const faces: Record<Face, { display: string; answer: string; text: string; clearText: string; strong: string; displayTracking: number; displayScale: number }> = {
  serif: { display: 'SourceSerifDisplay', answer: 'SourceSerifText', text: 'SourceSerifBody', clearText: 'AtkinsonNext400', strong: 'AtkinsonNext600', displayTracking: -0.012, displayScale: 1 },
  house: { display: 'Bricolage700', answer: 'AtkinsonNext600', text: 'AtkinsonNext400', clearText: 'AtkinsonNext400', strong: 'AtkinsonNext600', displayTracking: -0.015, displayScale: 0.9 },
};

export const color = {
  paper: '#fcfbf7',
  ink: '#193d38',
  inkClear: '#0a211e',
  soft: '#47615c',
  softClear: '#23403b',
  green: '#0b6957',
  greenClear: '#07493d',
  greenPressed: '#08503f',
  pale: '#ddf3f5',
  sun: '#fff3d6',
  onDeep: '#fcfbf7',
  onDeepSoft: '#cfe0da',
  onDeepAccent: '#f4e3b4',
  care: '#7a4a12',
  undo: '#dcebe3',
  scrim: '#0a211e',
} as const;

/** One tone fills the whole screen. `glow` is the light that moves slowly across it. */
export type Tone = Readonly<{ base: string; glow: string; strength: number; deep: boolean; x: number; y: number }>;

export const tones = {
  dusk: { base: '#12332e', glow: '#5f8f78', strength: 0.62, deep: true, x: 0.92, y: 0.06 },
  read: { base: '#f3f3ec', glow: '#ffffff', strength: 0.9, deep: false, x: 0.2, y: 0.1 },
  want: { base: '#f7f0df', glow: '#fffdf6', strength: 0.95, deep: false, x: 0.85, y: 0.12 },
  life: { base: '#1b3f36', glow: '#b79f62', strength: 0.32, deep: true, x: 0.1, y: 0.95 },
  experience: { base: '#e6efe9', glow: '#fcfbf7', strength: 0.95, deep: false, x: 0.1, y: 0.2 },
  days: { base: '#ddeef0', glow: '#fbfdfb', strength: 0.95, deep: false, x: 0.5, y: 0.35 },
  minutes: { base: '#e2ece6', glow: '#fff8e6', strength: 0.95, deep: false, x: 0.9, y: 0.3 },
  study: { base: '#12363f', glow: '#4f8f97', strength: 0.55, deep: true, x: 0.9, y: 0.95 },
  place: { base: '#eef0e4', glow: '#fffdf6', strength: 0.95, deep: false, x: 0.15, y: 0.75 },
  careful: { base: '#e8eeee', glow: '#fdfcf8', strength: 0.95, deep: false, x: 0.8, y: 0.15 },
  check: { base: '#f5ecdc', glow: '#fffdf8', strength: 0.95, deep: false, x: 0.2, y: 0.15 },
  age: { base: '#e0ecef', glow: '#fffaf0', strength: 0.95, deep: false, x: 0.15, y: 0.9 },
  honest: { base: '#163a34', glow: '#7fa28e', strength: 0.45, deep: true, x: 0.5, y: 0.5 },
  plan: { base: '#f8f3e6', glow: '#ffffff', strength: 0.95, deep: false, x: 0.75, y: 0.08 },
  save: { base: '#e3eff0', glow: '#fdfcf8', strength: 0.95, deep: false, x: 0.2, y: 0.2 },
  first: { base: '#0f4a40', glow: '#8fb48f', strength: 0.3, deep: true, x: 0.95, y: 0.1 },
  workout: { base: '#f3f3ec', glow: '#ffffff', strength: 0.95, deep: false, x: 0.5, y: 0.1 },
  rest: { base: '#173f4a', glow: '#8fb9bd', strength: 0.36, deep: true, x: 0.5, y: 0.6 },
  done: { base: '#174137', glow: '#d0b26c', strength: 0.36, deep: true, x: 0.5, y: 1 },
} as const satisfies Record<string, Tone>;
export type ToneId = keyof typeof tones;

/** Base sizes before the reading size is applied. `cap` limits how far large text settings push display type. */
export const type = {
  hero: { size: 44, line: 1.06, cap: 1.3 },
  question: { size: 38, line: 1.1, cap: 1.3 },
  statement: { size: 32, line: 1.16, cap: 1.3 },
  passage: { size: 24, line: 1.36, cap: 1.8 },
  numeral: { size: 128, line: 0.98, cap: 1.15 },
  numeralSmall: { size: 58, line: 1.02, cap: 1.2 },
  answer: { size: 22, line: 1.25, cap: 1.8 },
  heading: { size: 22, line: 1.22, cap: 1.8 },
  body: { size: 18, line: 1.4, cap: 2 },
  strong: { size: 17, line: 1.36, cap: 2 },
  small: { size: 16, line: 1.4, cap: 2 },
} as const;
export type TypeRole = keyof typeof type;

/** "Easier to see": larger words, darker ink, a flatter light. */
export const CLEAR_SCALE = 1.2;

export const g = {
  s0: 0, s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s14: 14, s16: 16, s20: 20, s24: 24, s28: 28, s32: 32, s40: 40, s48: 48, s56: 56, s64: 64,
  gutter: 24,
  gutterNarrow: 20,
  narrowBelow: 360,
  shortBelow: 720,
  shortScale: 0.82,
  maxWidth: 560,
  target: 48,
  button: 56,
  radius: 28,
  sheetRadius: 28,
  washRadius: 22,
  mark: 26,
  markSmall: 24,
  helpMark: 24,
  /** Marks and icons stop growing here, so words keep the room. */
  markGrow: 1.5,
  /** From this reading size the buttons scroll with the words and never cover them. */
  footScrollsFrom: 1.4,
  /** The larger reading size, shown at its own size before it is chosen. */
  specimen: 27,
  /** Extra air above a question on tall phones, as a share of the height beyond a small phone. */
  airShare: 0.34,
  airFrom: 660,
  stroke: 1.5,
  underline: 1.5,
  dim: 0.62,
  off: 0.4,
  scrim: 0.44,
  softEdge: 'linear-gradient(to bottom, transparent 0, black 10px, black calc(100% - 22px), transparent 100%)',
  hidden: 0,
  shown: 1,
  full: '100%',
  half: '46%',
  sheetMax: '88%',
} as const;

export const motion = {
  /** The new tone crossing the screen, top to bottom going forward and bottom to top going back. */
  wash: 1000,
  washBack: 800,
  /** Between light and deep the crossing is quicker, so words never wait for their background. */
  flip: 700,
  flipFrom: 0.45,
  grow: 200,
  veil: 0.72,
  veilIn: 200,
  washFrom: 0.22,
  washFromBack: 0.36,
  /** How much of the wash is a soft edge, as a share of the screen height. */
  feather: 0.55,
  /** The glow finding its new place. */
  drift: 2600,
  word: 520,
  wordStep: 42,
  wordStepMax: 640,
  rise: 7,
  answerDelay: 160,
  answerStep: 55,
  sweep: 620,
  fill: 220,
  numeral: 460,
  countWait: 250,
  lit: 420,
  litStep: 110,
  reduced: 140,
  press: 90,
  sheet: 360,
  breath: 5200,
} as const;
