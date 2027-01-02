// Exact sizes of At a glance. Colors come from `useLook().c` and the shared Daylight tokens.
export const gutter = 20;
export const sizes = {
  line: { height: 48 }, titles: { gap: 14 }, titleOn: { fontSize: 34, lineHeight: 40 }, titleOff: { fontSize: 20, lineHeight: 30 }, titleLead: 1.25,
  name: { fontSize: 21, lineHeight: 26 }, figure: { fontSize: 60, lineHeight: 64 }, cue: { fontSize: 20, lineHeight: 26 }, lead: { fontSize: 24, lineHeight: 30 }, cueShort: { fontSize: 17, lineHeight: 22 }, clock: { fontSize: 40, lineHeight: 44 }, menu: { fontSize: 26, lineHeight: 34 },
  live: { width: 8, height: 8, borderRadius: 4 }, chip: { borderRadius: 22 }, pauseMark: { gap: 3 }, pauseBar: { width: 4, height: 14, borderRadius: 2 },
  rowGap: 12, pic: 54, picSmall: 48, fold: 42, foldPic: 34, runGap: 8, markGap: 4, wordGap: 18, under: { height: 3, borderRadius: 2 }, tick: { width: 1.5, height: 5, gap: 11.5 }, faint: { opacity: 0.35 }, dim: { opacity: 0.6 }, num: { height: 56 }, lastLine: { minHeight: 30 }, step: { width: 44, height: 44, borderRadius: 22 },
  bar: { borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingTop: 14 }, mini: 104, grow: 1.16, miniShort: 72, miniTight: 56, miniEdit: 80, underPic: 36, miniRest: 54, openTall: 620, openLeast: 300, foldMore: 14, person: { height: 200 }, beside: { width: 164 }, big: { height: 320 }, bigShort: { height: 240 }, dot: { width: 8, height: 8, borderRadius: 4 }, cueDotTop: 9,
  start: { minWidth: 124 }, room: { height: 220 }, peek: 20, barLabel: { width: 56 }, band: { borderTopLeftRadius: 32, borderTopRightRadius: 32 }, heart: { width: 44, height: 44, borderRadius: 22 }, meter: { height: 10, borderRadius: 5 }, meterName: { width: 112 },
  day: { width: 52 }, dayWide: { width: 72 }, tickMark: { width: 28, height: 28, borderRadius: 14 }, dayPick: { width: 52, height: 68, borderRadius: 26 }, rest: { minHeight: 44 }, day1: { minHeight: 64 },
  bars: { height: 132 }, barGap: 10, barCap: { borderTopLeftRadius: 8, borderTopRightRadius: 8 }, barLeast: 3, spark: { width: 72, height: 30 }, chart: { height: 150 }, change: { width: 62 }, weigh: { width: 190 },
  strip: { borderTopLeftRadius: 32, borderTopRightRadius: 32 }, wave: { height: 40, gap: 5 }, waveBar: { width: 4, borderRadius: 2 }, field: { minHeight: 48, borderRadius: 24 }, notice: { borderRadius: 28, minHeight: 56 }, stroke: 2.5,
  coachTall: { maxHeight: 260 }, coachShort: { maxHeight: 130 }, personShort: { height: 170 }, levelDot: { width: 9, height: 9, borderRadius: 5 }, seenDot: { width: 22, height: 22, borderRadius: 11 }, fig: 380, figShort: 250, dayMark: 44, countWide: 60, pace: { width: 210 }, dotsWide: { maxWidth: 150 }, setDot: { width: 14, height: 14, borderRadius: 7 }, countMark: { width: 48, height: 48, borderRadius: 24 }, round: { width: 36, height: 36, borderRadius: 18 }, tuck: 32, walkStep: { width: 8, height: 8, borderRadius: 4 }, talk: { height: 64, borderRadius: 32 }, talkWave: 28,
} as const;
/** Round marks: in a row, in a folded line, and the one being done. */
export const marks = { mid: 44, narrow: 38, small: 28, large: 52, largeNarrow: 44 } as const;
export const SAFE = { top: 62, bottom: 34 } as const;
