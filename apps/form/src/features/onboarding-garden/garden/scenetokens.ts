// Numbers and tones that only the picture uses. The shared palette is in ../tokens.ts; these are its quieter, more
// natural relatives, so the garden reads as a botanical print rather than a set of flat icons.
import type { FlowerKind } from '../tokens';

/** Petal tones from the lit edge down to the shadow at the base. */
export type PetalInk = Readonly<{ lit: string; mid: string; low: string; deep: string; vein: string; heart: string; hint: string }>;
export const petals: Readonly<Record<FlowerKind, PetalInk>> = {
  sunflower: { lit: '#EFCD8C', mid: '#E0AE58', low: '#BE8638', deep: '#8D6029', vein: '#A67433', heart: '#46392B', hint: '#877B4C' },
  bellflower: { lit: '#B2C6D3', mid: '#83A1B7', low: '#5A7A94', deep: '#3F5B73', vein: '#4C6982', heart: '#EDE4CB', hint: '#CDD9DF' },
  poppy: { lit: '#E3A08A', mid: '#D07C62', low: '#AD543E', deep: '#7B372B', vein: '#994B38', heart: '#332F30', hint: '#A8B28E' },
  dahlia: { lit: '#F4E1D6', mid: '#E6BFAD', low: '#C9927D', deep: '#A06853', vein: '#BC8873', heart: '#B47862', hint: '#F2E6D2' },
  tulip: { lit: '#BB846B', mid: '#995A48', low: '#744034', deep: '#542D27', vein: '#6A3B31', heart: '#CFA66C', hint: '#BE9C70' },
};
/** Leaf tones: the shaded half, the lit half and the vein. Sage, olive and deep green, never one bright green. */
export type LeafInk = Readonly<{ shade: string; lit: string; vein: string }>;
export const leaves: Readonly<Record<FlowerKind, LeafInk>> = {
  sunflower: { shade: '#587862', lit: '#85A07D', vein: '#C3CEAF' },
  bellflower: { shade: '#4D7063', lit: '#7A9A86', vein: '#B6C8B6' },
  poppy: { shade: '#7C9688', lit: '#A6B9A6', vein: '#D0DACA' },
  dahlia: { shade: '#436757', lit: '#6B8C77', vein: '#ABC0A9' },
  tulip: { shade: '#71938A', lit: '#9DB6AB', vein: '#CAD8D0' },
};
export const tones = {
  evening: ['#C5D6DB', '#EFE8D7', '#F1DEBB'], morning: '#F3F0E3',
  stem: '#54765F', stemLit: '#93AB88', stemClear: '#0F4A34',
  /** Buds and the green cups behind the petals. */
  sepal: '#5F8262', sepalLit: '#91A97F', sepalMid: '#4F735B', sepalDeep: '#3E6150',
  pod: '#AAB692', podDeep: '#7A8A66', stamen: '#3A3332', pollen: '#D9B46C', seedMid: '#5C4931', seedEdge: '#67492D', seedLit: '#A99B66', seedRim: '#9C7139',
  /** Low light and mist. */
  glow: '#FFF7E2', glowWarm: '#F8E4B8', disc: '#FFFDF3', discClear: '#F6D48C', veil: '#FFFEF9', mist: '#FAF3E0', lift: '#FFF3CF',
  /** Land, furthest first: the crest and the foot of each hill. */
  ridge: ['#CFDAD7', '#E7EBE0'], hillFar: ['#C0D0C5', '#DFE6D6'], hillMid: ['#A8BDAA', '#CCD8C2'], hillNear: ['#8FAB93', '#AFC2A6'],
  woodFar: '#B2C5BD', woodMid: '#96B0A0', woodNear: '#819E8D',
  meadow: '#6A8A6D', meadowDeep: '#4B705D', meadowLit: '#A4B58C', meadowDry: '#CABF98',
  /** Ornamental grasses and dry seed heads. */
  blade: '#829C76', bladeLit: '#B3BD92', plume: '#CDB98F', plumeLit: '#EADFC0', umbel: '#F6F1E3', umbelShade: '#D5D0B4',
  /** The hazy row at the back of the border. */
  pale: '#BFCDB9', paleWarm: '#D9CCA8', paleBlue: '#BBCBD3', palePeach: '#E6CCB9',
  /** Buildings and trees, softened by distance. */
  wall: '#F1EBDF', wallShade: '#DDD3C2', roof: '#A88B7C', roofShade: '#8F7568', pane: '#94A6A8', paneWarm: '#EBD9AE', brick: '#B9A08D',
  glass: '#DFE9E4', glassShade: '#C5D5D0', glassBar: '#7C948D', glassWarm: '#F2EBD2',
  crown: '#8BA693', crownLit: '#ACC0A7', crownDeep: '#6E8D7C', trunk: '#8E7E6D',
  stone: '#BBB8AD', stoneLit: '#D9D6CB', stoneDeep: '#96938A',
  tin: '#97A8AC', tinLit: '#C9D3D3', tinDeep: '#71858B',
  wood: '#A98C6C', woodLit: '#C7AE8D', woodDeep: '#83694F',
  cane: '#CDB384', caneDeep: '#A18A5D', twine: '#DDCDA4', twineDeep: '#A39065',
  birdBack: '#8C8375', birdWing: '#706757', birdBreast: '#B67B5D', birdBreastLit: '#C99478', birdGrey: '#B1B4AE', birdBelly: '#EEE9DE', beak: '#463D34',
  firefly: '#FFF6D6', fireflyHalo: '#EBCF8E', dusk: '#4A6678',
  dew: '#F7FBFA', dewShade: '#9DB8BD', puddle: '#BCD1D3', puddleLit: '#E4EEEC', rain: '#7A9BAA', rainVeil: '#B2C2C8',
  muscari: '#7E9BB1', muscariDeep: '#5A7A94', daisy: '#F9F6EC', daisyHeart: '#C9A65F', geranium: '#DDB8A6', geraniumDeep: '#C3937D',
  cloverFlower: '#EEDDD0', cloverShade: '#CFB3A2', path: '#EDE6D2',
  soil: '#BA9A6E', soilDeep: '#9C7F57', soilLit: '#D5BC92',
} as const;
/** The small marks beside sentences: one fine line in evergreen, and one pale wash of the thing's own colour. */
export const washes = {
  line: '#2F5B4E', leaf: '#C3D3B8', earth: '#E6D6B4', stone: '#DAD6CA', tin: '#CBD7DA', wood: '#E0CDB0', grass: '#E6D8B2', clay: '#DFC3B1', glass: '#CFDFDC',
  tree: '#BFD0BF', cane: '#E2CFA6', water: '#C6DAE0', breast: '#DDB49E', dusk: '#CAD6DD', gold: '#F0D79C', seed: '#DCC4A0',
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
  head: 51, headMin: 40, headShare: 0.212,
  /** The window height at which objects are drawn at their natural size, and how far they follow it. */
  fullWindow: 236, sizeMin: 0.62, sizeMax: 1.12,
  /** Share of the window each step of experience fills. */
  reach: [0.62, 0.62, 0.8, 1],
  stemFoot: 3, stemNeck: 1.9,
  /** Distance the land keeps below the frame so a moving ground line never shows an edge. */
  spare: 60,
  dusk: 0.36,
  /** Clear air between the words above the window and the tallest welcome flower. */
  wordGap: 20,
  veilDrift: 30, veilTime: 60000,
  restBreeze: 9000, restAmount: 0.26,
  breezeSpan: 3600, breezeDelay: 760, lean: 4,
  tuck: 340, bedTuck: 460, bedRise: 2100, change: 220, arrive: 620,
  lift: 1500, /** Units across the big flower of a set. */
  bloomBox: 108, bird: 0.44, bench: 0.74, kit: 0.84, setting: 0.48,
} as const;
