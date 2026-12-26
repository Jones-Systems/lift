// Training Journal: paper, fountain-pen ink, soft pencil and five watercolours.
import { EXERCISES, type Area, type ExerciseId } from '../core/library';

/** Every length the screens may use, by its own name. */
export const sp = {
  1: 1, 2: 2, 3: 3, 4: 4, 6: 6, 8: 8, 10: 10, 12: 12, 14: 14, 16: 16, 18: 18, 20: 20, 22: 22, 24: 24, 28: 28, 32: 32, 36: 36,
  40: 40, 44: 44, 48: 48, 52: 52, 56: 56, 60: 60, 64: 64, 72: 72, 80: 80, 96: 96, 112: 112, 120: 120, 140: 140, 160: 160,
  180: 180, 200: 200, 220: 220, 240: 240, 260: 260, 280: 280, 300: 300, 320: 320, 360: 360,
} as const;

/** `wash` is thin paint, `mid` full pigment (shapes only), `deep` is safe for text on paper and on its own wash. */
export type Paint = Readonly<{ wash: string; mid: string; deep: string }>;
export type PaintName = 'sky' | 'sage' | 'coral' | 'honey' | 'plum';
export const paint: Readonly<Record<PaintName, Paint>> = {
  sky: { wash: '#D8E8F3', mid: '#7FB3D5', deep: '#1F5C86' },
  sage: { wash: '#DDE9D3', mid: '#93B97C', deep: '#3F6630' },
  coral: { wash: '#FADDD2', mid: '#EF9477', deep: '#A83E22' },
  honey: { wash: '#FCEBC0', mid: '#F2BE4B', deep: '#805300' },
  plum: { wash: '#E9DDEE', mid: '#B192C4', deep: '#6E4487' },
};

export const c = {
  paper: '#FDFAF3',
  /** Loose sheets, slips and cards lying on the page. */
  card: '#FFFEFB',
  dot: '#DAD4C4',
  ink: '#22304A',
  /** Body text a step quieter than ink; 7:1 on paper. */
  inkSoft: '#48536A',
  pencil: '#6A6660',
  /** Faint pencil for shapes that carry no meaning on their own. */
  pencilPale: '#B9B4A9',
  /** The bottle of blue ink used for the brush strokes. */
  brush: '#2B4A8B',
  brushDark: '#1F3769',
  onBrush: '#FFFFFF',
  edge: 'rgba(34, 48, 74, 0.16)',
  shade: 'rgba(34, 48, 74, 0.07)',
  shadeSoft: 'rgba(34, 48, 74, 0.04)',
  scrim: 'rgba(34, 48, 74, 0.38)',
  tape: 'rgba(242, 201, 104, 0.52)',
  skin: '#F6D7BC',
  hair: '#3A2E3F',
  hairChestnut: '#8A4B2A',
  hairSilver: '#8D8A94',
  hairDark: '#2A2430',
  trousers: '#BFCBDD',
  steel: '#3B4761',
  black: '#0E1420',
  clear: 'rgba(255, 255, 255, 0)',
} as const;

export const AREA_PAINT: Readonly<Record<Area, PaintName>> = { legs: 'sage', push: 'sky', pull: 'coral', core: 'plum' };
export const areaPaint = (id: ExerciseId): PaintName => AREA_PAINT[EXERCISES[id].area];
export const areaColor = (id: ExerciseId): Paint => paint[areaPaint(id)];

const FACE = { hand: 'Caveat700', title: 'Fraunces600', body: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700' } as const;
export type TypeSpec = Readonly<{ fontFamily: string; fontSize: number; lineHeight: number; letterSpacing?: number; /** Largest multiple a big display size may grow to. */ cap?: number }>;
/** `hand*` is handwriting (never below 22), `title`/`heading`/`lead` are the printed serif, the rest is for reading. */
export const type = {
  handHuge: { fontFamily: FACE.hand, fontSize: 60, lineHeight: 62, cap: 1.3 },
  handBig: { fontFamily: FACE.hand, fontSize: 42, lineHeight: 44, cap: 1.25 },
  hand: { fontFamily: FACE.hand, fontSize: 28, lineHeight: 31, cap: 1.5 },
  handSmall: { fontFamily: FACE.hand, fontSize: 23, lineHeight: 26, cap: 1.5 },
  title: { fontFamily: FACE.title, fontSize: 30, lineHeight: 36, letterSpacing: -0.3, cap: 1.5 },
  heading: { fontFamily: FACE.title, fontSize: 22, lineHeight: 28, cap: 1.5 },
  lead: { fontFamily: FACE.title, fontSize: 20, lineHeight: 28 },
  body: { fontFamily: FACE.body, fontSize: 17, lineHeight: 24 },
  bodyStrong: { fontFamily: FACE.strong, fontSize: 17, lineHeight: 24 },
  label: { fontFamily: FACE.strong, fontSize: 16, lineHeight: 21 },
  button: { fontFamily: FACE.bold, fontSize: 18, lineHeight: 24 },
  small: { fontFamily: FACE.body, fontSize: 15, lineHeight: 20 },
  smallStrong: { fontFamily: FACE.strong, fontSize: 15, lineHeight: 20 },
  day: { fontFamily: FACE.strong, fontSize: 15, lineHeight: 19, cap: 1.4 },
  /** The tab row only. */
  tab: { fontFamily: FACE.strong, fontSize: 13, lineHeight: 16, cap: 1.35 },
  axis: { fontFamily: FACE.strong, fontSize: 13, lineHeight: 16, cap: 1.5 },
  number: { fontFamily: FACE.bold, fontSize: 24, lineHeight: 28, cap: 1.7 },
  numberBig: { fontFamily: FACE.bold, fontSize: 34, lineHeight: 38, cap: 1.5 },
} as const satisfies Record<string, TypeSpec>;
export type TypeRole = keyof typeof type;

/** Milliseconds. Paper moves short and decided; drawings step at `flip`. */
export const time = {
  press: 90, stamp: 240, settle: 260, turn: 380, draw: 520, bloom: 760, sheet: 320, flip: 111, stagger: 60,
  notice: 6000, noticeUndo: 10000,
} as const;

export const size = { target: 48, button: 56, nav: 64, icon: 26, page: 20 } as const;
export const layer = { page: 1, edge: 4, nav: 5, notice: 10, sheet: 20, chrome: 30 } as const;
