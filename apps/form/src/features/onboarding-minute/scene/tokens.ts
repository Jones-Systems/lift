// The sunrise, the kettle and the mug: drawing-box geometry and the few colours the picture needs beyond the shared
// palette. Same family: warm paper, gold and apricot light, sage and deep green.
/** The sky is drawn 780 × 844 and scaled to cover; a phone sees the middle 390. */
export const SKY_BOX = { width: 780, height: 844 } as const;
/** Kettle drawing box, in its own units. The burner stands on the bottom edge; everything above the handle is room for steam. */
export const KETTLE_BOX = { width: 272, height: 300 } as const;
export const MUG_BOX = { width: 150, height: 190 } as const;
export const BOILED_BOX = { width: 390, height: 224 } as const;

export const paint = {
  /** Where the three sky colours sit: the middle one where the headline ends, the last at the horizon. */
  skyStops: ['0', '0.46', '0.64'],
  steamShade: '#FBD9A4',
  steamCurl: '#FBE6C0',
  glow: '#FFFCEB',
  sunFace: '#FFCF6B',
  sunLit: '#FFD67F',
  hillMist: '#D5E2C6',
  hillMistLit: '#E9EBC9',
  hillFar: '#A9CDB8',
  hillFarLit: '#C6DDBC',
  hillMid: '#7DB3A0',
  hillMidLit: '#A3C9A6',
  hillNear: '#559789',
  hillNearLit: '#7DB08F',
  hillRow: '#478679',
  tree: '#2F6F60',
  treeDeep: '#1F5549',
  treeLit: '#6AA27F',
  trunk: '#6E4A33',
  path: '#F7E6BE',
  wall: '#FFFAEC',
  wallShade: '#EBD6AC',
  roof: '#E07A45',
  roofShade: '#B4552B',
  window: '#FFD26B',
  door: '#33707C',
} as const;

/**
 * Where the sun sits (its centre) and how far it has turned, for each stage. A sky shallower than `bandBelow` is a band
 * across the top of a page: it looks closer, with the horizon at `bandHorizon` and the sun over to the right, clear of words.
 */
export const sun = {
  x: 372, y: [432, 414, 397, 378], turn: [0, 9, 18, 27], radius: 118, enter: 46, horizon: 440,
  bandBelow: 420, bandX: 0.65, bandHorizon: 0.58,
} as const;

/** Kettle colours beyond the shared enamel. */
export const metal = {
  iron: '#2B4F49',
  ironLit: '#6A958A',
  ironDeep: '#193D38',
  brass: '#E9B24A',
  brassLit: '#FFE3A0',
  brassDeep: '#A8752A',
  wood: '#8A5A3A',
  woodLit: '#BA8156',
  woodDeep: '#5F3B25',
  ember: '#FF9A45',
  flame: '#F98F3B',
  flameLit: '#FFE29A',
  bounce: '#FFB987',
  glint: '#FFEBD3',
  band: '#FFF6E2',
  sun: '#FFD682',
  shade: '#8A3A17',
  contact: '#6B4A24',
} as const;

/** Mug details: white enamel rim and inside, the string and the paper tag, and the tea as it falls. */
export const china = {
  rim: '#FFFCF1',
  rimShade: '#E6DCC2',
  inside: '#F4ECD6',
  insideShade: '#D9CDAF',
  lit: '#6FA6AC',
  teaLit: '#CC8347',
  string: '#B99B63',
  pour: '#D58B45',
  pourLit: '#F3C382',
} as const;

/** Steam from the spout. One row per heat: how big each of the five puffs grows (0 = not there yet). */
export const steam = {
  /** The spout's mouth, in kettle units. */
  mouth: [247, 150],
  grow: [
    [0, 0, 0, 0, 0],
    [0.5, 0, 0, 0, 0],
    [0.78, 0.7, 0.72, 0, 0],
    [0.92, 0.78, 0.88, 0.76, 0],
    [1.2, 1.02, 1.12, 0.98, 1.1],
  ],
  /** Rises a second, and how high a puff climbs before it has gone. */
  pace: [0.18, 0.18, 0.24, 0.31, 0.38],
  climb: [104, 104, 118, 130, 142],
  /** Where each puff is caught for the still picture. */
  stillPhase: [0.6, 0.4, 0.22, 0.76, 0.1],
  puff: 84,
} as const;
/** How tall the flames stand and how bright the ring glows, for each heat. */
export const fire = { flame: [0, 0.5, 0.68, 0.86, 1.05], ring: [0, 0.55, 0.75, 0.9, 1] } as const;

/** The pour, in the plan picture's own units. */
/** The easier look: where its hill begins and how big its one sun is, as shares of the screen. */
export const calm = { land: 0.5, x: 0.62, sun: 0.34 } as const;

export const pour = {
  kettle: { x: 8, y: -16, scale: 0.8 },
  mug: { x: 258, y: 78, width: 115 },
  /** From rest to pouring: how far the kettle travels, how high it arcs, how far it tips. */
  move: [101, -40],
  arc: 5,
  tip: 38,
  stream: [285, 111, 16, 37],
} as const;
