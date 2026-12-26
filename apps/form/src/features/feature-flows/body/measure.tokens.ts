// Measurements token module: the figure scene, the hanging tape, the trend thread and the entry list. Shared values
// come from the Body module and `../tokens`; colours resolve to existing Open Mat and light-layer roles.
import { flow, light, t } from '../tokens';
import { body } from './tokens';

export const measure = {
  color: {
    tape: body.color.sun,
    /** The far side of the tape, where it passes behind the body. */
    tapeBack: body.color.sunDeep,
    /** Paper ground the scenes stand on. */
    ground: body.color.sand,
    wash: body.color.sunwash,
    /** For measuring, the figure wears sage, so that the yellow on it is always the tape. */
    shirt: body.color.hill,
    tapeInk: t.color.ink,
    cutEdge: t.color.surface,
    needle: t.color.action,
    needleEdge: t.color.surface,
    glow: body.color.sunSoft,
    pool: body.color.water,
    /** Quiet stitches where the tape can go. */
    stitch: t.color.surface,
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
    dockChoice: 170,
    dockChoiceLarge: 226,
    /** ... and with its four sentences open. */
    dockChoiceOpen: 384,
    privacy: 60,
    heroMin: 150,
    heroMax: 412,
    heroMinLarge: 236,
    heroMinLargeChoice: 150,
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
    centre: 0.325,
    /** ... and in a short scene, where the arms are level with the number. */
    centreShort: 0.27,
    centreCompact: 0.235,
    /** Right column: starts this far across, and sits under the figure's hands. */
    column: 0.455,
    columnLarge: 0.49,
    columnCompact: 0.4,
    columnTop: 0.3,
    tallScene: 280,
    /** Room for the saved-entries button at the top of the column when the scene is short. */
    columnUnderChip: 46,
    chipTop: 0,
    bandU: 7,
    bandClearU: 1.3,
    /** How far the tape's front dips and its back rises: the scene is seen from a little above. */
    bandTilt: 0.3,
    bandEdge: 1,
    tickU: 2.6,
    tickWidthU: 0.7,
    backOpacity: 0.75,
    stitch: 1.3,
    stitchDash: '2.6 2.8',
    stitchOpacity: 0.9,
    /** How near a tap has to be to a part to choose it, in points. */
    tapReach: 48,
    tailSamples: 34,
    /** Ticks on the loose end keep the big tape's spacing and slide with it. */
    tailTick: 7,
    tailInset: 0.6,
    tailTickWidth: 1.3,
    tailPull: 14,
    poolRx: 0.27,
    poolRy: 8,
    discR: 0.47,
    discOpacity: 0.75,
    /** Travelling between two parts: a base time plus a little for every part passed. */
    travelMs: 420,
    travelPartMs: 130,
    /** How much the band opens while it travels, before it is drawn snug again. */
    loosen: 0.46,
  },

  /** The big number. Three-digit numbers step down a size, so there is room to spare in a wider typeface too. */
  number: { size: 60, line: 64, long: 46, sizeCompact: 48, lineCompact: 52, longCompact: 38, letterSpacing: -1.4 },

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
    /** Steps over which a number fades before it reaches the bend. */
    numberFade: 3,
    /** The "last" tag on the tape's edge. */
    lastBox: 36,
    lastHeight: 18,
    lastLift: 4,
    lastText: 12,
    edgeWidth: 1.6,
    needleTop: 17,
    needleLength: 26,
    needleHead: 8.5,
    needleEdge: 2,
    lens: 46,
    /** Where the big tape bends up into its loose end, from the left edge. */
    join: 86,
    joinCompact: 60,
    overlap: 1.5,
    /** Units of tape kept ready on each side of the needle. */
    ahead: 4,
    shadeEdge: 0.16,
    lensOpacity: 0.42,
  },
  steps: { button: 48, tuck: 6, gap: t.space.s8, repeatDelay: 380, repeatEvery: 95, hapticRepeats: 3 },
  /** Momentum after a flick, and how fast the tape rolls to another part's number. */
  roll: { decayMs: 230, flickFrom: 0.02, glideMs: 620, restSteps: 0.02, waitMs: 80 },

  chart: {
    height: 272,
    heightMin: 214,
    heightMax: 340,
    /** A low, quiet sun behind the chart. It marks nothing. */
    disc: [0.62, 0.52, 0.4],
    discOpacity: 0.6,
    /** Everything between the row of parts and the dock except the chart itself: the reading and the sentence. */
    around: 208,
    guideOpacity: 0.28,
    trail: 0.45,
    trailWidth: 3,
    snipRadius: 14,
    snipPad: 14,
    snipEdge: 2,
    padTop: 34,
    padBottom: 34,
    tapeWidth: 40,
    tapeRadius: 9,
    tapeOver: 9,
    coil: 13,
    left: 74,
    right: 44,
    leftCompact: 66,
    rightCompact: 38,
    line: 4.4,
    quiet: 1.4,
    quietDash: '1 6',
    dot: 5,
    dotEdge: 2.6,
    bead: 9.5,
    beadCore: 4,
    beadEdge: 2.5,
    /** Clear space between a point and its value, and how far a value steps aside from the thread. */
    labelGap: 8,
    labelGapOn: 13,
    labelAside: 13,
    labelBox: 72,
    labelEdge: 8,
    labelLine: 18,
    labelLineOn: 24,
    labelMaxScale: 1.6,
    /** Up to this text size a value fits beside the thread. */
    labelRoomy: 1.25,
    unitInset: 6,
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

  consent: { icon: 34, rowGap: t.space.s12, gap: t.space.s12, maxHeight: 0.62, maxHeightLarge: 0.42, thread: 2.4 },
  strip: { minHeight: flow.frame.target, gap: t.space.s8 },
  reading: { gap: t.space.s2, block: t.space.s12 },
  /** An empty trend: the figure takes what the words and the button leave. */
  empty: { heightMin: 196, heightMax: 380, around: 176 },
  space: { hair: t.space.s2, tight: t.space.s4, small: t.space.s8, normal: t.space.s12, wide: t.space.s16, loose: t.space.s24 },
  radius: { pill: t.radius.capsule, soft: body.radius.leaf },
  shadow: { knob: flow.shadow.card, needle: light.elevation.e1 },
  pressed: flow.opacity.pressed,
} as const;
