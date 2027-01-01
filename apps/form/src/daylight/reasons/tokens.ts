// Exact sizes of this version's own parts. Colors come from `useLook().c` and `daylight/shared/tokens`.
export const gutter = 22;
export const at = {
  /** The big round shoulder of each soft sheet, and how far the next one lies over it. */
  shoulder: 40, over: 40, overShort: 32,
  band: { paddingTop: 26 }, person: 184, personShort: 128, personOpen: 268, personOpenShort: 168, personOut: { right: -6, bottom: -14 }, headLeast: 158, headLeastShort: 112, openLeast: 244, openLeastShort: 150, titleRoom: { paddingRight: 150 }, titleRoomShort: { paddingRight: 108 },
  dock: { left: 16, right: 16, bottom: 20, minHeight: 72, borderRadius: 36, padding: 8, gap: 8 }, dockRound: 56, dockRoom: 104,
  menu: { width: 48, height: 48, borderRadius: 24 }, menuBar: { width: 18, height: 2, borderRadius: 1 }, menuBars: { gap: 6 },
  rowPad: { paddingVertical: 10 }, line: 1, faint: 0.1,
  strip: { height: 56, borderRadius: 28 }, stripShort: { height: 46, borderRadius: 23 }, stripMid: { width: 112, height: 48, borderRadius: 24, margin: 4 }, stripMidShort: { width: 92, height: 38, borderRadius: 19, margin: 4 }, stripUnit: { marginLeft: 4 }, stripStep: 40,
  sheetTop: 28, sheetRound: 32, coachShare: 0.52, grab: { width: 40, height: 4, borderRadius: 2, marginTop: 8 },
  trail: { height: 26, gap: 12 }, bead: { height: 8, borderRadius: 4, gap: 3 }, beadNow: { height: 14, borderRadius: 7, gap: 3 }, piece: { gap: 1.5 }, mark: { borderRadius: 2 },
  mini: 118, miniShort: 86, panelRound: 36, pauseBar: { width: 4, height: 15, borderRadius: 2 }, pauseGap: { gap: 4 }, lastLine: { minHeight: 21 }, panelTitle: { minHeight: 50 },
  rest: { height: 6, borderRadius: 3 }, dot: { width: 7, height: 7, borderRadius: 3.5 },
  chart: { height: 132, top: 34, bottom: 30, side: 22, dot: 5, dotNow: 9, stroke: 3, tagWide: 64, tagHigh: 24, under: 14, overDot: 16 },
  bars: { height: 120 }, bar: { borderRadius: 7 }, barGap: { gap: 5 }, barLeast: 3,
  day: { width: 52 }, slab: { paddingVertical: 11, paddingHorizontal: 18, borderRadius: 22 }, swatch: { width: 14, height: 14, borderRadius: 7 }, share: { height: 10, borderRadius: 5 },
  stage: { height: 320 }, stageShort: { height: 220 }, finish: { height: 300 }, finishShort: { height: 190 }, body: { height: 190 }, setNo: { width: 46 }, setAmount: { width: 84 }, setLine: { minHeight: 40 }, logLine: { minHeight: 26 },
  stepNo: { width: 24 }, wave: { height: 44, gap: 4 }, waveBar: { width: 4, borderRadius: 2 }, said: { maxWidth: '86%' as const }, input: { minHeight: 52, borderRadius: 26 }, inputTall: { minHeight: 76, borderRadius: 24 },
  clockNum: { minHeight: 64 }, gone: 0.35, veil: 0.55, pill: { minHeight: 44, borderRadius: 22 }, pillTight: { paddingHorizontal: 14 }, center: '50%' as const,
} as const;
export const time = { grow: 460, shrink: 380, page: 260, word: 2600, wordIn: 420, notice: 8000, say: 4500 } as const;
