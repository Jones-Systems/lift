// Every visual value of this flow.
export const c = {
  paper: '#fcfbf7', ink: '#193d38', soft: '#48625d', green: '#0b6957', greenDown: '#095646', quiet: '#e4ecee', quietDown: '#d3dfe2', onDeep: '#fcfbf7', softOnDeep: '#c3d3cf', veil: '#ffffff1f', veilDown: '#ffffff33', veilLight: '#193d3812', line: '#c5d2d4', steel: '#8b9c9f', clear: '#ffffff00',
} as const;
export const font = { regular: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700', title: 'Bricolage700' } as const;
/** Size and line height. */
export const type = { body: [17, 23], small: [16, 21], strong: [18, 24], cue: [23, 28], value: [26, 32], clock: [24, 30], title: [31, 37], titleSmall: [27, 33], big: [38, 46], bigSmall: [31, 38] } as const;
/** Titles and the fixed controls stop growing here. */
export const cap = { title: 1.4, controls: 1.45, figure: 1.2 } as const;
export const k = {
  gutter: 20, width: 402, height: 874, target: 48, button: 60, buttonTight: 54, radius: 26, pill: 30, round: 24, tightBelow: 720, phoneWidest: 500, soonMs: 10_000, top: 10, barLine: 3, chip: 46, plates: 118, platesTight: 78, press: 0.7, hair: 1.5,
  s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s14: 14, s16: 16, s20: 20, s24: 24, shaft: 44, plateWide: 42, plateNarrow: 33, plateMany: 4, repRoom: 40, aside: 0.53, faded: 0.38, leastRoom: 90, wordsWide: '50%', figureWide: '46%', stageTight: 440, clockWide: 92, timeWord: 54,
} as const;
export const ms = { light: 480, swap: 240 } as const;

/** The 3D person: plain training clothes, even light, no floor mat and nothing behind. */
export const person = {
  light: '#e4ecee', deep: '#193d38',
  skin: '#bd8a6c', blush: '#a06a55', hair: '#4b4642', face: '#3a2e2a', top: '#71858a', trim: '#71858a', shorts: '#3d4c52', sock: '#4d5c61', shoe: '#5a686c', sole: '#d6dcdc',
  shadeTint: '#8d8f94', shadow: '#0c211e', shade: 0.24, steel: '#c3cbcc', plate: '#465358', plateInner: '#5b696e', bench: '#4b595e', rim: '#e8eeee',
} as const;
export const canvasCss = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', pointerEvents: 'none' } as const;
