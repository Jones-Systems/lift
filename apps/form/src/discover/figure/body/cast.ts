// A small cast of grown-ups. Different ages, skin tones and builds in the same kind of plain clothes, so the library feels
// like a room of real people. Nothing here says who a movement is for.
import type { Wear } from './surface';

/** Colours the shader asks for by name. */
export type Paint = Record<'Skin' | 'Lip' | 'Hair' | 'Brow' | 'Iris' | 'Top' | 'Legs' | 'Shoe' | 'Sole' | 'Sock', number>;
export type Person = { name: string; wear: Wear; paint: Paint; /** Grey at the temples and through the hair, 0 to 1. */ grey: number };

const long = 0.93, tee = 0.46, trousers = 0.094;
export const cast: Person[] = [
  { name: 'a', grey: 0.3, wear: { sleeve: tee, hem: trousers, waist: 0.03, bulk: -0.4, jaw: 0.02, hair: 'short', back: 0.55, years: 0.75, face: { nose: 3, wide: 0.5, chin: 1, cheeks: 2, lips: -0.5 } },
    paint: { Skin: 0xd9a583, Lip: 0xb0695c, Hair: 0x8f8b88, Brow: 0x6d655f, Iris: 0x5b6a70, Top: 0xa3afb9, Legs: 0x5a626e, Shoe: 0xa7a9a8, Sole: 0xf2efe8, Sock: 0xe6e2d9 } },
  { name: 'b', grey: 0.55, wear: { sleeve: long, hem: trousers, waist: 0.016, bulk: -0.4, jaw: 0, hair: 'cropped', back: 0.3, years: 0.6, face: { nose: -1.5, wide: 2.5, chin: 0, cheeks: 1, lips: 1.5 } },
    paint: { Skin: 0x7b4d36, Lip: 0x7a4038, Hair: 0x2b2624, Brow: 0x241c19, Iris: 0x2e211b, Top: 0xcfc6b4, Legs: 0x646a72, Shoe: 0x6b6f73, Sole: 0xe9e5dc, Sock: 0xb9b4aa } },
  { name: 'c', grey: 0.75, wear: { sleeve: tee, hem: trousers, waist: 0.018, bulk: -0.4, jaw: 0.01, hair: 'full', back: 0.35, years: 0.72, face: { nose: 2, wide: 0.5, chin: 1, cheeks: 1, lips: -0.5 } },
    paint: { Skin: 0xe3b594, Lip: 0xb8706a, Hair: 0x4a3a31, Brow: 0x4a3c33, Iris: 0x4c5a48, Top: 0xb7b0a6, Legs: 0x55606b, Shoe: 0x8b9094, Sole: 0xf4f1ea, Sock: 0xefece4 } },
  { name: 'd', grey: 0, wear: { sleeve: long, hem: trousers, waist: 0.038, bulk: -0.5, jaw: 0.04, hair: 'thin', back: 1, years: 1, face: { nose: 4, wide: 1.5, chin: 1, cheeks: 3, lips: -1 } },
    paint: { Skin: 0xc08a63, Lip: 0x9c5b4b, Hair: 0xcac6c0, Brow: 0x776a60, Iris: 0x3b2c22, Top: 0x6f7a8a, Legs: 0xb3a994, Shoe: 0x565b60, Sole: 0xe6e2d8, Sock: 0x8e8b85 } },
  { name: 'e', grey: 0.5, wear: { sleeve: tee, hem: trousers, waist: 0.02, bulk: -0.45, jaw: -0.04, hair: 'tied', back: 0, years: 0.62, face: { nose: -1, wide: 1.5, chin: -1.5, cheeks: 3, lips: 1 } },
    paint: { Skin: 0xa8714e, Lip: 0x8f4e45, Hair: 0x3a2d28, Brow: 0x33271f, Iris: 0x33241b, Top: 0xe3ddd0, Legs: 0x566170, Shoe: 0x9aa0a3, Sole: 0xf1eee6, Sock: 0xd8d3c8 } },
  { name: 'f', grey: 0, wear: { sleeve: long, hem: trousers, waist: 0.026, bulk: -0.5, jaw: -0.03, hair: 'soft', back: 0.05, years: 0.9, face: { nose: 2, wide: 0, chin: 0, cheeks: -1, lips: -1 } },
    paint: { Skin: 0xecc4a8, Lip: 0xbd7a72, Hair: 0xbdb7af, Brow: 0x9c8a7b, Iris: 0x5f7280, Top: 0x9a8f86, Legs: 0x5b616b, Shoe: 0xb8b2a7, Sole: 0xf4f1ea, Sock: 0xe6e2d9 } },
];

/** Who shows what. Neighbours in the library differ, and deep elbow bends go to people in short sleeves. */
const shows: Record<string, string> = {
  a: 'goblet-squat single-leg-calf-raise dumbbell-hinge incline-push-up reverse-fly hammer-curl overhead-triceps',
  b: 'wall-sit reverse-lunge glute-bridge supported-row suitcase-carry knee-plank',
  c: 'step-up hip-hinge floor-press overhead-press bicep-curl dead-bug',
  d: 'sit-to-stand single-leg-bridge single-leg-deadlift knee-push-up bent-over-row bird-dog',
  e: 'split-squat push-up back-lift side-raise triceps-kickback forearm-plank',
  f: 'bodyweight-squat calf-raise side-leg-lift wall-push-up standing-march',
};
const byId = new Map(cast.flatMap(person => shows[person.name].split(' ').map(id => [id, person] as const)));
/** The same person always shows the same movement. */
export const personFor = (id: string): Person => byId.get(id) ?? cast[id.length % cast.length];
/** Handle, weights, padding, frame, wood and wall. */
export const equipment = [0xc9ced1, 0x454d55, 0x8a949c, 0xaeb4b8, 0xb99a76, 0xd8dcd8] as const;
