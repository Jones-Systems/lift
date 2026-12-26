// Tokens for what happens after Send (the note's journey) and for the list of earlier notes: scene colours, places and timings, and
// the few layout numbers these two screens need. Scene places are in scene units (see `journey.box`).
import { friendly } from '../friendly/tokens';
import { hill } from '../friendly/bug-tokens';
import { report } from './report-tokens';

const c = friendly.color;

export const journey = {
  /** The land is drawn in a box this size and scaled to the column; hills run on past both sides, and sky fills what is left above. */
  box: { width: 390, height: 340, reach: 260 },
  /** On a short scene the empty sky at the top of the box is cropped before anything shrinks. */
  skyCrop: 34,
  color: {
    skyTop: c.dawn, skyMid: '#fff5da', skyLow: '#d6eeef',
    /** Offline: the hour before sunrise, blue-green with gold along the hills. */
    dawnTop: '#5fa0ad', dawnMid: '#a3d3d3', dawnLow: '#ffe3a6', dawnTint: '#245a68',
    far: '#c3e2e5', farDeep: '#aed7da', farTree: '#93bc98', wheat: '#fbeccb', wheatDeep: '#efdcae',
    studioHill: '#d5e4c8', studioHillDeep: '#c4d9b6', meadow: '#bfd8b3', meadowDeep: '#adcba3', near: '#a7caa9', nearDeep: '#97bd9b',
    path: '#fff5da', pathEdge: '#ead9b4',
    grass: c.grass, leaf: c.leaf, crown: c.grass, trunk: '#a5714f',
    sun: '#ffce5b', sunHalo: '#ffe8b4',
    cloud: c.white, cloudOver: '#e6f1f1',
    wall: '#fffaef', wallShade: '#ebd8b6', roof: c.coral, roofDeep: c.coralDeep, door: c.blue,
    glass: '#b8dfe2', glassLit: '#ffd878', frame: c.white, glow: '#ffd978',
    phone: c.ink, phoneScreen: c.cut, phoneHeader: '#d6eeef', phoneCard: c.hillFar,
    cut: c.cut, shade: c.ink, wood: '#cdb98e', woodDeep: '#a58044',
    envelope: report.color.envelope, envelopeFlap: '#ffd282',
    note: c.white, noteFold: '#ebd8b6', noteLine: '#bcd0c9', noteMark: c.coral,
    skinDeep: '#8d5a40', skinLight: '#e6b08c', hairDark: '#2b2622', hairGrey: '#c9ced0',
    ink: c.ink,
  },
  opacity: {
    shadowNear: 0.09, shadowFar: 0.05, band: 0.5, early: 0.16, bugShadow: 0.18, glow: 0.6, roofLine: 0.4, pane: 0.45, boards: 0.6, vein: 0.5, room: 0.62,
  },
  cutEdge: 1.6,
  ms: {
    /** Seen first on this screen, it waits a moment beside the phone before it sets off. */
    start: 420, flightBase: 560, flightPer: 520,
    /** Once there is an answer it is at the door within this time. */
    hurry: 280,
    /** The envelope is held for a moment before it is opened; the ladybug comes down meanwhile. */
    hold: 260, down: 340, read: 480, turn: 260, light: 700, look: 2600, early: 700, drift: 9000,
  },
  /** The studio's window, in scene units. */
  window: { x: 319, y: 105, width: 60, height: 34 },
  /** A person in the units of their own drawing (the waist is at 0, the feet at 98), and how large that is in the scene. */
  person: {
    scale: 0.27, width: 100, height: 200, above: 100, feet: 98,
    /** The middle of the near hand, and the turns that keep what it holds upright: while taking it and while reading it. */
    hand: { y: 20, taking: 66, reading: 118 }, sheet: { width: 11, height: 14 },
  },
  people: { reader: { x: 254, y: 170 }, colleague: { x: 316, y: 166 } },
  /**
   * Places along the way: the middle of the foot of the envelope, its size, and how far that is above the ground. At the studio it is
   * brought right to the reader's hand, and the ladybug comes down `aside` of it afterwards.
   */
  spot: {
    phone: { x: 128, y: 279, size: 1, lift: 0 }, signpost: { x: 310, y: 272, size: 0.88, lift: 0 }, near: { x: 212, y: 213, size: 0.74, lift: 0 }, studio: { x: 236, y: 145, size: 0.34, lift: 31 },
  },
  aside: -14,
  /** The envelope with the ladybug on its edge: the envelope's width at size 1, and the rest as shares of that width. */
  courier: { width: 52, ratio: 0.68, bug: 0.54, bugX: 0.12, sink: 0.05, shadow: 0.16 },
  /** The strip of grass on the hill while it has no buttons. */
  meadow: { height: 44 },
  /** How high a flight bends, and how much more for the way it has to go. */
  arc: { base: 16, per: 0.15 },
} as const;

