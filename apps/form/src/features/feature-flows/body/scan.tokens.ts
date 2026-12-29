// The numbers only the filming screens use: how large the count is, how the framing marks and the lines over the body
// are drawn, and when each thing happens. Colours, type and the rest of the spacing come from `tone.tokens.ts`.
export const scan = {
  /** A quieter light than on the other pages: words from across the room lie on it. */
  light: { x: 0.5, y: 0.42, size: 0.6, strength: 0.66 },
  /** Below this height a screen counts as short. */
  shortBelow: 720, narrow: 360,
  /** The least room the body keeps on each screen; words give way first. */
  room: { guide: { tall: 250, short: 190 }, set: { tall: 260, short: 190 }, done: { tall: 180, short: 120 } },
  /** Words read from across the room: as large as the width allows between these two sizes. */
  loud: { most: { tall: 58, short: 44 }, least: 30, line: 1.1, perLetter: 0.545, lines: 2, track: -1 },
  /** The count, readable from three metres. `width` and `line` are shares of its size. */
  count: { most: 236, least: 120, width: 0.64, height: 0.62, line: 0.98, track: -8, swell: 0.09, noteCap: 1.4 },
  /** The left part of the filming screens holds the checks, then the count; the body has the rest. */
  side: { least: 140, gap: 10 },
  mark: { corner: 30, bend: 12, line: 2.4, pad: 14, landFrom: 1.045, ring: 13 },
  check: { size: 30, line: 2, cap: 1.45, gap: 10 },
  line: { main: 2.2, faint: 1.2, tick: 7, dot: 3.4, labelWidth: 176, labelLeast: 124, labelTall: 20, labelGap: 8 },
  steps: { height: 8, gap: 8 },
  curve: { height: { tall: 66, short: 46 }, line: 2.4, top: 4, rest: 0.9, off: 6, number: 22, waiting: 0.35, before: 0.05 },
  track: { width: 50, height: 30, pad: 3, thumb: 24, edge: 1.5 },
  dot: 9,
  sheet: { most: 0.86, mostLarge: 0.93, row: 56, field: 52, bubbleMost: '88%' as const, openerMost: '100%' as const, tail: 6, icon: 22, leadCap: 1.35, choiceCap: 1.5 },
  topRow: 56, tap: 72, dial: { width: 132 }, bottom: { tall: 138, short: 116 }, foot: 16,
  opacity: { faint: 0.55 },
  color: { rim: '#c9c4b4', back: '#26302d', face: '#5f726b', lens: '#8d938a', stand: '#a9a797' },
  motion: {
    glideMs: 1000, drawMs: 700,
    /** Stepping into view, from the press on Start. */
    nearMs: 700, arriveMs: 1500, walkMs: 2500, closerMs: 1900, backMs: 900, checkMs: 1350, turnMs: 700, quickMs: 850, holdMs: 1500, countMs: 1000, uncheckedMs: 3400,
    /** Filming. */
    introMs: 3400, betweenRepsMs: 900, wordMs: 1700, endMs: 1500, answerMs: 1100, fillMs: 420,
    penMs: 2600, penWaitMs: 450, replyMs: 900,
    /** Working out the reps ahead of time: how long to wait first, between two long pieces, and between two short ones. */
    solveWaitMs: 1800, solveQuietMs: 200, solveRestMs: 420, solveStepMs: 24, solveMs: 5,
  },
} as const;
