/** Sizes for one past page. */
export const s = {
  fill: { flex: 1 },
  front: { minHeight: 218, justifyContent: 'flex-end', paddingTop: 4 }, bloom: { position: 'absolute', right: -84, top: -20 }, bloomFriendly: { position: 'absolute', right: -46, top: -26 },
  date: { gap: 0, maxWidth: '64%' }, dayRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 }, month: { paddingBottom: 8 },
  name: { marginTop: 18, gap: 8 }, figures: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 30, rowGap: 10, marginTop: 8 },
  felt: { marginTop: 20 },
  moves: { marginTop: 30, gap: 28 }, moveTop: { flexDirection: 'row', alignItems: 'center', gap: 12 }, moveName: { flexShrink: 1, flexGrow: 1, flexBasis: 0 },
  sets: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, columnGap: 8, rowGap: 10, marginLeft: 60 }, set: { minWidth: 82, flexGrow: 1, flexShrink: 0, flexBasis: 82, maxWidth: 130 },
  setTile: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 10 },
  again: { marginTop: 36 },
  folio: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 4, paddingBottom: 6 }, side: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  sideSlot: { flexGrow: 1, flexShrink: 1, flexBasis: 0 }, sideRight: { alignItems: 'flex-end' }, sideText: { flexShrink: 1 },
} as const;
export const size = { bloom: 300, bloomFriendly: 230, spray: 48 };
