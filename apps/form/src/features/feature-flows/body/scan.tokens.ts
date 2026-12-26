// Filming token module: the sizes, colours and timings of the camera room, its big words and its sheets. Colours
// resolve to existing Open Mat, light-layer or Body roles, so no new hue is introduced (`npm run check:tokens`
// skips token modules). Values ending in `U` are rig units (see `figure/rig.ts`); the rest are points or milliseconds.
import { flow, light, t, type GradientStops } from '../tokens';
import { body } from './tokens';

export const scan = {
  color: {
    ink: t.color.ink,
    secondary: t.color.secondary,
    action: t.color.action,
    onAction: t.color.onAction,
    /** The white cut edge that every paper piece in the room shares with the figure. */
    cut: t.color.surface,
    sun: body.color.sun,
    sunSoft: body.color.sunGlow,
    hillFar: '#cfe8e4',
    hillNear: '#b9dcd3',
    floor: light.color.paperDeep,
    floorEdge: light.color.surfaceSunken,
    mat: t.color.art.mat,
    matEdge: '#c3e3e6',
    rack: '#a9c4bb',
    rackDeep: t.color.controlBorder,
    pot: body.color.clay,
    leaf: t.color.chart,
    leafLight: '#7fae9d',
    crate: '#e9b98f',
    crateDeep: body.color.clay,
    book: t.color.art.trousers,
    bookLight: '#6f93a8',
    phone: t.color.ink,
    lens: '#8fb7ae',
    cone: light.color.glowWarm,
    thread: body.color.thread,
    threadQuiet: body.color.threadQuiet,
    plateFill: light.color.surface,
    plate: t.color.ink,
    glass: light.color.glassStrong,
    chip: light.color.glass,
    sheet: light.color.surfaceRaised,
    selection: t.color.selection,
    selectionPressed: t.color.line,
    control: t.color.controlBorder,
    mine: t.color.action,
    onMine: t.color.onAction,
    theirs: t.color.selection,
    scrim: t.color.scrim,
    clear: t.color.transparent,
    danger: t.color.error,
  },
  gradient: {
    /** Morning on the wall: warm at the top where the words sit, cool towards the floor. */
    wall: [[0, '#fff8e8', 1], [0.42, '#fdf6e6', 1], [0.78, '#e6f4f2', 1], [1, '#d8eff0', 1]] as GradientStops,
    sky: [[0, '#ffeec4', 1], [0.6, '#fff6e2', 1], [1, '#e4f4f1', 1]] as GradientStops,
    /** The guide's scene opens out of the page at the top and runs into its own floor below. */
    sceneWall: [[0, light.color.glowSun, 0], [0.3, light.color.glowSun, 0.85], [1, '#e4f4f1', 1]] as GradientStops,
    action: flow.gradient.action,
    actionPressed: flow.gradient.actionPressed,
  },
  shadow: { action: flow.shadow.disc, actionPressed: flow.shadow.discPressed, chip: flow.shadow.card, ring: `0 0 0 4px ${t.color.selection}`, sheet: flow.shadow.dock,
    field: `inset 0 0 0 ${t.stroke.control}px ${t.color.ink}` },

  /** Where the camera room puts things. `tall` is a phone with room to spare, `short` an SE-class screen. */
  room: {
    shortBelow: 700,
    topRow: 44,
    topInset: t.space.s8,
    wordsGap: t.space.s8,
    /** Feet to the bottom of the screen: the strip of rep marks and one row of controls live there. */
    floorUp: { tall: 196, short: 152 },
    /** Rig units the screen's width must hold, and the height kept free above the figure's head for words. */
    acrossU: 192,
    wordsRoom: { tall: 262, short: 176 },
    headU: 184,
    /** Where the ankles stand across the screen. */
    standAt: 0.6,
    /** Height of the floor's far edge above the feet. */
    floorBackU: 13,
    matU: { rx: 92, ry: 8 },
    sun: {
      /** Centre across the screen, and the radius before the first rep and after the last. */
      at: 0.205, from: { tall: 60, short: 42 }, to: { tall: 84, short: 56 },
      /** Highest centre: this far under the words' first line. */
      topY: { tall: 214, short: 168 },
      done: { tall: 176, short: 118 },
    },
    controls: { bottom: t.space.s16, gap: t.space.s12, height: 60, quietHeight: 48 },
    strip: { height: { tall: 78, short: 56 }, gap: t.space.s12 },
  },
  words: {
    /** Read from three steps away: every line in the camera view is at least this big. */
    head: { size: 32, line: 37 },
    headShort: { size: 26, line: 31 },
    finish: { size: 38, line: 43 },
    finishShort: { size: 29, line: 34 },
    finishSub: 300,
    check: { size: 25, line: 31 },
    checkShort: { size: 21, line: 26 },
    /** The most these large words grow with the text size: they start far above body size. */
    cap: 1.24,
    /** Labels inside fixed controls follow the display cap, as the shared dock does. */
    controlCap: flow.dock.textMaxScale,
    control: { size: 19, line: 25 },
    checkRow: 40,
    checkRowShort: 32,
    tick: 30,
    tickShort: 25,
    tickGap: t.space.s12,
    tickGlyph: 0.72,
    tickRing: 2,
    count: { tall: 118, short: 78 },
    countdown: { tall: 208, short: 124 },
    countdownDrop: 84,
    countdownDropShort: 96,
    countdownShortWidth: 0.44,
    ring: 7,
  },
  strip: { line: 3.4, quiet: 2, dash: '1 6', padX: 5, dot: 4.5, label: 18, labelLine: 22, inset: t.space.s8 },
  flourish: { line: 5.5, under: 13, depth: { tall: 104, short: 66 }, label: 20 },
  guide: {
    /** Rig units across the scene, from the lifter's far side to the phone's. */
    acrossU: 356,
    minScale: 0.86, maxScale: 1.24,
    aboveU: 50,
    belowU: 74,
    lineWidth: 1.8,
    node: 34,
    nodeRing: 2,
    path: 58,
    pathPad: t.space.s4,
    tipMin: 104,
    /** How far a finger travels, as a share of the width, to move the story on by one tip. */
    dragAcross: 0.62,
    compactScale: 0.74,
  },
  line: { cut: 1.6, thread: 3, guide: 1.6, outline: 3.4 },
  motion: {
    /** Walking: one step, leg to leg. */
    stepMs: 480,
    /** The three guide tips: how long each change in the scene takes. */
    tipMs: [1500, 2100, 1500],
    checkGapMs: 620,
    drawMs: 900,
    countMs: 1000,
    walkBackMs: 1500,
    betweenRepsMs: 650,
    leadInMs: 700,
    endMs: 1100,
    riseMs: 1050,
    flourishMs: 1700,
    replyMs: 900,
    settle: body.motion.land,
    sun: { stiffness: 120, damping: 14, mass: 1 },
    sheet: { stiffness: 420, damping: 38, mass: 1 },
    sheetFrom: 56,
    bumpFrom: 0.55,
  },
  control: {
    radius: t.radius.capsule,
    padX: t.space.s20,
    padY: t.space.s12,
    gap: t.space.s8,
    round: 44,
    timerDot: 10,
    /** Narrower than this, the sample label moves off the top row. */
    sampleFrom: 344,
    chipPadX: t.space.s12,
    chipPadY: t.space.s4,
    chipHeight: 32,
    edge: t.stroke.control,
    pressed: flow.opacity.pressed,
  },
  sheet: {
    radius: t.radius.sheet, padX: t.space.s20, padTop: t.space.s12, padBottom: t.space.s20, gap: t.space.s16, tight: t.space.s8,
    handle: { width: flow.confirm.handleWidth, height: flow.confirm.handleHeight },
    rowHeight: 60, rowRadius: t.radius.button, rowPadX: t.space.s16, rowGap: t.space.s12, icon: 40,
    bubble: t.radius.message, bubbleTail: t.radius.chartCap, bubblePad: t.space.s14, bubbleMax: '88%' as const,
    field: 52, fieldRadius: t.radius.message, send: 52, maxHeight: '94%' as const, thread: 236,
  },
  gap: { hair: t.space.s4, tight: t.space.s8, block: t.space.s12, wide: t.space.s16, section: t.space.s24 },
  opacity: { cone: 0.62, mount: 0.34, plate: 0.5, far: 0.9, quiet: 0.7 },
} as const;

/** Text/background pairs the camera room adds; the ink pairs are the light layer's own. */
export const scanWallTint = '#fdf6e6';
