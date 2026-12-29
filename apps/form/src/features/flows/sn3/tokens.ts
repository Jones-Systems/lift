// Every colour, size and typeface of this flow.
export const c = {
  paper: '#fcfbf7', ink: '#193d38', soft: '#4d6862', green: '#0b6957', quiet: '#e4ecee', quietPressed: '#d6e2e4', white: '#ffffff',
  /** Sets on the bar: still to do, to do in the part you are on, and left out. */
  todo: '#cbd9da', next: '#7fa9a1', out: '#9fb1ae',
  /** Whole-screen tones: working, resting, and a part finished. */
  work: '#173b37', rest: '#2a4a57', done: '#0b6957',
  onDeep: '#fcfbf7', onDeepSoft: '#c9dad7', deepControl: '#ffffff1f', deepPressed: '#ffffff38', deepTodo: '#ffffff3d', deepNext: '#ffffff80', deepDone: '#fcfbf7',
  clear: '#ffffff00', line: '#d9e1df',
} as const;

export const font = { text: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700', display: 'Bricolage700' } as const;
export const type = {
  display: { fontFamily: font.display, fontSize: 40, lineHeight: 44 },
  title: { fontFamily: font.display, fontSize: 32, lineHeight: 38 },
  number: { fontFamily: font.bold, fontSize: 32, lineHeight: 38 },
  head: { fontFamily: font.strong, fontSize: 20, lineHeight: 26 },
  strong: { fontFamily: font.strong, fontSize: 17, lineHeight: 23 },
  body: { fontFamily: font.text, fontSize: 17, lineHeight: 23 },
  small: { fontFamily: font.text, fontSize: 16, lineHeight: 21 },
} as const;
export type Role = keyof typeof type;

export const s = { x2: 2, x4: 4, x6: 6, x8: 8, x12: 12, x16: 16, x20: 20, x24: 24, x32: 32 } as const;
export const z = {
  gutter: 20, target: 48, row: 44, button: 58, radius: 18, pill: 29, bar: 12, barThin: 8, barTall: 20, seg: 3, segGap: 3, partGap: 14, partGapThin: 9, step: 52, icon: 22, stroke: 2.4, outline: 1,
  widest: 480, chip: 56, valueWide: 92, least: 210, leastLarge: 150, top: 12, faded: 0.45, rise: 6,
} as const;
export const ms = { quick: 180, settle: 420, tone: 420 } as const;

/** The 3D person: plain training clothes and even light, on whatever tone fills the screen. */
export const clothes = {
  main: ['#8fb7ae', '#5f9a8d', '#3c7c6e'], help: ['#8fb7ae', '#5f9a8d', '#3c7c6e'], halo: ['#5f9a8d', '#5f9a8d'],
  skin: '#c2906f', blush: '#bd8868', hair: '#39302c', face: '#2c2624',
  top: '#b3c1bc', trim: '#c2906f', shorts: '#5f757b', sock: '#b3c1bc', shoe: '#74868a', sole: '#8a9a9c',
  shadeTint: '#8f8f8c', shadow: '#06191a', shade: 0.36, steel: '#c4ced0', plate: '#54696d', plateInner: '#6d8286', bench: '#54696d',
} as const;

/** Where the person is drawn once ahead of time, as plain CSS (web only). */
export const outOfSight = { position: 'fixed', left: '-100px', top: '0', width: '48px', height: '48px', visibility: 'hidden' } as const;
