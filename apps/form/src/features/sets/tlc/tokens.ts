// Every visual value of the ten takes on talking with Coach during a workout. Three styles share one scale.
export type Style = 'standard' | 'refined' | 'clinical';

/** The steps of space and size. */
export const sp = { s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s14: 14, s16: 16, s18: 18, s20: 20, s24: 24, s28: 28, s32: 32, s40: 40, s44: 44, s48: 48, s52: 52, s56: 56, s60: 60, s64: 64, s72: 72, s96: 96 } as const;

const paper = { clear: 'transparent', white: '#ffffff' } as const;
/** Three small shifts of one app: the same neutrals and one accent each. `field` is the calm, light tone that means the microphone is on. */
export const skins = {
  standard: {
    ...paper, paper: '#fcfbf7', ink: '#193d38', soft: '#48625c', tint: '#e4ecee', tint2: '#d0dde0', field: '#d3e8df', field2: '#bcdacd', main: '#0b6957', onMain: '#ffffff', line: '#c9d5d2',
    warn: '#8a3319', onWarn: '#ffffff', warnField: '#f5e5dc', radius: 20, key: 28, titleFont: 'Bricolage700', numFont: 'Bricolage700', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', quote: 'AtkinsonNext400', lead: 1.08,
  },
  refined: {
    ...paper, paper: '#f9f7f1', ink: '#21332f', soft: '#51605a', tint: '#ebeae1', tint2: '#dcdbce', field: '#dde5d6', field2: '#c9d5c1', main: '#2c4f45', onMain: '#fdfcf7', line: '#d0cfc2',
    warn: '#7d301b', onWarn: '#fffaf6', warnField: '#f3e6dc', radius: 10, key: 12, titleFont: 'Newsreader500', numFont: 'Newsreader500', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', quote: 'NewsreaderItalic400', lead: 1.12,
  },
  clinical: {
    ...paper, paper: '#f5f8fb', ink: '#1c2f42', soft: '#4b6074', tint: '#e4ecf3', tint2: '#d0dce7', field: '#d2e4f2', field2: '#b9d3e7', main: '#1f638f', onMain: '#ffffff', line: '#c4d1dd',
    warn: '#93301f', onWarn: '#ffffff', warnField: '#f5e4df', radius: 16, key: 18, titleFont: 'SchibstedGrotesk_600SemiBold', numFont: 'SchibstedGrotesk_600SemiBold', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', quote: 'AtkinsonNext400', lead: 1.08,
  },
} as const;
export type Skin = { [K in keyof (typeof skins)['standard']]: (typeof skins)['standard'][K] extends number ? number : string };

/** Type steps: size, and how far each may grow with larger text. `far` reads from two metres. */
export const steps = {
  count: { size: 208, most: 1 }, huge: { size: 88, most: 1.05 }, far: { size: 47, most: 1.15 }, sign: { size: 32, most: 1.15 }, title: { size: 31, most: 1.3 },
  num: { size: 30, most: 1.2 }, lead: { size: 21, most: 1.5 }, body: { size: 17, most: 1.94 }, small: { size: 16, most: 1.94 },
} as const;
export type Step = keyof typeof steps;

export const k = {
  gutter: 22, target: 48, button: 56, stepper: 56, hair: 1, mark: 3, pickEdge: 2, short: 740, topTall: 50, topShort: 20, bottomTall: 22, bottomShort: 10, noteLine: 48, maxWidth: 440, maxHeight: 956, pressed: 0.7, faint: 0.38,
  signDot: 22, holdMs: 320, sheet: 24, lineHeight: 1.36, waiting: 0.6, narrowKey: 44, slimKey: 78, scrim: '59', half: '50%', slimNumber: 25, slimLine: 28,
} as const;

/** The floor under the person on the refined page. */
export const warmFloor = { mat: '#e7e5d9', matEdge: '#d9d7c8' } as const;

/** The mark left where a finger touched the body. */
export const pinDot = { width: '26px', height: '26px', borderRadius: '50%' } as const;

/** The light round the 3D person, natural skin, and calm training clothes. */
export const personLook = {
  sky: ['#e4ecee', '#e4ecee'], disc: '#e4ecee', mat: '#d6e1e3', matEdge: '#c8d5d8',
  main: ['#bb8c71', '#aa684f', '#96492f'], help: ['#bb8c71', '#b07a5e', '#a5654a'], halo: ['#ffffff', '#ffffff'],
  skin: '#bd8c6f', blush: '#b5806a', hair: '#3a312d', face: '#2b2422', top: '#6d8a8b', trim: '#628082', shorts: '#34474d', sock: '#d5dad8', shoe: '#55666a', sole: '#d5dad8',
  shadeTint: '#8a8791', shadow: '#2a474c', shade: 0.3, steel: '#b9c4c6', plate: '#42555a', plateInner: '#566a6f', bench: '#4a5b60',
};
