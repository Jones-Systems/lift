// Placement helpers. Moving parts are views without a size: they turn and grow about their own origin, and what they
// draw hangs off them. That gives every stem, leaf and petal the right hinge without transform origins.
import type { ViewStyle } from 'react-native';
import { scene } from './scenetokens';

export const point = (left: number, top: number): ViewStyle => ({ position: 'absolute', left, top, width: 0, height: 0, overflow: 'visible' });
export const box = (left: number, top: number): ViewStyle => ({ position: 'absolute', left, top });
export const area = (left: number, top: number, width: number, height: number): ViewStyle => ({ position: 'absolute', left, top, width, height });

/** A stem's own curve: sideways offsets of a cubic from the ground (0) to the tip (1). */
export type Curve = Readonly<{ a: number; b: number; tip: number }>;
export function curveX(c: Curve, t: number): number {
  'worklet';
  const u = 1 - t;
  return 3 * u * u * t * c.a + 3 * u * t * t * c.b + t * t * t * c.tip;
}
export function curveY(t: number): number {
  'worklet';
  const u = 1 - t;
  return 3 * u * u * t * 0.33 + 3 * u * t * t * 0.67 + t * t * t;
}
/** Lean of the stem at its tip, in degrees, for a stem this tall. */
export function tipTurn(c: Curve, tall: number): number {
  'worklet';
  return (Math.atan2((c.tip - c.b) * 3, Math.max(20, tall) * 0.99) * 180) / Math.PI;
}
export const clamp = (v: number, lo: number, hi: number) => { 'worklet'; return Math.min(hi, Math.max(lo, v)); };
export const ease = (v: number) => { 'worklet'; const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); };

/** Size of everything standing on the plot for a given window, so objects shrink and grow with the glide itself. */
export const zoomOf = (win: number) => { 'worklet'; return clamp(win / scene.fullWindow, scene.sizeMin, scene.sizeMax); };
