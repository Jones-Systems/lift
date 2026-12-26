// Body flow token module: the sizes, colours and timings that belong to filming, form review and measuring only.
// Shared values stay in `../tokens`; nothing here is read by another flow. Colours resolve to existing Open Mat
// and light-layer roles, so no new hue is introduced (`npm run check:tokens` skips token modules).
import { flow, light, t, type GradientStops } from '../tokens';

export const body = {
  color: {
    /** The bar's path, the tape and the trend: one thread runs through this design. */
    thread: t.color.action,
    /** The rep's own path before it is travelled, and other quiet guides. */
    threadQuiet: t.color.controlBorder,
    /** A smooth rep, a finished set: warm paper yellow, graphics only (never text). */
    sun: t.color.art.shirt,
    sunSoft: light.color.glowSun,
    sunGlow: light.color.glowWarm,
    /** Skin terracotta, graphics only: marks where the one thing to try happens. */
    clay: t.color.art.skin,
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
    dawn: [[0, '#fff3d6', 0], [0.34, '#fff3d6', 0.9], [0.74, '#e4f4f1', 1], [1, '#d8eff0', 1]] as GradientStops,
    /** The camera view: the same room, a little dimmer, so the framing marks read. */
    room: [[0, '#e9f3ee', 1], [0.7, '#dcedea', 1], [1, '#cfe6e6', 1]] as GradientStops,
  },
  radius: { stage: 36, blob: 32, leaf: 28, pill: t.radius.capsule },
  tabs: { height: 44, pad: 4, gap: 4, padX: 12, camera: 44, rowGap: 8 },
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
