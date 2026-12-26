/** The platform is seen at the demonstration camera's own pitch, so the figure stands on it from every side. */
export const deck = {
  tilt: 0.135, metres: 0.86, side: 9, shade: 5, under: 1.03, dim: 0.28, planks: 6, line: 1.4, margin: 10,
  /** Room for the ring of water that leaves the platform. */
  ripple: 1.9, spread: 1.1, still: 0.4, pace: 3600,
  /** Space under the figure for its controls, and where the far shore sits behind it. */
  foot: 40, shore: 0.5,
};
export const wood = { top: '#EBC38D', gap: '#D3A469', lip: '#F8DDB4', side: '#A9744A', shadow: '#0F3B36' };
export const ripple = { from: { opacity: 0.75, transform: [{ scale: 0.92 }] }, to: { opacity: 0, transform: [{ scale: 1.32 }] } };
