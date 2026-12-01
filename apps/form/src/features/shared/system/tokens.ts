// Open Mat 4 system tokens: density and the type ramp per text size, focus ring, elevation steps and press
// motion. Additive to `../tokens` (the Open Mat values and the v3 light layers): nothing there is edited, and
// every colour below is an existing Open Mat or paper value except the derived roles (`disabledText`,
// `chartFill`, `selectionPressed`, `errorPressed`). The press constants reuse the shared motion tokens.
//
// Two sizes exist: `standard` and `large`. Large is a designed layout (rows stack, targets are at least 56 pt),
// not a zoom, so each size has its own table rather than one table multiplied. Components read these through
// `useFormTheme()`; only tests and the gallery import this file directly.
import type { TextStyle } from 'react-native';
import { motionDuration, motionScale } from '../motion';
import { light, t } from '../tokens';

export type TextSize = 'standard' | 'large';
export const textSizes: readonly TextSize[] = ['standard', 'large'];

/** System text scale (`fontScale`) from which Automatic resolves to Large, and the Largest sub-tier. */
export const textSizeThreshold = { large: 1.57, largest: 2.39 } as const;

/**
 * The point size at which the ordinary text roles stop growing with the system text scale: each role's
 * `maxFontSizeMultiplier` is `typeCeiling` over its own size, rounded to 0.01, so a role can land a fraction of a
 * point past it, and a role that already starts above it (Large `value`) does not grow. Three groups are outside
 * this rule: display roles stop at `displayMultiplierCap` (1.5x), and the wordmark and tab labels never grow.
 */
export const typeCeiling = 32;

/* ---------------- colour ---------------- */

/**
 * Colour roles for the system components. The hex values are the fixed Open Mat set (`t.color`) and the paper
 * layers (`light.color`); `disabledText`, `chartFill`, `selectionPressed` and `errorPressed` are the derived roles.
 */
export const systemColor = {
  canvas: light.color.paper,
  canvasDeep: light.color.paperDeep,
  surface: t.color.surface,
  surfaceRaised: light.color.surfaceRaised,
  surfaceSunken: light.color.surfaceSunken,
  surfaceTint: light.color.surfaceTint,
  mat: t.color.atmosphere,
  ink: t.color.ink,
  inkSoft: light.color.inkSoft,
  secondary: t.color.secondary,
  action: t.color.action,
  actionPressed: t.color.actionPressed,
  onAction: t.color.onAction,
  selection: t.color.selection,
  line: t.color.line,
  controlBorder: t.color.controlBorder,
  disabledSurface: t.color.disabledSurface,
  /** Derived: disabled labels, 3.4:1 on `disabledSurface` (disabled controls are exempt from AA but stay readable). */
  disabledText: '#6b867d',
  success: t.color.success,
  successSurface: t.color.successSurface,
  warning: t.color.warning,
  warningSurface: t.color.warningSurface,
  error: t.color.error,
  /** Derived: the selection fill while pressed, 6% toward ink (action text on it stays above 4.5:1). */
  selectionPressed: '#dae6e1',
  /** Derived: the solid destructive fill while pressed (white text stays above 7:1). */
  errorPressed: '#862428',
  errorSurface: t.color.errorSurface,
  chart: t.color.chart,
  chartSelected: t.color.chartSelected,
  /** Derived: a flat area under a trend line (the series colour at 14%). */
  chartFill: 'rgba(71, 124, 107, 0.14)',
  scrim: t.color.scrim,
  transparent: t.color.transparent,
} as const;

export type SystemColor = typeof systemColor;
export type SystemColorRole = keyof SystemColor;

/* ---------------- type ---------------- */

export type SystemTypeRole =
  | 'display' | 'pageTitle' | 'exerciseTitle' | 'sectionTitle' | 'wordmark'
  | 'stat' | 'value' | 'numeral'
  | 'body' | 'bodyStrong' | 'button' | 'meta' | 'caption' | 'tab';

