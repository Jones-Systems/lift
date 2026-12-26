// ON6 "A little book of why": the picture-book palette, type and geometry. Self-contained on purpose, so this
// variation can look like itself without touching the shared Open Mat tokens.

/** Cut-paper colours. Text colours are `ink`, `inkSoft`, `onAction`; the rest are paper. */
export const paint = {
  ink: '#2a1f3d',
  inkSoft: '#54486a',
  white: '#ffffff',
  cream: '#fff8ea',
  tomato: '#c9371b',
  tomatoDeep: '#8f2410',
  tomatoPale: '#ffd9cc',
  coral: '#ff8f6b',
  marigold: '#ffc233',
  marigoldDeep: '#e29a10',
  teal: '#1f7f7c',
  tealDeep: '#135a58',
  leaf: '#6fa544',
  leafDeep: '#48772a',
  sky: '#a9ddec',
  blue: '#3f6fc4',
  blueDeep: '#27488a',
  night: '#2b2a5e',
  lilac: '#cdb8f0',
  plum: '#6b4295',
  pink: '#f9a9c0',
  pinkDeep: '#d85f86',
  wood: '#c98d57',
  woodDeep: '#965f33',
  stone: '#d9d2c7',
  shadow: '#2a1f3d26',
  shadowSoft: '#2a1f3d14',
  /** Ink at four strengths, for slots, thread holes and the scrim. */
  inkFaint: '#2a1f3d2e',
  inkSlot: '#2a1f3d40',
  scrim: '#2a1f3d99',
  glass: '#ffffffd9',
  clear: 'transparent',
} as const;

/** One page mood: the flat sky the picture and caption sit on, and the lighter paper the question sits on. */
export type Mood = Readonly<{ sky: string; sheet: string; hill: string }>;
export const mood = {
  marigold: { sky: '#ffcb52', sheet: '#fff1c9', hill: '#f7b12e' },
  coral: { sky: '#ffb196', sheet: '#ffe8dd', hill: '#f7906e' },
  leaf: { sky: '#bfe08f', sheet: '#eef7da', hill: '#9acb62' },
  sky: { sky: '#a6dcec', sheet: '#e1f4f9', hill: '#7cc4da' },
  lilac: { sky: '#d2bff4', sheet: '#f1eafd', hill: '#b49be4' },
  pink: { sky: '#fbb0c5', sheet: '#fee7ee', hill: '#f088a6' },
  mint: { sky: '#a4dfc9', sheet: '#def4ea', hill: '#76c5a8' },
  dusk: { sky: '#9cc0f5', sheet: '#e5eefd', hill: '#7099dc' },
} as const satisfies Record<string, Mood>;
export type MoodName = keyof typeof mood;

export const sp = { s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s14: 14, s16: 16, s20: 20, s24: 24, s28: 28, s32: 32, s40: 40, s48: 48 } as const;

export const face = {
  /** Caprasimo (OFL, assets/caprasimo-OFL.txt): the storybook voice. Falls back to Bricolage while it loads. */
  story: 'WhyCaprasimo',
  storyFallback: 'Bricolage700',
  body: 'AtkinsonNext400',
  semi: 'AtkinsonNext600',
  bold: 'AtkinsonNext700',
} as const;

export const type = {
  hero: { fontSize: 38, lineHeight: 42 },
  display: { fontSize: 28, lineHeight: 33 },
  caption: { fontSize: 21, lineHeight: 26 },
  title: { fontSize: 19, lineHeight: 25 },
  body: { fontSize: 17, lineHeight: 25 },
  strong: { fontSize: 17, lineHeight: 23 },
  small: { fontSize: 15, lineHeight: 21 },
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
  canvas: { width: 390, height: 210 },
  stage: { fraction: 0.4, min: 262, max: 372, heroFraction: 0.5, heroMax: 460 },
  edge: 30,
  button: { height: 58, radius: 29, lift: 5 },
  card: { minHeight: 64, sticker: 52, ear: 38 },
  gridCard: { minHeight: 92 },
  why: 36,
  tab: { width: 76, height: 46, travel: 84 },
  stitch: { width: 18, height: 4 },
  hair: 1.5,
  stroke: 2,
  strokeOn: 3,
  /** Below this window height the footer scrolls with the page once text is large. */
  shortWindow: 700,
  smallWidth: 350,
  artMin: 128,
  dim: 0.7,
  sheetMax: '88%',
  bleed: -1,
} as const;

/** Hand-cut corners: no two are the same, so nothing reads as a machine-cut box. */
export const cut = {
  a: { borderTopLeftRadius: 26, borderTopRightRadius: 20, borderBottomRightRadius: 28, borderBottomLeftRadius: 18 },
  b: { borderTopLeftRadius: 18, borderTopRightRadius: 28, borderBottomRightRadius: 20, borderBottomLeftRadius: 26 },
  c: { borderTopLeftRadius: 28, borderTopRightRadius: 24, borderBottomRightRadius: 18, borderBottomLeftRadius: 24 },
} as const;
export const cuts = [cut.a, cut.b, cut.c] as const;

/** Paper mechanics. Springs overshoot a little, the way a pop-up settles; nothing fades in. */
export const move = {
  pop: { stiffness: 190, damping: 15, mass: 1 },
  popStep: 70,
  slide: { stiffness: 320, damping: 32, mass: 1 },
  slideFrom: 26,
  tab: { stiffness: 260, damping: 26, mass: 1 },
  flap: { stiffness: 230, damping: 26, mass: 1 },
  ear: { stiffness: 420, damping: 22, mass: 1 },
  /** The scene shows its mechanism once, then rests. */
  demoDelay: 620,
  demo: 1700,
  sky: 420,
  press: 70,
  quick: 160,
  perspective: 700,
} as const;
