// Numbers and extra tones that only the picture uses. The shared palette is in ../tokens.ts.
import type { FlowerKind } from '../tokens';

/** A lighter petal tone per flower, for the paper-cut layers. */
export const petalLight: Readonly<Record<FlowerKind, string>> = {
  sunflower: '#FFDD93', bellflower: '#A5C8DC', poppy: '#FA8C6A', dahlia: '#FED2BF', tulip: '#D07F5C',
};
/** The deepest tone, for folds and centres. */
export const petalShade: Readonly<Record<FlowerKind, string>> = {
  sunflower: '#D97F1E', bellflower: '#234A62', poppy: '#97301F', dahlia: '#C25A40', tulip: '#6A2A20',
};
export const tones = {
  evening: ['#C2DEE3', '#F9EDD3', '#FFDCA0'],
  seedDot: '#94743A', pod: '#DCEBB4', podDeep: '#94A95A', stamen: '#FFD879',
  budGreen: '#5FA45F', budDeep: '#357A4F',
  wall: '#FFFAEE', wallShade: '#F3E4CB', roof: '#D9704A', roofDeep: '#B4553A', lit: '#FFCE5B', frame: '#7A4B33', door: '#0B6957', chimney: '#C78E6C',
  glass: '#E2F3F0', glassLine: '#FFFFFF', glassShade: '#B9DDDC', glassFrame: '#2F6E66',
  treeA: '#4F9468', treeB: '#6BAA74', treeC: '#357A5A', treeDab: '#A6CD96', trunk: '#80573D',
  stone: '#CBC7B4', stoneLight: '#EBE8D9', stoneDeep: '#A5A08B',
  tin: '#6C9DBD', tinDeep: '#457793', tinLight: '#B1D0E0',
  wood: '#D9A05E', woodDeep: '#A56B3C', woodLight: '#F2C98C',
  cane: '#EDC987', caneDeep: '#BD8C48', tie: '#F2643F', tieDeep: '#C8432A',
  wing: '#F5A83C', wingB: '#6C9DBD', wingSpot: '#FFF5DA', body: '#193D38',
  robinBack: '#97755A', robinWing: '#75573F', robinBreast: '#F2643F', robinBelly: '#FFF8EA', beak: '#3E2F22',
  spadeIron: '#9FB1B2', spadeDeep: '#7A9091',
  glow: '#FFF6C4', glowHalo: '#FFCE5B', dusk: '#345E78', dew: '#EEFAFC', dewShade: '#7FB6CC', puddle: '#A9D6DF', puddleLight: '#E2F4F4',
  rain: '#5C95B4', rainCloud: '#C9D9DF', cloudShade: '#FFF7E6', morning: '#F7F0DC', mist: '#FFE6B8',
  crocus: '#A5C8DC', crocusDeep: '#6C9DBD', phlox: '#FED2BF', phloxDeep: '#F7977A',
  daisy: '#FFFEFA', cloverFlower: '#FFDFCE', path: '#FBEBC8', pathDeep: '#EFD19B',
  seedCoat: '#C08A4E', seedLight: '#E3BC82',
} as const;

export const scene = {
  /** A flower head's width in points when the window is tall, and the smallest it may become. */
  head: 62, headMin: 47, headShare: 0.255,
  /** The window height at which objects are drawn at their natural size, and how far they follow it. */
  fullWindow: 236, sizeMin: 0.62, sizeMax: 1.12,
  /** Share of the window each step of experience fills. */
  reach: [0.62, 0.62, 0.8, 1],
  stemWidth: 4.6,
  /** Distance the land keeps below the frame so a moving ground line never shows an edge. */
  spare: 60,
  haze: 190, dusk: 0.42,
  /** Clear air between the words above the window and the sun's disc, and the tallest welcome flower. */
  sunGap: 12, wordGap: 20,
  cloudDrift: 26, cloudTime: 46000,
  restBreeze: 9000, restAmount: 0.3,
  breezeSpan: 3200, breezeDelay: 620, lean: 7,
  tuck: 340, bedTuck: 460, change: 190,
  burst: 1700,
} as const;
