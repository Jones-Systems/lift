// The garden's own look, inside the family Open Mat, Harbor, Dawn and Grove share: evergreen ink and action, warm paper,
// sun golds, ember and peach, misty blue and leaf greens. Its own part is the honey-coloured earth and the five flowers.
// Every colour, size and duration the design uses starts here. `clear` is the easier-to-see look.

export type Look = 'standard' | 'clear';

export type GardenPalette = Readonly<{
  /** Text on sky and on seeds. */
  ink: string; inkSoft: string;
  /** Text on earth. */
  onEarth: string; onEarthSoft: string;
  dawn: readonly [string, string, string]; day: readonly [string, string, string];
  sun: string; sunHalo: string; cloud: string;
  hillFar: string; hillMid: string; hillNear: string;
  grass: string; grassDeep: string; grassLight: string;
  stem: string; leaf: string; leafLight: string; leafVein: string;
  earth: string; earthDeep: string; earthLight: string; root: string; pebble: string;
  /** Answer seeds. */
  seed: string; seedPressed: string; seedEdge: string; chosen: string; chosenEdge: string;
  /** The one main action. */
  act: string; actPressed: string; onAct: string;
  /** Sheets, plant labels and plan slips. */
  paper: string; paperDeep: string; paperEdge: string;
  /** The small filled question-mark buttons. */
  why: string; onWhy: string;
  care: string; careSoft: string;
  focus: string;
  flower: Readonly<Record<FlowerKind, readonly [string, string, string]>>;
}>;

export type FlowerKind = 'sunflower' | 'bellflower' | 'poppy' | 'dahlia' | 'tulip';

const flower: GardenPalette['flower'] = {
  // main petal, deep petal, heart
  sunflower: ['#FFC153', '#F09A2E', '#5A4423'],
  bellflower: ['#6C9DBD', '#345E78', '#FFECBC'],
  poppy: ['#F2643F', '#C8432A', '#193D38'],
  dahlia: ['#FBB097', '#E2795B', '#FFECBC'],
  tulip: ['#B4553A', '#86382A', '#F5A83C'],
};

const standard: GardenPalette = {
  ink: '#193D38', inkSoft: '#3F5D55',
  onEarth: '#193D38', onEarthSoft: '#2B4A43',
  dawn: ['#FFD9C2', '#FFE8C4', '#FFF5DA'], day: ['#B8DFE2', '#DDF3F0', '#FFF8E2'],
  sun: '#FFCE5B', sunHalo: '#FFECBC', cloud: '#FFFEFA',
  hillFar: '#D3E8CD', hillMid: '#ABD0A6', hillNear: '#7FB98A',
  grass: '#478740', grassDeep: '#2A7251', grassLight: '#AFCC61',
  stem: '#1F6147', leaf: '#3B8A55', leafLight: '#94BF55', leafVein: '#DCEBB4',
  earth: '#F6E2B8', earthDeep: '#EFD19B', earthLight: '#F9EBCB', root: '#D9B478', pebble: '#DFC08B',
  seed: '#FFFEFA', seedPressed: '#F1F3E6', seedEdge: '#DCC290', chosen: '#DDEFD3', chosenEdge: '#0B6957',
  act: '#0B6957', actPressed: '#084F42', onAct: '#FFFFFF',
  paper: '#FFFEFA', paperDeep: '#F3F1E2', paperEdge: '#D9D6C3',
  why: '#0B6957', onWhy: '#FFFFFF',
  care: '#A34221', careSoft: '#FFF0DF',
  focus: '#345E78',
  flower,
};

const clear: GardenPalette = {
  ...standard,
  ink: '#0A2420', inkSoft: '#17352F',
  onEarth: '#0A2420', onEarthSoft: '#0A2420',
  dawn: ['#FFF6EA', '#FFFAF0', '#FFFEFA'], day: ['#EDF8F8', '#F8FDFC', '#FFFFFF'],
  hillFar: '#E6F2E2', hillMid: '#CDE4CA', hillNear: '#9CCBA2',
  grass: '#1F6A3F', grassDeep: '#0F4A34', grassLight: '#7FAA3A',
  stem: '#0F4A34', leaf: '#1B6A3F', leafLight: '#5F9A35',
  earth: '#FFF3D6', earthDeep: '#FBE3B4', earthLight: '#FFFAEC', root: '#E8CD98', pebble: '#EBD3A3',
  seed: '#FFFFFF', seedPressed: '#EDF4EE', seedEdge: '#0A2420', chosen: '#CDEBC8', chosenEdge: '#07503F',
  act: '#07503F', actPressed: '#04382C', onAct: '#FFFFFF',
  paper: '#FFFFFF', paperDeep: '#EDF4EE', paperEdge: '#4D6A62',
  why: '#07503F',
};

