// Better together: colour, type, spacing, geometry and motion for this onboarding only. Two looks share every
// name: `standard` (warm, painted) and `easy` (bigger type, stronger contrast, calmer picture). Nothing here
// changes the shared Form tokens.

// Colours stay in the family shared by Open Mat, Harbor, Dawn and Grove: deep green ink on warm paper, sun gold,
// ember, mist, sage and denim.
export const looks = {
  standard: {
    ink: '#193D38',
    soft: '#48645E',
    /** The page the people lean over. */
    cloth: '#FFFBF1',
    raised: '#FFFFFF',
    sunken: '#F5EFDF',
    line: '#E5DFCB',
    edge: '#70867E',
    action: '#0B6957',
    actionPressed: '#084F42',
    onAction: '#FFFFFF',
    /** Anything picked: a wash of sun with a green edge. */
    pick: '#F4EBD3',
    pickInk: '#0A4F41',
    good: '#2D6147',
    goodWash: '#E6EEE4',
    care: '#7E3A22',
    careWash: '#F6E7DD',
    scrim: '#193D3880',
    clear: '#FFFFFF00',
    threadOff: '#CFCBB4',
  },
  easy: {
    ink: '#06231E',
    soft: '#263F39',
    cloth: '#FFFFFF',
    raised: '#FFFFFF',
    sunken: '#F1F1EA',
    line: '#7F938B',
    edge: '#2F4A43',
    action: '#054335',
    actionPressed: '#022C22',
    onAction: '#FFFFFF',
    pick: '#FFEDB8',
    pickInk: '#022C22',
    good: '#184832',
    goodWash: '#E1F0E3',
    care: '#6B2408',
    careWash: '#FFE9DB',
    scrim: '#06231EB3',
    clear: '#FFFFFF00',
    threadOff: '#B9BFA9',
  },
} as const;
export type LookName = keyof typeof looks;
export type LookColors = { [K in keyof (typeof looks)['standard']]: string };

/** Full-screen colour fields behind the people: [top, bottom, glow]. Green ink is readable on every stop. */
export const fields = {
  dawn: ['#F6E8CB', '#E7CBA3', '#FBF4E4'],
  apricot: ['#F3E5D0', '#E3CBAF', '#FAF3E7'],
  rose: ['#F1E1D7', '#DDC3B4', '#F9F1EB'],
  sky: ['#E1EAE9', '#BFD0D0', '#F4F8F6'],
  mint: ['#E3E9DC', '#C3CFBA', '#F5F7EF'],
  sand: ['#F1EADB', '#DDCFB4', '#FAF7ED'],
  honey: ['#F5E9C9', '#E3CC99', '#FBF6E5'],
} as const;
export type FieldName = keyof typeof fields;

/** Thread colours for the woven band and for each person's top. The names are the people's names. */
export const thread = {
  coral: '#BC6440',
  sky: '#44697F',
  fern: '#466F57',
  marigold: '#CF9C45',
  plum: '#87473A',
} as const;
export type ThreadName = keyof typeof thread;

export const face = {
  display: 'Bricolage700',
  body: 'AtkinsonNext400',
  strong: 'AtkinsonNext600',
  bold: 'AtkinsonNext700',
} as const;

export const type = {
  hero: { fontFamily: face.display, fontSize: 38, lineHeight: 42, letterSpacing: -0.8 },
  title: { fontFamily: face.display, fontSize: 28, lineHeight: 32, letterSpacing: -0.4 },
  heading: { fontFamily: face.display, fontSize: 21, lineHeight: 26, letterSpacing: -0.2 },
  /** The name, written the way the app writes it. */
  name: { fontFamily: face.display, fontSize: 25, lineHeight: 30, letterSpacing: -0.4 },
  body: { fontFamily: face.body, fontSize: 17, lineHeight: 24, letterSpacing: 0 },
  strong: { fontFamily: face.strong, fontSize: 17, lineHeight: 23, letterSpacing: 0 },
  button: { fontFamily: face.bold, fontSize: 18, lineHeight: 24, letterSpacing: 0 },
  label: { fontFamily: face.strong, fontSize: 15, lineHeight: 20, letterSpacing: 0 },
  small: { fontFamily: face.body, fontSize: 15, lineHeight: 21, letterSpacing: 0 },
} as const;
export type TypeName = keyof typeof type;
/** Display roles stop growing at 1.5x so headings never push the answers off the screen. */
export const displayRoles: readonly TypeName[] = ['hero', 'title', 'heading', 'name'];
export const displayCap = 1.5;
/** Extra size in the easier-to-see look, on top of the system text size. */
export const easyScale = 1.16;

