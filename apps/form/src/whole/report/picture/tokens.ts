// Exact sizes of the picture report.
export const sizes = {
  badge: { width: 34, height: 34, borderRadius: 17, borderWidth: 2.5 }, badgeNumber: { fontSize: 18, lineHeight: 22 }, badgeSmall: { width: 28, height: 28, borderRadius: 14 }, badgeSmallNumber: { fontSize: 15, lineHeight: 20 },
  mark: { borderWidth: 3, borderRadius: 12 }, halo: { borderWidth: 2, borderRadius: 14 }, tint: { opacity: 0.14 }, out: 5,
  picture: { borderRadius: 18 }, closer: 1.7, room: 12, thumb: { height: 104, borderRadius: 14 }, last: { width: 132, height: 236, borderRadius: 16 }, box: { width: 26, height: 26, borderRadius: 8, borderWidth: 2 },
  choice: { minHeight: 52 }, floating: { height: 56, borderRadius: 28 }, floatRound: { width: 44, height: 44, borderRadius: 22 }, floatStop: { minHeight: 44, borderRadius: 22 }, pill: { height: 44, borderRadius: 22 },
  shadow: { shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 4 } }, hidden: { width: 1, height: 1, opacity: 0.01 }, preview: { maxHeight: 420 }, glimpse: 260, note: { minHeight: 220 }, detailName: { width: '28%' }, top: 54,
} as const;
/** Words held inside a shape grow to here and no further. */
export const MOST = 1.3;
