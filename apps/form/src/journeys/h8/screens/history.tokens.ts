/** Sizes for History. */
export const s = {
  head: { paddingTop: 6, gap: 8 }, choice: { marginTop: 14 },
  month: { marginTop: 34 }, monthTop: { gap: 2, marginBottom: 10 }, card: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 8, marginTop: 18 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 100 }, rowFriendly: { flexDirection: 'row', alignItems: 'center', minHeight: 92, gap: 14 },
  garland: { width: 82, alignSelf: 'stretch', justifyContent: 'center' }, stem: { position: 'absolute', left: 0, top: 0, bottom: 0, right: 0, transformOrigin: 'top' },
  mark: { position: 'absolute', width: 72, height: 72, top: '50%', marginTop: -36 }, coin: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 0, paddingLeft: 14, paddingVertical: 12, gap: 1 }, wordsFriendly: { flexGrow: 1, flexShrink: 1, flexBasis: 0, gap: 1, paddingVertical: 10 },
  snack: { flexDirection: 'row', alignItems: 'center', minHeight: 42 }, snackFriendly: { flexDirection: 'row', alignItems: 'center', minHeight: 40, gap: 14 },
  snackWords: { flexGrow: 1, flexShrink: 1, flexBasis: 0, paddingLeft: 14, paddingVertical: 6 }, snackCoin: { width: 64, alignItems: 'center' }, bud: { position: 'absolute', left: 0, top: '50%', marginTop: -16 },
  sun: { width: 13, height: 13, borderRadius: 7 },
  more: { marginTop: 26 }, later: { marginTop: 14, alignSelf: 'flex-start', paddingHorizontal: 0 }, none: { marginTop: 40, gap: 6 },
} as const;
export const size = { mark: 72, coin: 48, garland: 82 };