export const sp = { s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s14: 14, s16: 16, s20: 20, s24: 24, s28: 28, s32: 32, s40: 40, s48: 48 } as const;
export const round = { chip: 18, soft: 16, card: 20, sheet: 28, full: 999 } as const;
export const stroke = { hair: 1, line: 1.5, pick: 2 } as const;

export const geo = {
  gutter: 20,
  maxWidth: 560,
  target: 48,
  button: 58,
  info: 28,
  header: 52,
  /** Share of the window the picture keeps above the page on a question, tall and short phones. */
  stage: { tall: 0.27, short: 0.2, large: 0.13 },
  shortBelow: 700,
  narrowBelow: 350,
  /** How far the page's top edge bows upward in the middle. */
  bow: 26,
} as const;

/** This design's own way of moving: people lean, content is handed across, knots pull tight. */
export const motion = {
  /** A person moving to a new place or leaning in. Soft, with one visible sway. */
  lean: { stiffness: 92, damping: 12.5, mass: 1 },
  /** Content passed from hand to hand. */
  hand: { stiffness: 230, damping: 24, mass: 1 },
  /** A stitch or a pick pulling tight. */
  knot: { stiffness: 430, damping: 32, mass: 1 },
  sheet: { stiffness: 260, damping: 30, mass: 1 },
  step: 45,
  field: 620,
  calm: 140,
} as const;

/** Geometry of the shared pieces in ui.tsx. */
export const uiGeo = {
  hand: { travel: 22, turn: 0, seen: 0.45 },
  knot: { squeeze: 0.98, ms: 70, turn: -10, soft: 0.9 },
  press: 0.965,
  mark: 28,
  choice: 62,
  choiceRadius: 18,
  choiceArt: 46,
  infoGlyph: 0.66,
  infoMaxScale: 1.4,
  sheetBow: 24,
  sheetMax: 0.86,
} as const;

/** The woven band along the page edge. */
export const bandGeo = {
  /** Points per half twist, strand swing and thickness. */
  twist: 15,
  swing: 2.6,
  cord: 3.6,
  casing: 6,
  step: 3,
  pad: 14,
  bead: 10,
  faint: 3,
} as const;

/** Steps about company. */
export const companyGeo = {
  tinyBelow: 600, door: 102, doorShort: 78, doorTiny: 62, doorGap: 10, doorArch: 22, doorBase: 22, doorFace: 84, doorFaceShort: 66, doorFaceTiny: 52,
  tile: 72, view: 96, viewFace: 72, viewFaceShort: 50, 
  noteWidth: '46%', note: 104, noteShort: 88, 
  letterArt: 74, letterPad: 76, doorFaceLarge: 60, fold: 2, tagHole: 18, tagLeft: 44, tagRadius: 16, thread: 3, threadLeft: 31,
  castFace: 62, castRow: 80, castSlot: 56,
} as const;

/** The question steps. */
export const questionGeo = {
  goalArt: 42, tagFits: 380, ground: 10, first: 128, firstArt: 116, dot: 12, dotDelay: 70,
  dayMax: 46, dayGap: 3, dayTarget: 60, dayThreadTop: 24,
  oval: 18, ovalMin: 66, placeArt: 58, kit: 52, kitArt: 32, feelArt: 56,
  sample: 236, sampleSky: 104, sampleArt: 92, sampleArtBig: 104, sampleWarm: '#EBD5B0', sampleCalm: '#F5EDDC',
} as const;

/** The tied-up plan on "Keep your plan safe". */
export const parcelGeo = { knotSize: 30, knotTop: -6, ribbonTop: 5, ribbon: 7, stripe: 2, wordsTop: 34, pad: 18, gap: 4, lift: 12 } as const;

/** The plan and the door. */
export const planGeo = {
  row: 72, thumb: 54, thumbBox: 58, figure: 220, cueDelay: 60, peek: 88, peekBox: 100, peekLarge: 160,
  dayBead: 46, dayLine: 4,
} as const;

/** The page, header and footer of the flow. */
export const shellGeo = {
  welcomeFoot: 196, welcomeTop: 72, arriveStage: 0.5, arriveNote: 0.4, companyStage: 0.35, readingStage: 0.13, companyShort: 0.27, companyEasy: 0.29, roomyStage: 0.33, insetShare: 0.6, lowStage: 150, heroFit: 390, minStage: 92, contentTop: 34, lift: 0.2,
  footShadow: '0 -14px 18px -6px', pill: 34,
} as const;
