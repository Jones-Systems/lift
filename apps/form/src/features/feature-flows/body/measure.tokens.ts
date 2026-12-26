// Measurements token module: the figure scene, the hanging tape, the trend thread and the entry list. Shared values
// come from the Body module and `../tokens`; colours resolve to existing Open Mat and light-layer roles.
import { flow, light, t, type GradientStops } from '../tokens';
import { body } from './tokens';

export const measure = {
  color: {
    tape: body.color.sun,
    /** The far side of the tape, where it passes behind the body. */
    tapeBack: t.color.warning,
    tapeInk: t.color.ink,
    cutEdge: t.color.surface,
    needle: t.color.action,
    needleEdge: t.color.surface,
    glow: body.color.sunSoft,
    pool: body.color.sky,
    spot: t.color.surface,
    spotEdge: t.color.ink,
    thread: body.color.thread,
    threadQuiet: t.color.controlBorder,
    bead: t.color.ink,
    beadEdge: t.color.surface,
    grid: t.color.line,
    ink: t.color.ink,
    highlight: body.color.sun,
    shade: t.color.ink,
    lens: t.color.surface,
    clear: t.color.transparent,
  },

  /** Heights that share out the first screen, so the part, the figure, the number, the tape and Save always fit. */
  screen: {
    tabs: body.page.top + body.tabs.height + body.tabs.pad * 2,
    gap: body.page.gapTight,
    parts: 48,
    dock: 84,
    /** The dock while the person has not yet chosen whether to save. */
    dockChoice: 164,
    privacy: 60,
    heroMin: 176,
    heroMax: 348,
    heroMinLarge: 236,
    /** At large text the how-to moves out of the scene, so the figure and the number share it. */
    heroMaxLarge: 260,
    tallFrom: 760,
  },

  /** The figure scene. Sizes ending in `U` are rig units and grow with the figure. */
  scene: {
    padTop: 6,
    padBottom: 10,
    figureU: 186,
    headU: 84,
    /** Where the figure stands across the scene. */
    centre: 0.265,
    centreCompact: 0.215,
    /** Right column: starts this far across, and sits under the figure's hands. */
    column: 0.44,
    columnCompact: 0.4,
    columnTop: 0.31,
    columnTopCompact: 0.24,
    chipTop: 0,
    bandU: 7,
    bandClearU: 1.3,
    /** How far the tape's front dips and its back rises: the scene is seen from a little above. */
    bandTilt: 0.3,
    bandEdge: 1,
    tickU: 2.6,
    tickWidthU: 0.7,
    backOpacity: 0.75,
    spot: 4,
    spotEdge: 1.5,
    spotOpacity: 0.9,
    tailSamples: 28,
    tailTick: 9,
    tailTickWidth: 1.2,
    poolRx: 0.3,
    poolRy: 9,
    /** Travelling between two parts: a base time plus a little for every part passed. */
    travelMs: 420,
    travelPartMs: 130,
    /** How much the band opens while it travels, before it is drawn snug again. */
    loosen: 0.46,
  },

  number: { size: 60, line: 62, sizeCompact: 48, lineCompact: 50, large: 1.15, letterSpacing: -1.4 },

  part: { padX: 10, padXCompact: 7, gap: 2, markHeight: 14, markDrop: 9, markInset: 4, radius: 7 },
  unit: { width: 48, height: flow.frame.target, pad: 0, radius: t.radius.capsule },
  chip: { width: 46, height: 26, padX: 12, gap: t.space.s8, line: 2.4, dot: 3.4 },

  /** The hanging tape. It is an arc of a large circle whose middle is the lowest point, under the needle. */
  tape: {
    radius: 640,
    thickness: 66,
    thicknessCompact: 58,
    /** One 0.1 step along the tick edge. */
    step: 10,
    minor: 11,
    half: 18,
    major: 27,
    tickWidth: 1.4,
    majorWidth: 2.4,
    tickInset: 0,
    numberTop: 29,
    numberTopCompact: 26,
    numberBox: 60,
    numberNear: 1.42,
    /** Steps over which a number grows as it nears the needle. */
    numberReach: 7,
    /** The "last" tag on the tape's edge. */
    lastBox: 36,
    lastHeight: 18,
    lastLift: 4,
    lastText: 12,
    edgeWidth: 1.6,
    needleTop: 15,
    needleLength: 30,
    needleWidth: 3.2,
    needleHead: 7.5,
    needleEdge: 2,
    lens: 46,
    /** Units of tape kept ready on each side of the needle. */
    ahead: 4,
    shadeEdge: 0.16,
    lensOpacity: 0.42,
  },
  steps: { button: 48, tuck: 10, gap: t.space.s8, repeatDelay: 380, repeatEvery: 95, hapticRepeats: 3 },
  /** Momentum after a flick, and how fast the tape rolls to another part's number. */
  roll: { decayMs: 230, flickFrom: 0.02, glideMs: 620, restSteps: 0.02 },

  chart: {
    height: 272,
    heightMin: 214,
    heightMax: 330,
    /** Everything between the row of parts and the dock except the chart itself: the reading and the sentence. */
    around: 236,
    guideOpacity: 0.28,
    threadOpacity: 0.35,
    padTop: 34,
    padBottom: 34,
    tapeWidth: 40,
    tapeRadius: 9,
    tapeOver: 9,
    coil: 13,
    left: 74,
    right: 32,
    leftCompact: 66,
    rightCompact: 26,
    line: 3.4,
    quiet: 1.4,
    quietDash: '1 6',
    dot: 5,
    dotEdge: 2.6,
    bead: 9.5,
    beadCore: 4,
    beadEdge: 2.5,
    labelLift: 27,
    labelBox: 64,
    labelGap: 6,
    guideDash: '2 5',
    guide: 1.4,
    grid: 1,
    gridDash: '1 7',
    minTick: 4,
    tickMinor: 6,
    tickHalf: 10,
    tickMajor: 15,
    scaleInset: 4,
    scaleLine: 18,
    curve: 12,
    dateBox: 72,
    ripple: 34,
    rippleWidth: 2.4,
    dotFrom: 0.5,
    /** The saved number's journey from the tape to its place on the thread. */
    flightMs: 720,
    flightEnd: 0.28,
    landMs: 460,
  },

  entries: {
    rowHeight: 68,
    rail: 78,
    railPad: 16,
    line: 3,
    dot: 6,
    dotEdge: 2.6,
    gap: t.space.s12,
    bin: flow.frame.target,
  },

  consent: { icon: 34, rowGap: t.space.s12, gap: t.space.s12, maxHeight: 0.62, thread: 2.4 },
  strip: { minHeight: flow.frame.target, gap: t.space.s8 },
  reading: { gap: t.space.s2, block: t.space.s12 },
  empty: { height: 236, gap: t.space.s8 },
  space: { hair: t.space.s2, tight: t.space.s4, small: t.space.s8, normal: t.space.s12, wide: t.space.s16, loose: t.space.s24 },
  radius: { pill: t.radius.capsule, soft: body.radius.leaf },
  shadow: { knob: flow.shadow.card, needle: light.elevation.e1 },
  pressed: flow.opacity.pressed,
  gradient: {
    /** Soft light behind the figure. */
    dawn: [[0, body.color.sunSoft, 1], [0.7, body.color.sunSoft, 0.55], [1, body.color.sunSoft, 0]] as GradientStops,
  },
} as const;
