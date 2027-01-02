// Exact sizes of this version's own parts. Colors come from `useLook().c` and `daylight/shared/tokens`.
export const gutter = 22;
export const at = {
  /** The big round shoulder of each soft sheet, and how far the next one lies over it. */
  shoulder: 40, over: 40, overShort: 32,
  band: { paddingTop: 26 }, person: 212, personShort: 132, personOpen: 268, personOpenShort: 168, personOut: { right: -6, bottom: -14 }, headLeast: 176, headLeastShort: 112, openLeast: 244, openLeastShort: 150, titleRoom: { paddingRight: 150 }, titleRoomShort: { paddingRight: 108 },
  dock: { left: 16, right: 16, bottom: 20, minHeight: 72, borderRadius: 36, padding: 8, gap: 8 }, dockRound: 56, dockRoom: 104,
  menu: { width: 48, height: 48, borderRadius: 24 }, menuBar: { width: 18, height: 2, borderRadius: 1 }, menuBars: { gap: 6 },
  rowPad: { paddingVertical: 10 }, line: 1,
  strip: { height: 56, borderRadius: 28 }, stripShort: { height: 46, borderRadius: 23 }, stripMid: { width: 112, height: 48, borderRadius: 24, margin: 4 }, stripMidShort: { width: 92, height: 38, borderRadius: 19, margin: 4 }, stripUnit: { marginLeft: 4 }, stripStep: 40, stripFine: 10,
  sheetTop: 28, sheetRound: 32, coachShare: 0.52,
  trail: { height: 26, gap: 12 }, bead: { height: 8, borderRadius: 4, gap: 3 }, beadNow: { height: 14, borderRadius: 7, gap: 3 }, piece: { gap: 1.5 }, mark: { borderRadius: 2 },
  mini: 118, miniShort: 86, panelRound: 36, pauseBar: { width: 4, height: 15, borderRadius: 2 }, pauseGap: { gap: 4 }, lastLine: { minHeight: 21 }, panelTitle: { minHeight: 50 },
  rest: { height: 6, borderRadius: 3 }, dot: { width: 7, height: 7, borderRadius: 3.5 },
  chart: { height: 132, top: 34, bottom: 30, side: 22, dot: 5, dotNow: 9, stroke: 3, tagWide: 64, tagHigh: 24, under: 14, overDot: 16 },
  bars: { height: 120 }, bar: { borderRadius: 7 }, barGap: { gap: 5 }, barLeast: 3,
  day: { width: 52 }, slab: { paddingVertical: 11, paddingHorizontal: 18, borderRadius: 22 }, swatch: { width: 14, height: 14, borderRadius: 7 }, share: { height: 10, borderRadius: 5 },
  stage: { height: 320 }, stageShort: { height: 220 }, finish: { height: 336 }, wordPicOne: 300, wordPic: 176, wordPicMany: 108, finishShort: { height: 190 }, setNo: { width: 46 }, setAmount: { width: 84 }, logLine: { minHeight: 26 },
  stepNo: { width: 24 }, wave: { height: 44, gap: 4 }, waveBar: { width: 4, borderRadius: 2 }, said: { maxWidth: '86%' as const }, input: { minHeight: 52, borderRadius: 26 }, inputTall: { minHeight: 76, borderRadius: 24 },
  pill: { minHeight: 44, borderRadius: 22 },
  headPerson: { width: 190, height: 190 }, headPersonShort: { width: 132, height: 132 }, bandPic: 104, bandPicSmall: 76,
  ring: { width: 26, height: 26, borderRadius: 13, borderWidth: 2 }, ringSquare: { borderRadius: 8 }, track: { width: 52, height: 32, borderRadius: 16, padding: 4 }, knob: { width: 24, height: 24, borderRadius: 12 }, knobOn: { marginLeft: 20 },
  restPerson: { width: 150, height: 150 }, restPersonShort: { width: 92, height: 92 },
  beadGap: { gap: 4 }, bandSmall: { width: 92, height: 92 }, placeArt: { width: 96, height: 72 }, gearArt: { width: 78, height: 62 }, gearWide: 102, stripRound: 18, stripLap: 12, wantHigh: 132,
  letters: { standard: { fontSize: 19, lineHeight: 26 }, medium: { fontSize: 24, lineHeight: 32 }, large: { fontSize: 31, lineHeight: 40 }, largest: { fontSize: 40, lineHeight: 50 } }, letterBox: { height: 72, borderRadius: 24 }, whenWide: { width: 72 }, saidWhen: { width: 120 }, figure: 400, figureShort: 260, close: 190, closeShort: 140, pingDot: { width: 36, height: 36, borderRadius: 18 }, widget: { borderRadius: 26 }, shortPerson: { width: 138, height: 138 }, minute: { width: 7, height: 26, borderRadius: 3.5 }, minuteGap: { gap: 3 },
  repDot: { width: 13, height: 13, borderRadius: 6.5, borderWidth: 1.5 }, saidDay: { width: 56 }, stand: { height: 280 }, standShort: { height: 176 }, camera: { top: 8, bottom: 8, borderWidth: 3, borderRadius: 28 },
  logSmall: { minHeight: 22 }, setNoSmall: { width: 42 }, hear: { width: 48, height: 48, borderRadius: 24, borderWidth: 2 }, hearNot: { borderRadius: 12 }, call: { paddingHorizontal: 20, borderRadius: 28 }, aid: { minHeight: 44 }, coachRoom: { maxHeight: 136 }, coachRoomTall: { maxHeight: 210 }, numbers: { minHeight: 48 }, bandPerson: 156, bandPersonShort: 104,
} as const;
export const time = { grow: 460, shrink: 380, page: 380, word: 2600, wordIn: 420, notice: 8000, say: 4500 } as const;
