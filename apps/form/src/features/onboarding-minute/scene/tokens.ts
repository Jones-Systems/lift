// The sunrise, the kettle and the cup: drawing-box geometry and the few colours the picture needs beyond the shared
// palette. Same family, kept quiet: warm paper, gold and apricot light, sage and deep green.
/** The sky is drawn 780 × 844 and scaled to cover; a phone sees the middle 390. */
export const SKY_BOX = { width: 780, height: 844 } as const;
/** Kettle drawing box, in its own units. The gas ring stands on the bottom edge; everything above the handle is room for steam. */
export const KETTLE_BOX = { width: 272, height: 300 } as const;
export const MUG_BOX = { width: 150, height: 190 } as const;
export const BOILED_BOX = { width: 390, height: 224 } as const;

export const paint = {
  /** Where the three sky colours sit: the middle one where the headline ends, the last at the horizon. */
  skyStops: ['0', '0.46', '0.64'],
  /** The sun's light on the air around it, and the disc. */
  glow: '#F6D2A2', glowHot: '#FDE6C0', disc: '#FFF9EA', discEdge: '#FFF3DA',
  /** Behind each wisp, so white steam still shows on cream. */
  steamShade: '#C9C2AE',
  cloud: '#FFFAEF', cloudWarm: '#F6D9B2', mist: '#FBF0DC',
  /** Each slope from skyline to foot: air gathers in the valleys, so the foot is paler. */
  far: ['#C7CDBF', '#E4D9C2'], farShade: '#A9B8B0',
  second: ['#A6BBB0', '#D3D8C5'], secondShade: '#88A59C',
  mid: ['#83A597', '#B4C8B4'], wood: '#6B9184',
  near: ['#5F8B7D', '#8FB09D'], trees: '#3E6C60',
  front: ['#4F7E70', '#5F8C7C'], fold: ['#457366', '#517F70'], foldNear: ['#3B685C', '#355F54'],
} as const;

/**
 * Where the sun's centre sits for each stage: it climbs to the right, as a morning sun does. A sky shallower than
 * `bandBelow` is a band across the top of a page: it looks closer, with its horizon at `bandHorizon` and never
 * higher than `bandLeast` points down, where the headline ends.
 */
export const sun = {
  x: [258, 368, 350, 486], y: [378, 354, 302, 262], radius: 33, glow: 270, enter: 20, horizon: 440, riseMs: 2200,
  bandBelow: 420, bandX: 0.79, bandY: 370, bandHorizon: 0.64, bandLeast: 186,
} as const;
/** Mist in the valleys burns off as the morning warms. */
export const mist = { shown: [1, 0.8, 0.6, 0.42], drift: 16, driftMs: 16000 } as const;

/** Kettle colours beyond the shared enamel. */
export const metal = {
  iron: '#34504A', ironLit: '#7F9A91', ironDeep: '#20403A',
  steel: '#7F8C85',
  wood: '#7C5A43', woodLit: '#A47C60', woodDeep: '#553C2C',
  /** Enamel, turning away from the light and catching a little back at its edge. */
  turn: ['#9C5334', '#B4633F', '#C67C57', '#B8653F', '#9C5133', '#7F4029', '#A05D3F'],
  turnAt: ['0', '0.1', '0.27', '0.5', '0.76', '0.94', '1'],
  shade: '#5E2C1B', lit: '#F3D6C2',
  flameBase: '#4E7F9C', flameBody: '#7FA6B4', flameTip: '#E69B49',
  emberGlow: '#F0B56E', contact: '#5B4630',
} as const;

/** The cup: grey-green glaze that stops short of a bare clay foot. */
export const china = {
  turn: ['#35565F', '#4B7580', '#5D8791', '#436C76', '#2F525C', '#3F6670'],
  turnAt: ['0', '0.12', '0.28', '0.55', '0.93', '1'],
  rim: '#C9CFC4', inside: '#EFE8D8', insideShade: '#C9BDA4', clay: '#B89A76', clayShade: '#8D7052',
  lit: '#DCE8E6', shade: '#1E3B43', teaLit: '#B27A50', teaEdge: '#6E3F25',
  pour: '#C5D9D6', pourLit: '#FFFFFF', pourEdge: '#8FB0AE',
} as const;

/** Steam from the spout. One row per heat: how clearly each of the four wisps shows (0 = not there yet). */
export const steam = {
  /** The spout's mouth, in kettle units. */
  mouth: [250, 144],
  show: [
    [0, 0, 0, 0],
    [0.7, 0, 0.45, 0],
    [0.9, 0.55, 0.75, 0],
    [1, 0.8, 0.95, 0.65],
    [1, 1, 1, 1],
  ],
  /** Rises a second, and how high a wisp drifts before it has gone. */
  pace: [0.1, 0.1, 0.13, 0.17, 0.21],
  climb: [34, 34, 42, 50, 58],
  /** Where each wisp is caught for the still picture. */
  stillPhase: [0.34, 0.6, 0.12, 0.82],
  /** How wide and tall a wisp's window is. */
  wide: 64, tall: 104,
  breathMs: 2600,
} as const;
/** How tall the flames stand and how strongly their light shows under the kettle, for each heat. */
export const fire = { flame: [0, 0.6, 0.74, 0.88, 1], glow: [0, 0.4, 0.55, 0.7, 0.8], lift: 0.22 } as const;

/** The easier look: where its hill begins and where its one sun sits, as shares of the screen; how far above the hill, in sun radii. */
export const calm = { land: 0.52, x: 0.2, sun: 0.095, above: 2.1, aboveBand: 1.1, skyline: 470 } as const;

/** The pour, in the plan picture's own units. */
export const pour = {
  kettle: { x: 8, y: -16, scale: 0.8 },
  mug: { x: 258, y: 78, width: 115 },
  /** From rest to pouring: how far the kettle travels, how high it arcs, how far it tips. */
  move: [103, -38],
  arc: 5,
  tip: 36,
  stream: [288, 115, 16, 40],
} as const;
