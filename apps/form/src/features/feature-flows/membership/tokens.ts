// Tokens for the Membership pop-up book: the stage the paper pieces stand on, where each one is hinged, how it
// rises, and the layout of the page around it. Stage numbers are points on a 390 wide stage that scales with the
// column. `npm run check:tokens` scans the views and skips token modules, so every visual number lives here.
import { friendly } from '../friendly/tokens';
import { flow, t, type GradientStops } from '../tokens';

/** Where a piece stands: its box on the stage. The bottom edge is the hinge. */
export type PieceBox = Readonly<{ x: number; y: number; w: number; h: number }>;

const RIG_WIDTH = 240;
const GROUND = 226;
/** The figure's box for a rig scaled by `scale`, with its left edge at `x` and its feet at `feet`. */
const figureBox = (x: number, feet: number, scale: number) => ({ x, y: feet - GROUND * scale, w: RIG_WIDTH * scale, h: RIG_WIDTH * scale });
/** Up close when it has the book to itself; a step back, inside the review frame, when the extras stand with it. */
const FIGURE = { near: figureBox(34, 261, 1.2), far: figureBox(79.3, 258, 0.88) } as const;
const PANE: PieceBox = { x: 122, y: 84, w: 154, h: 198 };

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
const inPane = (x: number, y: number) => {
  const scale = FIGURE.far.w / RIG_WIDTH;
  return { x: FIGURE.far.x + x * scale - PANE.x, y: FIGURE.far.y + y * scale - PANE.y };
};

export const book = {
  /** `step` is the height of the stage in use when the extras stand: the rest above it is sky, trimmed when room is short. */
  stage: { width: 390, height: 300, maxWidth: 440, step: 248 },
  figure: FIGURE,
  squat: {
    /** One rep of the figure's squat clip. */
    cycleMs: 3650,
    arriveReps: 2,
    againReps: 2,
    /** When a membership turns out to be there: one unhurried rep. */
    activeReps: 1,
    /** The pieces stand before the first rep starts. */
    settleMs: 700,
    at: SQUAT.map((row) => row[0]),
    hipX: SQUAT.map((row) => inPane(row[1], row[2]).x),
    hipY: SQUAT.map((row) => inPane(row[1], row[2]).y),
    kneeX: SQUAT.map((row) => inPane(row[3], row[4]).x),
    kneeY: SQUAT.map((row) => inPane(row[3], row[4]).y),
    /** The two paths are only there while the figure is moving through them. */
    bent: { at: [0, 0.28, 0.4, 0.82, 0.92, 1], shown: [0, 0, 1, 1, 0, 0] },
    marker: 12,
  },
  piece: {
    coach: { x: 2, y: 84, w: 112, h: 160 },
    bubble: { x: 44, y: 73, w: 70, h: 41.7 },
    review: PANE,
    group: { x: 276, y: 106, w: 112, h: 132 },
  } satisfies Record<string, PieceBox>,
  /** What everyone has. These step back and make room at the front of the page when an extra stands up. */
  own: {
    plan: { near: { x: 14, y: 206, w: 70, h: 72 }, far: { x: 60, y: 234, w: 44.7, h: 46 } },
    history: { near: { x: 310, y: 208, w: 68, h: 68 }, far: { x: 334, y: 237, w: 43, h: 43 } },
    bell: { near: { x: 262, y: 251, w: 48, h: 27 }, far: { x: 290, y: 258.5, w: 38.2, h: 21.5 } },
  } satisfies Record<string, { near: PieceBox; far: PieceBox }>,
  /** Making room: the figure steps back, the page slides and the hills settle, all to one unhurried beat. */
  roomMs: 380,
  hinge: {
    perspective: 760,
    /** Folded flat on the page, in degrees away from upright. */
    flat: 88,
    /** Stiff card on a good hinge: it stands up and stays there. */
    spring: { stiffness: 150, damping: 22, mass: 1 },
    foldMs: 260,
    /** Between one extra and the next, so all of them are up in under a second. */
    stepMs: 110,
    foldStepMs: 55,
    /** An extra we can't confirm yet: a blank piece, raised just off the page, below the figure's waist. */
    half: 0.26,
    nodDip: 0.86,
    nodMs: 140,
    showAt: 0.16,
    airShowAt: 0.4,
    shadowHeight: 8,
    shadowOpacity: 0.8,
    markerEdge: 2,
  },
  bug: { size: 30, walkMs: 640, lookMs: 340, stops: [132, 214, 268, 176], baseY: 291 },
  /** How far the far ridge and the hill before it rise for each point of height the scene gains, so a tall scene is land, not empty sky. */
  ridge: 0.6, hill: 0.28,
  /** Sky, from the top of the scene. It stays where it is while the book moves under it. */
  heaven: { height: 120, sun: { x: 341, y: 37, r: 24, halo: 37 } },
  /** Height the page's hills are drawn for; taller ground grows taller trees. */
  ground: 96,
  /** The land is drawn this far past both edges, for a book shown smaller than the column. */
  reach: 90,
  /** Morning light from the top of the page, gone by `reach` of the screen. It scrolls with the page, with `over` to spare for a pull past the top. */
  light: { over: 240, reach: 0.32, stops: [[0, friendly.color.dawn, 1], [0.45, friendly.color.dawn, 1], [1, friendly.color.dawn, 0]] as GradientStops },
  art: {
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
  },
} as const;

/** A blank piece: every colour of an extra replaced by plain card, with a cut edge that shows against the page and the hills. */
export const blank = {
  a: '#ffffff', b: '#fdf8ec', c: '#f6eedd', d: '#e9dec6', edge: '#cbbd9d',
} as const;

