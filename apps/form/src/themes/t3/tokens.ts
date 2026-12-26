// Humanist Studio: gouache-painted paper, scissors and a warm table. Every visual value of the T3 theme lives here.
export const c = {
  table: '#FAF1E0', paper: '#FFFDF6', blush: '#FBE0CF', peach: '#F4BFA0', cream: '#F3E6CF', scrap: '#E9D9BF',
  terracotta: '#A64B38', terracottaDeep: '#863827', coral: '#DB7F5F',
  olive: '#75875F', leaf: '#4C6136', leafDeep: '#38491F', mint: '#DCE6C4',
  butter: '#F0C25E', butterPale: '#FBE9BC', blue: '#35588C', bluePale: '#CBD9EA', plum: '#6E3450', plumPale: '#EBD3DC',
  ink: '#342D29', soft: '#5F5249', onDark: '#FFFDF6', edge: '#918171', shade: 'rgba(120, 72, 40, 0.20)', shadeSoft: 'rgba(120, 72, 40, 0.11)', scrim: 'rgba(52, 45, 41, 0.42)',
  skin: '#D3A284', skinFar: '#B98767', hair: '#453D34', clear: 'transparent', problem: '#A02745',
  blueSoft: '#86A3CE', plumSoft: '#BC8CA2', ochre: '#8A5A12',
} as const;

/** One gouache pair per exercise position: the flower's petals, its pale backing paper and text that sits on the backing. */
export const gouache = [
  { petal: c.terracotta, pale: c.blush, heart: c.butter, ink: c.terracottaDeep },
  { petal: c.blue, pale: c.bluePale, heart: c.peach, ink: c.blue },
  { petal: c.butter, pale: c.butterPale, heart: c.terracotta, ink: '#6B4A06' },
  { petal: c.leaf, pale: c.mint, heart: c.butter, ink: c.leafDeep },
  { petal: c.plum, pale: c.plumPale, heart: c.coral, ink: c.plum },
  { petal: c.coral, pale: c.blush, heart: c.blue, ink: c.terracottaDeep },
] as const;

export const font = {
  display: 'T3Alegreya800', title: 'T3Alegreya700', italic: 'T3AlegreyaItalic', body: 'T3Sans500', strong: 'T3Sans700', heavy: 'T3Sans800',
} as const;

/** Alegreya Sans draws small for its size, so its roles sit a step larger than usual. Nothing is smaller than 15. */
export const type = {
  hero: { fontFamily: font.display, fontSize: 40, lineHeight: 42, letterSpacing: -0.6 },
  title: { fontFamily: font.display, fontSize: 30, lineHeight: 33, letterSpacing: -0.4 },
  heading: { fontFamily: font.title, fontSize: 24, lineHeight: 28, letterSpacing: -0.2 },
  aside: { fontFamily: font.italic, fontSize: 20, lineHeight: 25, letterSpacing: 0 },
  figure: { fontFamily: font.display, fontSize: 54, lineHeight: 56, letterSpacing: -1 },
  number: { fontFamily: font.display, fontSize: 34, lineHeight: 38, letterSpacing: -0.4 },
  body: { fontFamily: font.body, fontSize: 19, lineHeight: 25, letterSpacing: 0 },
  strong: { fontFamily: font.strong, fontSize: 19, lineHeight: 25, letterSpacing: 0 },
  button: { fontFamily: font.heavy, fontSize: 20, lineHeight: 25, letterSpacing: 0 },
  note: { fontFamily: font.body, fontSize: 17, lineHeight: 22, letterSpacing: 0 },
  noteStrong: { fontFamily: font.strong, fontSize: 17, lineHeight: 22, letterSpacing: 0 },
  tab: { fontFamily: font.strong, fontSize: 15, lineHeight: 18, letterSpacing: 0 },
  /** The five tab bar labels: one line each, whatever the text size. */
  nav: { fontFamily: font.strong, fontSize: 15, lineHeight: 18, letterSpacing: 0 },
} as const;
export type Role = keyof typeof type;
/** Largest growth per role when a person asks for bigger text; body roles are never capped. */
export const growth: Partial<Record<Role, number>> = { hero: 1.35, title: 1.45, heading: 1.6, figure: 1.3, number: 1.4, tab: 1.3, nav: 1.12 };

export const sp = { 2: 2, 4: 4, 6: 6, 8: 8, 10: 10, 12: 12, 14: 14, 16: 16, 18: 18, 20: 20, 24: 24, 28: 28, 32: 32, 40: 40, 48: 48, 56: 56, 64: 64, 72: 72 } as const;
export const size = { gutter: 20, touch: 48, button: 58, tabBar: 76, round: 999, hair: 1.5, line: 2, topTall: 58, topShort: 14, bottomTall: 30, bottomShort: 8, sheetMax: '90%', dim: 0.45, markerW: 50, markerH: 42 } as const;

/** T3 moves like paper being laid down by hand: a short travel, a small turn, one soft settle. */
export const motion = { lay: { damping: 20, stiffness: 170, mass: 0.9 }, snip: { damping: 17, stiffness: 260, mass: 0.7 }, stagger: 60, travel: 26, turn: 1.6, stepsPerSecond: 10 } as const;
