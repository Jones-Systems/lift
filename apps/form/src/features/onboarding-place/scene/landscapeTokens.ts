// Where things stand in the view and how long they take. World units: x 0..390, y 0 at the far lake shore.
export const FAR_LEFT = -350;
export const FAR_RIGHT = 740;
/** Every sheet covers at least this far either side of x 195: small phones pull the camera back to fit the words. */
export const MIN_REACH = 350;

/** The sun's place at each moment of the day (then below the hills), as [x, y]. */
export const SUN: readonly (readonly [number, number])[] = [
  [124, -62], [74, -122], [18, -196], [-18, -300], [50, -430], [180, -480],
  [300, -460], [392, -372], [408, -236], [300, -112], [250, -38], [226, 40],
];
export const sky = {
  sheet: 960,
  sun: 21,
  halo: 74,
  glow: 210,
  moonX: 322, moonY: -136, moon: 13, moonHalo: 60, moonRise: 90,
} as const;
/** How strong each thing is at each moment. */
export const BY_MOMENT = {
  mist: [1, 0.72, 0.4, 0.12, 0, 0, 0, 0, 0, 0.12, 0.34, 0.42],
  low: [1, 0.8, 0.45, 0.2, 0.1, 0.1, 0.1, 0.14, 0.3, 0.85, 1, 0.2],
  path: [1, 0.75, 0.42, 0.2, 0.14, 0.14, 0.14, 0.18, 0.4, 0.95, 1, 0.85],
  /** 1 while the light comes from the west side of the hills' faces, 0 while it comes from the east. */
  west: [0.35, 0.8, 1, 0.9, 0.7, 0.5, 0.35, 0.15, 0, 0, 0, 0],
  east: [0, 0, 0, 0.1, 0.3, 0.5, 0.6, 0.85, 1, 1, 0.3, 0.35],
} as const;

export const time = {
  sun: 1500,
  drift: 90000,
  mist: 26000,
  glint: 2600,
  shimmer: 3400,
  sway: 5200,
  kite: 6400,
  rain: 1500,
  rainIn: 1100,
  rainOut: 1500,
  ripple: 1700,
  rainbowIn: 900,
  rainbowStay: 2400,
  rainbowOut: 1800,
  twinkle: 3600,
  smoke: 5200,
  walk: 2400,
  greet: 700,
  leave: 460,
  goal: { 'less-pain': 1700, stronger: 1900, 'keep-up-family': 2300, independent: 2300, 'build-muscle': 1500 },
} as const;

export const amount = {
  sway: 1.3,
  kiteSway: 1.7,
  kiteTilt: 5,
  flag: 7,
  peakRest: 0.7,
  veil: 0.5,
  rainFar: 0.4,
  rainNear: 0.62,
  rainbow: 0.5,
  star: 0.95,
} as const;
