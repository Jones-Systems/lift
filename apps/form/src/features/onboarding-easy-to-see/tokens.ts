// Easy to see (ON7): every size, colour and measure of the design. The large text steps came first; the standard
// step is the same page, smaller. Three "lights" recolour everything, artwork included. Text pairs are 7:1 or
// better in every light (checked by tests/renderer/onboarding-easy-to-see.test.tsx).

export type LightId = 'sunny' | 'clear' | 'evening';
export const LIGHT_IDS: readonly LightId[] = ['sunny', 'clear', 'evening'];

/** 0 is the standard size, already larger than most apps; 1 is where everyone starts. */
export type SizeStep = 0 | 1 | 2 | 3;
export const SIZE_STEPS: readonly SizeStep[] = [0, 1, 2, 3];

/** Open Mat's lettering. Every word takes its face from here, so another set of faces is a change to these four lines. */
export const face = {
  title: 'Bricolage700',
  number: 'Bricolage700',
  body: 'AtkinsonNext400',
  strong: 'AtkinsonNext700',
} as const;

export type TextRole = 'title' | 'lead' | 'body' | 'strong' | 'small' | 'number';

/** Font sizes per step, in points. */
export const typeSize: Readonly<Record<TextRole, readonly [number, number, number, number]>> = {
  title: [31, 35, 41, 47],
  lead: [19, 22, 26, 31],
  body: [18, 20, 24, 29],
  strong: [18, 20, 24, 29],
  small: [16, 18, 21, 25],
  number: [92, 100, 108, 116],
};
export const typeLeading: Readonly<Record<TextRole, number>> = { title: 1.08, lead: 1.32, body: 1.36, strong: 1.24, small: 1.32, number: 1 };
/** Apple's default sizes, used to follow a larger system text setting: the page takes whichever is larger. */
export const typeBase: Readonly<Record<TextRole, number>> = { title: 23, lead: 17, body: 17, strong: 17, small: 15, number: 50 };
export const typeMax: Readonly<Record<TextRole, number>> = { title: 52, lead: 36, body: 36, strong: 36, small: 32, number: 124 };

export const measure = {
  gutter: 20,
  gap: 16,
  tight: 8,
  wide: 28,
  maxWidth: 560,
  /** Smallest thing anyone has to tap. */
  target: 60,
  button: 70,
  header: 56,
  bead: 11,
  beadNow: 38,
  beadGap: 5,
  beadSmall: 8,
  beadGapSmall: 3,
  beadNumber: 26,
  moreMax: 22,
  beadEdge: 2,
  tileRadius: 34,
  sheetRadius: 40,
  check: 34,
  help: 44,
  more: 48,
  ring: 3,
} as const;

/** Colours of the drawn world. Flat, strong shapes that hold up when small, dim or seen without glasses. */
export type ArtPalette = Readonly<{
  sun: string; sunDeep: string; tomato: string; tomatoDeep: string; leaf: string; leafDeep: string; sky: string; skyDeep: string;
  plum: string; plumDeep: string; cream: string; creamDeep: string; ink: string; wood: string; woodDeep: string; skin: string; skinDeep: string; shade: string;
}>;

export type PageTone = 'sun' | 'sky' | 'peach' | 'mint' | 'butter' | 'sage' | 'blush' | 'cream';

export type LightPalette = Readonly<{
  page: Readonly<Record<PageTone, string>>;
  /** Main text and quieter text on any page or tile. */
  ink: string; soft: string;
  /** Words on an ink-filled round. */
  onInk: string;
  tile: string; tileInk: string;
  /** A chosen tile, its text and its tick. */
  chosen: string; onChosen: string; tick: string; onTick: string;
  action: string; onAction: string;
  /** Edge drawn round tiles and buttons (0 in sunny light, bold in clear light). */
  edge: string; edgeWidth: number;
  /** Outline drawn round every picture. */
  outline: string; outlineWidth: number;
  care: string; onCare: string;
  scrim: string;
  art: ArtPalette;
}>;

