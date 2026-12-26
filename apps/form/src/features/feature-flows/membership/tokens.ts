// Tokens for the Membership pop-up book: the stage the paper pieces stand on, where each one is hinged, how it
// rises, and the layout of the page around it. Stage numbers are points on a 390 wide stage that scales with the
// column. `npm run check:tokens` scans the views and skips token modules, so every visual number lives here.
import { friendly } from '../friendly/tokens';
import { flow, t, type GradientStops } from '../tokens';

/** Where a piece stands: its box on the stage. The bottom edge is the hinge. */
export type PieceBox = Readonly<{ x: number; y: number; w: number; h: number }>;

const FIGURE = { x: 70, y: 43.5, size: 232 } as const;
const RIG_WIDTH = 240;
const onStage = (x: number, y: number) => ({
  x: FIGURE.x + (x * FIGURE.size) / RIG_WIDTH, y: FIGURE.y + (y * FIGURE.size) / RIG_WIDTH,
});
const PANE: PieceBox = { x: 119, y: 74, w: 146, h: 199 };

/**
 * The figure's hip and knee through one squat, in rig units, measured from its clip. The form-review pane draws
 * these as paths, and its two markers ride them in step with the figure.
 */
const SQUAT = [
  [0, 104, 128, 104, 176], [0.2, 103.7, 128, 104.3, 176], [0.3, 98.9, 129.3, 108.4, 176.2], [0.35, 93.3, 134.2, 113.8, 177.1],
  [0.4, 87.5, 146.9, 121.1, 179.4], [0.45, 85.8, 158.4, 125.4, 181.6], [0.5, 85.8, 165.8, 127.8, 183], [0.6, 86.1, 170.5, 129.2, 183.9],
  [0.7, 86.1, 170.5, 129.2, 184], [0.75, 86, 169.1, 128.8, 183.7], [0.8, 85.7, 159.6, 125.8, 181.8], [0.85, 90.1, 139.4, 117.1, 178],
  [0.9, 99.4, 129, 107.9, 176.2], [0.95, 103.4, 128, 104.5, 176], [1, 104, 128, 104, 176],
] as const;
const inPane = (x: number, y: number) => { const point = onStage(x, y); return { x: point.x - PANE.x, y: point.y - PANE.y }; };

export const book = {
  stage: { width: 390, height: 300, maxWidth: 440 },
  figure: FIGURE,
  squat: {
    /** One rep of the figure's squat clip. */
    cycleMs: 3650,
    arriveReps: 2,
    againReps: 2,
    /** The pieces stand before the first rep starts. */
    settleMs: 700,
    at: SQUAT.map((row) => row[0]),
    hipX: SQUAT.map((row) => inPane(row[1], row[2]).x),
    hipY: SQUAT.map((row) => inPane(row[1], row[2]).y),
    kneeX: SQUAT.map((row) => inPane(row[3], row[4]).x),
    kneeY: SQUAT.map((row) => inPane(row[3], row[4]).y),
    marker: 13,
  },
  piece: {
    coach: { x: 4, y: 72, w: 116, h: 176 },
    bubble: { x: 62, y: 22, w: 104, h: 66 },
    review: PANE,
    group: { x: 254, y: 92, w: 132, h: 154 },
    plan: { x: 14, y: 206, w: 66, h: 68 },
    history: { x: 312, y: 208, w: 66, h: 66 },
    bell: { x: 262, y: 247, w: 48, h: 27 },
  } satisfies Record<string, PieceBox>,
  hinge: {
    perspective: 760,
    /** Folded flat on the page, in degrees away from upright. */
    flat: 88,
    /** Rises past upright once, by about a tenth, and settles. */
    spring: { stiffness: 190, damping: 15.5, mass: 1 },
    foldMs: 260,
    /** Between one extra and the next, so all of them are up in under a second. */
    stepMs: 130,
    foldStepMs: 55,
    /** An extra we can't confirm yet: a blank piece, half raised. */
    half: 0.5,
    halfOpacity: 0.92,
    nodDip: 0.8,
    nodMs: 120,
    showAt: 0.06,
    airShowAt: 0.4,
    shadowHeight: 9,
    shadowOpacity: 0.8,
    markerEdge: 2,
  },
  cheer: { hop: -14, hopMs: 210, holdMs: 1500, fadeMs: 180 },
  bug: { size: 40, walkMs: 1100, lookMs: 1900, quickLookMs: 700, stops: [104, 236, 300, 168], baseY: 286 },
  /** Height the page's hills are drawn for; taller ground grows taller trees. */
  ground: 96,
  sky: [[0, friendly.color.dawn, 1], [1, friendly.color.day, 1]] as GradientStops,
  art: {
    far: friendly.color.hillFar,
    page: '#fffaf0',
    pageShade: '#f3e8d2',
    pageEdge: '#e2d2b0',
    skinDeep: '#a9644b',
    skinLight: '#eeb497',
    hairDark: '#33302f',
    hairGrey: '#c9d2ce',
    hairWarm: '#8c4c30',
    gold: '#f5a83c',
    khaki: '#cdb98e',
    /** The review frame is open: only a glint shows there is a pane in it. */
    glint: 0.16,
    blankGlass: 0.34,
  },
} as const;

