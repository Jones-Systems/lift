export const sizes = {
  avatar: { width: 48, height: 48, borderRadius: 24 }, tile: { minHeight: 104 }, pics: { marginLeft: -6 }, signIn: { height: 52 },
  swatch: { height: 44, borderRadius: 12 }, choice: { borderWidth: 2 }, letters: { standard: { fontSize: 20, lineHeight: 52 }, medium: { fontSize: 23, lineHeight: 52 }, large: { fontSize: 27, lineHeight: 52 }, largest: { fontSize: 39, lineHeight: 52 } },
  words: { width: '46%' }, fewer: { width: '32%' }, restBar: { height: 6, borderRadius: 3 }, dot: { width: 14, height: 14, borderRadius: 7 }, stem: { width: 2, left: 6, top: 22, bottom: -6 }, step: { width: 28, height: 28, borderRadius: 14 },
  line: { height: 32 }, mini: { borderRadius: 24 }, miniTop: { height: 76 }, miniStart: { width: 92, height: 24, borderRadius: 12 }, miniRow: { minHeight: 40, borderRadius: 12 }, buttonSpace: { paddingRight: 64 }, table: { width: 56 },
} as const;
/** The sign-in pictures come in two widths. This is the smallest room the wide one needs. */
export const WIDE = 340;
