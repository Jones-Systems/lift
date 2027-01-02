// A small cast of grown-ups from their mid thirties to their mid seventies. Different ages, skin tones and builds in the same kind of plain clothes, so the library feels
// like a room of real people. Nothing here says who a movement is for.
import type { Figure } from './asset';
import type { Wear } from './surface';

/** Colors the shader asks for by name. */
export type Paint = Record<'Skin' | 'Lip' | 'Hair' | 'Brow' | 'Iris' | 'Top' | 'Legs' | 'Shoe' | 'Sole' | 'Sock', number>;
export type Person = { name: string; wear: Wear; paint: Paint; /** Gray at the temples and through the hair, 0 to 1. */ grey: number;
  /** Weight of the brows, how open the eyes are and how full the lips, as shares of the usual. */ own: [brows: number, eyes: number, lips: number] };

const long = 0.93, tee = 0.46, trousers = 0.094;
export const cast: Person[] = [
  { name: 'a', grey: 0.12, own: [1.1, 0.95, 0.9], wear: { sleeve: tee, hem: trousers, waist: 0.03, bulk: -0.4, jaw: 0.03, hair: 'short', back: 0.6, years: 0.45, full: 0.3, face: { nose: 4, wide: 1, chin: 3.5, cheeks: 1, lips: -1, mouth: 0.95 } },
    paint: { Skin: 0xd9a583, Lip: 0xb0695c, Hair: 0x5b4636, Brow: 0x54443a, Iris: 0x5b6a70, Top: 0xa3afb9, Legs: 0x5a626e, Shoe: 0xa7a9a8, Sole: 0xf2efe8, Sock: 0xe6e2d9 } },
  { name: 'b', grey: 0.3, own: [1.25, 1.05, 1.15], wear: { sleeve: long, hem: trousers, waist: 0.016, bulk: -0.4, jaw: 0.02, hair: 'cropped', back: 0.3, years: 0.55, full: 0.3, face: { nose: -2, wide: 4, chin: 1, cheeks: 2, lips: 2.5, mouth: 1.08 } },
    paint: { Skin: 0x7b4d36, Lip: 0x7a4038, Hair: 0x2b2624, Brow: 0x241c19, Iris: 0x2e211b, Top: 0xcfc6b4, Legs: 0x646a72, Shoe: 0x6b6f73, Sole: 0xe9e5dc, Sock: 0xb9b4aa } },
  { name: 'c', grey: 1, own: [0.95, 0.9, 0.85], wear: { sleeve: tee, hem: trousers, waist: 0.018, bulk: -0.4, jaw: 0.07, hair: 'short', back: 0.6, years: 0.95, full: 0.9, face: { nose: 3.5, wide: 2, chin: -1.5, cheeks: 3, lips: -1, mouth: 1.02 } },
    paint: { Skin: 0xd8a688, Lip: 0xa9716a, Hair: 0x55463c, Brow: 0x6a5c52, Iris: 0x4c5a48, Top: 0xb7b0a6, Legs: 0x55606b, Shoe: 0x8b9094, Sole: 0xf4f1ea, Sock: 0xefece4 } },
  { name: 'd', grey: 0, own: [1.3, 0.85, 0.85], wear: { sleeve: long, hem: trousers, waist: 0.038, bulk: -0.5, jaw: 0.09, hair: 'thin', back: 1, years: 1, full: 1, face: { nose: 6, wide: 3, chin: 2.5, cheeks: 3.5, lips: -1.5, mouth: 1.1 } },
    paint: { Skin: 0xc08a63, Lip: 0x9c5b4b, Hair: 0xcac6c0, Brow: 0x776a60, Iris: 0x3b2c22, Top: 0x6f7a8a, Legs: 0xb3a994, Shoe: 0x565b60, Sole: 0xe6e2d8, Sock: 0x8e8b85 } },
  { name: 'e', grey: 0.02, own: [0.9, 1.05, 1.1], wear: { sleeve: tee, hem: trousers, waist: 0.02, bulk: -0.45, jaw: -0.05, hair: 'tied', back: 0, years: 0.15, full: 0.1, face: { nose: -2, wide: 2.5, chin: -3.5, cheeks: 4.5, lips: 1.5, mouth: 0.96 } },
    paint: { Skin: 0xa8714e, Lip: 0x8f4e45, Hair: 0x2a201d, Brow: 0x33271f, Iris: 0x33241b, Top: 0xe3ddd0, Legs: 0x566170, Shoe: 0x9aa0a3, Sole: 0xf1eee6, Sock: 0xd8d3c8 } },
  { name: 'f', grey: 0.06, own: [0.7, 1, 0.75], wear: { sleeve: long, hem: trousers, waist: 0.026, bulk: -0.5, jaw: -0.07, hair: 'soft', back: 0.1, years: 0.35, full: 0, face: { nose: 3, wide: -1, chin: 2.5, cheeks: -2.5, lips: -1.5, mouth: 0.86 } },
    paint: { Skin: 0xecc4a8, Lip: 0xbd7a72, Hair: 0x8a5f43, Brow: 0x7a5a46, Iris: 0x5f7280, Top: 0x9a8f86, Legs: 0x5b616b, Shoe: 0xb8b2a7, Sole: 0xf4f1ea, Sock: 0xe6e2d9 } },
];

