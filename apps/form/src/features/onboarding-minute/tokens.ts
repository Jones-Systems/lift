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
  creamDeep: '#F7EED9',
  creamEdge: '#E3D3B0',
  white: '#FFFFFF',
  clear: 'transparent',
  /** Sky, from first light to full morning. Top colour first; one row per flow stage. */
  sky: [
    ['#FFF3D6', '#FFE7B3', '#FFD39A'],
    ['#FFEFC4', '#FFDD8C', '#FCC27A'],
    ['#FFE9AE', '#FFD26B', '#F9B268'],
    ['#FFF0BE', '#FFD977', '#FBBE6B'],
  ],
  sun: '#FFF8E0',
  sunCore: '#FFFDF3',
  steam: '#FFFEFA',
  hillFar: '#A9CDB8',
  hillNear: '#559789',
  /** Kettle enamel. */
  tomato: '#E07A45',
  tomatoDeep: '#B4552B',
  tomatoLight: '#F3A06C',
  /** Mug enamel. */
  blue: '#33707C',
  blueDeep: '#235260',
  blueSoft: '#DDF3F5',
  tea: '#A5562A',
  wood: '#8A5A3A',
  skin: '#CF8A68',
  skinDeep: '#AE6B4B',
  leaf: '#0B6957',
  leafSoft: '#E1F0E6',
  amberSoft: '#FFF1CF',
  amberInk: '#6B450E',
  /** Pale wash behind a guessed word on the sky. */
  fizz: 'rgba(221,243,245,0.86)', fizzEdge: 'rgba(35,82,96,0.42)',
  wash: 'rgba(255, 252, 244, 0.5)',
  shade: 'rgba(25, 61, 56, 0.46)',
} as const;

/** Easier-to-see look: plain light ground, near-black green ink, solid outlines, nothing behind words. */
export const clearColor = {
  ink: '#0C2622',
  inkSoft: '#2C4F49',
  cream: '#FFFFFF',
  creamDeep: '#FFF3D6',
  creamEdge: '#49665E',
  sky: '#FFF3D6',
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
export const radius = { dot: 12, tile: 22, sheet: 32, pill: 999 } as const;
export const stroke = { thin: 1.5, bold: 2.5 } as const;
/** Smallest thing anyone has to hit, and the comfortable size most targets use. */
export const target = { min: 48, comfy: 56 } as const;
export const layout = {
  gutter: 20, maxWidth: 480, topBar: 52, shortWindow: 700, narrow: 350, stackBelow: 290,
  /** Curve of the counter's front edge. */
  counterCurve: 22,
  /** How far the kettle's base sits below the top of that curve. */
  kettleSink: 5,
  word: 44, wordSmall: 38, wordGap: 7, wordPad: 13,
  option: 56, optionTall: 62, tile: 98, tileTall: 168, goalArt: 58, placeArt: 84, disc: 72, mug: 58, flame: 40,
  /** The little bubbles an answer lets go of: size, where along the button it starts, and how late it sets off. */
  fizz: [[24, 0.5, 0], [13, 0.34, 0.1], [17, 0.64, 0.17], [9, 0.45, 0.24], [12, 0.58, 0.32]] as const, fizzGlint: 0.28,
  helpDot: 26, bubble: 11, bubbleOn: 17,
  button: 62, face: 40,
  rowArt: 68, openArt: 216, sheetArt: 52,
  kettleBase: 300, tagWidth: 132,
  padMin: 214, tileShort: 104, goalShort: 58, placeShort: 52, heroCrop: 1.7,
  sheetMax: '86%',
} as const;

/** One way of moving: things rise like bubbles and settle. */
export const motion = {
  bubble: { stiffness: 260, damping: 19, mass: 0.9 },
  settle: { stiffness: 170, damping: 20, mass: 1 },
  flightMs: 560,
  quickMs: 160,
  warmMs: 900,
  calmMs: 140,
} as const;
