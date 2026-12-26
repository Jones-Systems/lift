// Pace's own look: a morning lap. Rounded lanes, warm paper, one soft colour for each exercise.
// Screens take every visual number and colour from here or from their own `*.tokens.ts` beside it.
export const p = {
  theme: {
    accent: '#b5371f',
    action: '#d23f28',
    body: 'AtkinsonNext400',
    bold: 'AtkinsonNext600',
    card: '#ffffff',
    display: 'Fredoka500',
    ink: '#1c2f4d',
    line: '#f0e4d0',
    muted: '#56657d',
    onAction: '#ffffff',
    paper: '#fffaf0',
    radius: 24,
    soft: '#ffeadf',
  },
  color: {
    actionPressed: '#b5341f',
    /** Lane colours, each with a pale bed for unfinished track and a deep tone for text or marks on it. */
    sun: '#ffce56', sunBed: '#fff0c9', sunDeep: '#8a5a00',
    coral: '#ff8f70', coralBed: '#ffe3d8', coralDeep: '#a63a1f',
    sky: '#8fd3e6', skyBed: '#dff3f8', skyDeep: '#1f6a80',
    mint: '#93d3a8', mintBed: '#def3e3', mintDeep: '#24694a',
    lilac: '#c3b2ec', lilacBed: '#ece5fb', lilacDeep: '#5b4596',
    chalk: '#ffffff',
    denim: '#3b5a80',
    scrim: '#1c2f4d66',
    clear: '#00000000',
  },
  font: { figure: 'Fredoka500', strong: 'AtkinsonNext700' },
  /** [size, line height]. Nothing a person must read is below 15. */
  type: {
    hero: [44, 48], display: [32, 38], title: [25, 30], lead: [21, 27],
    body: [18, 25], strong: [18, 24], detail: [16, 22], small: [15, 20],
  },
  space: { xxs: 2, xs: 4, s: 8, sm: 10, m: 12, ml: 16, l: 20, xl: 24, xxl: 32, huge: 44 },
  size: { hair: 1, touch: 48, chip: 44, button: 58, big: 64, icon: 24, iconS: 20, dot: 10, bead: 16, avatar: 40, ring: 2, tabMark: 34 },
  radius: { s: 12, m: 18, l: 24, xl: 32, pill: 999 },
  alpha: { rest: 0.55, pressed: 0.8, faint: 0.35 },
  percent: { sheet: 92 },
  layer: { sheet: 20, tabs: 5 },
} as const;
