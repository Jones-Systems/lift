// Every visual value of this flow: a quiet, grown-up skin that stays out of the way of the conversation.
export const color = {
  paper: '#fcfbf7', ink: '#193d38', soft: '#4d6863', green: '#0b6957', greenDown: '#08503f', onGreen: '#ffffff',
  quiet: '#e4ecee', quietDown: '#d5e0e3', mine: '#e3ede6', line: '#d3dcdb', edge: '#7c918d', field: '#ffffff',
  accent: '#9a4a1c', accentSoft: '#f6e9df',
  deep: '#193d38', deepRaised: '#24504a', deepEdge: '#7fa39c', onDeep: '#fcfbf7', onDeepSoft: '#c3d5d0', scrim: '#193d3859', none: 'transparent',
} as const;
export const space = { none: 0, hair: 2, xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 28, gap: 40 } as const;
export const radius = { small: 10, control: 14, panel: 20, sheet: 26, round: 999 } as const;
export const stroke = { line: 1, control: 1.5, chosen: 2 } as const;
export const size = {
  target: 48, button: 52, field: 50, send: 50, icon: 22, iconSmall: 18, header: 60, art: 92, artTall: 104, setTall: 60, setWide: 92,
  dayWide: 112, dot: 10, handle: 40, handleHigh: 4, fieldMax: 116, step: 52, stepWide: 128, replyInset: 14, sheetShare: '88%', textShare: '88%', full: '100%', half: 0, personLarge: 232,
} as const;
export const type = {
  title: { fontFamily: 'Bricolage700', fontSize: 30, lineHeight: 35 },
  head: { fontFamily: 'AtkinsonNext600', fontSize: 21, lineHeight: 27 },
  strong: { fontFamily: 'AtkinsonNext600', fontSize: 18, lineHeight: 25 },
  body: { fontFamily: 'AtkinsonNext400', fontSize: 18, lineHeight: 25 },
  label: { fontFamily: 'AtkinsonNext600', fontSize: 17, lineHeight: 22 },
  small: { fontFamily: 'AtkinsonNext400', fontSize: 16, lineHeight: 22 },
  smallStrong: { fontFamily: 'AtkinsonNext600', fontSize: 16, lineHeight: 22 },
  value: { fontFamily: 'AtkinsonNext700', fontSize: 24, lineHeight: 30 },
} as const;
/** A title grows less than reading text, so it still fits a phone at the largest sizes. */
export const titleCap = 1.4;
export const fade = { pressed: 0.72, off: 0.42 } as const;
export const move = { enterMs: 190, rise: 14, sheetRise: 60 } as const;

/** The 3D person: plain training clothes, even light, one tone all round and no scenery. */
export const person = {
  main: ['#0b6957', '#0b6957', '#0b6957'], help: ['#0b6957', '#0b6957', '#0b6957'], halo: ['#0b6957', '#0b6957'],
  skin: '#c2937a', blush: '#b98772', hair: '#4a4543', face: '#3a3432',
  top: '#9fb5b6', trim: '#9fb5b6', shorts: '#4f6a70', sock: '#dfe4e2', shoe: '#e9ebe7', sole: '#c9d0cd',
  shadeTint: '#9a9490', shadow: '#0d2421', shade: 0.34, steel: '#d5dcda', plate: '#5d7672', plateInner: '#718a86', bench: '#5d7672',
} as const;
export const room = {
  deep: { sky: ['#193d38', '#193d38'], disc: '#193d38', mat: '#183a36', matEdge: '#183a36' },
  quiet: { sky: ['#e4ecee', '#e4ecee'], disc: '#e4ecee', mat: '#dce4e6', matEdge: '#dce4e6', top: '#6d8d92', trim: '#6d8d92', shorts: '#38535a' },
} as const;
export const figure = {
  layerCss: { position: 'absolute', inset: '0', overflow: 'hidden' },
  canvasCss: { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', cursor: 'grab' },
} as const;
