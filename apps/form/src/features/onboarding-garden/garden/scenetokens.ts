// Numbers and tones that only the picture uses. The shared palette is in ../tokens.ts; these are its quieter, more
// natural relatives, so the garden reads as a botanical print rather than a set of flat icons.
import type { FlowerKind } from '../tokens';

/** Petal tones from the lit edge down to the shadow at the base. */
export type PetalInk = Readonly<{ lit: string; mid: string; low: string; deep: string; vein: string; heart: string; hint: string }>;
export const petals: Readonly<Record<FlowerKind, PetalInk>> = {
  sunflower: { lit: '#F8D27C', mid: '#EDB44E', low: '#D08A31', deep: '#A0601F', vein: '#B9732A', heart: '#46301F', hint: '#8B7A3E' },
  bellflower: { lit: '#A3BFD2', mid: '#6E92B0', low: '#466B8B', deep: '#304F6B', vein: '#3B5D7B', heart: '#EDE3C4', hint: '#C9D8E0' },
  poppy: { lit: '#F0977A', mid: '#DE6B4C', low: '#B5432C', deep: '#7F2D22', vein: '#A33A27', heart: '#2E2A2C', hint: '#A9B48A' },
  dahlia: { lit: '#FBE3D3', mid: '#F3C4AC', low: '#DC9579', deep: '#B5674E', vein: '#D08D71', heart: '#C46F50', hint: '#F6E3C8' },
  tulip: { lit: '#D08B66', mid: '#AE573C', low: '#84392B', deep: '#5E2720', vein: '#7A3428', heart: '#E0AE6C', hint: '#C9A06A' },
};
/** Leaf tones: the shaded half, the lit half and the vein. Sage, olive and deep green, never one bright green. */
export type LeafInk = Readonly<{ shade: string; lit: string; vein: string }>;
export const leaves: Readonly<Record<FlowerKind, LeafInk>> = {
  sunflower: { shade: '#4F7A4B', lit: '#7E9F60', vein: '#B9C795' },
  bellflower: { shade: '#3F7056', lit: '#6B9774', vein: '#A9C4A6' },
  poppy: { shade: '#6E9079', lit: '#9DB79B', vein: '#CBD9C2' },
  dahlia: { shade: '#2F6249', lit: '#558262', vein: '#9DBB97' },
  tulip: { shade: '#648E80', lit: '#95B5A3', vein: '#C3D6C8' },
};
export const tones = {
  evening: ['#C2DEE3', '#F9EDD3', '#FFDCA0'], morning: '#F7F0DC',
  stem: '#4C7852', stemLit: '#8AA873', stemClear: '#0F4A34',
  /** Buds and the green cups behind the petals. */
  sepal: '#56804F', sepalLit: '#89A668', sepalMid: '#457050', sepalDeep: '#355D45',
  pod: '#A9B987', podDeep: '#75895B', stamen: '#3A3130', pollen: '#E4B45C', seedMid: '#5E4527', seedEdge: '#6A4423', seedLit: '#B3A05E', seedRim: '#A8702D',
  /** Low light and mist. */
  glow: '#FFF4D2', glowWarm: '#FFDF9E', disc: '#FFFBEC', discClear: '#FFDC8C', veil: '#FFFDF6', mist: '#FFF1D2', mistCool: '#EEF4EA',
  /** Land, furthest first: the crest and the foot of each hill. */
  ridge: ['#C9DAD2', '#E4EBDD'], hillFar: ['#B9CFBB', '#DBE5CD'], hillMid: ['#9DBC9A', '#C6D8B6'], hillNear: ['#7FA680', '#A3BF95'],
  woodFar: '#A9C3B5', woodMid: '#86AB8F', woodNear: '#6B9478',
  meadow: '#5F8A55', meadowDeep: '#3E6C4C', meadowLit: '#9BB36F', meadowDry: '#C9BC82',
  /** Ornamental grasses and dry seed heads. */
  blade: '#7D9C68', bladeLit: '#B3BF84', plume: '#D9C08C', plumeLit: '#F1E1B8', dry: '#B2935D', umbel: '#F8F1DC', umbelShade: '#D9D3AE',
  /** The hazy row at the back of the border. */
  pale: '#B9CBAF', paleWarm: '#DCCB9C', paleBlue: '#B4C8D2', palePeach: '#EBC9AE',
  /** Buildings and trees, softened by distance. */
  wall: '#F6EDDD', wallShade: '#DFD0BA', roof: '#B98068', roofShade: '#9C6A56', slate: '#8A9A9C', slateShade: '#728486', pane: '#8FA9AE', paneWarm: '#F0D59A', brick: '#C39A80',
  glass: '#DCEAE4', glassShade: '#BFD5CF', glassBar: '#6E8E86', glassWarm: '#F7EBC9',
  crown: '#7FA287', crownLit: '#A5BF9B', crownDeep: '#5E8570', trunk: '#8B7460',
  stone: '#BDB9AB', stoneLit: '#DEDACB', stoneDeep: '#918D80',
  tin: '#8FA6AE', tinLit: '#C9D6D8', tinDeep: '#637C86',
  wood: '#B08A62', woodLit: '#CFAF86', woodDeep: '#846342',
  cane: '#D2B27C', caneDeep: '#A58450', twine: '#E3CF9F', twineDeep: '#A98D58',
  wing: '#C98B45', wingLit: '#E9BE7C', wingEdge: '#5B4330', wingB: '#7C9DB6', wingBLit: '#B8CCD8', body: '#3E3A35',
  robinBack: '#8A7A66', robinWing: '#6B5C4B', robinBreast: '#D2693F', robinBreastLit: '#E58B5D', robinGrey: '#AEB3AE', robinBelly: '#F2EBDD', beak: '#40362D',
  iron: '#9AA8A8', ironDeep: '#6F8080',
  firefly: '#FFF3C2', fireflyHalo: '#F5CE78', dusk: '#345E78',
  dew: '#F4FBFB', dewShade: '#8CB4BE', puddle: '#B5D2D6', puddleLit: '#E4F1F0', rain: '#6F9BB0', rainVeil: '#A9BFC9',
  muscari: '#6E92B0', muscariDeep: '#466B8B', daisy: '#FBF6E8', daisyShade: '#E6D9BE', daisyHeart: '#D9A548', geranium: '#E9B49B', geraniumDeep: '#CE8A6C',
  cloverFlower: '#F3DDCB', cloverShade: '#D9B39B', path: '#EFE3C4',
  soil: '#C49A66', soilDeep: '#A67C4C', soilLit: '#DDBB87', seedCoat: '#9C6D3F', seedSheen: '#CFA36C',
} as const;

