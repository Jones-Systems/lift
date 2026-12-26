export const settings = {
  intro: { marginTop: 4, marginBottom: 22 }, chapters: { gap: 38 }, chaptersFriendly: { gap: 16 },
  chapter: { gap: 10 }, tray: { padding: 18 },
  about: { marginTop: -4 },
  current: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 14, overflow: 'hidden' },
  covers: { width: 82, height: 74 }, cover: { position: 'absolute', width: 48, height: 64, alignItems: 'center', justifyContent: 'center' },
  coverA: { left: 0, top: 6, transform: [{ rotate: '-7deg' }] }, coverB: { left: 30, top: 3, transform: [{ rotate: '5deg' }] },
  options: { flexDirection: 'row', gap: 6, padding: 5 },
  option: { minHeight: 52, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 8 },
  example: { paddingVertical: 14, paddingHorizontal: 18, gap: 2 },
  figure: { flexDirection: 'row', alignItems: 'center', gap: 8 }, figureTight: { flexDirection: 'column', alignItems: 'stretch' }, plate: { width: 150, height: 158, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, minHeight: 56 },
  stack: { gap: 8 }, blockGap: { gap: 14 }, mini: { width: 66, gap: 4, padding: 8 }, miniBar: { height: 8, borderRadius: 3 }, miniDeep: { height: 22, borderRadius: 4 },
} as const;
