// Exact sizes of Body and health.
export const sizes = {
  near: { scale: 2.1, mark: 0.62 }, reach: { width: 64, joint: 0.035 }, settle: { wait: 520 }, paint: { warm: 0.7 }, pointer: { cursor: 'pointer' },
  ring: { width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: 'transparent', marginLeft: -17, marginTop: -17 }, core: { width: 16, height: 16, borderRadius: 8, borderWidth: 2 }, lift: 84,
  when: { width: 132 }, line: { height: 168 }, dot: { radius: 5, ring: 2 }, stroke: 2, touch: 12, flat: { height: 96 },
  number: { width: 28, height: 28, borderRadius: 14 },
  hub: 380, hubShort: 216, pick: 430, pickShort: 300, close: 190, closeShort: 132,
} as const;
