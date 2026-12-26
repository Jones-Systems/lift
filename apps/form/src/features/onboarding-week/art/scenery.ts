// The things a movement needs around it, as soft rounded strokes and shapes in the person's own space.
import type { SceneId } from './poses';
import type { ArtTones } from './arttokens';

export type Piece = Readonly<{
  d: string;
  tone: keyof ArtTones;
  /** Stroke weight; a filled shape when missing. */
  line?: number;
  /** Left out of the easier-to-see look. */
  detail?: boolean;
}>;

type Scene = Readonly<{ shadow: readonly [number, number]; pieces: readonly Piece[] }>;

export const SCENES: Readonly<Record<SceneId, Scene>> = {
  none: { shadow: [122, 46], pieces: [] },
  chair: {
    shadow: [108, 66],
    pieces: [
      { d: 'M74 196C72 208 69 218 66 226M116 196C117 208 119 218 122 226', tone: 'propDeep', line: 7 },
      { d: 'M70 192C68 166 63 140 60 118', tone: 'prop', line: 10 },
      { d: 'M68 196L118 196', tone: 'prop', line: 10 },
      { d: 'M74 191L116 191', tone: 'propTop', line: 5 },
    ],
  },
  'chair-back': {
    shadow: [144, 72],
    pieces: [
      { d: 'M160 190C158 206 154 218 151 226M204 190C205 206 208 218 211 226', tone: 'propDeep', line: 7 },
      { d: 'M158 186C154 166 149 148 146 131', tone: 'prop', line: 10 },
      { d: 'M158 190L206 190', tone: 'prop', line: 10 },
      { d: 'M166 185L204 185', tone: 'propTop', line: 5 },
    ],
  },
  counter: {
    shadow: [134, 92],
    pieces: [
      { d: 'M188 138L212 138C218 138 221 141 221 147L221 218C221 225 218 228 211 228L190 228C184 228 181 225 181 218L181 147C181 141 183 138 188 138Z', tone: 'prop' },
      { d: 'M191 166C191 174 191 180 191 186', tone: 'propDeep', line: 4, detail: true },
      { d: 'M175 136L223 136', tone: 'propTop', line: 11 },
    ],
  },
  bench: {
    shadow: [140, 78],
    pieces: [
      { d: 'M158 192C157 206 154 217 151 226M200 192C201 206 204 217 207 226', tone: 'propDeep', line: 7 },
      { d: 'M150 189L208 189', tone: 'prop', line: 14 },
      { d: 'M154 185L204 185', tone: 'propTop', line: 5 },
    ],
  },
  step: {
    shadow: [146, 80],
    pieces: [
      { d: 'M136 206L196 206C202 206 205 209 206 214L208 222C209 227 206 229 201 229L131 229C126 229 123 227 124 222L126 214C127 209 130 206 136 206Z', tone: 'prop' },
      { d: 'M134 206L198 206', tone: 'propTop', line: 9 },
    ],
  },
  post: {
    shadow: [146, 88],
    pieces: [
      { d: 'M196 227C202 223 222 223 228 227', tone: 'propDeep', line: 7 },
      { d: 'M212 224C213 180 212 130 212 92', tone: 'prop', line: 10 },
      { d: 'M207 112L217 112', tone: 'propDeep', line: 7 },
    ],
  },
  mat: {
    shadow: [122, 88],
    pieces: [
      { d: 'M41 225.5C39.5 220.5 30.5 221 30.5 227C30.5 231.5 35 232 42 232L211 232', tone: 'mat', line: 6 },
      { d: 'M46 229.6L208 229.6', tone: 'matDeep', line: 1.6, detail: true },
    ],
  },
};
