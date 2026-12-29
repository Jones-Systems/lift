// What the body wears and what the weights are made of: quiet, everyday tones that read on a pale page and on a dark one.
import type { V3 } from './matrix';

export const LOOK = {
  skin: '#c2997f', flush: '#b0705c', hair: '#6b6058', grey: '#b0a89f', eye: '#3a2e29',
  shirt: '#6d7d74', shorts: '#5a4f47', sock: '#8b857b', shoe: '#3d3a38', sole: '#5e5852',
  /** What light turns into where it does not reach: a warm, dim tint rather than grey. */ shade: '#7c6a66',
  bar: '#767b7d', plate: '#45494b', hub: '#6a6f71', pad: '#5d5650', frame: '#55595a',
} as const;

/** How dark the shadow under the body is. */
export const SHADOW_DEPTH = 0.42;

export const rgb = (hex: string): V3 => {
  const h = hex.length === 4 ? `#${[...hex.slice(1)].map((c) => c + c).join('')}` : hex;
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as unknown as V3;
};
/** From 0, black, to 1, white, as the eye weighs it. */
export const lightness = (hex: string): number => { const [r, g, b] = rgb(hex); return 0.21 * r + 0.72 * g + 0.07 * b; };
