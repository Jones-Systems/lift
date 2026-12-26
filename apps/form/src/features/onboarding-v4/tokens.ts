// Onboarding V4 layout. Colours and type come from the Open Mat skin (shared/controls) and the shared `light`
// layer; these are the flow's own geometry values.
import { light, t } from '../shared/tokens';

export const onboardingLayout = {
  gutter: t.space.s20,
  maxWidth: 560,
  /** Thin progress line under the header row. */
  progress: { height: 4 },
  header: { minHeight: 56 },
  choice: { minHeight: 64, indicator: 24 },
  chip: { minHeight: 48 },
  /** A movement's thumbnail, the drawing inside it, the practice figure's share of the picture (so raised arms stay clear of the words), and how far through each clip it is held: the moment that names it. */
  figure: { thumb: 62, drawing: 50, reach: 0.86, squat: 0.65, hinge: 0.61, push: 0.5 },
  /**
   * The landscape. `sky` is how far it is drawn above the ground line; `horizon` is where the far mountains stand in the
   * water; `bury` is how much of the front hill hides behind the sheet's rounded corners.
   */
  scene: { sky: 470, horizon: 34, water: 30, bury: 34, spare: 260, sun: 156, glow: 600, birds: { width: 96, height: 34, up: 168, upCompact: 128, glide: 46 }, cloudUp: 150, cloudDrop: 2, peakSink: 20, compactSink: 34 },
  /** How far each layer slides per step, far to near: walking makes the near hills pass faster. */
  walk: { clouds: 3, peaks: 6, mid: 13, near: 25, front: 40 },
  /** Open picture between the words and the sheet: question steps, the same on a short window or at large text, and figure steps. */
  view: { question: 128, compact: 84, figure: 214, figureCompact: 168, welcome: 250, shortBelow: 740 },
  /** Answers sit on a sheet over the picture's lower edge. */
  sheet: { radius: 28, overlap: 22 },
  /** A paper drawing beside a choice, on an equipment tile, and the tile itself. */
  art: { choice: 52, tile: 54 },
  tile: { minHeight: 112, columns: 3 },
  /** "Go easy on": how far into the squat the figure stands, and the glow on a chosen spot. */
  bodyMap: { pose: 0.31, glow: 40, core: 15, edge: 2 },
  /** Week skyline: strength days stand tallest, easy walks lower, rest days lie low (points above the ground). */
  ribbon: { bar: 104, strength: 104, walk: 64, rest: 36, sink: 12, gap: 6, swatch: 14 },
  /** The same week, small, on the saved plan. */
  planWeek: { width: 74, height: 34, strength: 34, walk: 20, rest: 9, gap: 3 },
  /** The filled question mark beside a heading. */
  help: { size: 26, target: 44 },
  repButton: { size: 92 },
  /** Below `stickyMinHeight` window height at large text, the footer scrolls with the beat instead of pinning. */
  footer: { paddingTop: 12, gap: 8, stickyMinHeight: 700 },
  /** One practice rep of the paper figure, slow enough to follow (ms). */
  motion: { practiceRep: 1800 },
  /** Welcome: the figure starts at the bottom of its squat (this far through the clip) and stands up with the sun (ms). */
  wake: { from: 0.63, standMs: 1500, delayMs: 120 },
  /**
   * Where the sun stands: `x` across the window, `up` from the horizon, `scale` of its full size. On question steps it
   * climbs from `low` to `high` as the flow goes on; in practice each rep lifts it from `low` to `high`.
   */
  sunAt: {
    welcome: { x: 0.5, up: 74, scale: 1 },
    question: { x: 0.83, low: 10, high: 36, scale: 0.34 },
    body: { x: 0.76, up: 78, scale: 0.5 },
    stage: { x: 0.78, up: 92, scale: 0.5 },
    practice: { x: 0.5, low: -46, high: 58, scale: 0.7 },
    account: { x: 0.8, up: 30, scale: 0.36 },
  },
  /** Rays that open like a fan once the sun is fully up. */
  rays: { count: 11, arc: 200, width: 8, length: 28, gap: 20 },
  /** Week ribbon: the gap between days as it fills on arrival, and how long the rest of the week waits to answer a tap (ms). */
  week: { cellStepMs: 45, answerMs: 110 },
} as const;

export const onboardingColor = {
  /** Panel behind a small figure. The figure's mat is the atmosphere colour, so it only reads on a warm panel. */
  stage: light.color.glowSun,
  /** A warm light laid over a spot on the figure (the shirt's yellow, see-through). */
  glow: '#f6c96ba8',
  sunDisc: t.color.art.shirt,
  /** Paper cut-outs share the figure's own papers. */
  cut: {
    yellow: t.color.art.shirt, coral: t.color.art.skin, navy: t.color.art.trousers, ink: t.color.art.shoe, aqua: t.color.art.mat,
    green: t.color.chart, pale: t.color.selection, edge: t.color.surface,
  },
  /**
   * The landscape's papers. `sky` meets the header, so it is the same at dawn and in the morning; everything below it
   * moves from peach to clear light as the walk goes on. Words on the sky use ink and `skyText`, both AA on every stop.
   */
  land: {
    sky: '#e3f1ef', skyText: light.color.inkSoft,
    dawn: ['#e3f1ef', '#f7efe0', '#fcdcb8', '#f9bf95'],
    morning: ['#e3f1ef', '#dcf0f4', '#e6f4ef', '#fff0c9'],
    sunCore: '#ffdf94', sunEdge: '#f8a968', sunGlow: '#ffcf86', cloud: '#ffffff', bird: t.color.ink,
    peakLit: '#c5ddd7', peakShade: '#a6c9c5', haze: '#fdebd3', water: '#bfe2e2', waterLow: '#a3d3d1', glint: '#fff6dc',
    mid: '#8bbda9', midTree: '#6ca792', near: '#5ba186', nearTree: '#3b8069', leaf: '#74b48f', trunk: '#7a5b45', path: '#f6e6c4',
    front: '#2f7c67', frontLow: '#256a58', grass: '#4c9a80', edge: '#ffffff', shadow: t.color.ink,
    wall: '#fffaf0', roof: t.color.art.skin, door: t.color.art.trousers, flag: t.color.art.shirt,
  },
} as const;
