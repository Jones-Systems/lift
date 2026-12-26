// Ready in a minute: palette, type and geometry. Colours stay in the family of Open Mat, Harbor, Dawn and Grove:
// deep green ink, green actions, warm cream paper, and gold-to-apricot morning light over sage hills. The lettering is
// Open Mat's. Every headline and text style is set here once, so another typeface can take over in one place.
export const color = {
  /** Text. */
  ink: '#193D38',
  inkSoft: '#49665E',
  /** The main button and anything chosen. */
  action: '#0B6957',
  actionPressed: '#084F42',
  onInk: '#FFFEFA',
  /** The counter the kettle stands on, and everything laid on it. */
  cream: '#FFFCF4',
  creamDeep: '#F4ECDC',
  creamEdge: '#D9CAAE',
  white: '#FFFFFF',
  clear: 'transparent',
  /** Sky, from first light to full morning. Top colour first; one row per flow stage. */
  sky: [
    ['#FBF5E8', '#F6E8CD', '#EFD6B6'],
    ['#FAF2DF', '#F4E1BE', '#ECCCA6'],
    ['#F9EED4', '#F1D9AF', '#E8C299'],
    ['#FAF0D9', '#F2DCB4', '#EAC79F'],
  ],
  sun: '#FBF1DC',
  sunCore: '#FFF9EC',
  steam: '#FFFEFA',
  hillFar: '#BACDC0',
  hillNear: '#6F9A8C',
  /** Kettle enamel. */
  tomato: '#B8653F',
  tomatoDeep: '#8E482B',
  tomatoLight: '#D3926F',
  /** Mug enamel. */
  blue: '#3F6771',
  blueDeep: '#2A4A55',
  blueSoft: '#E2ECEB',
  tea: '#8C5230',
  wood: '#775744',
  skin: '#C68A6C',
  skinDeep: '#A26C50',
  leaf: '#0B6957',
  leafSoft: '#E6EEE6',
  amberSoft: '#F8EBD0',
  amberInk: '#6B450E',
  /** Pale wash behind a guessed word on the sky. */
  /** Indoors: a plain painted wall and pale boards. */
  wall: '#EFE6D4', floor: '#DCC9AA',
  wash: 'rgba(255, 252, 244, 0.5)', mist: 'rgba(255, 252, 244, 0.76)',
  shade: 'rgba(25, 61, 56, 0.46)',
} as const;

/** Easier-to-see look: plain light ground, near-black green ink, solid outlines, nothing behind words. */
export const clearColor = {
  ink: '#0C2622',
  inkSoft: '#2C4F49',
  cream: '#FFFFFF',
  creamDeep: '#F8EEDA',
  creamEdge: '#49665E',
  sky: '#FBF3E2',
  sun: '#F6E3BC',
  hill: '#E0EAE1',
} as const;

export const font = {
  display: 'Bricolage700',
  strong: 'AtkinsonNext700',
  text: 'AtkinsonNext400',
  textStrong: 'AtkinsonNext600',
  textBold: 'AtkinsonNext700',
} as const;

/** Role → size and line height at the standard look; the easier look and large text scale these. */
export const type = {
  wordmark: { fontFamily: font.display, fontSize: 26, lineHeight: 30, letterSpacing: -0.4 },
  hero: { fontFamily: font.display, fontSize: 38, lineHeight: 41, letterSpacing: -0.6 },
  title: { fontFamily: font.display, fontSize: 30, lineHeight: 33, letterSpacing: -0.4 },
  sentence: { fontFamily: font.display, fontSize: 24, lineHeight: 42, letterSpacing: -0.2 },
  sentenceSmall: { fontFamily: font.display, fontSize: 18.5, lineHeight: 34, letterSpacing: 0 },
  question: { fontFamily: font.display, fontSize: 22, lineHeight: 26, letterSpacing: -0.2 },
  option: { fontFamily: font.strong, fontSize: 18, lineHeight: 24, letterSpacing: 0 },
  button: { fontFamily: font.strong, fontSize: 20, lineHeight: 25, letterSpacing: 0 },
  body: { fontFamily: font.text, fontSize: 17, lineHeight: 24, letterSpacing: 0 },
  bodyStrong: { fontFamily: font.textBold, fontSize: 17, lineHeight: 24, letterSpacing: 0 },
  small: { fontFamily: font.text, fontSize: 15, lineHeight: 21, letterSpacing: 0 },
  smallStrong: { fontFamily: font.textBold, fontSize: 15, lineHeight: 21, letterSpacing: 0 },
} as const;
export type TypeRole = keyof typeof type;

export const space = { s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s14: 14, s16: 16, s20: 20, s24: 24, s28: 28, s32: 32, s40: 40, s48: 48 } as const;
export const radius = { dot: 12, tile: 16, sheet: 26, pill: 999 } as const;
export const stroke = { thin: 1.5, bold: 2.5 } as const;
/** Smallest thing anyone has to hit, and the comfortable size most targets use. */
export const target = { min: 48, comfy: 56 } as const;
export const layout = {
  gutter: 20, maxWidth: 480, topBar: 52, shortWindow: 700, lowWindow: 430, pane: 0.4, floorHigh: 64, narrow: 350, stackBelow: 290,
  /** Curve of the counter's front edge. */
  counterCurve: 22,
  /** How far the kettle's base sits below the top of that curve. */
  kettleSink: 5,
  word: 44, wordSmall: 38, wordGap: 7, wordPad: 9,
  option: 56, optionTall: 62, tile: 98, tileTall: 168, goalArt: 58, placeArt: 84, disc: 72, mug: 58, flame: 40,
  helpDot: 26, bubble: 11, bubbleOn: 17,
  button: 62, face: 40,
  stop: 104, stopArt: 88, hill: 34, openArt: 216, sheetArt: 52,
  kettleBase: 300, tagWidth: 132,
  padMin: 214, tileShort: 104, goalShort: 58, placeShort: 52, heroCrop: 1.7,
  sheetMax: '86%',
} as const;

/** One way of moving: things rise like bubbles and settle. */
export const motion = {
  bubble: { stiffness: 260, damping: 19, mass: 0.9 },
  settle: { stiffness: 170, damping: 20, mass: 1 },
  quickMs: 160,
  warmMs: 900,
  calmMs: 140,
} as const;
