// What the figure wears and how it is lit. Colours only read the pose, so nothing here can change a movement.
export type Rgb = readonly [number, number, number];
export type Look = {
  skin: string; /** Lips and the warmth in the face. */ flush: string; hair: string; brow: string; iris: string;
  shirt: string; trousers: string; sock: string; shoe: string; sole: string; steel: string; weight: string; seat: string;
  /** Light from above, light the floor throws back, and the lamp. As linear strength. */ sky: Rgb; ground: Rgb; lamp: Rgb;
  /** A soft light from behind that keeps dark clothes apart from a dark page. */ rim: Rgb;
  shadow: string; /** How dark the shadow on the floor is. */ shade: number;
};
const person = {
  skin: '#c79a80', flush: '#a8695a', hair: '#aaa69f', brow: '#6f675f', iris: '#4b4a40',
  shirt: '#b9a48c', trousers: '#4a5255', sock: '#3c4244', shoe: '#e7e2d8', sole: '#cfc8bb', steel: '#9aa1a2', weight: '#3a4041',
} as const;
export const LOOKS: Record<'light' | 'deep', Look> = {
  light: { ...person, seat: '#c3c8bf', sky: [0.46, 0.47, 0.48], ground: [0.3, 0.28, 0.25], lamp: [0.86, 0.82, 0.76], rim: [0.1, 0.1, 0.1], shadow: '#2b3b36', shade: 0.5 },
  deep: { ...person, seat: '#5d776e', sky: [0.44, 0.47, 0.46], ground: [0.17, 0.21, 0.19], lamp: [0.9, 0.85, 0.77], rim: [0.22, 0.25, 0.24], shadow: '#04110e', shade: 0.72 },
};
