// Exact sizes of the "one step at a time" screens.
export const sizes = {
  person: { height: 268 }, personShort: { height: 168 }, doer: { height: 236 }, doerShort: { height: 150 },
  clock: { fontSize: 52, lineHeight: 56 }, pieces: { height: 6, borderRadius: 3 }, mark: { width: 44, height: 44, borderRadius: 22, borderWidth: 2 }, marks: { gap: 20 },
  bars: { height: 132 }, bar: { width: 44, borderRadius: 10 }, least: 6, each: 34,
  spark: { width: 5, height: 14, borderRadius: 3, left: 17.5, top: 13 }, flight: 64,
  phone: { height: 224, borderRadius: 20, borderWidth: 1 }, phoneTop: { height: 128 }, phoneTopFull: { height: 74 }, word: { height: 7, borderRadius: 4 }, go: { height: 20, borderRadius: 10 }, day: { width: 9, height: 9, borderRadius: 5 },
  choice: { borderWidth: 2 }, radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2 }, coach: { minHeight: 52, borderRadius: 26 },
  wide: { width: '100%' }, most: { width: '78%' }, half: { width: '52%' }, some: { width: '64%' },
} as const;
/** A short breath between sentences when a page is read out loud. */
export const listening = { pace: 'normal' as 'slow' | 'normal' | 'quick', gap: 0.35, again: false };