/** A blank piece: every colour of an extra replaced by plain paper. */
export const blank = {
  a: '#ffffff', b: '#f4f8f3', c: '#e4eee7', d: '#d3e2d9',
} as const;

export const page = {
  top: flow.frame.top,
  bottom: 36,
  gutter: friendly.space.gutter,
  headGap: 4,
  headRow: 12,
  planRow: { gap: 8 },
  /** The hills at the foot of the page. They take up the room a short page leaves. */
  foot: { minRoom: 84, maxHeight: 176, bugAt: 0.2, bug: 46, bugBase: 14 },
  tag: { paddingX: 10, paddingY: 3, radius: friendly.radius.pill },
  already: { paddingX: 16, paddingY: 8, minHeight: friendly.target, radius: 22 },
  /** The sky of the scene starts behind the words above it. */
  sceneLift: -14,
  bodyTop: 0,
  bodyGap: 14,
  switch: { padding: 5, radius: 30, itemRadius: 25, minHeight: 52, paddingX: 10, paddingY: 4, gap: 4 },
  extras: {
    gap: 6, headGap: 10, minHeight: 92, padding: 4, paddingY: 10, textGap: 1, art: 34, liftOn: -3, pressScale: 0.98,
    /** Sideways, for a narrow phone or large text: roomier pieces that run past the edge, so it is plain there are more. */
    sidePadding: 14, sideMaxWidth: '78%', shadowRoom: 18, sideKeep: 80,
  },
  extraShape: {
    coach: { borderTopLeftRadius: 28, borderTopRightRadius: 28, borderBottomRightRadius: 28, borderBottomLeftRadius: 8 },
    review: { borderTopLeftRadius: 18, borderTopRightRadius: 18, borderBottomRightRadius: 18, borderBottomLeftRadius: 18 },
    group: { borderTopLeftRadius: 30, borderTopRightRadius: 30, borderBottomRightRadius: 20, borderBottomLeftRadius: 20 },
  },
  /** The slip under the extras, pointing at the one it describes. */
  about: { padding: 14, radius: 20, pointer: 16, pointerTop: -7, gapTop: 2 },
  extraFill: { coach: friendly.color.blueSoft, review: friendly.color.sunSoft, group: friendly.color.coralSoft },
  pay: {
    gap: 14, cardGap: 12, padding: 14, radius: 26, textGap: 4, mark: 26, markBorder: 2, markDot: 14, art: 44, artCompact: 34, artTop: -14, artRight: 6,
    onLift: -4,
  },
  button: { minHeight: flow.button.minHeight, radius: flow.button.radius, paddingX: 14, gap: 12, stickerTop: -11, stickerRight: 12, stickerGap: 4, reasonGap: 8 },
  good: { below: 10, gap: 10, padding: 16, radius: 24, iconTop: 2 },
  unfold: { from: -30, perspective: 700, spring: { stiffness: 210, damping: 19, mass: 1 } },
  sheet: {
    radius: 34, paddingTop: 10, paddingBottom: 20, gap: 14, maxHeight: '94%', closeSize: friendly.target, travel: 460, scrimMs: 200,
    ground: 86, groundCompact: 70, bugBase: 14, bug: 58, shortScreen: 700, headGap: 12, textGap: 6,
  },
  ticket: {
    height: 142, stub: 62, notch: 11, radius: 18, tooth: 6, paddingX: 18, paddingY: 14, gap: 4, dot: 10, dotGap: 8, need: 6, pressScale: 0.985, pressMs: 60,
    letterSpacing: 2, placeholder: '#66756a', maxScale: 1.35, compactMaxScale: 1.1, sun: 34, underline: 3, inputMin: friendly.target,
  },
  color: {
    scrim: flow.color.scrim,
    sheet: friendly.color.dawn,
    mark: t.color.controlBorder,
    on: friendly.color.action,
  },
} as const;

/** Where the ladybug stops along the ground of the sheet, for a sheet this wide. */
export const sheetBug = (width: number): readonly number[] => [0.16, 0.36, 0.62].map((share) => Math.round(share * width));
