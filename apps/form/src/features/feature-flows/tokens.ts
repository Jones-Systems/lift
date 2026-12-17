// Feature-flows token module. Layout, graphics and palette roles for the secondary signature flows: form
// review and body measurements, voice coaching v3, community v7, margin-note reports and membership v2.
// Colours resolve to Open Mat roles or the luminous `light` layer; nothing here introduces a new hue. The
// numbers are this feature's own layout values, kept here so views never write a visual literal
// (`npm run check:tokens` scans every view in this folder and skips token modules).
import { L, light, t } from '../shared/tokens';

export { L, light, t };

/** A vertical gradient for `GradientFill`: [offset 0–1, colour, opacity] stops, top to bottom. */
export type GradientStops = readonly (readonly [number, string, number])[];

export const flow = {
  /**
   * Text-size steps a gallery can emulate on web, where the system text scale is always 1. Native builds
   * ignore these and follow Dynamic Type. AX2 keeps the standard layout with the largest text it allows,
   * so it is the size most likely to clip.
   */
  textScale: { standard: 1, ax2: 1.94, large: 2.35 },
  /** Side-by-side pairs stack from this text scale, or in a column narrower than `compactWidth`. It is also
   * where `large` layouts begin: a compact dock, collapsed technical details, stacked action rows. */
  stackAtScale: 1.5,
  compactWidth: 360,
  /** Widest the phone column grows on web (Open Mat reference viewport). */
  columnMaxWidth: L.viewport.largeWidth,
  /** Height the column assumes before its first layout pass (web captures measure the real one). */
  columnHeight: L.viewport.height,

  frame: {
    gutter: t.space.s20,
    gutterCompact: t.space.s16,
    top: t.space.s12,
    bottom: t.space.s40,
    sectionGap: t.space.s24,
    blockGap: t.space.s12,
    tightGap: t.space.s8,
    hairGap: t.space.s4,
    target: L.frame.minimumTarget,
  },

  /** Gallery chrome above a flow: one 44 pt row plus an optional choices drawer. */
  bar: {
    minHeight: L.frame.navHeight,
    paddingX: t.space.s12,
    paddingY: t.space.s4,
    gap: t.space.s8,
    drawerGap: t.space.s12,
    drawerPadding: t.space.s16,
    drawerMaxHeight: 420,
  },

  button: {
    minHeight: L.button.minHeight,
    compactMinHeight: L.frame.minimumTarget,
    paddingX: L.button.paddingX,
    compactPaddingX: t.space.s16,
    paddingY: t.space.s12,
    compactPaddingY: t.space.s8,
    gap: L.button.iconGap,
    radius: t.radius.button,
    borderWidth: t.stroke.control,
    focusWidth: t.stroke.focus,
    focusOffset: t.stroke.focusOffset,
    reasonGap: t.space.s8,
    /** The reason under a disabled action: an info glyph, then the words, both aligned to the button's edge. */
    reasonIconGap: t.space.s8,
    reasonIconTop: t.space.s2,
  },

  chip: {
    minHeight: L.frame.minimumTarget,
    paddingX: t.space.s16,
    paddingY: t.space.s8,
    gap: t.space.s8,
    radius: t.radius.chip,
    rowGap: t.space.s8,
  },

  segmented: {
    padding: t.space.s4,
    gap: t.space.s4,
    minHeight: L.frame.minimumTarget,
    radius: t.radius.message,
    innerRadius: t.radius.field,
    paddingX: t.space.s12,
    paddingY: t.space.s8,
  },

  card: {
    padding: t.space.s20,
    paddingCompact: t.space.s16,
    gap: t.space.s12,
    radius: light.radius.card,
    innerRadius: t.radius.notice,
  },

  note: {
    padding: t.space.s16,
    gap: t.space.s12,
    textGap: t.space.s4,
    actionGap: t.space.s12,
    radius: t.radius.notice,
    iconTop: t.space.s2,
  },

  row: {
    minHeight: L.choice.minHeight,
    paddingY: t.space.s12,
    gap: t.space.s12,
    textGap: t.space.s2,
    divider: t.stroke.divider,
  },

  /**
   * Glyphs beside text grow with it up to the display cap (Open Mat's limit for display roles), so an icon never
   * shrinks to a speck next to large text, and never outgrows the control that holds it.
   */
  glyph: { maxScale: t.accessibility.displayMaxMultiplier },

  tag: {
    paddingX: t.space.s8,
    paddingY: t.space.s2,
    radius: t.radius.small,
    gap: t.space.s4,
    borderWidth: t.stroke.control,
  },

  field: {
    minHeight: L.textAnswer.minHeight,
    multilineMinHeight: 132,
    paddingX: t.space.s16,
    paddingY: t.space.s12,
    radius: t.radius.field,
    borderWidth: t.stroke.control,
    focusWidth: t.stroke.focus,
    labelGap: t.space.s8,
  },

  /** Fixed bottom dock: a top-lit glass band that never scrolls with the page. */
  dock: {
    paddingX: t.space.s20,
    paddingXCompact: t.space.s12,
    paddingTop: t.space.s12,
    paddingBottom: t.space.s16,
    gap: t.space.s12,
    rowGap: t.space.s8,
    /** Space between a stacked primary action and the text action under it. */
    stackGap: t.space.s4,
    borderWidth: t.stroke.divider,
    /**
     * Text in the fixed dock follows the display cap (Open Mat's limit for display roles), as bars and toolbars
     * do on iOS. Page content keeps the full text size; the band that never scrolls stays a band, so at AX2 it
     * keeps well under a third of a 568 pt screen and the content above it stays readable.
     */
    textMaxScale: t.accessibility.displayMaxMultiplier,
  },

  /** Voice capture control. The halo and gradient exist only while capture is live. */
  disc: {
    size: 76,
    icon: 30,
    halo: 104,
    /** Room under the disc so the breathing halo never reaches the caption: its overhang less the label gap. */
    haloClear: 6,
    haloMinScale: 0.82,
    haloMaxScale: 1,
    haloMinOpacity: 0.16,
    haloMaxOpacity: 0.5,
    pulseMs: 1400,
    borderWidth: t.stroke.control,
    sideTarget: 56,
    sideIcon: L.icon.standard,
    labelGap: t.space.s8,
    slotGap: t.space.s4,
    meterHeight: L.voice.meterHeight,
    meterBar: L.voice.meterBar,
    meterGap: L.voice.meterGap,
    meterBars: 17,
    meterStepMs: 220,
    meterFloor: 0.18,
    meterRadius: t.radius.chartCap,
    /** Typed composer: round speak and send controls either side of the field. */
    send: 48,
    composerGap: t.space.s8,
    /**
     * Rows the typed field shows at large text. The field keeps the dock's width beside one column of two
     * 44 pt controls (speak above send); past two rows it scrolls, so the answer above keeps the screen.
     */
    composerRowsLarge: 2,
    composerControlLarge: L.frame.minimumTarget,
    composerPaddingYLarge: t.space.s8,
    /** At large text the disc and its side controls step down one size, so the dock stays one compact band. */
    sizeLarge: 64,
    haloLarge: 88,
    sideTargetLarge: 48,
    composerRadius: t.radius.message,
    composerPaddingX: t.space.s16,
    composerPaddingY: t.space.s12,
    /** Delay before a sample answer arrives after an interaction. */
    answerMs: 1500,
  },

  answer: {
    stepGap: t.space.s12,
    stepIcon: L.icon.notice,
    quoteBar: 3,
    quotePadding: t.space.s12,
    skeletonHeight: t.space.s16,
    skeletonGap: t.space.s8,
    skeletonRadius: t.radius.chartCap,
    skeletonWidths: ['92%', '78%', '54%'],
    pointGap: t.space.s8,
    suggestionY: t.space.s12,
  },

  /** Side-view replay stage. Units are stage units (the rig's own units, see `figure/rig.ts`). */
  stage: {
    boxWidth: 320,
    boxHeight: 240,
    /** Horizontal shift of the rig inside the stage, so callouts have room on both sides. */
    rigShift: 50,
    radius: t.radius.field,
    matWidth: 96,
    matHeight: 9,
    matDrop: 3,
    cutEdge: 1.6,
    boneWidth: 1.6,
    jointRadius: 3.4,
    jointStroke: 1.6,
    arcRadius: 15,
    arcWidth: 2,
    guideWidth: 1.4,
    guideDash: '4 4',
    /** The mid-foot line runs from the floor to this height in the stage, the full height of any lift. */
    guideTop: 8,
    caret: 5,
    pathWidth: 2.8,
    ghostWidth: 1.4,
    ghostDash: '1 4',
    plateRadius: 19,
    plateWidth: 2.2,
    plateOpacity: t.opacity.chromeTrack,
    sleeveRadius: 3,
    depthDash: '2 4',
    depthWidth: 1.4,
    depthBack: 30,
    depthAhead: 18,
    pathSamples: 32,
    legendGap: t.space.s12,
    legendKey: t.space.s20,
    legendKeyHeight: t.space.s12,
    legendItemGap: t.space.s8,
    /**
     * Callouts drawn on the stage. Sizes ending in `Pt` are screen points: the stage converts them to its own
     * units from its measured width, so a reading is the same crisp size on a 288 pt stage and a 350 pt one.
     */
    calloutPt: 12,
    hudPt: 11,
    pillStrokePt: 1,
    hudInsetPt: 8,
    /** Clear space between a joint's arc and the reading beside it, in points. */
    pillGapPt: 4,
    /** Pill geometry in ems of its own text. Characters are measured in three widths (digits and letters, narrow
     * marks, wide marks) because the stage cannot ask the font; each is a little generous, so padding never runs short. */
    pillPadEm: 0.62,
    pillHeightEm: 1.8,
    charEm: 0.6,
    narrowEm: 0.32,
    wideEm: 0.88,
    baselineEm: 0.36,
    /** The phase badge's dot: its radius, and the space between it and the words. */
    hudDotEm: 0.26,
    hudDotGapEm: 0.42,
    /** The live drift dimension: drawn above the plate, between the mid-foot line and the bar. */
    dimLift: 9,
    dimTick: 4,
    dimWidth: 1.4,
    /** Below this many centimetres the bar counts as on the line and no dimension is drawn. */
    dimMinCm: 1,
  },

  /** Replay transport: a play control and a timeline whose segments are the rep's tempo. */
  transport: {
    gap: t.space.s12,
    trackHeight: t.space.s12,
    trackGap: t.space.s4,
    trackRadius: t.radius.chartCap,
    playhead: t.space.s20,
    playheadBorder: t.stroke.focus,
    button: 48,
    icon: L.icon.standard,
    labelGap: t.space.s4,
    segmentMinWidth: 72,
    /** The clock under the track: elapsed and total time, and the half-speed switch at its end. */
    clockGap: t.space.s8,
    speedPaddingX: t.space.s12,
    speedPaddingY: t.space.s4,
    speedGap: t.space.s4,
    /** Playback rate while half speed is on; time on the clock still reads in real seconds. */
    slowRate: 0.5,
  },

  readout: {
    gap: t.space.s12,
    padding: t.space.s12,
    radius: t.radius.notice,
    minWidth: 96,
    textGap: t.space.s2,
    /** Live readings strip: one tinted band split by hairlines, two by two, or one row per reading when stacked. */
    cellPaddingX: t.space.s12,
    cellPaddingY: t.space.s8,
    /** Rep summary rows: a round glyph badge, the reading and its value. */
    badge: t.space.s32,
    rowY: t.space.s12,
    rowGap: t.space.s12,
  },

  rep: {
    chip: L.frame.minimumTarget,
    gap: t.space.s8,
    mark: L.icon.status,
    cardGap: t.space.s8,
    cardPadding: t.space.s16,
    cardRadius: t.radius.field,
    cueRadius: t.radius.notice,
    cuePadding: t.space.s12,
    selectedWidth: t.stroke.selection,
    badge: t.space.s32,
    emptyFigure: 148,
  },

  /** Tape scrubber. One step is 0.1 of the unit; a whole unit is ten steps. */
  tape: {
    height: 84,
    stepWidth: 9,
    minor: 12,
    half: 20,
    major: 30,
    tickWidth: 1.2,
    majorWidth: 1.8,
    labelSize: 12,
    labelGap: 14,
    needleWidth: 2.4,
    needleCap: 5,
    /** The needle stays in the tick band, so the number under it is never struck through. */
    needleLength: 38,
    needleDot: 3,
    /** The last saved value: a diamond and the word "last", both below the numbers, never on them. */
    priorY: 58,
    priorLabelY: 78,
    radius: t.radius.field,
    borderWidth: t.stroke.control,
    stepTarget: 48,
    gap: t.space.s8,
    priorSize: 5,
    priorWidth: 1.6,
    fadeWidth: 36,
    valueGap: t.space.s8,
    /** Keyboard and stepper increments, in steps of 0.1. */
    fineStep: 1,
    coarseStep: 10,
  },

  chart: {
    height: 168,
    padTop: 18,
    padBottom: 26,
    padX: 14,
    lineWidth: 2.2,
    point: 4,
    pointSelected: 6.5,
    pointStroke: 2,
    gridWidth: 1,
    gridDash: '2 5',
    labelSize: 11,
    /** Room for the value labels left of the plot ("83.2" at the label size), so no point touches its label. */
    labelWidth: 30,
    labelPad: 10,
    /** A dashed guide drops from the selected point to the baseline. */
    guideDash: '2 3',
    target: L.frame.minimumTarget,
    boxWidth: 320,
  },

  confirm: {
    padding: t.space.s20,
    gap: t.space.s16,
    radius: t.radius.sheet,
    handleWidth: L.sheet.handleWidth,
    handleHeight: L.sheet.handleHeight,
    icon: 44,
    iconGlyph: L.icon.standard,
    summaryPadding: t.space.s12,
    summaryRadius: t.radius.notice,
    /** The sheet never covers the whole screen, so the page it belongs to stays in view. */
    maxHeight: '92%',
  },

  /** Audience mirror: the card a group member would see, at the size they would see it. */
  mirror: {
    avatar: 40,
    gap: t.space.s12,
    padding: t.space.s16,
    radius: t.radius.field,
    borderWidth: t.stroke.control,
    dashWidth: t.stroke.focus,
    pill: t.space.s24,
    emptyIcon: 32,
    frameWidth: t.stroke.selection,
    rowGap: t.space.s8,
    rowIconTop: t.space.s2,
    /** How long a sample save takes after an interaction. */
    saveMs: 900,
  },

  board: {
    rowGap: t.space.s12,
    avatar: 36,
    countDot: t.space.s8,
    dotGap: t.space.s4,
    rowY: t.space.s12,
    textGap: t.space.s4,
    metaGap: t.space.s8,
  },

  /** Margin Note: one warm paper sheet with a drawn margin rule; nothing is raised or boxed. */
  margin: {
    ruleInset: 40,
    ruleInsetCompact: 30,
    ruleWidth: 1.3,
    /** Hand-drawn wobble: the rule drifts this far either side of true, in points. */
    ruleDrift: 0.9,
    ruleSegment: 46,
    contentGap: t.space.s16,
    contentGapCompact: t.space.s12,
    rightGutter: t.space.s20,
    top: t.space.s16,
    sectionGap: 28,
    blockGap: t.space.s12,
    mark: 26,
    markBorder: 1.6,
    markOffset: 13,
    hairline: t.stroke.divider,
    detailRowY: 10,
    detailGap: t.space.s12,
    noteMinHeight: 148,
    noteLine: 32,
    sketchWidth: 150,
    sketchHeight: 232,
    sketchRadius: 18,
    sketchStroke: 1.4,
    sketchBlockRadius: 6,
    sketchPin: 22,
    sketchPad: 12,
    sketchGap: 10,
    stampSize: 56,
    stampGlyph: 28,
    stampWidth: 1.8,
    /** Width of the strip the wobbling rule is drawn in. */
    ruleBox: 6,
    markGlyph: 12,
    fieldY: t.space.s8,
    fieldLine: t.stroke.control,
    fieldFocus: t.stroke.focus,
    titleMinHeight: L.frame.minimumTarget,
    sketchBar: 10,
    sketchRow: 16,
    sketchCard: 64,
    sketchButton: 22,
    pinRing: 2,
    pinDot: 3,
    stepGap: t.space.s16,
    /** How long a sample send takes after an interaction. */
    sendMs: 1300,
  },

  member: {
    cardRadius: light.radius.card,
    cardPadding: t.space.s20,
    cardMinHeight: 176,
    cardGap: t.space.s16,
    markSize: 40,
    planGap: t.space.s12,
    planPadding: t.space.s16,
    planRadius: t.radius.field,
    planBorder: t.stroke.control,
    planSelected: t.stroke.selection,
    indicator: L.choice.indicator,
    indicatorBorder: t.stroke.focus,
    includeGap: t.space.s8,
    previewDash: '5 5',
    previewWidth: 1.4,
    markGlyph: L.icon.standard,
    rowGap: t.space.s12,
    textGap: t.space.s2,
    includeIconTop: t.space.s2,
    indicatorDot: 10,
    /** How long a sample status check takes after an interaction. */
    checkMs: 1100,
  },

  /** Type accents beyond the Open Mat roles. */
  font: {
    /** A true italic face for the reporter's own words (no synthesised slant). */
    note: 'SchibstedGrotesk_500Medium_Italic',
    numeral: t.font.textSemibold,
    label: t.font.textSemibold,
  },

  /** Feature palette roles. Graphics-only colours are never used for text. */
  color: {
    page: light.color.paper,
    /** Community stays on the cool Open Mat canvas: no warm wash, no neutral grey. */
    matPage: t.color.canvas,
    matLight: t.color.atmosphere,
    /** Margin Note's single warm sheet. */
    sheet: light.color.paperDeep,
    /** The drawn margin rule and reviewer marks (paper-figure terracotta, graphics only). */
    rule: t.color.art.skin,
    ruleInk: t.color.ink,
    dock: light.color.glassStrong,
    dockEdge: light.color.glassBorder,
    hairline: t.color.line,
    control: t.color.controlBorder,
    danger: t.color.error,
    onDanger: t.color.onAction,
    dangerSurface: t.color.errorSurface,
    proposed: t.color.action,
    proposedSurface: t.color.selection,
    /** A saved value sits on the quiet cool Open Mat tint, so it also belongs on the community mat. */
    savedSurface: t.color.disabledSurface,
    /** Hairlines on the margin-note sheet: ink at low strength, so they read as pencil on paper. */
    sheetLine: light.color.hairline,
    stageGuide: t.color.controlBorder,
    stagePath: t.color.action,
    stageGhost: t.color.controlBorder,
    stageBone: t.color.ink,
    stageJoint: t.color.surface,
    stageDepth: t.color.secondary,
    stageFloor: t.color.art.mat,
    stageLabel: t.color.ink,
    stageLabelHalo: light.color.surface,
    /** Heads-up badges on the stage: the moment of the rep on ink, and the hip against the knee line on white. */
    hudFill: t.color.ink,
    hudText: t.color.onAction,
    /** The drift reading shares the bar path's green, with white text, so it reads as part of the path. */
    driftFill: t.color.action,
    driftText: t.color.onAction,
    plate: t.color.ink,
    plateFill: light.color.surface,
    tapeTick: t.color.controlBorder,
    tapeMajor: t.color.ink,
    tapeNeedle: t.color.action,
    tapePrior: t.color.secondary,
    tapeSurface: light.color.surfaceRaised,
    chartLine: t.color.chart,
    chartPoint: light.color.surface,
    chartSelected: t.color.chartSelected,
    chartGrid: t.color.line,
    discIdle: light.color.surface,
    discIdleBorder: t.color.controlBorder,
    discHalo: light.color.actionLight,
    skeleton: t.color.selection,
    scrim: t.color.scrim,
  },

  gradient: {
    action: light.gradient.action as GradientStops,
    actionPressed: light.gradient.actionPressed as GradientStops,
    stage: light.gradient.surfaceTint as GradientStops,
    memberCard: light.gradient.surfaceTint as GradientStops,
    /** Fades the tape out at both ends (left to right). */
    tapeFade: [[0, light.color.surfaceRaised, 1], [1, light.color.surfaceRaised, 0]] as GradientStops,
  },

  /** Community page light: one cool mat-light from the top, over the Open Mat canvas. */
  matLight: { cx: 0.5, cy: -0.1, rx: 1.1, ry: 0.55, stops: [[0, t.color.atmosphere, 0.9], [0.72, t.color.atmosphere, 0]] as GradientStops },

  shadow: {
    dock: light.elevation.sheet,
    card: light.elevation.e1,
    raised: light.elevation.e2,
    floating: light.elevation.e3,
    disc: light.glow.action,
    discPressed: light.glow.actionPressed,
    focus: light.glow.focus,
    idleDisc: light.elevation.e2,
  },

  opacity: {
    locked: 0.55,
    ghost: t.opacity.chromeTrack,
    pressed: 0.86,
    figureFar: 1,
  },
} as const;