/** Who shows what. Neighbours in the library differ, and deep elbow bends go to people in short sleeves. */
const shows: Record<string, string> = {
  a: 'single-leg-squat toe-taps goblet-squat single-leg-calf-raise dumbbell-hinge incline-push-up reverse-fly hammer-curl overhead-triceps',
  b: 'one-arm-push-up wall-sit reverse-lunge glute-bridge supported-row suitcase-carry knee-plank',
  c: 'long-arm-back-lift step-up hip-hinge floor-press overhead-press bicep-curl dead-bug',
  d: 'single-leg-sit bodyweight-squat single-leg-bridge single-leg-deadlift knee-push-up bent-over-row bird-dog',
  e: 'bridge-march split-squat push-up back-lift side-raise triceps-kickback forearm-plank',
  f: 'plank-leg-lift sit-to-stand calf-raise side-leg-lift wall-push-up standing-march',
};
/** One person, built and painted in a design's own way, who then shows every movement. */
export type Drawn = {
  vs: string; fs: string; /** Shade where skin meets skin, distance to a muscle's edge, share of arm, share of head. */ build: (figure: Figure, names: readonly string[]) => { pos: Float32Array; nor: Float32Array; extra: Float32Array };
  swell: (row: ArrayLike<number>, bind: readonly number[][], names: readonly string[], side: string) => number[]; paint: Record<string, number[]>; /** Where the lamp stands: to the right of whoever looks, up, and toward them. */ lamp: readonly [number, number, number];
};
const byId = new Map(cast.flatMap(person => shows[person.name].split(' ').map(id => [id, person] as const)));
/**
 * What one design of the app may change about the people, set once before the first of them is drawn. Left empty, everyone looks as above.
 * The pictures kept with the app have to be drawn again in the same clothes, or they won't match the live person.
 */
export const wardrobe: {
  dress?: (person: Person) => Person; /** Colors of handle, weights, padding, frame, wood and wall. */ things?: readonly number[];
  /** Takes the place of everyone above. */ drawn?: Drawn;
  /** How far a lowered head comes back up on someone who stands or sits, 0 to 1. */ poise?: number;
  /** Strength of the lamp, 1 as usual. */ lamp?: number; /** A mat under everyone large, in this color. */ mat?: number;
} = {};
const dressed = new Map<string, Person>();
/** The same person always shows the same movement. */
export function personFor(id: string): Person {
  const who = byId.get(id) ?? (id.startsWith('check-') ? cast[2] : undefined) ?? cast[id.length % cast.length];
  if (!wardrobe.dress) return who;
  let worn = dressed.get(who.name); if (!worn) dressed.set(who.name, worn = wardrobe.dress(who)); return worn;
}
/** Handle, weights, padding, frame, wood and wall. */
export const equipment = [0xc9ced1, 0x454d55, 0x8a949c, 0xaeb4b8, 0xb99a76, 0xd8dcd8] as const;
