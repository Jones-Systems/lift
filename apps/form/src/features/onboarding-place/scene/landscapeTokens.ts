// Where things stand in the view and how long they take. World units: x 0..390, y 0 at the far lake shore.
export const FAR_LEFT = -350;
export const FAR_RIGHT = 740;
/** The smallest phones pull the camera back this far, and this far sideways, so every sheet reaches past both. */
export const WIDEST = { zoom: 0.48, pan: 48, spare: 18 } as const;

/**
 * The sun's place at each moment of the day (then below the hills), as [x, y]. It rises on the left, passes behind
 * the high peak, spends the day just out of view on the right so it never sits under the words, and sets there.
 */
export const SUN: readonly (readonly [number, number])[] = [
  [108, -58], [120, -88], [251, -74], [436, -190], [470, -330], [480, -400],
  [476, -380], [466, -320], [436, -206], [306, -108], [250, -38], [226, 40],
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
  mist: [1, 0.8, 0.45, 0.12, 0, 0, 0, 0, 0, 0.12, 0.34, 0.42],
  low: [1, 0.8, 0.45, 0.2, 0.1, 0.1, 0.1, 0.14, 0.3, 0.85, 1, 0.2],
  path: [1, 0.75, 0.42, 0.2, 0.14, 0.14, 0.14, 0.18, 0.4, 0.95, 1, 0.85],
  /** 1 while the light comes from the west side of the hills' faces, 0 while it comes from the east. */
  west: [0.55, 0.85, 0.4, 0.1, 0, 0, 0, 0, 0, 0, 0, 0],
  east: [0, 0, 0.35, 0.75, 0.8, 0.75, 0.75, 0.85, 1, 1, 0.35, 0.35],
} as const;

export const time = {
  sun: 1500,
  drift: 90000,
  mist: 26000,
  glint: 2600,
  shimmer: 3400,
  boat: 4300,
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
  hush: 1300,
  drip: 3100,
  row: 3000,
  aboard: 500,
  settle: 6200,
  settleBack: 800,
  smoke: 5200,
  walk: 2400,
  greet: 700,
  leave: 460,
  goal: { 'less-pain': 1900, stronger: 2000, 'keep-up-family': 2600, independent: 2400, 'build-muscle': 1700 },
} as const;

export const amount = {
  sway: 1.3,
  kiteSway: 1.4,
  kiteTilt: 3,
  flag: 7,
  peakRest: 0.7,
  rainFar: 0.3,
  rainNear: 0.72,
  rainbow: 0.5,
  star: 0.95,
} as const;

/** How far along its course the boat rows for each length of session, 0 at the jetty and 1 right across. */
export const COURSE = { 20: 0.12, 35: 0.42, 45: 0.68, 60: 1 } as const;

/**
 * Evening, one quiet thing after another. Each pair is a stretch of `time.settle`: first the kite is wound in, the
 * path lights up behind it, the walker's lantern and the one on the stones follow, the family climbs home and the
 * house lights up to meet them.
 */
export const EVENING = {
  kite: [0.02, 0.26], path: [0.12, 0.4], walker: [0.3, 0.4], cairn: [0.4, 0.52], home: [0.24, 0.8], house: [0.5, 0.66], boat: [0.62, 0.72], peak: [0.8, 0.94],
} as const;