type Spring = Readonly<{ damping: number; stiffness: number; mass: number }>;
/** Plants have weight. Every spring here settles with less than three percent of overshoot. */
export const springs: Readonly<Record<'grow' | 'leaf' | 'open' | 'move' | 'rep', Spring>> = {
  grow: { damping: 16, stiffness: 78, mass: 0.95 },
  leaf: { damping: 13.5, stiffness: 62, mass: 0.9 },
  open: { damping: 12, stiffness: 42, mass: 0.95 },
  move: { damping: 18, stiffness: 120, mass: 0.8 },
  rep: { damping: 14.5, stiffness: 82, mass: 0.8 },
};

export const scene = {
  /** A flower head's width in points when the window is tall, and the smallest it may become. */
  head: 62, headMin: 47, headShare: 0.255,
  /** The window height at which objects are drawn at their natural size, and how far they follow it. */
  fullWindow: 236, sizeMin: 0.62, sizeMax: 1.12,
  /** Share of the window each step of experience fills. */
  reach: [0.62, 0.62, 0.8, 1],
  stemFoot: 3.9, stemNeck: 2.7,
  /** Distance the land keeps below the frame so a moving ground line never shows an edge. */
  spare: 60,
  dusk: 0.36,
  /** Clear air between the words above the window and the tallest welcome flower. */
  wordGap: 20,
  veilDrift: 30, veilTime: 60000,
  restBreeze: 9000, restAmount: 0.3,
  breezeSpan: 3600, breezeDelay: 760, lean: 5,
  tuck: 340, bedTuck: 460, bedRise: 2100, change: 220, arrive: 620,
  burst: 3400, /** Units across the big flower of a set. */
  bloomBox: 108, robin: 0.48, setting: 0.56,
} as const;
