// Colors, lettering and sizes for the ten full-screen color versions. The app stays light: today is paper, and only a moment
// (getting ready, a set, a rest, done) gets one calm tone, always with dark words and the app's one green for what to do next.
export const base = { paper: '#fcfbf7', ink: '#193d38', green: '#0b6957', mist: '#e4ecee', inkSoft: '#48655f', line: '#dbe2df' } as const;

export const face = { display: 'Bricolage700', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700' } as const;

export type Phase = 'today' | 'ready' | 'work' | 'rest' | 'done';
/** One state's color and what may stand on it. Every pair of words and ground is 4.5:1 or better. */
export type Tone = { bg: string; fg: string; soft: string; /** A quiet surface on the color. */ lift: string; /** The main button and its words. */ act: string; onAct: string };
const words = { fg: base.ink, act: base.green, onAct: base.paper } as const, dark = { fg: '#0f2f2a', act: '#085746', onAct: '#ffffff' } as const;

/** The usual set: blue-grey is getting ready, soft green is working, a deeper blue-grey is resting, warm paper is done. */
export const calm: Record<Phase, Tone> = {
  today: { ...words, bg: base.paper, soft: base.inkSoft, lift: base.mist }, ready: { ...words, bg: base.mist, soft: '#40605b', lift: '#fcfbf7' }, work: { ...words, bg: '#bbdacb', soft: '#2f544b', lift: '#fcfbf7b3' },
  rest: { ...words, bg: '#c3d3dd', soft: '#36535a', lift: '#fcfbf7b3' }, done: { ...words, bg: '#f1e9d8', soft: '#57533d', lift: '#fcfbf7' },
};
/** For bright rooms and daylight: close to white, with darker words. The same four meanings. */
export const bright: Record<Phase, Tone> = {
  today: { ...dark, bg: '#fefefc', soft: '#35514b', lift: '#e8eff0' }, ready: { ...dark, bg: '#f1f6f7', soft: '#35514b', lift: '#ffffff' }, work: { ...dark, bg: '#dff0e7', soft: '#2c4d45', lift: '#ffffff' },
  rest: { ...dark, bg: '#e2ebf0', soft: '#30494f', lift: '#ffffff' }, done: { ...dark, bg: '#f9f4e8', soft: '#4c4935', lift: '#ffffff' },
};
export const paperTone: Tone = calm.today;
export const toneOf = (phase: Phase, light: boolean): Tone => (light ? bright : calm)[phase];

const part = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
/** One color part of the way to another. */
export const mix = (a: string, b: string, k: number): string => `#${[0, 1, 2].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * k).toString(16).padStart(2, '0')).join('')}`;

/** 9. Tone on tone: the great number is the ground with ink stirred in, so no new color appears. 3:1 or better, as large lettering needs. */
export const numeral = (tone: Tone): string => mix(tone.bg, tone.fg, 0.64);

/** The 3D person: grey-haired, in plain training clothes. */
export const clothes = {
  main: ['#d9b48f', '#d08d5c', '#c46f3c'], help: ['#d9b48f', '#d08d5c', '#c46f3c'], halo: ['#c46f3c', '#c46f3c'],
  skin: '#c79373', blush: '#c08a6b', hair: '#77716b', face: '#40332e', top: '#e4e7e1', trim: '#d3d9d2', shorts: '#4d6068', sock: '#e9e7df', shoe: '#eeece4', sole: '#cbc7bb',
  shadeTint: '#8f8a92', shadow: '#0c2622', shade: 0.3, steel: '#c3cbca', plate: '#33484b', plateInner: '#33484b', bench: '#33484b',
} as const;
