// Dawn's own scale. Every size, curve and colour the updated Dawn screens use comes from here
// or from the shared edition tokens, so a screen file never carries a loose number.

export const d = {
  gap: { hair: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, page: 20, pageNarrow: 16, wide: 40 },
  type: {
    /** Only for a licence line that must stand beside a picture. */
    credit: { fontSize: 13, lineHeight: 17 },
    small: { fontSize: 15, lineHeight: 20 },
    body: { fontSize: 17, lineHeight: 24 },
    strong: { fontSize: 17, lineHeight: 24 },
    lead: { fontSize: 19, lineHeight: 27 },
    title: { fontSize: 21, lineHeight: 27, letterSpacing: -0.2 },
    big: { fontSize: 29, lineHeight: 34, letterSpacing: -0.6 },
    huge: { fontSize: 40, lineHeight: 44, letterSpacing: -1.1 },
    clock: { fontSize: 72, lineHeight: 78, letterSpacing: -2.6 },
  },
  touch: 48,
  round: { xs: 3, sm: 10, md: 16, lg: 20, xl: 28, full: 999 },
  tabs: { lift: 1, height: 64, pill: 56, pillTall: 32 },
  /** Exercises as numbered marks, with their sets as short bars between them. */
  track: { mark: 32, markSmall: 28, bar: 6, barLeast: 9, barMost: 30, tall: 48, open: 5 },
  icon: { button: 23, inline: 20, row: 22 },
  welcome: { person: 0.4, small: 0.28, large: 0.2 },
  sheet: { tallest: '96%' },
} as const;

/**
 * The color behind the app follows the day's training. It starts as a pale, cool blue-grey and warms with every set that is
 * logged, through a soft grey-green to warm paper. Always light: each stop is one full-screen tone that clears towards the foot.
 */
export const field = {
  cool: { light: '#dce7ea', mid: '#e7eef0', clear: '#f0f4f4' },
  half: { light: '#e4ebdf', mid: '#edf2e9', clear: '#f4f7f1' },
  warm: { light: '#f5e9d2', mid: '#f9f1e1', clear: '#fcf8ef' },
} as const;

export type Ground = {
  name: 'field' | 'leaf';
  ink: string; muted: string; line: string;
  /** A quiet surface that groups things, and one step stronger for whatever is chosen or current. */
  panel: string; panelOn: string;
  action: string; onAction: string; soft: string; onSoft: string;
  /** Words that need a second color, and the same color as a filled mark. */
  accent: string; mark: string; onMark: string;
  /** The empty part of a bar, and the edge of an empty ring. */
  track: string; ring: string;
  /** A filled mark that steps back beside the main one: the set that comes next, or the other bars. */
  calm: string;
  /** Behind a set that is done. */
  done: string;
};
export const grounds: Record<Ground['name'], Ground> = {
  /** On the full-screen color. */
  field: {
    name: 'field', ink: '#193d38', muted: '#48625c', line: 'rgba(25, 61, 56, 0.14)', panel: '#ffffff', panelOn: '#cfe3db',
    action: '#0b6957', onAction: '#ffffff', soft: 'rgba(25, 61, 56, 0.10)', onSoft: '#193d38', accent: '#0b6957', mark: '#0b6957', onMark: '#ffffff', track: 'rgba(25, 61, 56, 0.18)',
    ring: '#6c7d76', calm: '#86aea2', done: '#e0eae6',
  },
  /** On the paper that holds lists, charts and forms. */
  leaf: {
    name: 'leaf', ink: '#193d38', muted: '#4b665f', line: '#d8e1dc', panel: '#eff3f0', panelOn: '#dcebe4',
    action: '#0b6957', onAction: '#ffffff', soft: '#e6efeb', onSoft: '#0b6957', accent: '#0b6957', mark: '#0b6957', onMark: '#ffffff', track: '#d9e3de',
    ring: '#6c7d76', calm: '#86aea2', done: '#eaf1ee',
  },
};
export const leaf = { back: '#fcfbf7' } as const;
export const shade = { soft: 'rgba(25, 61, 56, 0.10)', scrim: 'rgba(25, 61, 56, 0.24)' } as const;
/** The same colors for screens this design shares with others. */
export const shared = {
  paper: leaf.back, card: '#ffffff', ink: grounds.leaf.ink, muted: grounds.leaf.muted, line: grounds.leaf.line, action: grounds.leaf.action,
  onAction: grounds.leaf.onAction, soft: grounds.leaf.soft, accent: grounds.leaf.accent, radius: 20, scrim: shade.scrim,
  display: 'Bricolage700', body: 'AtkinsonNext400', bold: 'AtkinsonNext700',
} as const;
export const face = { regular: 'AtkinsonNext400', strong: 'AtkinsonNext700', display: 'Bricolage700' } as const;
