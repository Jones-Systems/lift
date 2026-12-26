export const coach = {
  openers: { gap: 10, marginTop: 14 }, opener: { minHeight: 56, paddingVertical: 13, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { minHeight: 60, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 16 }, lines: { gap: 6, marginTop: 14 },
  now: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 18, marginTop: 14, overflow: 'hidden' },
  talk: { gap: 14, marginTop: 18 }, mine: { alignSelf: 'flex-end', maxWidth: '86%', paddingVertical: 12, paddingHorizontal: 18 }, theirs: { maxWidth: '96%' },
  write: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 6, paddingLeft: 18 }, input: { flex: 1, minHeight: 52, maxHeight: 130, paddingVertical: 13, outlineWidth: 0 },
} as const;
