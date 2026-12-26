// Frame measurements for the T9 and T10 theme apps, in points.
export const stageSize = {
  start: { width: 390, height: 844 },
  maxWidth: 402,
  maxHeight: 874,
  compactBelow: 700,
  narrowBelow: 350,
  webTop: 56,
  webTopCompact: 12,
  webBottom: 26,
  webBottomCompact: 6,
} as const;
export const chromeStyle = {
  cover: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  time: { position: 'absolute', left: 0, top: 17, width: '33%', alignItems: 'center' },
  clock: { fontFamily: 'AtkinsonNext700', fontSize: 17, lineHeight: 21 },
  island: { position: 'absolute', top: 11, left: '50%', marginLeft: -61, width: 122, height: 35, borderRadius: 18, backgroundColor: '#000000' },
  icons: { position: 'absolute', right: 0, top: 21, width: '33%', alignItems: 'center' },
  home: { position: 'absolute', bottom: 8, left: '50%', marginLeft: -68, width: 136, height: 5, borderRadius: 3 },
} as const;
export const stageFill = { flex: 1, overflow: 'hidden' } as const;
