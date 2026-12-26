// The one place the Progress chart designs take colour and size from. To restyle every chart, change this file or give
// `ChartThemeProvider` another theme; no chart holds a colour of its own.
// The area colours are ordered so neighbouring stones stay apart for colour-blind readers (checked with a palette
// validator against `paper`), and each one is always named beside its colour.
import { light, t } from '../shared/tokens';
import type { Area, SessionKind } from './model';

export type ChartTheme = {
  area: Record<Area, string>;
  kind: Record<SessionKind, string>;
  /** One series on its own. */
  mark: string;
  /** The Climb: two hills, a sun and the sky. */
  hill: string; hillTop: string; hillBefore: string; onHill: string; onHillSoft: string; hillControl: string; sun: string; sunGlow: string; sky: string;
  /** Ask: the highlighter behind a changeable word. */
  highlighter: string;
  mat: string; matEdge: string;
  paper: string; line: string; bubble: string;
};

export const openMatChart: ChartTheme = {
  // The family Open Mat, Harbor, Dawn and Grove share: leaf green, sun yellow, deep water, clay and lagoon.
  area: { legs: '#0a866b', chest: '#eba93a', back: '#1f6d9e', shoulders: '#e07b4a', arms: '#35b0a6', core: t.color.controlBorder },
  kind: { workout: '#0a866b', snack: '#f0b23e' },
  mark: '#cf6736',
  hill: '#14664f', hillTop: '#2f9477', hillBefore: '#add6c1', onHill: '#ffffff', onHillSoft: '#e0f2ea', hillControl: '#0f5240',
  sun: '#f9c25a', sunGlow: '#ffe7b3', sky: '#e4f4f3',
  highlighter: '#ffdf99',
  mat: '#cdebec', matEdge: '#a9d9db',
  paper: light.color.paper, line: t.color.line, bubble: '#ffffff',
};

/** Geometry in points. */
export const chartSize = {
  root: { maxWidth: t.layout.viewport.largeWidth },
  unit: { width: 36, height: 32, radius: 16 },
  dot: { small: 8, medium: 11, large: 14 },
  /** The workout page: a day's stack tipped on its side, and one round stone per set. */
  workout: { ribbon: 44, set: 38, gap: 5 },
  target: t.layout.frame.minimumTarget,
  stacks: { height: 214, mat: 40, tip: 14, valueRoom: 34, valueSlot: 40, bubble: 8, bubbleGap: 3, minStone: 2, gap: 2, radius: 11, maxWidth: { week: 38, month: 50, year: 21, lifetime: 62 } },
  climb: { height: 356, bigTextHeight: 372, sky: 118, bigTextSky: 48, ground: 114, bigTextGround: 206, sway: 16, /** A rest longer than the period's `flat` days is walked on the level; the next step up takes at least this width. */ step: 30, sun: 38, figureFromEdge: 108, /** How far down the figure's box its feet are. */ feet: 0.9, marker: 9, back: 2 },
  effort: { height: 92, radius: 4, maxBar: 20, gap: 2 },
  ask: { height: 196, top: 30, bottom: 6, side: 14, scale: 54, line: 3, dot: 4.5, picked: 7, maxBar: 22, barRadius: 6, share: 12, highlighter: '42%' },
  trail: { column: 58, sway: 15, workout: 18, snack: 11, line: 3 },
  tag: { height: 32, gap: 6 },
  figure: { header: 92, hill: 74 },
  lifts: { height: 40, bar: 5, gap: 3, minBar: 3 },
  bodyWeight: { height: 128, top: 34, bottom: 10, side: 14, scale: 50, dot: 2.5, line: 3, picked: 6, /** Pounds the scale always covers, so an ordinary wobble looks like one. */ leastSpan: 8 },
  sheet: { row: 56, star: 22 },
  empty: { width: 220, height: 128 },
} as const;
export const chartLine = { hair: 1, trail: 3 } as const;
export const chartOpacity = { resting: 0.5, tint: 0.24, wash: 0.16, washEnd: 0.02, glow: 0.55, disabled: 0.35, pressed: 0.65 } as const;
/** Axis labels grow with text size up to here; every value they carry is also in the readout, which has no cap. */
export const AXIS_MAX_SCALE = 1.3;
/** A figure of a million or more stops growing here, so the number itself is never cut by the edge of the screen. */
export const LONG_FIGURE = { digits: 9, maxScale: 1.3 } as const;
/** Above this text scale the screens stop placing things side by side. */
export const ROOMY_SCALE = 1.5;
