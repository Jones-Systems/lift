// Exact sizes of Progress, goals, check-ins, alignment and practice.
export const sizes = {
  plot: { height: 168 }, plotShort: { height: 120 }, bar: { borderTopLeftRadius: 8, borderTopRightRadius: 8, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 }, barWide: { maxWidth: 52 }, barGap: { gap: 8 }, barGapTight: { gap: 5 },
  line: { stroke: 3, dot: 4, picked: 7, ring: 3, pad: 12, guide: 1 }, scaleWords: { width: 44 },
  spark: { width: 56, height: 28, stroke: 2.5, dot: 3 },
  track: { height: 4, borderRadius: 2 }, mark: { width: 20, height: 20, borderRadius: 10 }, markWas: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 }, trackRoom: { height: 20 },
  rep: { width: 12, height: 12, borderRadius: 6 }, repSmall: { width: 8, height: 8, borderRadius: 4 }, repRow: { gap: 5 }, repRowSmall: { gap: 3 }, repDate: { width: 62 }, repDateSmall: { width: 48 },
  setColumn: { minWidth: 76 }, room: { minHeight: 150 }, roomShort: { minHeight: 112 }, clip: { width: 72, height: 72 }, clipPlay: { width: 28, height: 28, borderRadius: 14 }, view: { height: 320 },
  corner: { width: 34, height: 34 }, cornerLine: 3, frame: { top: 8, bottom: 8, left: 24, right: 24 }, dot: { width: 10, height: 10, borderRadius: 5 },
  wave: { height: 40, gap: 4 }, waveBar: { width: 4, borderRadius: 2 }, waveLow: 4, waveHigh: 34, grip: { width: 44 }, practice: { height: 220 }, practiceShort: { height: 132 }, hint: { maxWidth: 320 }, rowTall: 84,
} as const;
