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
    /** The white cut edge. It belongs to the person: scenery is drawn without it. */
    cut: t.color.surface,
    sun: body.color.sun,
    sunLow: body.color.peach,
    /** The pale tint printed under a finished rep's line, and the light the finish spreads over the wall. */
    wash: body.color.sunGlow,
    light: body.color.sun,
    lightLow: body.color.sunwash,
    panel: t.color.atmosphere,
    floor: body.color.sand,
    mat: t.color.art.mat,
    /** The stand: quiet grey-green, so that it never matches the shirt. */
    rack: t.color.controlBorder,
    rackDeep: t.color.secondary,
    quiet: t.color.controlBorder,
    iron: t.color.ink,
    ironLight: t.color.chart,
    seat: body.color.peach,
    book: t.color.art.trousers,
    bookLight: body.color.water,
    phone: t.color.ink,
    phoneEdge: t.color.chart,
    ghost: body.color.water,
    cone: body.color.sunGlow,
    coneEdge: body.color.sunDeep,
    thread: body.color.thread,
    paper: light.color.surfaceRaised,
    glass: light.color.glassStrong,
    sheet: light.color.surfaceRaised,
    selection: t.color.selection,
    selectionPressed: t.color.line,
    control: t.color.controlBorder,
    mine: t.color.action,
    theirs: t.color.selection,
    scrim: t.color.scrim,
    clear: t.color.transparent,
    danger: t.color.error,
  },
  gradient: {
    /** Morning on the wall: plain cream where the words sit, a little warmer towards the floor. */
    wall: [[0, light.color.paper, 1], [0.3, light.color.paper, 1], [0.7, body.color.sunGlow, 0.62], [1, body.color.sunwash, 0.9]] as GradientStops,
    /** The guide's scene opens out of the page at the top and runs into its own floor below. */
    sceneWall: [[0, light.color.paper, 0], [0.55, body.color.sunGlow, 0.5], [1, body.color.sunwash, 0.9]] as GradientStops,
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
    /** Feet to the bottom of the screen: the row of rep lines and the controls live there. */
    floorUp: { tall: 200, short: 152 },
    /** Clear space kept between the words, the count, the figure and the edges. */
    clearance: t.space.s12,
    edge: t.space.s4,
    /** Rig units: the outline's top above the feet, and how far the figure and its outline reach to each side. */
    outlineUpU: 201,
    leftU: 52,
    rightU: 173,
    /** A standing head's height above the feet. */
    headU: 186,
    /** Height of the floor's far edge above the feet. */
    floorBackU: 13,
    matU: { rx: 84, ry: 7, atU: 92 },
    panel: { upU: 40, to: 0.58, shoulderU: 24 },
    /** The low sun: light, and nothing else. It rises once, at the finish. */
    sun: { at: 0.2, r: { tall: 58, short: 36 }, lowU: 24, riseU: 74 },
    controls: { bottom: t.space.s16, gap: t.space.s12, height: 60, quietHeight: 48 },
    strip: { height: { tall: 78, short: 54 }, gap: t.space.s12 },
  },
  /**
   * The one large message. It is set as big as its box allows, from the measured width of its own words, so it is
   * read from across a room in any lettering and can never reach what stands below it.
   */
  caption: { box: { tall: 150, short: 84 }, boxLarge: { tall: 206, short: 132 }, max: 84, probe: 100, probeWidth: 4000, line: 1.06, guess: 0.56, finish: { tall: 112, short: 34 } },
  /** The three things the camera looks for. */
  marks: { size: { tall: 28, short: 24 }, gap: t.space.s8, between: t.space.s14, ring: 2, stroke: 2.6, label: { tall: { size: 17, line: 23 }, short: { size: 15, line: 20 } } },
  /** The count: ink on paper inside a thin ring, always in the same place. */
  counter: { size: { tall: 156, short: 104 }, numeral: 0.62, numeralLine: 0.74, track: 2, ring: 5, note: { size: 15, line: 20 }, noteWide: 124 },
  words: {
    title: { tall: { size: 31, line: 37 }, short: { size: 25, line: 30 } },
    sub: { tall: { size: 21, line: 27 }, short: { size: 17, line: 23 } },
    lead: { tall: { size: 19, line: 26 }, short: { size: 16, line: 22 } },
    /** The most these large words grow with the text size: they start far above body size. */
    cap: 1.24,
    /** Labels inside fixed controls follow the display cap, as the shared dock does. */
    controlCap: flow.dock.textMaxScale,
    /** Second choices sit two to a row, so they grow a little less than the main action. */
    bareCap: 1.25,
    /** On the narrowest screens a pair of controls shares 288 points, whatever the lettering. */
    pairCap: 1.06,
    noteCap: 1.06,
    setLine: { size: 17, line: 24 },
    tip: { tall: { size: 19, line: 25 }, short: { size: 17, line: 23 } },
    control: { size: 19, line: 25 },
    tick: 30,
  },
  strip: { line: 3, quiet: 2, dash: '1 6', padX: 5, dot: 4.5, label: 18, labelLine: 22, numberLift: t.space.s12, inset: t.space.s8 },
  /** The finish: the set as one printed line across the page. Sizes are points. */
  print: { line: 4, deep: { tall: 88, short: 60 }, off: 12, number: { tall: 21, short: 17 }, numberLine: { tall: 27, short: 22 }, numberAt: 0.3, padShare: 0.1, widest: 3 },
  guide: {
    /** Rig units across the scene, how many of them lie left of the rig's zero, and the ones above and below the feet. */
    acrossU: 262,
    leftU: 52,
    aboveU: 198,
    belowU: 84,
    /** The scene takes what the words leave, between these heights in points. `rest` is what the words need. */
    scene: { tall: { most: 356, least: 250, rest: 512 }, short: { most: 190, least: 150, rest: 404 }, large: { tall: 230, short: 150 } },
    lineWidth: 1.8,
    node: 34,
    nodeRing: 2,
    pathPad: t.space.s4,
    tipMin: 52,
    /** How far a finger travels, as a share of the width, to move the story on by one tip. */
    dragAcross: 0.62,
    fade: t.space.s20,
    number: 16,
  },
  line: { cut: 1.6, thread: 3, guide: 1.6, outline: 3.2, underline: 8 },
  motion: {
    /** Walking: one step, leg to leg. */
    stepMs: 440,
    /** The three guide tips: how long each change in the scene takes. */
    tipMs: [1900, 1800, 2300],
    /** Stepping into view. Each message stays long enough to be read from across the room. */
    walkMs: 2000,
    closerMs: 2200,
    checkMs: 1000,
    checkQuickMs: 700,
    holdMs: 2000,
    countMs: 1000,
    drawMs: 900,
    /** Filming: taking the bar, one step back, a breath; and the same the other way round afterwards. */
    readyMs: 700,
    takeMs: 1700,
    carryMs: 850,
    settleMs: 650,
    betweenRepsMs: 900,
    standUpMs: 620,
    rackMs: 950,
    /** How long the count's own words stay before the cue comes back. */
    wordMs: 1800,
    endMs: 1900,
    /** The finish. */
    clearMs: 700,
    breathMs: 1100,
    printMs: 2300,
    lightMs: 1700,
    sunMs: 2100,
    fadeMs: 420,
    fillMs: 520,
    tintMs: 420,
    tickMs: 320,
    replyMs: 900,
    sheet: { stiffness: 420, damping: 42, mass: 1 },
    sheetFrom: 56,
  },
  control: {
    radius: t.radius.capsule,
    padX: t.space.s20,
    padY: t.space.s12,
    gap: t.space.s8,
    round: 44,
    /** The sound key beside the filming controls: an icon over one short word. */
    key: { tall: 64, short: 56 },
    keyText: { size: 13, line: 16 },
    timerDot: 10,
    timer: { size: 17, line: 24, cap: 1.25 },
    timerTight: { size: 15, line: 21, cap: 1.1 },
    chipPadXTight: t.space.s8,
    chipPadX: t.space.s12,
    chipHeight: 32,
    edge: t.stroke.control,
    pressed: flow.opacity.pressed,
    row: 52,
    track: { width: 48, height: 28, pad: 3, thumb: 22 },
  },
  sheet: {
    radius: t.radius.sheet, padX: t.space.s20, padTop: t.space.s12, padBottom: t.space.s20, gap: t.space.s16, tight: t.space.s8,
    handle: { width: flow.confirm.handleWidth, height: flow.confirm.handleHeight },
    rowHeight: 60, rowRadius: t.radius.button, rowPadX: t.space.s16, rowGap: t.space.s12, icon: 40,
    bubble: t.radius.message, bubbleTail: t.radius.chartCap, bubblePad: t.space.s14, bubbleMax: '88%' as const, openerMax: '100%' as const,
    field: 52, send: 52, maxHeight: '100%' as const,
    /** The field draws its own focus ring, so the browser's rectangle is left out. */
    plainInput: { outlineWidth: 0 },
  },
  gap: { hair: t.space.s4, tight: t.space.s8, block: t.space.s12, wide: t.space.s16, section: t.space.s24 },
  opacity: { cone: 0.55, ghost: 0.6, sunUnder: 0.5, light: 0.5 },
} as const;
