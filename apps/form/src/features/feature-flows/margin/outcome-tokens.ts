// Tokens for what happens after Send (the ladybug's journey) and for the list of earlier notes: scene colours, places and
// timings, and the few layout numbers these two screens need. Scene places are in scene units (see `journey.box`).
import { friendly } from '../friendly/tokens';

const c = friendly.color;

export const journey = {
  /** The land is drawn in a box this size and scaled to the column; hills run on past both sides, and sky fills what is left above. */
  box: { width: 390, height: 340, reach: 260 },
  /** On a short scene the empty sky at the top of the box is cropped before anything shrinks. */
  skyCrop: 34,
  color: {
    skyTop: c.dawn, skyMid: '#fff5da', skyLow: '#d6eeef',
    /** Offline: the hour before sunrise, deep blue-green with gold along the hills. */
    dawnTop: '#5fa0ad', dawnMid: '#a3d3d3', dawnLow: '#ffe3a6', dawnTint: '#245a68',
    far: c.aqua, farDeep: '#a3d2d6', wheat: '#ffecbc', wheatDeep: '#f3d696',
    houseHill: '#cfe3bf', houseHillDeep: '#bcd7ad', meadow: '#b9d8ab', meadowDeep: '#a6cb9b',
    near: '#a2caa6', nearDeep: '#93bc98',
    path: '#fff5da', pathEdge: '#ead9b4',
    grass: c.grass, leaf: c.leaf, canopy: '#84b684', canopyDeep: c.grass, canopyWarm: '#ffc153', canopyWarmDeep: '#f5a83c', trunk: '#a5714f',
    sun: '#ffce5b', sunHalo: '#ffe3a0', sunHaloFar: '#ffefc8',
    cloud: c.white, cloudShade: '#dcebef', cloudOver: '#f4fafa', cloudOverDeep: '#cfe3e6',
    wall: '#fffaef', wallShade: '#ebd8b6', roof: '#e07a4a', roofDeep: c.coralDeep, door: c.blue, doorDeep: '#284b61',
    glass: '#b8dfe2', glassLit: '#ffce5b', frame: c.white, glow: '#ffd978',
    phone: c.ink, phoneScreen: c.cut, phoneHeader: '#d6eeef', phoneCard: c.hillFar,
    cut: c.cut, shade: c.ink, wood: '#cdb98e', woodDeep: '#a58044',
    note: c.white, noteFold: '#ebd8b6', noteLine: '#bcd0c9', noteMark: c.coral,
    ink: c.ink,
  },
  opacity: { shadowNear: 0.09, shadowFar: 0.05, band: 0.55, early: 0.16, bugShadow: 0.16, glow: 0.75, roofLine: 0.4, pane: 0.45 },
  cutEdge: 1.6,
  bug: { near: 88, door: 64, shadowRatio: 0.12 },
  ms: {
    rise: 230, fold: 250, hop: 210, wake: 420, flightBase: 520, flightPer: 520, hand: 340, settle: 1500, early: 700, burst: 1700, pause: 900,
    drift: 9000, turn: 170,
  },
  /** Pieces in scene units: the workshop window, the unfolded letter, and one of the people (with the reach of an arm). */
  window: { x: 319.5, y: 104, width: 40, height: 32, radius: 3 },
  letter: { width: 40, height: 52 },
  person: { width: 48, height: 70, arm: 25 },
  /** Walking pace, scene units per second. */
  pace: 62,
  petals: ['#ec8758', '#ffce5b', c.white, c.grass, '#ffc153', c.coral, '#91d3ca', c.grass, '#ffce5b', '#ec8758', c.white, '#f5a83c'],
} as const;

export const outcome = {
  /** Share of the column the scene takes, and the room the words and actions below it need at ordinary text. */
  sceneShare: 0.56, sceneRoom: 372, sceneRoomCompact: 376, sceneMin: 176, sceneLargeShare: 0.3,
  panel: c.day,
  gap: friendly.space.gap, tight: friendly.space.tight,
  textTop: 2,
  textMax: 460,
  slip: { paddingX: 16, paddingY: 10, radius: 18, tilt: '-1.1deg', minHeight: 56, shadow: friendly.shadow.paper, gap: 10, lineGap: 6, background: c.cut },
  rise: 14,
  /** While the note travels, flowers come up where the buttons will be. They say nothing about how far it has got. */
  waiting: { height: 112, stepMs: 620, flower: [[0.1, 62], [0.24, 84], [0.39, 58], [0.53, 92], [0.67, 66], [0.8, 86], [0.92, 56]] as const, ratio: 18 / 28, sink: -22,
    color: ['#ec8758', '#ffce5b', c.white, '#f5a83c', c.coral, c.white, '#ffce5b'] },
  link: { minHeight: friendly.target },
  pressed: 0.72,
} as const;

export const notes = {
  panel: c.day,
  /** The workshop picture behind the title. Dropped at large text, where the notes need the room. */
  corner: { min: 148, minCompact: 132, max: 216, listRoom: 616 },
  header: { gap: 12, top: 12, back: 48, clear: 20, backSurface: c.white },
  listGap: 14,
  /** Paper slips: three soft tints, set down by hand. Only the paper tilts; words stay level. */
  tint: [c.sunSoft, c.aquaSoft, c.coralSoft],
  tilt: ['-1.1deg', '0.9deg', '-0.6deg'],
  nudge: [[0, 10], [12, 0], [4, 8]] as const,
  radius: 24,
  paddingX: 18, paddingY: 12, bodyGap: 8, bodyTop: 8,
  shadow: friendly.shadow.paper,
  pressed: 0.72,
  headGap: 10,
  /** The path along the foot of a slip: where the three stones sit across it, and the ladybug that stands on one. */
  trail: {
    height: 62, stones: [0.17, 0.5, 0.83], stone: { width: 58, height: 17, bottom: 8 }, bug: 46, stand: 11,
    hill: c.hillNear, hillBack: c.hillFar, reached: c.cut, ahead: '#aacfb4', edge: '#93bc98', cut: c.cut,
    stepMs: 110, hopMs: 340, hopHeight: 20, cheerMs: 1400,
  },
} as const;
