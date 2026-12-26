// Pace's own look: a morning lap. Rounded lanes, warm paper, one soft colour for each exercise. Its colours and
// lettering belong to the family shared by Open Mat, Harbor, Dawn and Grove.
// Screens take every visual number and colour from here or from their own `*.tokens.ts` beside it.
export const p = {
  theme: {
    accent: '#a34221',
    action: '#0b6957',
    body: 'AtkinsonNext400',
    bold: 'AtkinsonNext600',
    card: '#ffffff',
    display: 'Bricolage700',
    ink: '#193d38',
    line: '#e7e5d6',
    muted: '#4f6860',
    onAction: '#ffffff',
    paper: '#fdfaf2',
    radius: 24,
    soft: '#e6f1ec',
  },
  color: {
    actionPressed: '#084f42',
    /** Lane colours, each with a pale bed for unfinished track and a deep tone for text or marks on it. */
    sun: '#ffcf5f', sunBed: '#fff0c8', sunDeep: '#7a5000',
    coral: '#f58f63', coralBed: '#fee3d3', coralDeep: '#9a3f1a',
    sky: '#86cfcd', skyBed: '#daf1f0', skyDeep: '#1b6468',
    mint: '#a9c97a', mintBed: '#e9f2d8', mintDeep: '#48651d',
    lilac: '#7fa9c4', lilacBed: '#dfeaf2', lilacDeep: '#2f5a78',
    chalk: '#ffffff',
    denim: '#345e78',
    scrim: '#193d3866',
    clear: '#00000000',
  },
  /**
   * Lettering. Every headline, figure and line of text takes its face from here, so the whole design can change
   * typeface in one place. Layouts wrap and grow, and never rely on the width of one face.
   */
  font: { figure: 'Bricolage700', strong: 'AtkinsonNext700' },
  /** [size, line height, letter spacing]. Nothing a person must read is below 15. */
  type: {
    hero: [44, 48, -0.8], display: [32, 37, -0.5], title: [25, 30, -0.3], lead: [21, 26, -0.2],
    body: [18, 25, 0], strong: [18, 24, 0], button: [19, 25, 0], detail: [16, 22, 0], small: [15, 20, 0],
  },
  /** The model's licence line. It is a credit, not something anyone needs to read to train. */
  credit: { fontSize: 11, lineHeight: 14 },
  space: { xxs: 2, xs: 4, s: 8, sm: 10, m: 12, ml: 16, l: 20, xl: 24, xxl: 32, huge: 44 },
  size: { hair: 1, touch: 48, chip: 44, button: 58, big: 64, icon: 24, iconS: 20, iconL: 30, dot: 10, bead: 16, avatar: 40, ring: 2, tabMark: 34 },
  radius: { s: 12, m: 18, l: 24, xl: 32, pill: 999 },
  alpha: { rest: 0.55, pressed: 0.8, faint: 0.35 },
  percent: { sheet: 92 },
  /** Tab labels share one row, so they stop growing here and their icons grow instead. */
  tabGrow: 1.15,
  /** The largest label, as a share of one tab's width. */
  tabFit: 0.23,
  layer: { sheet: 20, tabs: 5 },
} as const;
