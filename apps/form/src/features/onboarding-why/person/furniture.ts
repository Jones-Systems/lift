// The few plain things a movement may need: a chair, a counter, a bench, a step, and a post that holds a band.
export type Furniture = { at: number[]; along: number[]; /** Half the length along `along`, half the height, half the depth. */ half: number[]; paint: 'wood' | 'metal' | 'pad' | 'rubber' | 'band'; /** A box unless it says otherwise. */ shape?: 'box' | 'rod' | 'ball' | 'bell' };
export type Bounds = { y0: number; y1: number; z0: number; z1: number; r: number };

export const COUNTER = 0.9;
export const box = (x: number, y: number, z: number, w: number, h: number, d: number, paint: Furniture['paint'] = 'wood'): Furniture => ({ at: [x, y, z], along: [1, 0, 0], half: [w / 2, h / 2, d / 2], paint });
export const SEAT = 0.45;
/** A plain wooden chair. It stands where the hips come down. */
export const chair = (z: number): Furniture[] => [
  box(0, SEAT - 0.016, z, 0.43, 0.032, 0.42), box(0, SEAT - 0.055, z + 0.17, 0.36, 0.045, 0.022), box(0, SEAT - 0.055, z - 0.17, 0.36, 0.045, 0.022),
  ...[-1, 1].flatMap((k) => [box(k * 0.185, (SEAT - 0.03) / 2, z + 0.18, 0.034, SEAT - 0.03, 0.034), box(k * 0.185, 0.43, z - 0.2, 0.034, 0.86, 0.03), box(k * 0.185, SEAT - 0.055, z, 0.022, 0.045, 0.34)]),
  box(0, 0.8, z - 0.2, 0.36, 0.11, 0.022), box(0, 0.635, z - 0.2, 0.36, 0.05, 0.018),
];
/** A counter in front of the person. */
export const counter = (z: number): Furniture[] => [box(0, COUNTER - 0.02, z + 0.25, 1.1, 0.04, 0.5), box(0, COUNTER - 0.075, z + 0.27, 0.98, 0.07, 0.42), ...[-1, 1].flatMap((k) => [0.09, 0.44].map((d) => box(k * 0.47, (COUNTER - 0.04) / 2, z + d, 0.055, COUNTER - 0.04, 0.055)))];

/** The same counter to the left of the person, its edge `x` metres from the middle. */
export const counterBeside = (x: number, z: number): Furniture[] => [box(x + 0.22, COUNTER - 0.02, z, 0.44, 0.04, 0.9), box(x + 0.23, COUNTER - 0.075, z, 0.36, 0.07, 0.78), ...[-1, 1].flatMap((k) => [0.08, 0.38].map((d) => box(x + d, (COUNTER - 0.04) / 2, z + k * 0.37, 0.055, COUNTER - 0.04, 0.055)))];
/** `on` is how far a foot travels to get onto the step, and `edge` where the step begins. */
export const STEP = { height: 0.17, on: 0.37, edge: 0.33, deep: 0.42 };
/** A low, sturdy step: a thick top on two broad legs. */
export const step = (): Furniture[] => { const { height: h, edge, deep } = STEP, z = edge + deep / 2; return [box(0, h - 0.02, z, 0.64, 0.04, deep), ...[-1, 1].map((k) => box(k * 0.28, (h - 0.04) / 2, z, 0.045, h - 0.04, deep - 0.05)), box(0, h - 0.07, z + deep / 2 - 0.05, 0.52, 0.06, 0.03)]; };
/** A flat bench, `height` metres high, under the back and the hips. */
export const bench = (height: number): Furniture[] => [box(0, height - 0.035, -0.67, 0.29, 0.07, 1.0, 'pad'), box(0, height - 0.09, -0.67, 0.07, 0.04, 0.86, 'metal'), ...[-1.02, -0.32].flatMap((z) => [box(0, (height - 0.1) / 2, z, 0.06, height - 0.1, 0.06, 'metal'), box(0, 0.02, z, 0.46, 0.04, 0.06, 'metal')])];
/** Where a band is fixed, at the height of the lower chest, and the post it is fixed to. */
export const BAND: [number, number, number] = [0, 1.14, 1.2];
export const post = (): Furniture[] => [box(0, 0.7, BAND[2] + 0.028, 0.04, 1.4, 0.04, 'metal'), box(0, 0.012, BAND[2] + 0.028, 0.36, 0.024, 0.36, 'metal')];
