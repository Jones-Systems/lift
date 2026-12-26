// Colors and measures of the shared workout: its little sunrise, the round exercise marks and the set steps.
export const workoutArt = {
  color: {
    skyTop: '#c9ecee', skyLow: '#fff3d2', halo: '#ffeec2', bloom: '#fff7df',
    hill: '#a9d3bd', hillNear: '#79b9a2',
    sun: '#ffd15f', sunLow: '#ffb03a', sunRim: '#fff9e3',
    /** A set that is not selected: warm, but still asleep. */
    asleep: '#ffe3a4', asleepFold: '#fbd07f',
    step: '#ffd77a', stepInk: '#193d38', dot: '#eec26c', disc: '#f3ead6', discLit: '#ffdf93',
  },
  /** Lit card and fold of a set's ray, taken in turn across the fan. */
  petals: [['#ec8758', '#ce6144'], ['#ffc153', '#ed8c41'], ['#f59e56', '#e5753c'], ['#ffcb4e', '#f39c33']],
  card: { sky: 110, radius: 24, pad: 14, top: 9, gap: 6, bottom: 10, edge: 2, singleSky: 128, singleWidth: 0.4, title: 20, titleLead: 24, toggle: 44, toggleReach: -10, toggleText: 15, toggleLead: 20 },
  mark: { disc: 52, ring: 2.5, gap: 2, min: 58, lying: { scale: 1.24, drop: -0.3 }, folded: { scale: 1.12, drop: -0.09 }, upright: { scale: 0.98, drop: -0.02 } },
  tip: { width: 40, height: 22 },
  step: { size: 32, slot: 37, dot: 8, dotSlot: 12, gap: 6 },
} as const;
/** Choosing who sees it, and the moment after. */
export const shareArt = {
  orb: 62, tile: 150, tileGap: 18, gap: 10, close: 4, room: 8, line: 2.5, ring: '#ebe1c9', badge: 14, there: 0.45,
  headline: 25, headlineLead: 30, headlineTrack: -0.6, block: 18, dockTop: 8, dockBottom: 10,
  chip: { height: 52, pad: 16, radius: 26, close: 0 },
  toggle: { height: 48, pad: 14, label: 17, labelLead: 23, track: 42, trackHeight: 26, knob: 20, small: 44, off: '#c8d4cd', radius: 24 },
  field: { height: 50, radius: 25, pad: 18, line: 1.5, size: 17, lead: 23, top: 12 },
  peek: { size: 58, caption: 28, out: 38, tilt: 7 },
  noteWidth: '88%',
  stage: { over: 52, spill: 74, spillShort: 26 },
} as const;
