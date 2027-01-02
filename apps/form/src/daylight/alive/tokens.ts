// Exact sizes of Comes alive. Colors come from `useLook().c` and the shared Daylight tokens.
export const gutter = 20;
export const SAFE = { top: 62, bottom: 34 } as const;
/** Numbers the layout is worked out from. */
export const k = {
  /** A section comes alive once its top is this far up the screen. */ near: 0.86, /** How long a number takes to count, and a chart to draw. */ count: 900, draw: 800, move: 420, quick: 220, /** From one movement to the next. */ cross: 620, /** Names stand this much higher beside a bent back. */ overBack: 64,
  line: 48, bar: 62, barLow: 12, /** Scrolled this far down, the bar gets small. */ away: 24,
  /** A person wider than this needs the whole width. */ wide: 1.12,
  hero: 316, /** Kept clear of a long number, for the person. */ beside: [84, 116], heroShort: 150, /** How far a standing person reaches up past the top of the number. */ tall: 76, tallShort: 40, clock: 8, /** The person hangs over the edge of the section below. */ over: 18,
  /** The workout's foot: one green slab down to the edge of the phone. */ slab: 104, slabShort: 76, rise: 520, trail: 40, small: 118, smallShort: 92, smallTight: 64,
  /** One week, each workout as tall as it is long. */ week: 150, weekEmpty: 40, editWeek: 196, editWeekShort: 84, weekShort: 84, /** The small words under the number never get narrower than this. */ leastWords: 104, leastShort: 140, chart: 176, chartShort: 130, weight: 64, shortHigh: 232, shortLow: 190, hint: 0.5,
  slide: 0.1, slideNumber: 0.3, /** The small words are gone after this much. */ fades: 150,
} as const;
/** The big, narrow numbers. */
export const big = { behind: 330, behindShort: 200, rest: 184, restShort: 78, giant: 168, hero: 128, large: 104, work: 76, dial: 48, mid: 58, small: 40, unit: 27, tiny: 22 } as const;
/** The narrow letters sit high in their line, so a line this much of their size holds them snugly. */
export const LINE = 0.92;
export const sizes = {
  bar: { height: 62, borderRadius: 31 }, barItem: { height: 54, borderRadius: 27 }, coach: { width: 62, height: 62, borderRadius: 31 }, barGap: 10, barWords: { fontSize: 12, lineHeight: 15 },
  initial: { width: 40, height: 40, borderRadius: 20 }, act: { minHeight: 60, borderRadius: 30 }, actSmall: { minHeight: 48, borderRadius: 24 },
  day: { height: 60 }, dayBar: { height: 4, borderRadius: 2 }, dayMark: 14, dot: { width: 6, height: 6, borderRadius: 3 },
  row: { minHeight: 56 }, rowLine: { height: 3 }, pic: 64, hair: 1, parts: { maxWidth: 174 }, face: { width: 60, height: 60, borderRadius: 30 }, tick: { width: 24, height: 24, borderRadius: 12, borderWidth: 2 }, letter: { fontSize: 25, lineHeight: 30 },
  asked: { maxWidth: '86%' }, clear: { backgroundColor: 'transparent' }, half: { opacity: 0.5 }, half2: { right: '50%' }, off: { opacity: 0.45 }, partName: { width: '31%' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28 }, notice: { borderRadius: 26, minHeight: 56 }, field: { minHeight: 52, borderRadius: 26 },
  setBar: { height: 20 }, meter: { height: 10 }, column: { borderTopLeftRadius: 5, borderTopRightRadius: 5 }, columnSay: { width: 64 }, columnName: { width: 60 }, columnNameWide: { width: 90 }, mini: { height: 32, step: 9 },
  slab: { fontSize: 30 }, slabSide: { width: 96 }, value: { maxWidth: 132 }, markFaint: { opacity: 0.35 }, markFull: { opacity: 1 }, mark: { height: 8, borderRadius: 2 }, markGap: 3, moveGap: 9, cue: { fontSize: 19, lineHeight: 26 }, cueNumber: { width: 26 }, wave: { height: 36, gap: 4 }, waveBar: { width: 4, borderRadius: 2 }, talk: { minHeight: 52, borderRadius: 26 }, faint: { opacity: 0.16 }, restPic: 104, restPicShort: 76,
  lengths: { height: 44, borderRadius: 22 }, length: { minWidth: 44, height: 44, borderRadius: 22 }, swap: { width: 130 }, cuesButton: { width: 92 }, load: { height: 44 }, veil: { opacity: 0.5 }, gone: { opacity: 0 }, monthDay: { minHeight: 56 }, monthBar: { height: 26 }, turnDot: { width: 8, height: 8, borderRadius: 4 }, turnTap: { width: 28, height: 44 }, muscle: { width: 12, height: 12, borderRadius: 6 }, amounts: { maxWidth: 420 }, liftBar: { height: 10, borderTopRightRadius: 5, borderBottomRightRadius: 5 },
  weekDay: { width: 46, height: 46, borderRadius: 23 }, weekDayNarrow: { width: 38, height: 44 }, dayName: { width: 96 },
  restMore: { width: 72, borderRadius: 24 }, restMoreSmall: { width: 52 }, round: { width: 48, height: 48, borderRadius: 24 }, roundBig: { width: 60, height: 60, borderRadius: 30 }, switch: { height: 44 }, under: { height: 3, borderRadius: 2 },
} as const;
