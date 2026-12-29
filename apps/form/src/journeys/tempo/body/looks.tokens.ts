// How the 3D person is dressed and lit in Tempo: a loose tee, relaxed long trousers and plain trainers in calm colours,
// under one even studio light. The same clothes for everyone; age shows in the hair and skin.
export type Look = {
  skin: string; blush: string; hair: string; eye: string; white: string;
  top: string; trim: string; trousers: string; sock: string; shoe: string; sole: string;
  /** What light turns into where it does not reach: a warm tint, never grey. */ shade: string;
  rim: string; shadow: string; steel: string; plate: string; bench: string; wood: string;
};
const wear = {
  eye: '#2E2420', white: '#EDE6DE', top: '#E3DACA', trim: '#CFC4B1', trousers: '#6F838B', sock: '#E9E3D8', shoe: '#3E4A4D', sole: '#A3A49D',
  shade: '#8B7F86', rim: '#F6EFE2', shadow: '#0A1E20', steel: '#B9C0C0', plate: '#3A4748', bench: '#59696C', wood: '#C3A57F',
};
/** Three adults. Each movement keeps its own demonstrator, so the person never changes in the middle of an exercise. */
export const people = {
  one: { ...wear, skin: '#C08A68', blush: '#B06A52', hair: '#A7A29C' },
  two: { ...wear, skin: '#8A5A3F', blush: '#7A4532', hair: '#3A3431', top: '#C9D3CC', trim: '#B3BFB7' },
  three: { ...wear, skin: '#D5A586', blush: '#C07F68', hair: '#6B5B50', top: '#7E9C93', trim: '#6C8A81' },
} satisfies Record<string, Look>;
export type Person = keyof typeof people;
/** The head keeps the size it has on the scanned adult. */
export const HEAD_SCALE = 1;
