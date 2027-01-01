// Sizes, light and timing that only the first workout uses. Everything else comes from tokens.ts.
export const W = {
  mark: 28, markText: 15, markCap: 1.35, step: 8, stepGap: 4, trackCell: 48,
  setWide: 236, setWideCap: 1.08, setRoomy: 250, tightFigure: 50, tightCap: 1.1, setNarrow: 66, setHeader: 48, marksRow: 26, repMark: 8, repPitch: 26, figureColumn: 96,
  restFigure: 84, restLine: 88, restCap: 1.2, crest: 220, breath: 14, past: 1.9, swell: 0.3,
  pitch: 14, drawMark: 0.36, setGap: 1.1, lineGap: 1.5, scatter: 60,
  historyBar: 72, strip: 60, slide: 30, drop: 22, input: 96, inputCap: 1.6, short: 620, tall: 700, faint: 0.35,
} as const;
/** The light that rises while you rest, and the brighter one that passes when the work is done. */
export const LIGHT = { rest: '#CADFD5', restCrest: '#F3F8F4', done: '#D2E4DB', doneCrest: '#FCFBF0', easyRest: '#CFE2D9', easyCrest: '#F3F8F4', easyDone: '#D6E7DF', easyDoneCrest: '#FCFBF0' } as const;
/** Milliseconds, except `rest` and `more`, which are seconds of rest. */
export const PACE = { rest: 60, more: 15, tick: 250, second: 1000, breath: 5200, log: 820, swell: 700, settle: 1900, finish: 2600, dawn: 2400, slide: 340 } as const;
