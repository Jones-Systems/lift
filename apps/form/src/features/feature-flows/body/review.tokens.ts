// Form review token module: sizes, colours and timings of the replay stage, its transport, the rep marks and the
// coach's words. Body-wide values stay in `./tokens`, shared ones in `../tokens`; colours resolve to existing roles.
import { flow, light, t, type GradientStops } from '../tokens';
import { body } from './tokens';

export const review = {
  color: {
    /** The pen: the bar's path, the pace dots already passed, the selected reading. */
    thread: body.color.thread,
    quiet: body.color.threadQuiet,
    ink: t.color.ink,
    paper: t.color.surface,
    raised: light.color.surfaceRaised,
    sun: body.color.sun,
    sunDeep: body.color.sunDeep,
    sunSoft: body.color.sunwash,
    peach: body.color.peach,
    water: body.color.water,
    sand: body.color.sand,
    plate: t.color.ink,
    plateRim: body.color.hill,
    sunGlow: body.color.sunGlow,
    clay: body.color.clay,
    leaf: body.color.leaf,
    leafPressed: t.color.line,
    ghost: body.color.ghost,
    shadow: t.color.controlBorder,
    onThread: t.color.onAction,
    clear: t.color.transparent,
    tag: light.color.glassStrong,
    /** Quiet words on paper. */
    quietText: t.color.secondary,
  },
  font: { strong: body.font.numeral },
  stage: {
    /** The part of the 320 × 240 stage box that is shown: cropped around the figure, so it is drawn about 1.6× larger. */
    view: { x: 33, y: 43, width: 250, height: 191 },
    /** A strip of sand under the figure's feet, in points. Every caption of the picture stands in it. */
    band: 26,
    dawn: body.gradient.dawn as GradientStops,
    /** The lower edge of the scene is a soft hill, not a straight cut. Points above and below the stage's own edge. */
    hill: { left: -4, crest: 6, right: -2 },
    /** One low sun, partly behind the dunes, with light around it that has no edge. */
    sunRadius: 42,
    haloRadius: 96,
    haloOpacity: 0.9,
    sunX: 214,
    sunY: 152,
    sunOpacity: 0.5,
    /** Paper strips, far to near: [share of the width, height in stage units]. */
    dunes: [[0, 184], [0.2, 174], [0.46, 188], [0.74, 167], [1, 180]],
    duneOpacity: 1,
    dune: [body.color.peach, body.color.sunwash],
    water: [[0, 203], [0.3, 200], [0.62, 205], [1, 199]],
    sand: [[0, 222], [0.26, 218], [0.6, 219], [1, 222]],
    shadowWidth: 38,
    shadowGrow: 16,
    shadowHeight: 4.6,
    shadowOpacity: 0.26,
    textPt: 15,
    textMaxScale: 1.35,
    /** On a small phone the readings beside the figure grow a little less, so they never reach it. */
    pillMaxScaleCompact: 1.15,
    padX: t.space.s20,
    padXCompact: t.space.s16,
    padTop: t.space.s8,
    /** Between the picture's captions, and the wedge under the sole that marks the middle of the foot. */
    captionGap: t.space.s8,
    foot: { half: 3.6, top: 228, bottom: 233 },
    /** The rep beside this one: the same person, a step to the left and a little lighter. */
    beside: { step: 78, opacity: 0.7, kneeLineBack: 14, railX: 172 },
    /** The same rep of the set before: a pale chalk line with a fine edge, under the new thread and light enough to see the person through. */
    before: { chalk: 1.3, edge: 2.3, opacity: 0.85, key: 16, keyHeight: 5, keyEdge: 1 },
    /** Clear space between the weight plate and a reading, in points. */
    pillClear: 6,
    guide: 1.2,
    /** Points along the bar's path: enough that its turn at the bottom reads as a curve. */
    pathSamples: 96,
    /** From the open side of the plate to the measured distance, so the reading beside the plate belongs to it. */
    lead: 1,
    leadOpacity: 0.75,
    guideDash: '3 3.4',
    line: 1.5,
    thread: 2.6,
    threadQuiet: 1.2,
    /** A full-size plate at the figure's own scale: 45 cm across. */
    plate: 26,
    /** The inner rim of the plate, as a share of its radius. */
    plateRim: 0.7,
    plateRimWidth: 1.2,
    threadCasing: 4.4,
    sleeve: 2.8,
    sleeveEdge: 1.2,
    hipMark: 4.4,
    /** Pace: the rail beside the figure, in rig units, with one dot per step of time. */
    railX: 49,
    railGhost: 11,
    railDot: 1.9,
    railDotOn: 2.7,
    railStep: 0.2,
    railMark: 4.2,
    kneeLineBack: 26,
    pillLift: 8,
    pillEdge: t.space.s8,
    pillPadX: 11,
    pillPadY: 3,
    tagPadX: t.space.s8,
    tagGap: t.space.s8,
    tagLabelGap: t.space.s4,
    tagRadius: 14,
  },
  mark: {
    dot: 11,
    dotRing: 2,
    /** From the spot on the body to the nearest edge of the note, in points: across, then up or down. */
    reach: { chest: [30, 22], thigh: [38, -36], hip: [-16, -58] } as const,
    /** The note never comes closer than this to the edge of the screen. */
    edge: t.space.s8,
    leaderWidth: 1.4,
    leaderMs: 260,
    padX: t.space.s12,
    padY: 6,
    radius: 10,
    /** The note opens from the end of its line, from almost its full size. */
    openMs: 220,
    openFrom: 0.9,
  },
  /** A smooth rep, answered: one soft light goes up the bar's path once and comes to rest on the bar. */
  light: { size: 64, ms: 1150, rise: 0.78, samples: 20, settle: 1.35 },
  lens: {
    minHeight: 52,
    minHeightCompact: 48,
    /** How far the row of readings rides up over the scene's lower edge. */
    lift: 4,
    shadowRoom: 12,
    padX: t.space.s16,
    padY: t.space.s4,
    gap: t.space.s8,
    radius: 26,
  },
  transport: {
    gap: t.space.s12,
    play: 52,
    height: 52,
    bar: 12,
    barTop: 8,
    /** The bar and the words under it each take a full half of the track, and a little of the open space beyond it. */
    half: 28,
    reachOut: 10,
    barGap: 4,
    radius: t.radius.capsule,
    /** The parts are as wide as they are long in time, but never too narrow for a name and a finger. */
    partMin: 48,
    head: 24,
    headBorder: 3,
    labelTop: 6,
    labelInset: t.space.s2,
    fill: t.color.action,
    empty: t.color.line,
    clockGap: t.space.s8,
  },
  reps: {
    gap: t.space.s8,
    height: 64,
    /** A short set keeps marks of the same size instead of stretching them. */
    maxWidth: 78,
    padTop: t.space.s2,
    traceHeight: 28,
    traceWidth: 46,
    tracePad: 4,
    trace: 2.4,
    dot: 3.6,
    live: 3.2,
    ring: 2.5,
    radius: 22,
    traceGapMs: 260,
  },
  words: {
    padX: t.space.s20,
    padY: 10,
    gap: t.space.s2,
    cueTop: t.space.s8,
    radius: 24,
    stemGap: t.space.s2,
    /** The verdict beside the headline, with the same dot that marks the rep's trace. */
    verdictGap: 6,
    verdictDot: 9,
    tail: 18,
    tailRise: 9,
    actionGap: t.space.s8,
    action: 44,
    actionPadX: 14,
    actionTop: 10,
    /** The slip of paper a kept cue sits on: level, a little wider than the words, with a fine green edge. */
    slip: { x: -12, y: -6, radius: 12, edge: 1.5, ms: 220, from: 0.97 },
    tailMs: 240,
  },
  more: {
    gap: t.space.s12,
    head: 48,
    rowGap: t.space.s12,
    rowText: t.space.s2,
    glyph: 36,
    glyphStroke: 2.4,
    glyphDot: 2.6,
    bullet: 10,
    bulletTop: 7,
    sectionTop: t.space.s8,
  },
  waves: {
    height: 132,
    /** Seconds of quiet between two reps, so each one reads on its own. */
    pause: 0.55,
    /** A set of one or two reps keeps the time scale of a longer one, so its valleys keep their shape. */
    leastSeconds: 18,
    padTop: t.space.s8,
    padBottom: t.space.s12,
    line: 3,
    lineOn: 4,
    guide: 1.4,
    guideDash: '2 6',
    dot: 5,
    dotRing: 2,
    penMs: 620,
    gapMs: 240,
    samples: 40,
    labelHeight: 42,
    labelMaxScale: 1.3,
    valleyOpacity: 0.85,
  },
  heading: { gap: 10, sceneTop: -18 },
  /** On a small phone everything from the title to the rep marks shares one screen, so the gaps are tighter. */
  gap: { normal: 10, compact: t.space.s8 },
  empty: { gap: t.space.s8, trioGap: t.space.s12, glyph: 60, trioItemGap: t.space.s4, trioTop: t.space.s8 },
  time: {
    /** The first replay waits until the eye has found the figure. */
    arriveMs: 900,
    /** Straight from filming, the five little traces draw in first. */
    freshMs: 2200,
    foldMs: body.motion.foldMs,
    restartMs: 340,
    ghostMs: 620,
    helloMs: 3600,
    /** On a small phone the lens says what its line is, then leaves the picture alone. */
    noteMs: 6000,
    noteFadeMs: 240,
  },
  shadow: { chip: flow.shadow.card, on: flow.shadow.raised, disc: flow.shadow.disc, discPressed: flow.shadow.discPressed },
} as const;
