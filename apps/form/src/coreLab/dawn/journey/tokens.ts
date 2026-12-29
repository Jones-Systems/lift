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
 * The color behind the app follows the day's training. It starts as a deep, cool teal and warms with every set that is
 * logged, through moss to bronze. Each stop is one full-screen tone, a little lighter where the light comes from.
 */
export const field = {
  cool: { light: '#2a5257', mid: '#1f4046', deep: '#17333a' },
  half: { light: '#4a5336', mid: '#3d462c', deep: '#313a26' },
  warm: { light: '#784d20', mid: '#64411b', deep: '#4a3018' },
} as const;

export type Ground = {
  name: 'deep' | 'leaf';
  ink: string; muted: string; line: string;
  /** A quiet surface that groups things, and one step stronger for whatever is chosen or current. */
  panel: string; panelOn: string;
  action: string; onAction: string; soft: string; onSoft: string;
  /** Words that need a second color, and the same color as a filled mark. */
  accent: string; mark: string; onMark: string;
  /** The empty part of a bar, and the edge of an empty ring. */
  track: string; ring: string;
  /** Behind a set that is done. */
  done: string;
};
export const grounds: Record<Ground['name'], Ground> = {
  /** On the full-screen color. */
  deep: {
    name: 'deep', ink: '#f7f3ea', muted: '#d3d8ce', line: 'rgba(247, 243, 234, 0.18)', panel: 'rgba(247, 243, 234, 0.09)', panelOn: 'rgba(247, 243, 234, 0.17)',
    action: '#f3dcb3', onAction: '#1c2c2d', soft: 'rgba(247, 243, 234, 0.15)', onSoft: '#f7f3ea', accent: '#f0c98a', mark: '#e6b468', onMark: '#1c2c2d', track: 'rgba(247, 243, 234, 0.24)',
    ring: 'rgba(247, 243, 234, 0.55)', done: 'rgba(230, 180, 104, 0.24)',
  },
  /** On the light surface that holds lists, charts and forms. */
  leaf: {
    name: 'leaf', ink: '#1c2c2d', muted: '#515f5d', line: '#d8dcd4', panel: '#ffffff', panelOn: '#dfe8e4',
    action: '#1f4a50', onAction: '#ffffff', soft: '#e1e7e1', onSoft: '#1f4a50', accent: '#84571b', mark: '#b0772a', onMark: '#ffffff', track: '#d9ded6',
    ring: '#7d8783', done: '#f0e2c8',
  },
};
export const leaf = { back: '#f1f2ee' } as const;
/** The same colors for screens this design shares with others. */
export const shared = {
  paper: leaf.back, card: grounds.leaf.panel, ink: grounds.leaf.ink, muted: grounds.leaf.muted, line: grounds.leaf.line, action: grounds.leaf.action,
  onAction: grounds.leaf.onAction, soft: grounds.leaf.soft, accent: grounds.leaf.accent, radius: 20,
  display: 'SchibstedGrotesk_600SemiBold', body: 'SchibstedGrotesk_400Regular', bold: 'SchibstedGrotesk_600SemiBold',
} as const;
export const face = { regular: 'SchibstedGrotesk_400Regular', medium: 'SchibstedGrotesk_500Medium', strong: 'SchibstedGrotesk_600SemiBold' } as const;
export const shade = { soft: 'rgba(24, 38, 38, 0.10)', scrim: 'rgba(14, 26, 28, 0.62)' } as const;
