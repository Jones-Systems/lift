// Pace's own look: morning light. One full-screen colour lies behind everything and changes slowly: a soft early light
// for looking around, a deep blue while someone trains, and a warm dusk while they rest. Nothing is drawn on it.
// Screens take every visual number and colour from here or from their own `*.tokens.ts` beside it.
export const p = {
  theme: {
    accent: '#7d3f1f',
    action: '#1f4558',
    body: 'SchibstedGrotesk_400Regular',
    bold: 'SchibstedGrotesk_600SemiBold',
    /** A lighter patch of the same light. It lets the page colour through. */
    card: '#ffffffb8',
    display: 'SchibstedGrotesk_600SemiBold',
    ink: '#1b2a33',
    line: '#1b2a3324',
    muted: '#44545d',
    onAction: '#ffffff',
    /** A solid stand-in for the page light, for sheets and anything that must cover what is behind it. */
    paper: '#f3eee6',
    radius: 20,
    soft: '#ffffff80',
  },
  /** The page light, from the top of the screen to the bottom. */
  light: ['#cbd8dc', '#e6e4dc', '#f1e3d2'],
  color: {
    actionPressed: '#16333f',
    /** Exercise colours, each with a pale bed for what is still to come and a deep tone for text or marks on it. */
    ochre: '#c7953f', ochreBed: '#ecdcb9', ochreDeep: '#6d4c10',
    clay: '#b56a4b', clayBed: '#ebd0c2', clayDeep: '#7d3f24',
    teal: '#4c848c', tealBed: '#c5dcdd', tealDeep: '#1f545c',
    moss: '#74864c', mossBed: '#d7dec2', mossDeep: '#46562a',
    slate: '#6a7598', slateBed: '#d2d7e4', slateDeep: '#3d486b',
    chalk: '#ffffff',
    denim: '#345e78',
    scrim: '#10202a80',
    clear: '#00000000',
  },
  /**
   * Lettering. Every headline, figure and line of text takes its face from here, so the whole design can change
   * typeface in one place. Layouts wrap and grow, and never rely on the width of one face.
   */
  font: { figure: 'SchibstedGrotesk_500Medium', strong: 'SchibstedGrotesk_600SemiBold' },
  /** [size, line height, letter spacing]. Nothing a person must read is below 15. */
  type: {
    hero: [38, 44, -0.8], display: [28, 34, -0.5], title: [23, 29, -0.3], lead: [20, 26, -0.2],
    body: [18, 25, 0], strong: [18, 24, 0], button: [19, 25, 0], detail: [16, 22, 0], small: [15, 20, 0],
  },
  /** The model's licence line. It is a credit, not something anyone needs to read to train. */
  credit: { fontSize: 11, lineHeight: 14 },
  space: { xxs: 2, xs: 4, s: 8, sm: 10, m: 12, ml: 16, l: 20, xl: 24, xxl: 32, huge: 44 },
  size: { hair: 1, touch: 48, chip: 44, button: 56, big: 64, icon: 24, iconS: 20, iconL: 30, dot: 10, bead: 16, avatar: 40, ring: 2, tabMark: 34 },
  radius: { s: 10, m: 14, l: 20, xl: 28, pill: 999 },
  alpha: { rest: 0.55, pressed: 0.8, faint: 0.35 },
  percent: { sheet: 92 },
  /** Tab labels share one row, so they stop growing here and their icons grow instead. */
  tabGrow: 1.15,
  /** The largest label, as a share of one tab's width. */
  tabFit: 0.23,
  layer: { sheet: 20, tabs: 5 },
} as const;
