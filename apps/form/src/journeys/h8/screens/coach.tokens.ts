export const coach = {
  openers: { gap: 10, marginTop: 14 }, opener: { minHeight: 56, paddingVertical: 13, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 12 },
  talk: { gap: 14, marginTop: 18 }, mine: { alignSelf: 'flex-end', maxWidth: '86%', paddingVertical: 12, paddingHorizontal: 18 }, theirs: { maxWidth: '96%' },
  write: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 6, paddingLeft: 18 }, input: { flex: 1, minHeight: 52, maxHeight: 130, paddingVertical: 13, outlineWidth: 0 },
} as const;
