// Quiet Editorial: a small, sunlit magazine about moving. Paper, ink, leaves and one warm sun.
// Shapes are cut by hand: arches, plates and leaves, never bordered boxes and never ruled lines.
export const c = {
  paper: '#FBF7EE', page: '#FFFDF7', sheet: '#FFFCF4', wash: '#F3EDDF',
  sage: '#DCE6D3', sageDeep: '#C3D3B9', butter: '#F6DFA9', sun: '#F0C063', blush: '#F6DDCB', sky: '#E3ECEA',
  ink: '#22302A', soft: '#55625A', green: '#27584B', greenDeep: '#1B4237', leaf: '#5F8C6C', leafLight: '#94B58F',
  clay: '#C4694A', clayInk: '#94452B', onGreen: '#FFFDF7', scrim: '#22302A73', shadow: '#22302A',
  skin: '#A87558', hair: '#33413A',
} as const;

export const font = {
  serif: 'Newsreader400', serifItalic: 'Newsreader400Italic', serifMedium: 'Newsreader500', serifBold: 'Newsreader600',
  body: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700',
} as const;

/** `cap` limits growth at the largest text settings for lines that are already large. */
export const type = {
  cover: { fontFamily: font.serif, fontSize: 40, lineHeight: 42, letterSpacing: -0.9, cap: 1.3 },
  title: { fontFamily: font.serif, fontSize: 31, lineHeight: 35, letterSpacing: -0.5, cap: 1.4 },
  heading: { fontFamily: font.serifMedium, fontSize: 24, lineHeight: 28, letterSpacing: -0.2, cap: 1.5 },
  lead: { fontFamily: font.serif, fontSize: 20, lineHeight: 27, letterSpacing: 0, cap: 1.7 },
  aside: { fontFamily: font.serifItalic, fontSize: 18, lineHeight: 24, letterSpacing: 0, cap: 1.8 },
  figure: { fontFamily: font.serif, fontSize: 52, lineHeight: 54, letterSpacing: -1.4, cap: 1.25 },
  body: { fontFamily: font.body, fontSize: 17, lineHeight: 24, letterSpacing: 0, cap: 0 },
  strong: { fontFamily: font.strong, fontSize: 17, lineHeight: 24, letterSpacing: 0, cap: 0 },
  button: { fontFamily: font.bold, fontSize: 18, lineHeight: 24, letterSpacing: 0, cap: 1.7 },
  small: { fontFamily: font.body, fontSize: 15, lineHeight: 20, letterSpacing: 0, cap: 0 },
  smallStrong: { fontFamily: font.strong, fontSize: 15, lineHeight: 20, letterSpacing: 0, cap: 0 },
  tab: { fontFamily: font.strong, fontSize: 13, lineHeight: 17, letterSpacing: 0, cap: 1.15 },
} as const;
export type Kind = keyof typeof type;

export const sp = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 36, gutter: 24 } as const;

/** Ink and paper: long, unhurried arrivals that slow to a stop. Nothing bounces. */
export const move = {
  ease: [0.2, 0.75, 0.2, 1], draw: [0.45, 0.05, 0.25, 1],
  rise: 620, ink: 900, grow: 1100, press: 140, stagger: 90, fade: 260, sway: 6800,
  settle: { stiffness: 120, damping: 24, mass: 1 },
} as const;
