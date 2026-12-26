// Tokens for what happens after Send (the ladybug's journey) and for the list of earlier notes: scene colours, places and
// timings, and the few layout numbers these two screens need. Scene places are in scene units (see `journey.box`).
import { t } from '../tokens';
import { friendly } from '../friendly/tokens';

const c = friendly.color;

export const journey = {
  /** The land is drawn in a box this size and scaled to the column; hills run on past both sides, and sky fills what is left above. */
  box: { width: 390, height: 340, reach: 260 },
  /** On a short scene the empty sky at the top of the box is cropped before anything shrinks. */
  skyCrop: 34,
  color: {
    skyTop: c.dawn, skyMid: '#fdf3e0', skyLow: '#dff1f1',
    duskTop: '#cdd6ee', duskMid: '#ecdcea', duskLow: '#ffdcc2',
    duskTint: '#4c5590',
    far: '#cfe8ea', farDeep: '#c1e0e4', wheat: '#fbe7b3', wheatDeep: '#f5d994',
    houseHill: '#c6e6c4', houseHillDeep: '#b7dcb5', meadow: '#dfecb0', meadowDeep: '#d1e29a',
    near: '#a9d9bb', nearDeep: '#9bcfae',
    path: '#fff4da', pathEdge: '#ecd8ac',
    grass: c.grass, leaf: c.leaf, canopy: '#7fc29c', canopyDeep: '#68b189', canopyWarm: '#f2b65f', canopyWarmDeep: '#e6a243', trunk: '#a9745a',
    sun: c.sun, sunHalo: '#ffe3a3', sunHaloFar: '#fff0cb',
    cloud: c.white, cloudShade: '#e6eff2', cloudGrey: '#f1f3f9', cloudGreyDeep: '#d0d8e8',
    wall: '#fffaf0', wallShade: '#f4e6cd', roof: c.coral, roofDeep: c.coralDeep, door: c.blue, doorDeep: '#284b61',
    glass: '#b7d6e4', glassLit: '#ffd873', frame: c.white, glow: '#ffe08a',
    phone: '#24463f', phoneScreen: '#fffdf6', phoneHeader: '#dcefe8', phoneCard: '#e8f5f1',
    cut: c.cut, shade: c.ink, wood: '#c99463', woodDeep: '#a9745a',
    note: c.white, noteFold: '#e8e2d2', noteLine: '#c4d3cf', noteMark: c.coral,
    ink: c.ink,
  },
  opacity: { shadowNear: 0.09, shadowFar: 0.05, band: 0.55, dusk: 0.2, bugShadow: 0.16, glow: 0.75, roofLine: 0.4, pane: 0.45 },
  cutEdge: 1.6,
  bug: { near: 88, door: 64, shadowRatio: 0.12 },
  ms: {
    rise: 230, fold: 250, hop: 210, wake: 420, flightBase: 520, flightPer: 520, hand: 340, settle: 1500, dusk: 700, burst: 1700, pause: 900,
    drift: 9000, turn: 170,
  },
  /** Walking pace, scene units per second. */
  pace: 62,
  petals: [c.coral, c.sun, c.aqua, c.grass, c.sun, c.coral, c.aqua, c.grass, c.sun, c.coral, c.aqua, c.sun],
} as const;

export const outcome = {
  /** Share of the column the scene takes, and the room the words and actions below it need at ordinary text. */
  sceneShare: 0.56, sceneRoom: 372, sceneRoomCompact: 376, sceneMin: 176, sceneLargeShare: 0.3,
  panel: c.hillMid,
  gap: friendly.space.gap, tight: friendly.space.tight,
  textTop: 2,
  textMax: 460,
  slip: { paddingX: 16, paddingY: 10, radius: 18, tilt: '-1.1deg', minHeight: 56, shadow: friendly.shadow.paper, gap: 10, lineGap: 6, background: c.cut },
  rise: 14,
  /** While the note travels, flowers come up where the buttons will be. They say nothing about how far it has got. */
  waiting: { height: 112, stepMs: 620, flower: [[0.1, 62], [0.24, 84], [0.39, 58], [0.53, 92], [0.67, 66], [0.8, 86], [0.92, 56]] as const, ratio: 18 / 28, sink: -22,
    color: [c.coral, c.sun, c.white, c.sun, c.coral, c.white, c.sun] },
  link: { minHeight: friendly.target },
  pressed: 0.72,
} as const;

export const notes = {
  gap: friendly.space.gap,
  top: friendly.space.gap,
  tint: [c.sunSoft, c.aquaSoft, c.coralSoft],
  tilt: ['-1.2deg', '0.9deg', '-0.7deg'],
  radius: 26,
  paddingX: 18, paddingY: 14,
  shadow: friendly.shadow.paper,
  stones: { height: 58, width: 128, bug: 34 },
  target: friendly.target,
  chevron: t.color.ink,
} as const;
