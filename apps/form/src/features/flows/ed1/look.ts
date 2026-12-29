// Every colour and size of this flow. Two full-screen tones carry the state: pale while a movement is in the workout, deep
// green while another one is only being tried.
export type Tone = 'in' | 'trying';
export const tones = {
  in: { ground: '#e4ecee', ink: '#193d38', soft: '#47625d', fill: '#fcfbf7', fillInk: '#193d38', quiet: '#d3dfe1', main: '#0b6957', mainInk: '#fcfbf7', faint: '#193d3859' },
  trying: { ground: '#1d4841', ink: '#fcfbf7', soft: '#c6d6d2', fill: '#fcfbf7', fillInk: '#193d38', quiet: '#31605a', main: '#fcfbf7', mainInk: '#193d38', faint: '#fcfbf766' },
} as const;
export type Colors = (typeof tones)[Tone];
/** Marks the muscles two movements share, on the figure and beside the words. */
export const SHARED = '#e8683a';

/** The person: plain training clothes, even light, no mat and no scenery. */
export const person = {
  skin: '#c99676', blush: '#c08a6c', hair: '#77706a', face: '#3d2f2a', top: '#f1efe8', trim: '#e3e0d6', shorts: '#5f7680', sock: '#e9e7df', shoe: '#46565c', sole: '#8d999c',
  shadeTint: '#8f8f94', steel: '#c3cbcd', plate: '#3a474b', plateInner: '#56656a', bench: '#4c5b60',
} as const;
export const shadows = { in: '#29474a', trying: '#071c19' } as const;

export const font = { text: 'AtkinsonNext400', strong: 'AtkinsonNext600', title: 'Bricolage700' } as const;
export const size = { gutter: 22, target: 48, gap: 8, most: 460, changeMs: 340 } as const;
