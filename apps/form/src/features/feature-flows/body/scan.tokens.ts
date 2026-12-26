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
    sunLow: body.color.peach,
    sunSoft: body.color.sunGlow,
    sunRay: body.color.sunDeep,
    /** The room's paper flats, back to front, and the floor they stand on. */
    flatMist: t.color.atmosphere,
    flatWater: body.color.water,
    flatPeach: body.color.sunwash,
    floor: body.color.sand,
    mat: t.color.art.mat,
    matEdge: body.color.water,
    /** Kit: the stand, the box and the bell. Greens and peaches of the same family as the page. */
    rack: body.color.hill,
    rackDeep: t.color.controlBorder,
    wood: body.color.peach,
    woodDeep: body.color.clay,
    iron: t.color.ink,
    ironLight: t.color.chart,
    book: t.color.art.trousers,
    bookLight: body.color.water,
    phone: t.color.ink,
    lens: body.color.water,
    cone: body.color.sunGlow,
    coneEdge: body.color.sunDeep,
    thread: body.color.thread,
    threadQuiet: body.color.threadQuiet,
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
    /** Morning on the wall: plain cream where the words sit, warmer towards the floor. */
    wall: [[0, light.color.paper, 1], [0.24, light.color.paper, 1], [0.62, body.color.sunGlow, 0.9], [0.86, body.color.sunwash, 1], [1, body.color.sunwash, 1]] as GradientStops,
    /** The guide's scene opens out of the page at the top and runs into its own floor below. */
    sceneWall: [[0, light.color.paper, 0], [0.5, body.color.sunGlow, 0.7], [1, body.color.sunwash, 1]] as GradientStops,
    /** Under the guide's buttons: the floor comes up over whatever scrolls behind them. */
    floorFade: [[0, body.color.sand, 0], [1, body.color.sand, 1]] as GradientStops,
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
    wordsRoom: { tall: 262, short: 207 },
    /** Extra room for the words at large text; the figure gives way to them. */
    wordsLarge: { tall: 74, short: 0 },
    headU: 184,
    /** Where the ankles stand across the screen. */
    standAt: 0.565,
    /** Height of the floor's far edge above the feet. */
    floorBackU: 13,
    matU: { rx: 92, ry: 8 },
    sun: {
      /** Centre across the screen, and the radius before the first rep and after the last. */
      at: 0.265, from: { tall: 88, short: 54 }, to: { tall: 112, short: 66 },
      /** Highest centre: this far under the words' first line. */
      topY: { tall: 254, short: 180 },
      /** The first rep lifts it this much of the way, so the count is up in the open from the start. */
      firstLift: 0.72,
      /** The finish: a big sunrise behind the lifter. Its centre is this high off the floor. */
      done: { tall: 164, short: 96 }, doneU: 82,
    },
    controls: { bottom: t.space.s16, gap: t.space.s12, height: 60, quietHeight: 48 },
    strip: { height: { tall: 78, short: 56 }, gap: t.space.s12 },
  },
  words: {
    /** Read from three steps away: every line in the camera view is at least this big. */
    head: { size: 31, line: 37 },
    headShort: { size: 25, line: 30 },
    finish: { size: 38, line: 43 },
    finishShort: { size: 29, line: 34 },
    check: { size: 25, line: 31 },
    checkShort: { size: 19, line: 25 },
    /** The checks' own title: sized so that its good news stays on one line. */
    frame: { size: 28, line: 34 },
    frameShort: { size: 22, line: 27 },
    sub: { size: 21, line: 27 },
    subShort: { size: 17, line: 23 },
    /** The most these large words grow with the text size: they start far above body size. */
    cap: 1.24,
    /** Labels inside fixed controls follow the display cap, as the shared dock does. */
    controlCap: flow.dock.textMaxScale,
    /** Second choices sit two to a row, so they grow a little less than the main action. */
    bareCap: 1.25,
    /** On the narrowest screens a pair of controls shares 288 points, whatever the lettering. */
    pairCap: 1.1,
    note: { size: 15, line: 21 },
    setLine: { size: 17, line: 24 },
    control: { size: 19, line: 25 },
    checkRow: 40,
    checkRowShort: 29,
    tick: 30,
    tickShort: 22,
    tickGap: t.space.s12,
    tickGlyph: 0.72,
    tickRing: 2,
    count: { tall: 164, short: 98 },
    countdown: { tall: 196, short: 118 },
    ring: 7,
  },
  strip: { line: 3.4, quiet: 2, dash: '1 6', padX: 5, dot: 4.5, label: 18, labelLine: 22, numberLift: t.space.s12, inset: t.space.s8 },
  /** The finish: the bowls strung on one thread across the room and held up. Sizes are points. */
  garland: { line: 4, cased: 9, deep: { tall: 70, short: 42 }, sag: 24, hop: 9, sway: 7, number: 18, off: 16, restDrop: t.space.s16, fewest: 4 },
  guide: {
    /** Rig units across the scene, from the lifter's far side to the phone's. */
    acrossU: 372,
    minScale: 0.86, maxScale: 1.24,
    aboveU: 48,
    /** Extra sky on a screen with room for it. */
    roomyU: 34,
    belowU: 74,
    lineWidth: 1.8,
    node: 34,
    nodeRing: 2,
    path: 58,
    pathPad: t.space.s4,
    tipMin: 77,
    /** How far a finger travels, as a share of the width, to move the story on by one tip. */
    dragAcross: 0.62,
    shortScale: 0.84,
    compactScale: 0.7,
    smallestScale: 0.54,
    fade: t.space.s20,
  },
  line: { cut: 1.6, thread: 3, guide: 1.6, outline: 3.4, underline: 9, ray: 5 },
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
    /** The pen's run through every rep of the set. */
    threadMs: 1250,
    swayMs: 1500,
    replyMs: 900,
    settle: body.motion.land,
    sun: { stiffness: 120, damping: 14, mass: 1 },
    sheet: { stiffness: 420, damping: 38, mass: 1 },
    sheetFrom: 56,
    bumpFrom: 0.55,
    bumpSoft: 0.84,
    stepAwayMs: 620,
    /** The finished sun's rays wait behind it until it is on its way, then push out all at once. */
    raysWaitMs: 260,
    raysFrom: 0.76,
    rays: { stiffness: 150, damping: 11, mass: 0.9 },
  },
  control: {
    radius: t.radius.capsule,
    padX: t.space.s20,
    padY: t.space.s12,
    gap: t.space.s8,
    round: 44,
    timerDot: 10,
    timer: { size: 17, line: 24, cap: 1.25 },
    timerTight: { size: 15, line: 21, cap: 1.1 },
    chipPadXTight: t.space.s8,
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
  opacity: { cone: 0.62, mount: 0.34, sunUnder: 0.55, far: 0.9, quiet: 0.7 },
} as const;