export type TypeSpec = Readonly<{ fontFamily: string; fontSize: number; lineHeight: number; letterSpacing: number }>;

const display = t.font.display;
const text = t.font.textRegular;
const semibold = t.font.textSemibold;
const bold = t.font.textBold;

const spec = (fontFamily: string, fontSize: number, lineHeight: number, letterSpacing: number): TypeSpec => ({
  fontFamily, fontSize, lineHeight, letterSpacing,
});

/** Face, size, line height and tracking per role. Standalone numbers use the display face (open zero). */
export const typeRamp: Record<TextSize, Record<SystemTypeRole, TypeSpec>> = {
  standard: {
    display: spec(display, 32, 36, -0.5),
    pageTitle: spec(display, 28, 32, -0.4),
    exerciseTitle: spec(display, 24, 29, -0.3),
    sectionTitle: spec(display, 20, 25, -0.2),
    wordmark: spec(display, 24, 29, -0.2),
    stat: spec(display, 44, 48, -0.8),
    value: spec(display, 26, 32, -0.3),
    numeral: spec(display, 20, 24, -0.2),
    body: spec(text, 16, 22, 0),
    bodyStrong: spec(semibold, 16, 22, 0),
    button: spec(bold, 17, 22, 0),
    meta: spec(text, 14, 20, 0),
    caption: spec(semibold, 12, 16, 0),
    tab: spec(semibold, 11, 14, 0),
  },
  large: {
    display: spec(display, 40, 44, -0.6),
    pageTitle: spec(display, 36, 40, -0.4),
    exerciseTitle: spec(display, 32, 37, -0.4),
    sectionTitle: spec(display, 26, 31, -0.2),
    wordmark: spec(display, 26, 31, -0.2),
    stat: spec(display, 60, 64, -1),
    value: spec(display, 36, 42, -0.4),
    numeral: spec(display, 24, 30, -0.2),
    body: spec(text, 20, 28, 0),
    bodyStrong: spec(semibold, 20, 28, 0),
    button: spec(bold, 20, 26, 0),
    meta: spec(text, 17, 24, 0),
    caption: spec(semibold, 15, 20, 0),
    tab: spec(semibold, 13, 16, 0),
  },
};

/** Roles whose digits must line up. */
export const tabularRoles: readonly SystemTypeRole[] = ['stat', 'value', 'numeral'];
export const tabularStyle: TextStyle = { fontVariant: ['tabular-nums'] };

/** Display-face roles stop growing with the system text scale at 1.5x. */
export const displayRoles: readonly SystemTypeRole[] = ['display', 'pageTitle', 'exerciseTitle', 'sectionTitle', 'stat'];
export const displayMultiplierCap = t.accessibility.displayMaxMultiplier;

/**
 * `maxFontSizeMultiplier` for a role at a size: the wordmark and tab labels never grow, display roles stop at
 * 1.5x, and the rest grow with the system until they reach `typeCeiling` points.
 */
export function maxMultiplierFor(role: SystemTypeRole, size: TextSize): number {
  if (role === 'wordmark' || role === 'tab') return 1;
  if (displayRoles.includes(role)) return displayMultiplierCap;
  return Math.max(1, Math.round((typeCeiling / typeRamp[size][role].fontSize) * 100) / 100);
}

/* ---------------- density ---------------- */

export type Density = Readonly<{
  gutter: number;
  sectionGap: number;
  stackGap: number;
  /** Space between neighbouring touch targets. */
  targetGap: number;
  cardPadding: number;
  /** Row minimum in Basic mode and in Advanced mode. */
  rowMin: number;
  rowMinAdvanced: number;
  rowPadY: number;
  rowPadYAdvanced: number;
  /** The primary pill and its secondary sibling: 56 Standard, 64 Large. */
  pillHeight: number;
  controlHeight: number;
  /** The smallest allowed touch target: 44 Standard, 56 Large. */
  hitMin: number;
  fieldHeight: number;
  stepper: number;
  wheelRow: number;
  /** Drawn chip height; its touch area is `hitMin`. */
  chipHeight: number;
  badgeHeight: number;
  toastMin: number;
  icon: number;
  heroArt: number;
  navHeight: number;
  avatar: number;
  tabBarHeight: number;
  workoutStripHeight: number;
}>;

