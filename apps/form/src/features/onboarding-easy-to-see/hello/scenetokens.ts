// Colours and measures of the first page: a breakfast table in low sun, and the looking glass that lies over it.
// Every colour behind words keeps 7:1 with the ink of its light, the sun and the tablecloth included.
import type { LightId, SizeStep } from '../tokens';

export type ScenePalette = Readonly<{
  sky: string; halo: string; sun: string; table: string; glow: string; shadow: string;
  mug: string; mugDeep: string; mugLit: string; mugDot: string; inside: string; coffee: string; steam: string;
  bowl: string; bowlDeep: string; bowlBand: string; bowlDot: string;
  lemon: string; lemonBack: string; lemonDeep: string; lemonLit: string; pith: string; leaf: string; leafDeep: string;
  petal: string; petalDeep: string; jug: string; jugDeep: string;
  bug: string; bugInk: string;
  shoe: string; shoeDeep: string; panel: string; panelDeep: string; wave: string; lace: string; laceDeep: string; sole: string; soleDeep: string; stitch: string; tag: string; tagInk: string;
  towel: string; towelDeep: string; stripe: string;
  bell: string; bellDeep: string; bellLit: string; grip: string;
  line: string; lineWidth: number;
  rim: string; rimDeep: string; rimLit: string; handle: string; handleDeep: string; ferrule: string; lensShadow: string; shine: string;
}>;

const sunny: ScenePalette = {
  sky: '#FFD773', halo: '#FFE296', sun: '#FFF1C6', table: '#BFE3E4', glow: '#DDF3EE', shadow: '#6FAAB05C',
  mug: '#2F7F6E', mugDeep: '#185C4E', mugLit: '#7FC4AE', mugDot: '#FFE7B3', inside: '#FFF9E9', coffee: '#7B4A2C', steam: '#FFFDF5E0',
  bowl: '#FFFBF0', bowlDeep: '#E9D9BC', bowlBand: '#345E78', bowlDot: '#EA7A52',
  lemon: '#FFD23F', lemonBack: '#FABC38', lemonDeep: '#EE9F2E', lemonLit: '#FFF1BC', pith: '#FFF9E2', leaf: '#65A551', leafDeep: '#3C7638',
  petal: '#F2906B', petalDeep: '#EA7A52', jug: '#8DBFD0', jugDeep: '#6AA3B8',
  bug: '#D94A2B', bugInk: '#12302B',
  shoe: '#FFFBF0', shoeDeep: '#E6D6BC', panel: '#EA7A52', panelDeep: '#C25B38', wave: '#2F7F6E', lace: '#2F7F6E', laceDeep: '#185C4E', sole: '#FFFFFF', soleDeep: '#DCCBAE', stitch: '#FFF9E9', tag: '#FFCE5B', tagInk: '#193D38',
  towel: '#FFFBF0', towelDeep: '#EBDCC1', stripe: '#EA7A52',
  bell: '#3F7190', bellDeep: '#274B61', bellLit: '#8FBBD1', grip: '#193D38',
  line: '#193D38', lineWidth: 0,
  rim: '#EA7A52', rimDeep: '#BE5636', rimLit: '#FFC4A6', handle: '#1F7463', handleDeep: '#0D4A3E', ferrule: '#FFCE5B', lensShadow: '#193D3838', shine: '#FFFFFFA6',
};

