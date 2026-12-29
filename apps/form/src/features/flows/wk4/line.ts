// Where a tap lands on the number line. Kept apart from the drawing so it can be tested as plain arithmetic.
import { line } from './tokens';

/** How many steps a tap is from the middle: 0 on the number itself, 1 or 2 on a neighbour, with a sign for the side. */
export function stepsAt(fromMiddle: number, near: number, far: number): number {
  const away = Math.abs(fromMiddle);
  if (away < near / 2) return 0;
  return Math.sign(fromMiddle) * (away < (near + far) / 2 ? 1 : 2);
}

/** How many steps a flick carries on for. A finger that stopped before it let go meant the number it stopped on. */
export function carry(velocity: number, stillFor: number, near: number): number {
  if (stillFor > line.stillMs) return 0;
  return Math.max(-line.flingMost, Math.min(line.flingMost, -velocity * line.flingMs / near));
}