export const density: Record<TextSize, Density> = {
  standard: {
    gutter: 20, sectionGap: 24, stackGap: 12, targetGap: 8, cardPadding: 16,
    rowMin: 52, rowMinAdvanced: 44, rowPadY: 10, rowPadYAdvanced: 8,
    pillHeight: 56, controlHeight: 44, hitMin: 44, fieldHeight: 52, stepper: 44, wheelRow: 40,
    chipHeight: 32, badgeHeight: 24, toastMin: 56, icon: 22, heroArt: 240, navHeight: 44, avatar: 44,
    tabBarHeight: 60, workoutStripHeight: 52,
  },
  large: {
    gutter: 24, sectionGap: 32, stackGap: 16, targetGap: 12, cardPadding: 20,
    rowMin: 64, rowMinAdvanced: 56, rowPadY: 14, rowPadYAdvanced: 12,
    pillHeight: 64, controlHeight: 56, hitMin: 56, fieldHeight: 60, stepper: 56, wheelRow: 56,
    chipHeight: 44, badgeHeight: 30, toastMin: 68, icon: 26, heroArt: 200, navHeight: 56, avatar: 56,
    tabBarHeight: 68, workoutStripHeight: 64,
  },
};

export type SystemRadius = Readonly<{ card: number; tile: number; control: number; field: number; sheet: number; toast: number; small: number; capsule: number }>;

export const radius: Record<TextSize, SystemRadius> = {
  standard: { card: 24, tile: 18, control: 14, field: 14, sheet: 28, toast: 22, small: 8, capsule: t.radius.capsule },
  large: { card: 28, tile: 20, control: 16, field: 16, sheet: 28, toast: 24, small: 8, capsule: t.radius.capsule },
};

/** Stroke widths (points). */
export const stroke = { hairline: 1, control: 1.5, selected: 2, focus: 2 } as const;

/* ---------------- elevation, ring, highlight ---------------- */

/**
 * Ink-tinted layered shadows, e0 (a hairline edge) to e3 (a floating layer). `action` is the primary pill's
 * ink shadow. None of these is coloured: no glow, no gradient.
 */
export const elevation = {
  e0: light.elevation.e0,
  e1: light.elevation.e1,
  e2: light.elevation.e2,
  e3: light.elevation.e3,
  sheet: light.elevation.sheet,
  action: '0 1px 1px rgba(8, 79, 66, 0.25), 0 6px 14px rgba(25, 61, 56, 0.16)',
} as const;

export type ElevationStep = 'e0' | 'e1' | 'e2' | 'e3';

/** The one-pixel lit top edge of a raised surface, and the fainter one on the action fill. */
export const highlight = {
  surface: 'inset 0 1px 0 rgba(255, 255, 255, 1)',
  action: 'inset 0 1px 0 rgba(255, 255, 255, 0.16)',
} as const;

/** Keyboard and Switch Control focus: a page-coloured gap, then an ink ring. */
export const ring = {
  focus: `0 0 0 3px ${light.color.paper}, 0 0 0 5px ${t.color.ink}`,
} as const;

/* ---------------- press ---------------- */

/**
 * Press feedback by control frequency. Class A (repeated controls: rows, chips, segments, tabs, switches)
 * changes colour only. Class B (commit and navigation controls: buttons, pressable cards) changes colour and
 * moves. Press-in is a 90 ms timing and release uses the snappy spring. Under Reduce Motion every press is
 * colour only.
 */
export type PressClass = 'A' | 'B';
export type PressKind = 'button' | 'card' | 'row';

/**
 * How a pressable card moves. `scale` shrinks it to 0.98. `settle` sinks it `press.settleOffset` pt and tightens its
 * shadow one elevation step, with no scale. Both also apply the tint.
 */