export const outcome = {
  /** Share of the column the scene takes, and the room the words and actions below it need at ordinary text. */
  sceneShare: 0.56, sceneRoom: 396, sceneRoomCompact: 392, sceneMin: 176, sceneLargeShare: 0.3,
  panel: c.day,
  gap: friendly.space.gap, tight: friendly.space.tight,
  textTop: 2,
  /** The mist over the hill's crest, and a little air: the last lines of a page end above it. */
  mist: hill.mist.reach + 4,
  slip: { paddingX: 16, paddingY: 10, radius: 18, tilt: '-0.5deg', minHeight: 56, shadow: friendly.shadow.paper, gap: 10, lineGap: 6, background: c.cut },
  rise: 10,
  /** While the note travels the hill keeps the height its buttons will need, with nothing on it but grass. */
  waiting: { height: 112 },
  link: { minHeight: friendly.target },
  pressed: 0.72,
} as const;

/**
 * From Send to the note waiting near the studio: the letter goes into its envelope, the ladybug settles on the envelope's edge, and
 * the two cross as one piece while the land comes up under them. It all fits in the time before an answer can come.
 */
export const sendOff = {
  ms: { tuck: 220, closeAt: 140, close: 170, goAt: 60, go: 600, settle: 330, swap: 50 },
  /** The closed envelope: how far down it its flap comes, and its seal. */
  flap: 0.59, seal: 0.058, cover: '#ffd282',
  /** Where the flap of the open one turns into its sides, below the letter's top edge, and how far under the mouth the letter sinks. */
  shoulder: 46, sink: 8,
  /** On a short screen the words cover the letter's foot, so the envelope closes higher up: at the most this far below the letter's own top. */
  reach: 14,
  /** Points the way over bends above the higher of its two ends. */
  arc: 70,
  /** Hills first, then the land with the studio, the people and the phone; the words come up with the hill in front. */
  hills: { stiffness: 210, damping: 27, mass: 1 }, land: { stiffness: 190, damping: 26, mass: 1 }, words: { stiffness: 210, damping: 28, mass: 1 },
  landAt: 40,
  /** The highest points of the hills and of the land, and the front hill's crest, in scene units. */
  top: { hills: 78, land: 50, front: 316 },
  /** The most of the room between picture and buttons that the words may start lower by, so their first line always shows. */
  dropShare: 0.4,
  /** The sun of the steps before, which comes down out of the corner: its middle from the page's right and top edge, and its size. */
  sun: { right: 48, top: 39, scale: 2.5, opacity: 0.3 },
} as const;

export const notes = {
  panel: c.day,
  /** The studio behind the title. Dropped at large text, where the notes need the room. */
  corner: { min: 148, minCompact: 132, max: 216, listRoom: 616 },
  header: { gap: 12, top: 12, back: 48, clear: 20, backSurface: c.white },
  listGap: 14, earlierGap: 10,
  /** The newest note is a sheet of paper; the ones before it lie flat on the page. */
  sheet: { background: c.cut, tilt: '-0.4deg', radius: 24, shadow: friendly.shadow.paper },
  flat: { background: c.hillFar, radius: 20 },
  paddingX: 18, paddingY: 14, paddingYFlat: 10, bodyGap: 8, bodyTop: 6,
  shadow: friendly.shadow.paper,
  pressed: 0.72,
  headGap: 10, lineGap: 2,
  /** The path along the foot of the newest note, with a stone for each stage and the stage's name under it. */
  path: {
    art: 58, gap: 6, bottom: 12, stoneY: 41, bug: 34, line: 11, edge: 14, stone: 9, here: 11.5, ring: 3,
    /** Where the ladybug's feet are, beside its stone: to the left of it, in points. */
    beside: 29,
    ground: c.hillFar, groundFar: c.hillMid, way: '#fff5da', wayEdge: '#ead9b4', wayAhead: '#dfeade', done: c.leaf, now: c.sun, ahead: '#c3d8cb', cut: c.cut, ink: c.ink,
    walkMs: 900,
  },
  /** An earlier note's path in small: three dots beside its stage. */
  dots: { width: 46, height: 14, r: 3.6, here: 5 },
  /** A note kept on this phone: its envelope, and the way to send it. */
  kept: { envelope: 62, gap: 14, padding: 14, buttonTop: 10 },
} as const;
