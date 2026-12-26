// Colours and measures of the first page: a breakfast table in window light, and the looking glass that lies over it.
// Muted ochre, sage, slate and terracotta. Every colour behind words keeps 7:1 with the ink of its light.
import type { LightId, SizeStep } from '../tokens';

/** One surface in the light, turning, and in the shade. */
export type Material = readonly [string, string, string];

export type ScenePalette = Readonly<{
  wall: string; pane: string; cloth: readonly [string, string]; glow: string; shadow: string; shadowAt: number;
  glaze: Material; clay: string; inside: string; tea: string; steam: string; steamAt: number;
  bowl: Material; bowlLit: string; brush: string;
  lemon: Material; lemonLit: string; lemonShade: string; pith: string; leaf: Material;
  tulip: Material; jug: Material; linen: Material;
  shoe: Material; suede: Material; inner: string; sole: string; lace: string; accent: string; stitch: string;
  rubber: Material; steel: Material;
  line: string; lineWidth: number;
  rim: string; rimDeep: string; rimLit: string; bezel: string; handle: Material; ferrule: Material; lensShadow: string; shine: string;
}>;

const sunny: ScenePalette = {
  wall: '#F2D79C', pane: '#F9EBC8', cloth: ['#D6DFD6', '#C3D0C8'], glow: '#E9EEE480', shadow: '#2F4A48', shadowAt: 0.34,
  glaze: ['#7FA093', '#4F7A6D', '#2F5449'], clay: '#C29A73', inside: '#EFE6D2', tea: '#8A5630', steam: '#FFFBEF', steamAt: 0.85,
  bowl: ['#FBF6EA', '#F0E6D3', '#CDBC9E'], bowlLit: '#FFFDF7', brush: '#48697A',
  lemon: ['#F6E08E', '#E8C250', '#C99730'], lemonLit: '#FFF6D2', lemonShade: '#94651B', pith: '#FBF3DA', leaf: ['#93A982', '#64835A', '#425E40'],
  tulip: ['#DE977A', '#C56F50', '#9A4B35'], jug: ['#A9BCC2', '#7B96A1', '#526E7B'], linen: ['#FBF6EA', '#F1E7D5', '#D3C3A6'],
  shoe: ['#FBF7EC', '#F0E8D9', '#D5C8B1'], suede: ['#B3BFB2', '#6D8791', '#4D6671'], inner: '#53625F', sole: '#FFFDF7', lace: '#FFFDF7', accent: '#BC6A4C', stitch: '#F7F0DF',
  rubber: ['#5D727A', '#42555E', '#2B3B43'], steel: ['#EDF0EC', '#B9C3C1', '#77878A'],
  line: '#193D38', lineWidth: 0,
  rim: '#24584D', rimDeep: '#143B33', rimLit: '#7FA698', bezel: '#D9B06A', handle: ['#4B7F72', '#24584D', '#143B33'], ferrule: ['#F0D9A6', '#C99F58', '#8F6A30'], lensShadow: '#193D3830', shine: '#FFFFFF8C',
};

const flat = (color: string): Material => [color, color, color];

export const scenes: Readonly<Record<LightId, ScenePalette>> = {
  sunny,
  clear: {
    ...sunny,
    wall: '#FFFFFF', pane: '#F9EACB', cloth: ['#FFFFFF', '#FFFFFF'], glow: '#FFFFFF00', shadow: '#FFFFFF', shadowAt: 0, steam: '#A9B8B4',
    glaze: flat('#5E8C7E'), inside: '#FFFFFF', bowl: flat('#FFFFFF'), bowlLit: '#FFFFFF', brush: '#34566A',
    lemon: ['#F8DC7C', '#F2CB52', '#F2CB52'], leaf: ['#C6D8B6', '#6C9060', '#6C9060'], tulip: ['#E09A7C', '#CC7555', '#CC7555'], jug: flat('#93B0BC'), linen: flat('#FFFFFF'),
    shoe: flat('#FFFFFF'), suede: ['#E3E8E0', '#8FA9B3', '#8FA9B3'], inner: '#26403B', sole: '#FFFFFF', lace: '#0A1F1B', accent: '#A9512F', stitch: '#0A1F1B',
    rubber: ['#6F8791', '#51666F', '#51666F'], steel: ['#FFFFFF', '#E3E8E8', '#93A2A6'],
    line: '#0A1F1B', lineWidth: 1.7, rim: '#0B4A3C', rimDeep: '#053F33', lensShadow: '#0A1F1B00', shine: '#FFFFFFCC',
  },
  evening: {
    ...sunny,
    wall: '#1D3B2F', pane: '#2E4C3B', cloth: ['#1B3336', '#152A2D'], glow: '#2A464266', shadow: '#050F0D', shadowAt: 0.6,
    glaze: ['#6E9A8B', '#41695D', '#213F37'], clay: '#8C6A4C', inside: '#CDBB98', tea: '#5A3820', steam: '#E9DDC0', steamAt: 0.5,
    bowl: ['#E3D5B8', '#C6B492', '#857253'], bowlLit: '#F1E6CC', brush: '#3D5B6B',
    lemon: ['#EACB74', '#CFA341', '#8F661F'], lemonLit: '#F7E6B0', lemonShade: '#4A300C', pith: '#EBDDB8', leaf: ['#8AA47C', '#55734D', '#2F4830'],
    tulip: ['#C98467', '#A85D42', '#6E3424'], jug: ['#86A0AA', '#5B7682', '#334A55'], linen: ['#D9CBAE', '#BDAC8B', '#83724F'],
    shoe: ['#E3D8C0', '#C5B79A', '#8D7F64'], suede: ['#9BA79C', '#56707A', '#374C55'], inner: '#22312E', sole: '#EADFC8', lace: '#EFE5CF', accent: '#B5644A', stitch: '#E9DDC2',
    rubber: ['#5C747E', '#3E525B', '#222F36'], steel: ['#D5DCDA', '#94A2A3', '#4F5D60'],
    rim: '#C99F58', rimDeep: '#8A6630', rimLit: '#F3DFB2', bezel: '#F0D9A6', handle: ['#A56B50', '#7D4833', '#4E2A1D'], ferrule: ['#F3DFB2', '#C99F58', '#7D5B2B'], lensShadow: '#050F0D73', shine: '#FFFFFF40',
  },
};

