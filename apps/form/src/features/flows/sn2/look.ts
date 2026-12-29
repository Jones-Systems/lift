// Colours, lettering and sizes for this flow. Paper by day, one deep tone for whatever is happening now.
import type { TextStyle } from 'react-native';

export const c = {
  paper: '#fcfbf7', ink: '#193d38', soft: '#4d6762', green: '#0b6957', mist: '#e4ecee', mistDeep: '#c9d6d8', line: '#dfe5e2',
  /** On the deep tone. */ onDeep: '#f6f5ef', onDeepSoft: '#bccdc8', deepRaise: '#2a504a', deepLine: '#547570', deepLow: '#102c28',
  accent: '#a8481f', none: 'transparent',
} as const;

/** The deep field behind the person: a little lighter while getting ready, settled while working. */
export const tone = { ready: ['#33605a', '#24504a'], work: ['#1f4842', '#153530'], rest: ['#29423f', '#1c302e'] } as const;

/** Plain training clothes in quiet greys and greens, greying hair, even light. */
export const person = {
  sky: tone.work, disc: '#7fa199', mat: tone.work[1], matEdge: tone.work[1],
  main: ['#0b6957', '#0b6957', '#0b6957'], help: ['#0b6957', '#0b6957', '#0b6957'], halo: ['#0b6957', '#0b6957'],
  skin: '#c79678', blush: '#c08c70', hair: '#716b66', face: '#3a302c', top: '#d5dcd6', trim: '#c6cfc9', shorts: '#8199a0', sock: '#c3ccca', shoe: '#eceae2', sole: '#b9c2be',
  shadeTint: '#8d8f94', shadow: '#0a211d', shade: 0.42, steel: '#c3cdca', plate: '#5d7470', plateInner: '#8ba19c', bench: '#5d7470',
} as const;

export const size = { gutter: 24, target: 48, button: 56, radius: 14, unit: 13, unitWide: 12, gap: 2, column: 18, columnUnit: 6, bigColumnUnit: 9 } as const;

export type Kind = 'title' | 'name' | 'strong' | 'body' | 'small' | 'button' | 'timer';
export const type: Record<Kind, TextStyle & { fontSize: number; lineHeight: number; cap: number }> = {
  title: { fontFamily: 'Bricolage700', fontSize: 32, lineHeight: 37, cap: 1.45, letterSpacing: -0.4 },
  timer: { fontFamily: 'AtkinsonNext600', fontSize: 28, lineHeight: 34, cap: 1.5, fontVariant: ['tabular-nums'] },
  name: { fontFamily: 'AtkinsonNext600', fontSize: 21, lineHeight: 27, cap: 1.7 },
  strong: { fontFamily: 'AtkinsonNext600', fontSize: 18, lineHeight: 24, cap: 1.94 },
  body: { fontFamily: 'AtkinsonNext400', fontSize: 17, lineHeight: 24, cap: 2.2 },
  small: { fontFamily: 'AtkinsonNext400', fontSize: 16, lineHeight: 22, cap: 2 },
  button: { fontFamily: 'AtkinsonNext600', fontSize: 18, lineHeight: 24, cap: 1.7 },
};
