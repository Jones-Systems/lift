// Colors and measures of the shared workout: its little sunrise, the round exercise marks and the set steps.
export const workoutArt = {
  color: {
    skyTop: '#cdeef0', skyLow: '#fff5da', skyMiddle: '#edf3e4', halo: '#ffecbc', bloom: '#fffaea',
    hill: '#b8dccd', hillNear: '#8ac3b1',
    sun: '#ffce5b', sunLow: '#ffb053', sunRim: '#fff9e3',
    /** A set that is not selected: warm, but still asleep. */
    asleep: '#ffe2b4', asleepFold: '#f8d08f',
    step: '#ffd97f', dot: '#f0c26a', disc: '#f3ead2', discLit: '#ffe3a6',
  },
  /** A lit ray and its shaded half, from one end of the fan to the other. */
  warm: [['#ee8f60', '#df7a4c'], ['#f8ab66', '#ee974f'], ['#fbc873', '#f3b558']],
  card: { said: 10, hint: 0.78, sky: 110, before: 40, radius: 24, pad: 14, top: 9, gap: 6, bottom: 10, edge: 2, singleSky: 128, singleWidth: 0.44, title: 20, titleLead: 25, toggle: 44, toggleReach: -10, toggleText: 15, toggleLead: 20 },
  mark: { disc: 52, ring: 2.5, gap: 2, min: 58, lying: { scale: 1.24, drop: -0.3 }, folded: { scale: 1.12, drop: -0.09 }, upright: { scale: 0.98, drop: -0.02 } },
  /** How far a row melts away at its edge. */
  lane: { edge: 40, clear: 24 },
  /** Where the sun stands across the picture: in the middle, or to one side of the words. */
  fan: { middle: 0.5, side: 0.21 },
  /** Where each figure's body is within its square drawing, and how close its head comes to the top, so it stands in front of the sun. */
  body: { x: 0.47, top: 0.12 },
  bodies: {
    squat: { x: 0.46, top: 0.13 }, wallpush: { x: 0.46, top: 0.12 }, calf: { x: 0.49, top: 0.09 }, curl: { x: 0.45, top: 0.13 },
    hinge: { x: 0.45, top: 0.12 }, row: { x: 0.52, top: 0.2 }, bridge: { x: 0.45, top: 0.65 }, press: { x: 0.45, top: 0.55 },
    deadbug: { x: 0.5, top: 0.53 }, push: { x: 0.49, top: 0.48 },
  } as Partial<Record<string, { x: number; top: number }>>,
  tip: { width: 40, height: 22 },
  step: { size: 32, slot: 37, dot: 8, dotSlot: 12, gap: 6 },
} as const;
/** Choosing who sees it, and the moment after. */
export const shareArt = {
  orb: 46, home: 34, gap: 10, close: 4, line: 2.5, there: 0.45,
  headline: 25, headlineLead: 30, headlineTrack: -0.6, barTitle: 21, barTitleLead: 26, block: 16, dockTop: 8, dockBottom: 10,
  chip: { height: 60, pad: 18, near: 5, radius: 30, disc: 44 },
  toggle: { height: 48, pad: 14, label: 17, labelLead: 23, track: 42, trackHeight: 26, knob: 20, small: 44, off: '#778e87', radius: 24 },
  field: { height: 50, radius: 25, pad: 18, line: 1.5, size: 17, lead: 23, top: 12, lines: 3 },
  hair: 1.5,
  offscreen: 1,
  /** The crew's land at the top of the page, and the smaller one on each crew to choose from. */
  land: {
    tall: { height: 132, hills: 58, face: 48, sun: 22, high: 50, spread: 0.118 }, short: { height: 104, hills: 46, face: 40, sun: 17, high: 42, spread: 0.125 },
    start: 0.05, sunAt: '64%', most: 5, stand: [13, 8, 5, 6, 9],
  },
  crew: { height: 82, face: 30, spread: 0.2, basis: 130, most: 240, edge: 5 },
  /** Below `tight` a keyboard is up on a small phone. `sight` is the air kept around what is being written. */
  roomy: 700, past: 56, tight: 420, sight: 8, settle: 60,
} as const;
/** The land a shared workout arrives in. */
export const sceneArt = {
  tall: { hill: 78, hills: 74, face: 54, spread: 0.146, air: 10 }, short: { hill: 48, hills: 34, face: 38, spread: 0.13, air: 10 },
  tight: { hill: 26, hills: 18, face: 0, spread: 0, air: 6 },
  hill: { tall: 92, overlap: 0.42 }, crest: [24, 15, 8, 4, 2, 5, 11, 18, 22, 20, 12],
  light: { reach: 470, rays: 14, from: 0.3, to: 0.78 },
  /** Slow light, a card with some weight to it, and people who simply come up the hill. None of them bounce. */
  opening: { stiffness: 40, damping: 12, mass: 1 }, landing: { stiffness: 90, damping: 18, mass: 1 }, arrival: { stiffness: 110, damping: 20, mass: 1 },
  drop: { tall: 44, short: 10 }, fade: 46, hair: 1.5, ring: 3, rim: '#fff9e9', round: 999, middle: '50%',
} as const;