const art: ArtPalette = {
  sun: '#FFCE5B', sunDeep: '#F0A23A', tomato: '#EA7A52', tomatoDeep: '#B84A2E', leaf: '#65A551', leafDeep: '#3C7638',
  sky: '#62A9C4', skyDeep: '#345E78', plum: '#2F8573', plumDeep: '#17594C', cream: '#FFF9E9', creamDeep: '#EBD8B6',
  ink: '#193D38', wood: '#C48F58', woodDeep: '#8C5E38', skin: '#DA8C72', skinDeep: '#B4644C', shade: '#193D3826',
};

export const lights: Readonly<Record<LightId, LightPalette>> = {
  sunny: {
    page: { sun: '#FFD773', sky: '#CDEBEF', peach: '#FFDDC2', mint: '#CBE8DA', butter: '#FFE9AE', sage: '#DBE8C4', blush: '#FAD3C3', cream: '#FCF6E8' },
    ink: '#193D38', soft: '#21463F', onInk: '#FFF9E9',
    tile: '#FFFEFA', tileInk: '#193D38',
    chosen: '#0A5546', onChosen: '#FFFDF5', tick: '#FFD773', onTick: '#193D38',
    action: '#0A5546', onAction: '#FFFDF5',
    edge: '#193D38', edgeWidth: 0,
    outline: '#193D38', outlineWidth: 0,
    care: '#FFF1CF', onCare: '#4F3206',
    scrim: '#193D3899', art,
  },
  clear: {
    page: { sun: '#FFFFFF', sky: '#FFFFFF', peach: '#FFFFFF', mint: '#FFFFFF', butter: '#FFFFFF', sage: '#FFFFFF', blush: '#FFFFFF', cream: '#FFFFFF' },
    ink: '#0A1F1B', soft: '#1B3A34', onInk: '#FFFFFF',
    tile: '#FFFFFF', tileInk: '#0A1F1B',
    chosen: '#FFD95F', onChosen: '#0A1F1B', tick: '#0A1F1B', onTick: '#FFFFFF',
    action: '#053F33', onAction: '#FFFFFF',
    edge: '#0A1F1B', edgeWidth: 3,
    outline: '#0A1F1B', outlineWidth: 5,
    care: '#FFF1CF', onCare: '#0A1F1B',
    scrim: '#0A1F1BB3', art: { ...art, shade: '#00000000' },
  },
  evening: {
    page: { sun: '#1D3B2F', sky: '#16343F', peach: '#3A2B22', mint: '#123A31', butter: '#35311A', sage: '#22381F', blush: '#3D2A26', cream: '#142F2B' },
    ink: '#FFF5DA', soft: '#EADFC2', onInk: '#17332E',
    tile: '#FFFFFF1F', tileInk: '#FFF5DA',
    chosen: '#FFD773', onChosen: '#17332E', tick: '#17332E', onTick: '#FFD773',
    action: '#FFD773', onAction: '#17332E',
    edge: '#FFF5DA', edgeWidth: 0,
    outline: '#FFF5DA', outlineWidth: 0,
    care: '#4B3410', onCare: '#FFE9B8',
    scrim: '#071613B3', art: { ...art, ink: '#0C211D', skin: '#E09A80', shade: '#00000040', plum: '#4BA38F', plumDeep: '#2C7866', skyDeep: '#4A7E9C', leafDeep: '#4E8F48', tomatoDeep: '#C65A3C', woodDeep: '#A87648' },
  },
};

/** In clear light the big round behind each picture keeps a strong colour, so the page stays cheerful. */
export const clearDisc: Readonly<Record<PageTone, string>> = {
  sun: '#FFD95F', sky: '#B5E2EA', peach: '#FFC79E', mint: '#A9DDC4', butter: '#FFE28C', sage: '#C6DDA0', blush: '#F8BBA4', cream: '#FFE9B5',
};

/** Motion: things come into focus. They settle from slightly too big, and pages open like an iris. */
export const focus = {
  spring: { damping: 13, stiffness: 190, mass: 0.8 },
  hop: { damping: 9, stiffness: 260, mass: 0.7 },
  irisMs: 720,
  lightMs: 280,
  lightFrom: 0.5,
  calmMs: 180,
  stagger: 55,
  from: 1.14,
} as const;