export const scenes: Readonly<Record<LightId, ScenePalette>> = {
  sunny,
  clear: {
    ...sunny,
    sky: '#FFFFFF', halo: '#FFFFFF00', sun: '#FFD95F', table: '#FFFFFF', glow: '#FFFFFF00', shadow: '#FFFFFF00', steam: '#FFFFFF',
    mugDeep: '#2F7F6E', jugDeep: '#8DBFD0', petalDeep: '#F2906B', lemonBack: '#FFD23F', inside: '#FFFFFF', bowl: '#FFFFFF', bowlDeep: '#FFFFFF', shoe: '#FFFFFF', shoeDeep: '#FFFFFF', sole: '#FFFFFF', soleDeep: '#FFFFFF', towel: '#FFFFFF', towelDeep: '#FFFFFF',
    line: '#0A1F1B', lineWidth: 3.4, lensShadow: '#0A1F1B00', tagInk: '#0A1F1B', bugInk: '#0A1F1B', shine: '#FFFFFFD9',
  },
  evening: {
    ...sunny,
    sky: '#1D3B2F', halo: '#3B4A2C', sun: '#8A4A2C', table: '#16343F', glow: '#3A4437', shadow: '#07161366',
    mug: '#2F8573', mugDeep: '#17594C', mugLit: '#7FC4AE', mugDot: '#F0D79A', inside: '#EBD8B6', coffee: '#4B2C1A', steam: '#F6E4C0A6',
    bowl: '#EBD8B6', bowlDeep: '#BC9F78', bowlBand: '#3A6884', bowlDot: '#D0633F', lemon: '#F9C53F', lemonBack: '#E9A934', lemonDeep: '#CB8026', lemonLit: '#FFE9A8',
    shoe: '#F0E0C2', shoeDeep: '#B69C79', panel: '#DB6C47', panelDeep: '#8E4329', wave: '#2F8573', lace: '#3B9682', laceDeep: '#17594C', sole: '#FFF1D6', soleDeep: '#AB906D',
    towel: '#EBD8B6', towelDeep: '#BC9F78', stripe: '#D0633F', bell: '#5B8CAB', bellDeep: '#325369', bellLit: '#A9CFE2', grip: '#0C211D',
    petal: '#D9704C', petalDeep: '#B9573A', jug: '#4E8097', jugDeep: '#355D70',
    rim: '#FFCE5B', rimDeep: '#C4862C', rimLit: '#FFF1C6', handle: '#DB6C47', handleDeep: '#8E4329', ferrule: '#FFF1C6', lensShadow: '#07161380', shine: '#FFFFFF59',
  },
};

/** The still life is drawn 390 wide; 0 is the far edge of the table, things stand in front of it. */
export const stage = {
  width: 390, top: 262, bottom: 262, front: 176, middle: 78, near: 260, nearTop: 20, leave: 250, sunX: 200, sunY: -36, sunR: 172, sunLeast: 84, sunGap: 8, halo: 40,
  /** The still life needs this much sky; the flowers and the steam use more when there is more. */
  sky: 132, lowHead: 160, flowers: 212, flowersLow: 82, steam: 132, steamFrom: 68, steamLeast: 0.44,
  /** Where the looking glass comes to rest: over the lemons and the ladybird. */
  restX: 198, restY: -62,
  /** Extra table below the page, so it can slide without showing its end. */
  spare: 130,
} as const;

export const lens = {
  /** Radius of the glass and how much it enlarges, per word size. */
  r: [92, 102, 110, 118] as readonly number[], zoom: [1.4, 1.55, 1.75, 1.95] as readonly number[],
  /** A small glass enlarges less, so there is still something whole to see in it. */
  window: 34, zoomLeast: 1.35,
  rim: 15, pad: 4, handle: 74, handleWidth: 30, shadowX: 9, shadowY: 14, minR: 52, lift: 1.05, clear: 6,
  glide: { damping: 15, stiffness: 52, mass: 1 }, settle: { damping: 12, stiffness: 150, mass: 0.8 }, throw: 0.12, edge: 0.08, near: 78,
  slide: { damping: 26, stiffness: 340, mass: 0.7 }, arriveMs: 1300, steamMs: 4600,
} as const;

export const wordsAt = {
  /** The greeting is set larger than any other title. */
  hello: 1.62, helloSmall: 1.4, name: 0.8, nameLeading: 1.1, lead: 1.26, leading: 0.98, tracking: -0.028, top: 18, gap: 8, stack: 12, side: 24, bottom: 10, grow: 0.88, arrive: 1.1, room: 24, guess: 0.28, footGuess: 0.29,
} as const;

export const slideColors: Readonly<Record<LightId, { track: string; end: string }>> = {
  sunny: { track: '#FFFEFA', end: '#FFD773' }, clear: { track: '#FFFFFF', end: '#FFD95F' }, evening: { track: '#28493F', end: '#3A7667' },
};

export const slide = {
  height: 86, small: 31, big: 43, button: 60, reach: 6,
  thumb: [52, 55, 58, 62] as Readonly<Record<SizeStep, number>>, letter: [21, 26, 32, 39] as Readonly<Record<SizeStep, number>>, dot: [9, 13, 17, 21] as Readonly<Record<SizeStep, number>>,
  narrow: 40, narrowThumb: 0.76, narrowDot: 0.5, narrowSide: 10, stroke: 2.5, press: 0.08, leading: 1.12, glyph: 34, link: 50, spring: { damping: 13, stiffness: 210, mass: 0.7 },
} as const;
