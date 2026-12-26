// ON6 "A little book of why": palette, lettering and geometry. The colours stay in the family shared by Open Mat,
// Harbor, Dawn and Grove (deep green ink and actions on warm paper, with sunrise golds, terracotta, meadow greens,
// soft aqua and denim). The lettering is Open Mat's, set only here so a review page can swap the faces.

/** Cut-paper colours. Text colours are `ink`, `inkSoft`, `rustDeep` and `white`; the rest are paper. */
export const paint = {
  ink: '#193d38',
  inkSoft: '#48645e',
  inkEasy: '#0a2622',
  inkSoftEasy: '#274a44',
  white: '#ffffff',
  cream: '#fffaee',
  /** Actions and answers. */
  action: '#0b6957',
  actionDeep: '#063f34',
  soft: '#e6f1ec',
  /** Play: the pull-tab and other parts of the picture people can touch. */
  rust: '#a2573d',
  rustDeep: '#753b27',
  rustPale: '#fadcca',
  clay: '#c98265',
  apricot: '#ebba95',
  marigold: '#f2ce7a',
  marigoldDeep: '#dca75e',
  teal: '#5a9187',
  tealDeep: '#386b5b',
  leaf: '#8aaf7d',
  leafDeep: '#56895f',
  mist: '#cbe5d9',
  pine: '#2b5948',
  sky: '#aad9d2',
  blue: '#62899e',
  blueDeep: '#3a5d74',
  night: '#284656',
  wood: '#c49d72',
  woodDeep: '#906b48',
  stone: '#dcd5c4',
  disabled: '#e3e9e2',
  disabledSide: '#c9d3ca',
  shadow: '#193d3826',
  shadowSoft: '#193d3814',
  /** Ink at four strengths, for slots, thread holes and the scrim. */
  inkFaint: '#193d382e',
  inkSlot: '#193d3840',
  scrim: '#193d3899',
  glass: '#ffffffd9',
  clear: 'transparent',
  /** The three kinds of explanation. */
  works: '#ddf3f5',
  plans: '#fce9c1',
  guidance: '#ddeacb',
} as const;

/** One page mood: the flat sky the picture and caption sit on, and the lighter paper the question sits on. */
export type Mood = Readonly<{ sky: string; sheet: string; hill: string }>;
export const mood = {
  sunrise: { sky: '#f3dfb4', sheet: '#fcf7ea', hill: '#e3c078' },
  clay: { sky: '#ecd3c2', sheet: '#faf3ed', hill: '#d3a68b' },
  meadow: { sky: '#d5dfc3', sheet: '#f5f8ee', hill: '#a9c08d' },
  aqua: { sky: '#c4dfdc', sheet: '#f0f7f5', hill: '#93bdb8' },
  mist: { sky: '#dbe6df', sheet: '#f5f8f6', hill: '#afc6bb' },
  apricot: { sky: '#f0d9bf', sheet: '#fbf5ec', hill: '#d9ad83' },
  mint: { sky: '#cbdfd2', sheet: '#f1f7f3', hill: '#9cbfac' },
  dusk: { sky: '#bcd0d7', sheet: '#eff5f6', hill: '#8caab5' },
} as const satisfies Record<string, Mood>;
export type MoodName = keyof typeof mood;

export const sp = { s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s14: 14, s16: 16, s20: 20, s24: 24, s28: 28, s32: 32, s40: 40, s48: 48 } as const;

/** The four faces everything uses. Swap these and the whole book follows. */
export const face = { story: 'Bricolage700', body: 'AtkinsonNext400', semi: 'AtkinsonNext600', bold: 'AtkinsonNext700' } as const;

/** Shared text styles. Screens name a role and never set a font, size or line height themselves. */
export const type = {
  hero: { fontFamily: face.story, fontSize: 40, lineHeight: 43, letterSpacing: -0.6 },
  display: { fontFamily: face.story, fontSize: 28, lineHeight: 33, letterSpacing: -0.4 },
  caption: { fontFamily: face.story, fontSize: 21, lineHeight: 26, letterSpacing: -0.2 },
  /** The name, written the casual way: "form". */
  wordmark: { fontFamily: face.story, fontSize: 24, lineHeight: 29, letterSpacing: -0.2 },
  title: { fontFamily: face.bold, fontSize: 18, lineHeight: 24, letterSpacing: 0 },
  body: { fontFamily: face.body, fontSize: 17, lineHeight: 24, letterSpacing: 0 },
  strong: { fontFamily: face.semi, fontSize: 17, lineHeight: 23, letterSpacing: 0 },
  small: { fontFamily: face.body, fontSize: 15, lineHeight: 21, letterSpacing: 0 },
  label: { fontFamily: face.semi, fontSize: 15, lineHeight: 21, letterSpacing: 0 },
} as const;

/** Text growth: `easy` is the "easier to see" look; display roles stop growing at `displayMax`. */
export const textScale = { easy: 1.16, displayMax: 1.4, largeAt: 1.3 } as const;

export const geo = {
  maxWidth: 560,
  gutter: 20,
  gutterSmall: 16,
  tap: 48,
  header: 56,
  /** The design canvas scenes are drawn on; the stage scales it to fit. */
  canvas: { width: 390, height: 210, safe: 318, maxScale: 1.7 },
  /** A picture takes at least `fraction` of the screen, and grows into height the page doesn't need, up to `grow`. */
  stage: { fraction: 0.4, max: 380, heroFraction: 0.56, heroShort: 0.5, heroMax: 520, grow: 500 },
  edge: 30,
  button: { height: 56, radius: 28, lift: 2 },
  card: { minHeight: 64, sticker: 52, ear: 34, earSmall: 26 },
  gridCard: { minHeight: 92 },
  why: 36,
  tab: { width: 78, height: 48, travel: 84, smallWidth: 62, smallTravel: 58 },
  stitch: { width: 18, height: 4 },
  hair: 1.5,
  stroke: 2,
  strokeOn: 2.5,
  /** Below this window height the footer scrolls with the page once text is large. */
  shortWindow: 700,
  /** Below this the footer puts Skip beside Carry on. */
  shortFooter: 640,
  smallWidth: 350,
  artMin: 96,
  dim: 0.7,
  sheetMax: '88%',
  bleed: -1,
} as const;

/** Quietly hand-cut corners: close to even, never machine-exact. */
export const cut = {
  a: { borderTopLeftRadius: 20, borderTopRightRadius: 18, borderBottomRightRadius: 20, borderBottomLeftRadius: 18 },
  b: { borderTopLeftRadius: 18, borderTopRightRadius: 20, borderBottomRightRadius: 18, borderBottomLeftRadius: 20 },
  c: { borderTopLeftRadius: 20, borderTopRightRadius: 20, borderBottomRightRadius: 18, borderBottomLeftRadius: 18 },
} as const;
export const cuts = [cut.a, cut.b, cut.c] as const;

/** Paper mechanics. A hinge closes with weight and one quiet settle; nothing fades in and nothing bounces. */
export const move = {
  pop: { stiffness: 150, damping: 20, mass: 1 },
  popStep: 70,
  slide: { stiffness: 320, damping: 32, mass: 1 },
  slideFrom: 26,
  tab: { stiffness: 260, damping: 26, mass: 1 },
  flap: { stiffness: 230, damping: 26, mass: 1 },
  ear: { stiffness: 420, damping: 32, mass: 1 },
  /** The scene shows its mechanism once, then rests. */
  demoDelay: 620,
  demo: 1700,
  sky: 420,
  press: 70,
  quick: 160,
  perspective: 700,
} as const;