export const page = {
  top: flow.frame.top,
  bottom: 36,
  headGap: 4,
  /** Points from the top of the page to the scene, and what each view needs below and around it before the sky may grow. */
  scene: {
    form: { base: 286, need: 408, max: 400, short: 1, tiny: 1 },
    plus: { base: 248, need: 0, max: 0, short: 0.68, tiny: 0.68 },
    unknown: { base: 248, need: 552, max: 340, short: 0.84, tiny: 0.8 },
    active: { base: 248, need: 512, max: 350, short: 1, tiny: 0.84 },
    /** Under these heights the whole book is shown smaller, by each view's own measure, so what is below it stays in reach. */
    short: 700, tiny: 600,
  },
  headRow: 12,
  planRow: { gap: 8 },
  /** The hills at the foot of the page, where the page leaves room for them. */
  foot: { height: 128, short: 92, sink: 1.1, goneAt: 0.3 },
  tag: { paddingX: 10, paddingY: 3, radius: friendly.radius.pill },
  already: { paddingX: 16, paddingY: 8, minHeight: friendly.target, radius: 22 },
  /** The scene starts behind the words above it, but nothing drawn in it comes closer to them than `skyClear`. */
  sceneLift: -14,
  skyClear: 8,
  bodyTop: 2,
  bodyGap: 14,
  plusGap: 11,
  plusBottom: 5,
  switch: { padding: 5, radius: 30, itemRadius: 25, minHeight: 52, paddingX: 10, paddingY: 4, gap: 4 },
  extras: {
    gap: 6, headGap: 8, minHeight: 92, bareHeight: 60, barePaddingY: 6, padding: 4, paddingY: 10, textGap: 1, art: 34, liftOn: -3, pressScale: 0.98,
    /** Sideways, for a narrow phone or large text: roomier pieces that run past the edge, so it is plain there are more. */
    sidePadding: 14, sideMaxWidth: '78%', shadowRoom: 18, sideKeep: 80,
  },
  extraShape: {
    coach: { borderTopLeftRadius: 28, borderTopRightRadius: 28, borderBottomRightRadius: 28, borderBottomLeftRadius: 8 },
    review: { borderTopLeftRadius: 18, borderTopRightRadius: 18, borderBottomRightRadius: 18, borderBottomLeftRadius: 18 },
    group: { borderTopLeftRadius: 30, borderTopRightRadius: 30, borderBottomRightRadius: 20, borderBottomLeftRadius: 20 },
  },
  /** The slip under the extras, pointing at the one it describes. */
  about: { padding: 14, radius: 20, pointer: 16, pointerTop: -7, gapTop: 10, clear: 12 },
  extraFill: { coach: friendly.color.blueSoft, review: friendly.color.sunSoft, group: friendly.color.coralSoft },
  pay: {
    top: 4, gap: 10, tightGap: 8, actionsTop: 6, rowGap: 4, cardGap: 12, padding: 14, radius: 26, textGap: 4, mark: 26, markBorder: 2, markDot: 14, art: 44, artCompact: 34, artTop: -14, artRight: 6,
    onLift: -3,
  },
  button: { minHeight: flow.button.minHeight, radius: flow.button.radius, paddingX: 14, gap: 12, stickerTop: -11, stickerRight: 12, stickerGap: 4, reasonGap: 6, rowGap: 8 },
  good: { gap: 10, padding: 16, radius: 24, topGap: 6, revealMs: 260 },
  /** Paper folding down from its top edge and back up again. It starts part open, so nothing waits to be seen. */
  fold: { perspective: 900, closed: 86, start: 0.3, openMs: 300, closeMs: 240, panel: 150, goneBelow: 0.12, turnFrom: 0.62 },
  sheet: {
    radius: 34, paddingTop: 12, paddingBottom: 28, gap: 14, maxHeight: '94%', travel: 460, tail: 240, scrimMs: 200, leaveMs: 220, headGap: 12, textGap: 6,
  },
  ticket: {
    height: 142, stub: 62, notch: 11, radius: 18, tooth: 6, paddingX: 18, paddingY: 14, gap: 4, dot: 10, dotGap: 8, need: 6, pressScale: 0.985, pressMs: 60,
    letterSpacing: 2, maxScale: 1.35, compactMaxScale: 1.1, sun: 34, underline: 3, inputMin: friendly.target,
  },
  color: {
    scrim: flow.color.scrim,
    sheet: friendly.color.dawn,
    mark: t.color.controlBorder,
    on: friendly.color.action,
  },
} as const;

export type SceneMode = 'form' | 'plus' | 'unknown' | 'active';

/** How big the book is drawn, and how tall the scene is, for a view on this screen. Spare height becomes sky. */
export function sceneFor(mode: SceneMode, width: number, height: number, large: boolean) {
  const { [mode]: view, short, tiny } = page.scene;
  const k = Math.min(width, book.stage.maxWidth) / book.stage.width;
  const shown = height < tiny ? view.tiny : height < short ? view.short : 1;
  const base = view.base * k * shown;
  const tall = large ? base : Math.min(height - view.need, view.max * k);
  const tallest = Math.round(Math.max(base, tall));
  // The coach's speech bubble is the highest thing that can stand up, so it decides how far the scene may tuck in.
  const headroom = tallest - (book.stage.height - book.piece.bubble.y) * k * shown;
  return { k, shown, height: tallest, lift: Math.max(page.sceneLift, page.skyClear - headroom) };
}
