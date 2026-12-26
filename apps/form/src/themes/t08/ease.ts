// The two ways the pen moves. A slow render can stamp the first frame before the animation began; a plain curve would run
// on backwards from there and throw the drawing far out, so both hold still until zero.

/** Lands quickly and settles. */
export function landing(t: number): number {
  'worklet';
  const left = 1 - Math.max(0, t);
  return 1 - left * left * left * left;
}

/** Sets off gently and stops gently, like a stroke of writing. */
export function stroke(t: number): number {
  'worklet';
  const on = Math.max(0, t);
  return on * on * (3 - 2 * on);
}