/** The still life is drawn 390 wide; 0 is the far edge of the table, things stand in front of it. */
export const stage = {
  width: 390, top: 262, bottom: 262, front: 176, middle: 74, near: 260, nearTop: 20, leave: 250,
  /** Window light on the wall: how high it reaches, and how far it stays below the words. */
  patch: 178, patchLeast: 56, patchGap: 24,
  /** The still life needs this much sky; the flowers and the steam use more when there is more. */
  sky: 120, flowers: 206, flowersLow: 84, flowersCut: 0.4, steam: 132, steamFrom: 56, steamLeast: 0.44,
  /** Where the looking glass comes to rest: over the lemons. */
  restX: 200, restY: -56,
  /** Extra table below the page, so it can slide without showing its end. */
  spare: 130,
} as const;

export const lens = {
  /** Radius of the glass and how much it enlarges, per word size. */
  r: [92, 102, 110, 118] as readonly number[], zoom: [1.4, 1.55, 1.75, 1.95] as readonly number[],
  /** A small glass enlarges less, so there is still something whole to see in it. */
  window: 34, zoomLeast: 1.35,
  rim: 11, bezel: 2.4, pad: 4, handle: 86, handleWidth: 21, ferrule: 20, shadowX: 7, shadowY: 11, minR: 54, lift: 1.03, clear: 6,
  glide: { damping: 17, stiffness: 52, mass: 1 }, settle: { damping: 19, stiffness: 150, mass: 0.8 }, throw: 0.12, edge: 0.08,
  slide: { damping: 26, stiffness: 340, mass: 0.7 }, arriveMs: 1300, steamMs: 5200,
} as const;

export const wordsAt = {
  /** The greeting is set larger than any other title, and less so where room is short. */
  hello: 1.56, helloRoomy: 1.42, helloSmall: 1.32, helloTight: 1.12,
  name: 0.76, nameLeading: 1.14, line: 1.26, lead: 1.26, leading: 0.98, tracking: -0.028,
  top: 16, gap: 8, tight: 1, stack: 12, side: 24, bottom: 8, grow: 0.92, arrive: 1.05, room: 24, guess: 0.3, footGuess: 0.27,
} as const;

export const slideColors: Readonly<Record<LightId, { track: string; end: string; scale: string; rule: string }>> = {
  sunny: { track: '#FFFEFA', end: '#193D3833', scale: '#193D3826', rule: '#5B726C' },
  clear: { track: '#FFFFFF', end: '#0A1F1B', scale: '#D5DEDA', rule: '#0A1F1B' },
  evening: { track: '#234239', end: '#FFF5DA4D', scale: '#FFF5DA2E', rule: '#C9C2A6' },
};

/** The size control: a fine scale that thickens the way the words do, ruled at its four stops. */
export const slide = {
  height: 72, button: 60, ring: 46, reach: 4, side: 6, thin: 3, thick: 15, scaleEnd: 10,
  thumb: [44, 46, 50, 54] as Readonly<Record<SizeStep, number>>, letter: [18, 22, 27, 33] as Readonly<Record<SizeStep, number>>, rule: [16, 21, 26, 31] as Readonly<Record<SizeStep, number>>,
  narrow: 40, narrowThumb: 0.84, narrowSide: 10, ruleWidth: 2, stroke: 1.5, press: 0.05, leading: 1.12, glyph: 28, link: 50, spring: { damping: 20, stiffness: 230, mass: 0.7 },
} as const;