/**
 * Text/background pairs these flows add to the checked `lightTextPairs`. Each must meet WCAG AA (4.5:1);
 * `tests/renderer/feature-flows.test.tsx` measures them.
 */
export const flowTextPairs: readonly { name: string; text: string; background: string }[] = [
  { name: 'onDanger on danger', text: flow.color.onDanger, background: flow.color.danger },
  { name: 'ink on sheet', text: t.color.ink, background: flow.color.sheet },
  { name: 'secondary on sheet', text: t.color.secondary, background: flow.color.sheet },
  { name: 'action on sheet', text: t.color.action, background: flow.color.sheet },
  { name: 'error on sheet', text: t.color.error, background: flow.color.sheet },
  { name: 'ink on matPage', text: t.color.ink, background: flow.color.matPage },
  { name: 'secondary on matPage', text: t.color.secondary, background: flow.color.matPage },
  { name: 'ink on savedSurface', text: t.color.ink, background: flow.color.savedSurface },
  { name: 'secondary on savedSurface', text: t.color.secondary, background: flow.color.savedSurface },
  { name: 'action on proposedSurface', text: flow.color.proposed, background: flow.color.proposedSurface },
  { name: 'ink on dock', text: t.color.ink, background: flow.color.dock },
  { name: 'secondary on dock', text: t.color.secondary, background: flow.color.dock },
  { name: 'hudText on hudFill', text: flow.color.hudText, background: flow.color.hudFill },
  { name: 'driftText on driftFill', text: flow.color.driftText, background: flow.color.driftFill },
  { name: 'stageLabel on stageLabelHalo', text: flow.color.stageLabel, background: flow.color.stageLabelHalo },
];
