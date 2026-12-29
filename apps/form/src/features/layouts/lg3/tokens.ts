// Colors, lettering and sizes for the ten full-screen color versions. One color means one state:
// blue-grey is getting ready, green is working, slate blue is resting, sand is done.
export const base = { paper: '#fcfbf7', ink: '#193d38', green: '#0b6957', mist: '#e4ecee', inkSoft: '#48655f', line: '#dbe2df' } as const;

export const face = { display: 'Bricolage700', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700' } as const;

export type Phase = 'today' | 'ready' | 'work' | 'rest' | 'done';
/** One state's color and what may stand on it. Every pair of text and ground is 4.5:1 or better. */
export type Tone = {
  bg: string; fg: string; soft: string; /** A quiet surface on the color. */ lift: string; /** The main button and its words. */ act: string; onAct: string; dark: boolean;
};
const onPale = { fg: base.ink, dark: false } as const, onDeep = { fg: base.paper, act: base.paper, onAct: base.ink, dark: true } as const;

export const deep: Record<Phase, Tone> = {
  today: { ...onPale, bg: '#dfe8ea', soft: '#40605b', lift: '#fcfbf7b8', act: base.green, onAct: base.paper },
  ready: { ...onPale, bg: '#bfd2d8', soft: '#2f504c', lift: '#fcfbf78c', act: base.green, onAct: base.paper },
  work: { ...onDeep, bg: '#0b5a4b', soft: '#c9e2d9', lift: '#fcfbf71f' },
  rest: { ...onDeep, bg: '#35546b', soft: '#d3dfe8', lift: '#fcfbf71f' },
  done: { ...onPale, bg: '#e6d5b2', soft: '#544c33', lift: '#fcfbf78c', act: base.ink, onAct: base.paper },
};
/** The pale set for bright rooms and daylight: dark words on light color, the same four meanings. */
export const pale: Record<Phase, Tone> = {
  today: { ...onPale, bg: '#f3f5f3', soft: base.inkSoft, lift: '#ffffffd9', act: base.green, onAct: base.paper },
  ready: { ...onPale, bg: '#e6eef0', soft: base.inkSoft, lift: '#ffffffbf', act: base.green, onAct: base.paper },
  work: { ...onPale, bg: '#cde4d8', soft: '#355951', lift: '#ffffff99', act: base.green, onAct: base.paper },
  rest: { ...onPale, bg: '#d3e0ea', soft: '#3a5560', lift: '#ffffff99', act: '#2c4a60', onAct: base.paper },
  done: { ...onPale, bg: '#f3e9d3', soft: '#5b5237', lift: '#ffffffa6', act: base.ink, onAct: base.paper },
};
export const paperTone: Tone = { ...onPale, bg: base.paper, soft: base.inkSoft, lift: base.mist, act: base.green, onAct: base.paper };

export const toneOf = (phase: Phase, light: boolean): Tone => (light ? pale : deep)[phase];

const part = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
/** One color part of the way to another. */
export const mix = (a: string, b: string, k: number): string => `#${[0, 1, 2].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * k).toString(16).padStart(2, '0')).join('')}`;

/** The 3D person: grey-haired, in plain training clothes. */
export const clothes = {
  main: ['#d9b48f', '#d08d5c', '#c46f3c'], help: ['#d9b48f', '#d08d5c', '#c46f3c'], halo: ['#c46f3c', '#c46f3c'],
  skin: '#c79373', blush: '#c08a6b', hair: '#77716b', face: '#40332e', top: '#dfe3dc', trim: '#cfd5ce', shorts: '#52646c', sock: '#e9e7df', shoe: '#eeece4', sole: '#cbc7bb',
  shadeTint: '#8f8a92', shadow: '#0c2622', shade: 0.34, steel: '#c3cbca', plate: '#33484b', plateInner: '#33484b', bench: '#33484b',
} as const;
