// Exact sizes of the marks drawn on the teacher. Colors come from `useLook().c` and `daylight/shared/tokens`.
export const mark = {
  line: 3, thin: 2, dash: '5 6', dot: 5, ring: 15, arc: 34, reach: 74, level: 34, heel: 0.05, frame: 33, turn: 520, zoom: 620, waits: 800, comes: 260,
  tag: { height: 30, borderRadius: 15 }, tagGap: 14, tagHalf: 15, hold: { width: 64, height: 64, borderRadius: 32 }, core: { width: 26, height: 26, borderRadius: 13, borderWidth: 4 }, half: 32,
} as const;