export type CardPress = 'scale' | 'settle';

export const press = {
  inMs: motionDuration.press,
  /** Release uses this spring preset from `motion.ts`. */
  release: 'snappy',
  scale: { button: motionScale.button, card: motionScale.card, row: 1 },
  /** Pressable cards and the workout strip. An open owner choice: `scale` until it is decided. */
  card: 'scale' as CardPress,
  /** How far a `settle` card sinks while pressed, in points. */
  settleOffset: 1,
} as const;

/** Scale a press settles at: 0.97 buttons, 0.98 cards, 1 for rows, every other repeated control and a settled card. */
export function pressScale(kind: PressKind, reduceMotion: boolean, cardPress: CardPress = press.card): number {
  if (reduceMotion || (kind === 'card' && cardPress === 'settle')) return 1;
  return press.scale[kind];
}

/** How far a surface sinks while pressed: `press.settleOffset` for a settled card, otherwise 0 (and always 0 under Reduce Motion). */
export function pressOffset(kind: PressKind, reduceMotion: boolean, cardPress: CardPress = press.card): number {
  return !reduceMotion && kind === 'card' && cardPress === 'settle' ? press.settleOffset : 0;
}

export const pressClassOf: Record<PressKind, PressClass> = { button: 'B', card: 'B', row: 'A' };

/** One elevation step tighter: the shadow of a settled card while pressed. e0 stays e0. */
export function tightenElevation(step: ElevationStep): ElevationStep {
  return step === 'e3' ? 'e2' : step === 'e2' ? 'e1' : 'e0';
}

/** WCAG relative luminance of a `#rrggbb` colour: the higher, the lighter. */
export function luminanceOf(hex: string): number {
  const channel = (i: number) => {
    const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}

const hexColor = /^#[0-9a-f]{6}$/i;

/** Tints from light to dark: each is the next step a pressed surface can reach from the one above it. */
const tintRamp = [systemColor.surfaceTint, systemColor.selection, systemColor.selectionPressed] as const;
/** A tint must be at least this much darker (in luminance) than the fill, or a press is not seen. */
const TINT_STEP = 0.02;

/**
 * The tint faded over a surface while it is pressed, always darker than the surface's own fill, so a press is
 * visible without any motion. Action and destructive fills use their pressed roles. Other opaque fills take the first
 * tint in the ramp that is clearly darker (white and paper take the pale tint, the pale tint takes the selection
 * colour, the selection colour takes `selectionPressed`). A fill that is clear or translucent, which sits on a page
 * or a card, takes the selection colour.
 */
export function pressedTint(fill: string): string {
  if (fill === systemColor.action) return systemColor.actionPressed;
  if (fill === systemColor.error) return systemColor.errorPressed;
  if (!hexColor.test(fill)) return systemColor.selection;
  const limit = luminanceOf(fill) - TINT_STEP;
  return tintRamp.find((tint) => luminanceOf(tint) <= limit) ?? systemColor.selectionPressed;
}

/* ---------------- page light ---------------- */

/**
 * The page behind a screen. An open owner choice: flat paper (optionally with a paper sun) or a quiet key light.
 * Flat until it is decided; `PageBackdrop` and the provider's `keyLight` prop switch it without touching a screen.
 */
export const pageLight: { keyLight: boolean } = { keyLight: false };

/* ---------------- chrome ---------------- */

export const chrome = {
  /** Paper at 90%: the floating tab bar when transparency is allowed. Reduce Transparency uses `surfaceRaised`. */
  tabBarTranslucent: 'rgba(255, 254, 250, 0.9)',
  /** The selected tab's flat slip gets a faint green inner edge. */
  slipEdge: 'inset 0 0 0 1px rgba(11, 105, 87, 0.14)',
  /** Fill of a neutral badge and of the segmented control's track. */
  badgeNeutral: light.color.surfaceSunken,
  /** Shadow under the floating bar. */
  tabBarShadow: elevation.e2,
} as const;
