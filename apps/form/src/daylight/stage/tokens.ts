// Exact sizes of this version. Colors come from `useLook().c` and `../shared/tokens`.
export const k = {
  /** The stage's own row under the clock, always in view: Coach, pause, the way back to a workout. */ strip: 52, edge: 52, mini: 96, miniShort: 60, gap: 12, square: 24,
  /** Panel heights as a share of the screen. */ half: 0.57, lowMost: 96, /** On a small phone with large words the set and its button come before the person. */ lowMostTight: 52, captions: 128, captionWords: 1.05, tightWords: 1.15, step: 150, stepShort: 56, /** The most of the screen the lowest panel takes, so the person keeps the rest. */ fit: { low: { short: 0.56, tall: 0.62 }, half: { short: 0.52, tall: 0.5 }, most: 0.66 }, air: 10, side: 16, wide: 1.24, right: 76,
  /** How the words on the stage shrink as the panel comes up. */ say: { half: 0.76, full: 0.6 },
  swipe: 52, flick: 0.45, moves: 300, quick: 160, away: 0.42, /** One person walks off, then the next walks on. */ off: 220, on: 300, /** The one who leaves stays solid this long, so the stage never looks empty. */ holds: 140, aside: 0.3, /** How long the next one gets to be drawn, at least and at most. */ ready: 60, readyMost: 2500, /** Close to one place: how much larger, and how far across. */ near: 1.75, nearX: 0.72, /** On a small phone: rings, and how far the words on the stage may grow. The same words are on the panel. */ ringShort: 0.66, titleMost: 1.25, slim: 48,
  figure: 56, cast: 68, figureSmall: 50, lineup: 72, day: 46, dayWide: 62, chart: 104, chartShort: 76, bars: 124, barsShort: 84,
} as const;
export const sizes = {
  handle: { width: 36, height: 5, borderRadius: 3, top: 7 }, word: { minHeight: 52, paddingTop: 10 }, chevron: { width: 48, height: 52 }, further: { width: 32, height: 52, borderLeftWidth: 1 },
  round: { width: 48, height: 48, borderRadius: 24 }, pausing: { height: 48, borderRadius: 24 }, pause: { gap: 4 }, pauseBar: { width: 5, height: 16, borderRadius: 2 },
  mark: { width: 20, height: 4, borderRadius: 2 }, faded: { opacity: 0.62 }, off: { opacity: 0.38 }, number: { minWidth: 48 },
  trail: { gap: 6 }, trailTap: { minHeight: 52 }, piece: { height: 8, borderRadius: 4 }, setMark: { height: 12, borderRadius: 6 }, sets: { gap: 3 },
  setName: { width: 48 }, when: { minWidth: 110 }, line: { minHeight: 32 }, lineTap: { minHeight: 48 },
  step: { width: 48, height: 48, borderRadius: 24 }, stepNarrow: { width: 42, height: 42, borderRadius: 21 }, dialRow: { minHeight: 52 },
  dayMark: { width: 38, height: 38, borderRadius: 19 }, floor: { height: 2 }, dayDot: { width: 8, height: 8, borderRadius: 4 }, dayDots: { height: 14 },
  lead: { height: 2 }, leadDot: { width: 10, height: 10, borderRadius: 5, top: -4 }, tag: { width: 96 }, meter: { height: 6, borderRadius: 3 },
  ring: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, marginLeft: -14, marginTop: -14 }, ringOn: { borderWidth: 4 }, ringCore: { width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
  cueDot: { width: 8, height: 8, borderRadius: 4, marginTop: 8 }, cueDotLow: { marginTop: 15 }, cueField: { minHeight: 72 }, bar: { borderRadius: 8 }, barLeast: 4, knob: { width: 24, height: 24, borderRadius: 12, borderWidth: 4 },
  wave: { height: 40, gap: 4 }, waveBar: { width: 5, borderRadius: 3 }, hair: { height: 1 }, half: { maxWidth: '50%' }, talk: { minHeight: 56, borderRadius: 28 }, mic: { width: 56, height: 56, borderRadius: 28 }, sign: { width: 14, height: 14, borderRadius: 7, borderWidth: 3 }, signOff: { borderRadius: 2 }, tick: { width: 26, height: 26, borderRadius: 13, borderWidth: 2 }, tickSquare: { borderRadius: 8 }, track: { width: 52, height: 32, borderRadius: 16, paddingHorizontal: 3 }, trackKnob: { width: 26, height: 26, borderRadius: 13 }, chip: { borderRadius: 22 },
  art: { width: 72, height: 60 }, dateDot: { width: 14, height: 14, borderRadius: 7, marginTop: 6 }, dateLine: { left: 6, top: 14, bottom: -6, width: 2 }, letters: { standard: { fontSize: 20, lineHeight: 48 }, medium: { fontSize: 23, lineHeight: 48 }, large: { fontSize: 27, lineHeight: 48 }, largest: { fontSize: 38, lineHeight: 48 } }, swatch: { width: 52, height: 52, borderRadius: 26 }, swatchDot: { width: 20, height: 20, borderRadius: 10 }, swatchOn: { borderWidth: 3 },
} as const;
/** Which way the standing person faces to show a side of the body, in degrees from their usual view. */
export const turnTo = { front: 62, back: -118 } as const;
