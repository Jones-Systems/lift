// Body flow token module: the sizes, colours and timings that belong to filming, form review and measuring only.
// Shared values stay in `../tokens`; nothing here is read by another flow (`npm run check:tokens` skips token modules).
//
// Colour stays in the family that Open Mat, Harbor, Dawn and Grove share: cream paper, deep green ink, one green for
// actions, mist, a warm sun running into peach, and quiet water. Words and controls use Open Mat's own roles; the few
// extra art colours below are for scenes only and never carry text.
//
// Lettering is set once, by role: `T` for words, and `body.font` for the few numbers drawn inside a picture. Another
// typeface can therefore be dropped in at the role level, and no layout here may depend on one face's widths.
import { typeStyles } from '../../../variants/a/theme';
import { flow, light, t, type GradientStops } from '../tokens';

/** Scene colours from the shared family. Graphics only. */
const art = {
  sun: '#ffce5b', sunDeep: '#f5a83c', sunwash: '#ffe7c9', glow: '#ffecbc', peach: '#f8bd8c', ember: '#ec8758',
  water: '#b8dfe2', mist: '#d6eeef', hill: '#93bc98', sand: '#f7eed9',
} as const;

export const body = {
  color: {
    /** The bar's path, the tape and the trend: one thread runs through this design. */
    thread: t.color.action,
    /** The rep's own path before it is travelled, and other quiet guides. */
    threadQuiet: t.color.controlBorder,
    /** A smooth rep, a finished set: warm paper yellow, graphics only (never text). */
    sun: art.sun,
    sunDeep: art.sunDeep,
    sunwash: art.sunwash,
    peach: art.peach,
    water: art.water,
    hill: art.hill,
    sand: art.sand,
    sunSoft: light.color.glowSun,
    sunGlow: art.glow,
    /** Skin terracotta, graphics only: marks where the one thing to try happens. */
    clay: art.ember,
    sky: t.color.atmosphere,
    skySoft: light.color.glowAqua,
    mat: t.color.art.mat,
    ink: t.color.ink,
    paper: light.color.paper,
    paperRaised: light.color.surfaceRaised,
    leaf: t.color.selection,
    white: t.color.surface,
    /** A smooth rep to compare with, drawn behind the current one. */
    ghost: t.color.controlBorder,
    clear: t.color.transparent,
  },
  gradient: {
    /** The review stage: morning light over the floor, open at the edges (no card). */
    dawn: [[0, art.glow, 0], [0.3, art.glow, 0.7], [0.66, art.sunwash, 0.85], [0.84, art.sand, 1], [1, art.sand, 0]] as GradientStops,
    /** The camera view: the same room, a little dimmer, so the framing marks read. */
    room: [[0, art.sand, 1], [0.7, art.sunwash, 1], [1, art.mist, 1]] as GradientStops,
  },
  /**
   * Tailoring that makes the paper figure a grown-up: short silver hair, an ear and quiet seams. The sage shirt
   * stands clear of the warm sky and is the same on every screen.
   */
  figure: { shirt: art.hill, hair: '#8fa49b', ear: '#c9806b', seam: t.color.ink, seamOpacity: 0.2, seamWidth: 0.9, far: t.color.ink, farOpacity: 0.12 },
  /** Faces for numbers drawn inside a picture. They follow the text roles, so they change when the roles do. */
  font: { numeral: typeStyles.bodyStrong.fontFamily, headline: typeStyles.sectionTitle.fontFamily },
  radius: { stage: 36, blob: 32, leaf: 28, pill: t.radius.capsule },
  tabs: { height: 44, pad: 4, gap: 4, padX: 12, camera: 44, rowGap: 8, textMaxScale: 1.3 },
  page: { top: t.space.s8, gap: t.space.s16, gapTight: t.space.s12, bottom: t.space.s40, titleGap: t.space.s2 },
  /** This design's own way of moving. See `motion.tsx`. */
  motion: {
    /** A thread being drawn from its first point to its last, like a pen. */
    penMs: 900,
    penShortMs: 420,
    /** Gap between threads that are drawn one after another. */
    penGapMs: 110,
    /** The figure folding from one pose to another by its joints. */
    foldMs: 460,
    countMs: 700,
    /** A mark landing on its spot: a firm, quick settle with one small overshoot. */
    land: { stiffness: 420, damping: 19, mass: 0.8 },
    /** The tape settling into a notch. */
    notch: { stiffness: 520, damping: 34, mass: 1 },
    landFrom: 0.72,
  },
  frame: flow.frame,
} as const;

export type { GradientStops };
