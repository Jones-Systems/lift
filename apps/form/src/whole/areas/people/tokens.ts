// Exact sizes of the people and Coach screens.
export const sizes = {
  faces: { snug: { ring: 50, face: 40, line: 3 },  large: { ring: 62, face: 48, line: 4 }, small: { ring: 48, face: 38, line: 3 }, tiny: { ring: 32, face: 32, line: 0 } },
  letter: { fontSize: 21, lineHeight: 26 }, letterSmall: { fontSize: 15, lineHeight: 19 }, square: { width: 44, height: 44, borderRadius: 14 }, full: { opacity: 1 },
  person: { width: '20%', minHeight: 108 }, spare: { minWidth: 48, height: 62 }, spareSnug: { minWidth: 48, height: 50 }, more: { width: 48, height: 48, borderRadius: 24 }, heartSpot: { right: -6, bottom: -4, width: 30, height: 30 }, heart: { width: 28, height: 28, borderRadius: 14 },
  bullet: { width: 7, height: 7, borderRadius: 4 }, off: { opacity: 0.45 },
  mine: { maxWidth: '86%' }, wave: { height: 60, gap: 4 }, waveBar: { borderRadius: 3, minHeight: 5 }, waveLow: 5, waveHigh: 58, talkWords: { minHeight: 62 }, dot: { width: 10, height: 10, borderRadius: 5 }, mic: { width: 52, height: 52, borderRadius: 26 },
  diffLabel: { width: 96 }, lifted: { shadowOpacity: 0.16, shadowRadius: 24, shadowOffset: { width: 0, height: 0 }, elevation: 12 },
  signSpot: { width: 36, height: 36, borderRadius: 18 }, nameIn: { fontWeight: '600' }, replyIn: { marginLeft: 44 }, replyInNarrow: { marginLeft: 20 }, edge: { width: 32 }, pill: { minHeight: 24, borderRadius: 12 },
} as const;
