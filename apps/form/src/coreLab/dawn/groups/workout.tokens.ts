// Colors and measures of the shared workout: its little sunrise, the round exercise marks and the set steps.
export const workoutArt = {
  color: {
    skyTop: '#cdeef0', skyLow: '#fff5da', halo: '#ffecbc', bloom: '#fffaea',
    hill: '#b8dccd', hillNear: '#8ac3b1',
    sun: '#ffce5b', sunLow: '#ffb053', sunRim: '#fff9e3',
    /** A set that is not selected: warm, but still asleep. */
    asleep: '#ffe2b4', asleepFold: '#f8d08f',
    step: '#ffd97f', dot: '#f0c26a', disc: '#f3ead2', discLit: '#ffe3a6',
  },
  /** Lit card and fold of a set's ray, taken in turn across the fan. */
  petals: [['#ec8758', '#d8703f'], ['#ffc65a', '#f3a03f'], ['#ffab69', '#ec8a4b'], ['#ffd36a', '#f5b04a']],
  card: { sky: 110, radius: 24, pad: 14, top: 9, gap: 6, bottom: 10, edge: 2, singleSky: 128, singleWidth: 0.44, title: 20, titleLead: 25, toggle: 44, toggleReach: -10, toggleText: 15, toggleLead: 20 },
  mark: { disc: 52, ring: 2.5, gap: 2, min: 58, lying: { scale: 1.24, drop: -0.3 }, folded: { scale: 1.12, drop: -0.09 }, upright: { scale: 0.98, drop: -0.02 } },
  tip: { width: 40, height: 22 },
  step: { size: 32, slot: 37, dot: 8, dotSlot: 12, gap: 6 },
} as const;
/** Choosing who sees it, and the moment after. */
export const shareArt = {
  orb: 62, tile: 150, tileGap: 18, gap: 10, close: 4, room: 8, line: 2.5, ring: '#ebe1c9', badge: 14, there: 0.45,
  headline: 25, headlineLead: 30, headlineTrack: -0.6, block: 18, dockTop: 8, dockBottom: 10,
  chip: { height: 52, pad: 16, radius: 26, close: 0 },
  toggle: { height: 48, pad: 14, label: 17, labelLead: 23, track: 42, trackHeight: 26, knob: 20, small: 44, off: '#bccfc7', radius: 24 },
  field: { height: 50, radius: 25, pad: 18, line: 1.5, size: 17, lead: 23, top: 12 },
  peek: { size: 52, step: 38, span: 84, right: 16, caption: 28, out: 36, tilt: 7 },
  noteWidth: '88%',
  stage: { over: 40, spill: 112, spillShort: 26 },
} as const;
