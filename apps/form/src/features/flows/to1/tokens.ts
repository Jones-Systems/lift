// Every visual value of the "How long have you got?" flow. Planning happens on paper; doing happens on one deep green.
export const c = {
  paper: '#fcfbf7', ink: '#193d38', soft: '#4b655f', faint: '#5f746f', green: '#0b6957', onGreen: '#ffffff', quiet: '#e4ecee', quietDeep: '#cfdcdf',
  accent: '#9a4a12', accentTint: '#f9eee3',
  deep: '#193d38', deepUp: '#2b534c', onDeep: '#fcfbf7', onDeepSoft: '#c3d4cf', deepControl: '#2a4f49', deepLine: '#7f9f98', deepEdge: '#5b7f78', clear: '#fcfbf700',
} as const;

export const font = { text: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700', title: 'Bricolage700' } as const;
/** [size, line height]. Titles grow less than reading text, so a large setting keeps words whole. */
export const type = { title: [31, 36], titleSmall: [28, 34], lead: [21, 27], name: [20, 26], body: [17, 23], small: [16, 22], stop: [22, 28], button: [19, 24], action: [17, 23], value: [24, 30], credit: [12, 16] } as const;
export const cap = { title: 1.5, titleSmall: 1.5, stop: 1.3, button: 1.6, action: 1.6, value: 1.5, credit: 1.4 } as const;
export const big = 1.4;

export const d = {
  gutter: 24, frame: 430, frameHigh: 932, tall: 780, width: 402, height: 874, topTall: 56, topShort: 22, bottomTall: 28, bottomShort: 14,
  target: 48, button: 60, radius: 30, stepper: 52, x4: 4, x6: 6, x8: 8, x10: 10, x12: 12, x16: 16, x20: 20, x24: 24, x32: 32,
  band: 14, bandRadius: 7, bandGap: 2, stops: 38, stopsBig: 48, knob: 30, knobRing: 4, ruler: 88, rulerShort: 78, narrow: 390, stageShort: 170, rulerBig: 100,
  row: 64, rowShort: 60, rowOut: 48, rowMost: 84, around: 300, warm: 35, status: 52, stage: 208, stageLeast: 150, stageBig: 180, press: 0.7, dim: 0.35, hair: 1.5, chip: 92, chipHigh: 58, say: 92, value: 48, panelRadius: 26, watch: 10,
} as const;

export const ms = { quick: 140, move: 220 } as const;

export type Tone = { sky: readonly [string, string]; floor: string; shadow: string; shade: number };
/** The two grounds the person stands on: quiet blue-grey while planning, deep green while training. */
export const tones = {
  quiet: { sky: ['#e4ecee', '#e4ecee'], floor: '#d7e1e3', shadow: '#33504f', shade: 0.26 },
  deep: { sky: ['#345e56', '#193d38'], floor: '#1e463f', shadow: '#0a201c', shade: 0.42 },
  /** The deep ground without its change of light, where large words leave the figure a small band. */
  plain: { sky: ['#193d38', '#193d38'], floor: '#193d38', shadow: '#0a201c', shade: 0.42 },
} as const satisfies Record<string, Tone>;
/** Plain training clothes in calm colours, and hair that has started to grey. */
export const wear = {
  skin: '#c08d70', blush: '#b98067', hair: '#77706a', face: '#33292a', top: '#dfe3dc', trim: '#dfe3dc', shorts: '#5f7f86', sock: '#e9e7df', shoe: '#8b9a98', sole: '#eceae2',
  shadeTint: '#8f8480', steel: '#c9d1d2', plate: '#4a5f5f', plateInner: '#6d8180', bench: '#58716f', muscle: '#c08d70',
} as const;
