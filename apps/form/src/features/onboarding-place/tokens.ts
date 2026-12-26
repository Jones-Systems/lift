// Onboarding, "A place that changes around you": sizes, type and timing. Colours live in paletteTokens.ts.
export const font = { display: 'Bricolage700', body: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700' } as const;

export const type = {
  hero: { fontFamily: font.display, fontSize: 42, lineHeight: 45, letterSpacing: -0.9 },
  title: { fontFamily: font.display, fontSize: 30, lineHeight: 34, letterSpacing: -0.5 },
  heading: { fontFamily: font.display, fontSize: 21, lineHeight: 26, letterSpacing: -0.2 },
  number: { fontFamily: font.display, fontSize: 46, lineHeight: 50, letterSpacing: -1 },
  lead: { fontFamily: font.body, fontSize: 17, lineHeight: 24, letterSpacing: 0 },
  strong: { fontFamily: font.strong, fontSize: 17, lineHeight: 22, letterSpacing: 0 },
  button: { fontFamily: font.bold, fontSize: 18, lineHeight: 24, letterSpacing: 0 },
  small: { fontFamily: font.body, fontSize: 15, lineHeight: 20, letterSpacing: 0 },
  smallStrong: { fontFamily: font.strong, fontSize: 15, lineHeight: 20, letterSpacing: 0 },
} as const;
export type TypeRole = keyof typeof type;

export const layout = {
  world: 390,
  maxUnit: 1.35,
  gutter: 22,
  maxText: 520,
} as const;

export const motion = {
  /** Camera travel between moments, and how long the light takes to change. */
  travel: 1000,
  daylight: 900,
  calm: 180,
  firstLayout: 400,
  press: 70,
  pressTo: 0.965,
  settle: { stiffness: 420, damping: 14, mass: 0.7 },
  rise: { stiffness: 210, damping: 25, mass: 1 },
  sink: 240,
  arrive: 420,
  stroll: 3400,
  walkIn: 1700,
} as const;

export const textScale = { bigFrom: 1.4, displayCap: 1.5, bodyCap: 2, clearDisplay: 1.1, clearBody: 1.2, shortDisplay: 0.88 } as const;
