// The moving body: colours, type and geometry of this design. The room and the host have theirs in stage/looks.ts.
// The colours sit in the family shared by Open Mat, Harbor, Dawn and Grove: deep green ink and action on warm near-white,
// with muted wheat and clay light. The lettering is Open Mat's.

export const color = {
  ink: '#193d38', soft: '#33524c', cream: '#fffdf8', veil: '#fffdf8d9', action: '#0b6957', actionPressed: '#084f42', onAction: '#ffffff',
  chosen: '#0b6957', onChosen: '#ffffff', edge: '#193d3830', sun: '#e3bd7a', sunSoft: '#f3e6cf', coral: '#a9604a', mist: '#e3ece6', aqua: '#dfebe9',
  care: '#a52e32', careSoft: '#fff0ee', scrim: '#193d384d', clear: '#00000000', shade: '#193d3826', path: '#193d3833',
  /** Easier to see: near black on white, with firm edges. */
  easy: { ink: '#0c231f', soft: '#213f39', edge: '#0c231f', action: '#064437', actionPressed: '#032c24', chosen: '#064437', cream: '#ffffff', veil: '#ffffff' },
} as const;

export const font = { display: 'Bricolage700', body: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700' } as const;
/** Every piece of text uses one of these. Heights grow with the words, so another typeface can stand in. */
export const type = {
  hero: { fontSize: 42, lineHeight: 45, fontFamily: font.display, letterSpacing: -0.9 },
  title: { fontSize: 30, lineHeight: 34, fontFamily: font.display, letterSpacing: -0.5 },
  heading: { fontSize: 22, lineHeight: 27, fontFamily: font.display, letterSpacing: -0.2 },
  name: { fontSize: 25, lineHeight: 29, fontFamily: font.display, letterSpacing: -0.3 },
  count: { fontSize: 104, lineHeight: 108, fontFamily: font.display, letterSpacing: -3 },
  lead: { fontSize: 18, lineHeight: 24, fontFamily: font.body, letterSpacing: 0 },
  body: { fontSize: 17, lineHeight: 24, fontFamily: font.body, letterSpacing: 0 },
  strong: { fontSize: 17, lineHeight: 22, fontFamily: font.strong, letterSpacing: 0 },
  action: { fontSize: 18, lineHeight: 24, fontFamily: font.bold, letterSpacing: 0 },
  small: { fontSize: 16, lineHeight: 21, fontFamily: font.strong, letterSpacing: 0 },
  credit: { fontSize: 11, lineHeight: 14, fontFamily: font.body, letterSpacing: 0 },
} as const;
export type TypeRole = keyof typeof type;
export const DISPLAY: readonly TypeRole[] = ['hero', 'title', 'heading', 'name', 'count'];
/** Display type grows less than reading type at the largest text sizes. */
export const DISPLAY_CAP = 1.4;
export const EASY_SCALE = 1.14;

export const space = { s0: 0, s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s14: 14, s16: 16, s20: 20, s24: 24, s32: 32 } as const;
export const size = {
  tap: 48, pill: 50, third: 84, stripRow: 44, pair: 84, stone: 56, action: 58, mark: 26, bead: 12, node: 4, corner: 16, pathW: 150, pathH: 22, icon: 22, iconS: 18, column: 460, gutter: 20, gutterS: 16,
  small: 700, narrow: 350, round: 999, sheet: 34, swatch: 56, day: 44, minStage: 150, minStageSmall: 128, cramped: 104, minStageLarge: 156, sheetShare: '72%', edge: 1.5, edgeEasy: 2, ring: 3, thumb: 34,
} as const;
export const mark = { target: 48, dot: 20, dotOn: 28, stroke: 3, fill: '#fffdf8', line: '#a52e32', lineOn: '#a52e32' } as const;
/** How this design moves: quick to answer, then it settles without a bounce, like a controlled repeat. */
export const motion = { pop: { friction: 14, tension: 160 }, step: { friction: 14, tension: 90 }, sheet: { friction: 10, tension: 80 }, bob: 1.5, squash: 0, hop: 5, stagger: 18, press: 0.98 } as const;
