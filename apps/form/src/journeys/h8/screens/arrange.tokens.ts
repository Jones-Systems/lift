export const row = 84, tallRow = 132;
export const arrange = {
  intro: { marginTop: 4, marginBottom: 18 }, list: { marginHorizontal: -4 },
  item: { position: 'absolute', left: 0, right: 0, height: 76 },
  tall: { height: 124 }, stackStrip: { flexDirection: 'column', alignItems: 'stretch', justifyContent: 'center', gap: 0, paddingLeft: 4 }, titleRow: { flexDirection: 'row', alignItems: 'center' }, tallHandle: { width: 48, height: 52, alignItems: 'center', justifyContent: 'center' }, right: { alignSelf: 'flex-end' },
  strip: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingRight: 6, gap: 4, overflow: 'hidden' },
  handle: { width: 52, height: 76, alignItems: 'center', justifyContent: 'center' },
  thumb: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 3 },
  moves: { flexDirection: 'row' }, step: { width: 48, height: 56, alignItems: 'center', justifyContent: 'center' }, faded: { opacity: 0.3 },
  awayTitle: { marginTop: 24, marginBottom: 8 }, awayList: { gap: 8 }, away: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingLeft: 18, paddingRight: 14 },
  dot: { width: 5, height: 5, borderRadius: 3 }, bar: { width: 6, borderRadius: 2 }, deep: { width: 42, height: 32 }, line: { width: 40, height: 9, borderRadius: 5 },
} as const;