export const palettes: Readonly<Record<Look, GardenPalette>> = { standard, clear };

export const font = {
  display: 'Bricolage700',
  regular: 'AtkinsonNext400', semibold: 'AtkinsonNext600', bold: 'AtkinsonNext700',
} as const;

export type TextRole = 'hero' | 'title' | 'heading' | 'body' | 'strong' | 'label' | 'small' | 'button' | 'count';
/** Every word on every screen uses one of these, so a different typeface needs a change here and nowhere else. */
export const type: Readonly<Record<TextRole, Readonly<{ size: number; line: number; track: number; face: keyof typeof font; clearSize: number; clearLine: number; display?: boolean }>>> = {
  hero: { size: 40, line: 44, track: -0.6, face: 'display', clearSize: 42, clearLine: 47, display: true },
  title: { size: 29, line: 34, track: -0.4, face: 'display', clearSize: 31, clearLine: 37, display: true },
  heading: { size: 22, line: 27, track: -0.2, face: 'display', clearSize: 24, clearLine: 30, display: true },
  body: { size: 17, line: 24, track: 0, face: 'regular', clearSize: 20, clearLine: 28 },
  strong: { size: 17, line: 23, track: 0, face: 'semibold', clearSize: 20, clearLine: 27 },
  label: { size: 15, line: 20, track: 0, face: 'bold', clearSize: 18, clearLine: 24 },
  small: { size: 15, line: 21, track: 0, face: 'regular', clearSize: 18, clearLine: 25 },
  button: { size: 18, line: 24, track: 0, face: 'bold', clearSize: 21, clearLine: 27 },
  count: { size: 38, line: 42, track: -0.6, face: 'display', clearSize: 42, clearLine: 46, display: true },
};
/** Headings stop growing here so a doubled text size still fits a word on a small phone. */
export const displayScaleCap = 1.35;

export const space = { s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s14: 14, s16: 16, s20: 20, s24: 24, s28: 28, s32: 32, s40: 40, s48: 48 } as const;

export const layout = {
  gutter: 18,
  maxWidth: 480,
  header: 48,
  target: 48,
  /** Height of the growing window between the question and the earth. */
  window: { tall: 236, medium: 190, short: 124, tallFrom: 780, mediumFrom: 690, /** Share of the screen the welcome flowers always keep. */ bed: 0.33, bedLarge: 0.42 },
  seed: { minHeight: 60, shortHeight: 52, shortGlyph: 28, gap: 10, stagger: 14, glyph: 34, edge: 1.5, chosenEdge: 2.5, padX: 14, padY: 9 },
  act: { minHeight: 58, padX: 24, radius: 29 },
  why: { size: 26, hit: 10 },
  progress: { height: 22, dot: 9 },
  sheet: { radius: 30, handleW: 44, handleH: 5, maxShare: 0.86 },
  footer: { top: 10, bottom: 14, gap: 10 },
  chip: { minHeight: 48, padX: 16, radius: 24 },
  day: { size: 44 },
  scrim: 'rgba(25, 61, 56, 0.45)',
  /** Pressed seeds sink a little into the earth. */
  press: { sink: 3, scale: 0.975 },
  settle: { drop: -14, tilt: 0 },
} as const;

/** Uneven corners, like a handful of seeds: no two neighbours share a shape. [topLeft, topRight, bottomRight, bottomLeft] */
export const seedCorners: readonly (readonly [number, number, number, number])[] = [
  [34, 24, 32, 20], [22, 34, 22, 32], [30, 20, 34, 26], [20, 32, 26, 34], [34, 28, 20, 30], [26, 34, 30, 20],
];

/** Growth and breeze. Nothing here delays a tap: every value drives an effect that starts on the tap itself. */
export const motion = {
  /** A stem drawing itself up from the ground. */
  stem: 760,
  /** Gap between one leaf unfolding and the next, up the stem. */
  leafStep: 70,
  leaf: { damping: 11, stiffness: 150, mass: 0.7 },
  petal: { damping: 13, stiffness: 120, mass: 0.8 },
  /** Seeds settling into the earth when a question arrives. */
  settle: { damping: 24, stiffness: 200, mass: 0.7 },
  settleStep: 34,
  /** One breeze passing left to right (or back) across the garden. */
  breeze: 1500,
  /** The view rising or sinking when the ground line moves. */
  camera: 520,
  light: 1200,
  rain: 1900,
  sheet: 300,
  press: 110,
  calm: 160,
} as const;
