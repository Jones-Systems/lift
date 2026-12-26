// Precision workout controls: layout, type and the three direction skins.
// Skins map each trunk direction's generated tokens (Open Mat `variants/a/tokens`, Club Circuit
// `variants/b/generatedtokens`, Margin `variants/c/generatedtokens`) onto one role set, so a control looks native in
// every direction without a second palette. New numbers below are control geometry only; colours always come
// from a direction's generated module or the shared `light` layer.
import { tokens as clubTokens } from '../../../variants/b/generatedtokens';
import { tokens as marginTokens } from '../../../variants/c/generatedtokens';
import { light, t } from '../tokens';

export type SkinId = 'open-mat' | 'club-circuit' | 'margin';

export type ControlSkin = Readonly<{
  id: SkinId;
  name: string;
  color: Readonly<{
    canvas: string;
    surface: string;
    sunken: string;
    selection: string;
    ink: string;
    secondary: string;
    line: string;
    controlBorder: string;
    action: string;
    actionPressed: string;
    onAction: string;
    success: string;
    successSurface: string;
    warning: string;
    warningSurface: string;
    error: string;
    errorSurface: string;
    scrim: string;
    chart: string;
    chartMuted: string;
    highlight: string;
    atmosphere: string;
    focus: string;
    transparent: string;
  }>;
  font: Readonly<{ display: string; text: string; textStrong: string; textBold: string; numeric: string }>;
  radius: Readonly<{ control: number; field: number; sheet: number; chip: number; card: number; small: number }>;
}>;

export const openMatSkin: ControlSkin = {
  id: 'open-mat',
  name: 'Open Mat',
  color: {
    canvas: t.color.canvas,
    surface: t.color.surface,
    sunken: light.color.surfaceSunken,
    selection: t.color.selection,
    ink: t.color.ink,
    secondary: t.color.secondary,
    line: t.color.line,
    controlBorder: t.color.controlBorder,
    action: t.color.action,
    actionPressed: t.color.actionPressed,
    onAction: t.color.onAction,
    success: t.color.success,
    successSurface: t.color.successSurface,
    warning: t.color.warning,
    warningSurface: t.color.warningSurface,
    error: t.color.error,
    errorSurface: t.color.errorSurface,
    scrim: t.color.scrim,
    chart: t.color.chart,
    chartMuted: t.color.selection,
    highlight: light.color.glowWarm,
    atmosphere: t.color.atmosphere,
    focus: t.color.ink,
    transparent: t.color.transparent,
  },
  font: {
    display: t.font.display,
    text: t.font.textRegular,
    textStrong: t.font.textSemibold,
    textBold: t.font.textBold,
    numeric: t.font.textBold,
  },
  radius: {
    control: t.radius.button,
    field: t.radius.field,
    sheet: t.radius.sheet,
    chip: t.radius.chip,
    card: t.radius.selectedPlan,
    small: t.radius.small,
  },
};

const club = clubTokens.color;
export const clubSkin: ControlSkin = {
  id: 'club-circuit',
  name: 'Club Circuit',
  color: {
    canvas: club.surface.canvas,
    surface: club.surface.paper,
    sunken: club.surface.subtle,
    selection: club.surface.selected,
    ink: club.text.primary,
    secondary: club.text.secondary,
    line: club.border.divider,
    controlBorder: club.border.control,
    action: club.action.primary,
    actionPressed: club.action.pressed,
    onAction: club.text.inverse,
    success: club.status.recorded,
    successSurface: club.status.recordedSurface,
    warning: club.status.attention,
    warningSurface: club.status.attentionSurface,
    error: club.status.error,
    errorSurface: club.status.errorSurface,
    scrim: club.overlay.scrim,
    chart: club.chart.bar,
    chartMuted: club.chart.track,
    highlight: club.surface.field,
    atmosphere: club.surface.rail,
    focus: club.border.active,
    transparent: club.overlay.transparent,
  },
  font: {
    display: clubTokens.font.displayBold,
    text: clubTokens.font.textRegular,
    textStrong: clubTokens.font.textBold,
    textBold: clubTokens.font.textBold,
    numeric: clubTokens.font.displaySemibold,
  },
  radius: {
    control: clubTokens.radius.control,
    field: clubTokens.radius.control,
    sheet: clubTokens.radius.sheet,
    chip: clubTokens.radius.control,
    card: clubTokens.radius.content,
    small: clubTokens.radius.status,
  },
};

const margin = marginTokens.role;
export const marginSkin: ControlSkin = {
  id: 'margin',
  name: 'Margin',
  color: {
    canvas: margin.surface.page,
    surface: margin.surface.raised,
    sunken: margin.surface.well,
    selection: margin.surface.selected,
    ink: margin.text.primary,
    secondary: margin.text.secondary,
    line: margin.line.ruling,
    controlBorder: margin.line.control,
    action: margin.action.primaryBg,
    actionPressed: margin.action.primaryBgPressed,
    onAction: margin.action.primaryLabel,
    success: margin.text.accent,
    successSurface: margin.surface.selected,
    warning: margin.text.secondary,
    warningSurface: margin.mark.highlight,
    error: margin.text.error,
    errorSurface: margin.surface.error,
    scrim: margin.overlay.scrim,
    chart: margin.chart.bar,
    chartMuted: margin.chart.track,
    highlight: margin.mark.highlight,
    atmosphere: marginTokens.color.paper.tint,
    focus: margin.line.focus,
    transparent: clubTokens.color.overlay.transparent,
  },
  font: {
    display: marginTokens.font.family.sansExtraBold,
    text: marginTokens.font.family.sansRegular,
    textStrong: marginTokens.font.family.sansSemiBold,
    textBold: marginTokens.font.family.sansBold,
    numeric: marginTokens.font.family.monoMedium,
  },
  radius: {
    control: marginTokens.radius.sm,
    field: marginTokens.radius.sm,
    sheet: marginTokens.radius.lg,
    chip: marginTokens.radius.xs,
    card: marginTokens.radius.xs,
    small: marginTokens.radius.xs,
  },
};

export const controlSkins: Readonly<Record<SkinId, ControlSkin>> = {
  'open-mat': openMatSkin,
  'club-circuit': clubSkin,
  margin: marginSkin,
};

/** Text roles shared by every skin; the family comes from the skin (`face`). */
export const controlType = {
  display: { face: 'display', fontSize: t.type.exerciseTitle.fontSize, lineHeight: t.type.exerciseTitle.lineHeight, letterSpacing: t.type.exerciseTitle.letterSpacing },
  title: { face: 'display', fontSize: t.type.sectionTitle.fontSize, lineHeight: t.type.sectionTitle.lineHeight, letterSpacing: t.type.sectionTitle.letterSpacing },
  stat: { face: 'display', fontSize: 44, lineHeight: 48, letterSpacing: -0.8 },
  value: { face: 'numeric', fontSize: 34, lineHeight: 40, letterSpacing: 0 },
  wheelValue: { face: 'numeric', fontSize: 30, lineHeight: 36, letterSpacing: 0 },
  wheelNear: { face: 'numeric', fontSize: 22, lineHeight: 28, letterSpacing: 0 },
  wheelFar: { face: 'numeric', fontSize: 17, lineHeight: 22, letterSpacing: 0 },
  body: { face: 'text', fontSize: t.type.body.fontSize, lineHeight: t.type.body.lineHeight, letterSpacing: 0 },
  bodyStrong: { face: 'textStrong', fontSize: t.type.bodyStrong.fontSize, lineHeight: t.type.bodyStrong.lineHeight, letterSpacing: 0 },
  label: { face: 'textStrong', fontSize: t.type.meta.fontSize, lineHeight: t.type.meta.lineHeight, letterSpacing: 0 },
  meta: { face: 'text', fontSize: t.type.meta.fontSize, lineHeight: t.type.meta.lineHeight, letterSpacing: 0 },
  caption: { face: 'textStrong', fontSize: t.type.caption.fontSize, lineHeight: t.type.caption.lineHeight, letterSpacing: 0 },
  overline: { face: 'textBold', fontSize: t.type.caption.fontSize, lineHeight: t.type.caption.lineHeight, letterSpacing: 0.6 },
  button: { face: 'textBold', fontSize: 17, lineHeight: 22, letterSpacing: 0 },
  number: { face: 'numeric', fontSize: t.type.bodyStrong.fontSize, lineHeight: t.type.bodyStrong.lineHeight, letterSpacing: 0 },
} as const;

export type ControlTypeRole = keyof typeof controlType;

/** Roles whose digits sit in columns or change in place. Headline stats keep proportional figures (tabular commas gape in display faces). */
export const tabularRoles: readonly ControlTypeRole[] = ['value', 'wheelValue', 'wheelNear', 'wheelFar', 'number'];

/** Large-text cap for display-sized roles (Open Mat accessibility.displayMaxMultiplier). */
export const displayCapRoles: readonly ControlTypeRole[] = ['display', 'title', 'stat', 'value', 'wheelValue'];
export const displayCap = t.accessibility.displayMaxMultiplier;

export const space = t.space;
export const hairline = t.stroke.divider;
export const focusStroke = t.stroke.focus;
export const selectionStroke = t.stroke.selection;
export const iconPoints = t.layout.icon;

export const controlLayout = {
  target: t.layout.frame.minimumTarget,
  field: { minHeight: 76, paddingX: 16, paddingY: 12, quick: 48, valueMinWidth: 96 },
  wheel: { item: 48, rows: 5, bandInset: 12, edgeFade: 0.92, settleMs: 140, maxWidth: 360 },
  jump: { minHeight: 44, minWidth: 64 },
  sheet: { handleWidth: 40, handleHeight: 5, paddingX: 20, paddingTop: 10, paddingBottom: 16, maxWidth: 560, gap: 16, topReserve: 48, stickyFooterMinHeight: 700 },
  chip: { minHeight: 44, paddingX: 14, gap: 8 },
  day: { minWidth: 44, minHeight: 68, dot: 6 },
  cue: { indicatorWidth: 4, indicatorDot: 10, rowMinHeight: 56 },
  toast: { minHeight: 52, paddingX: 14, paddingY: 10, gap: 10 },
  paired: { minHeight: 56, gap: 12, paddingX: 16, stackBelow: 320 },
  ledger: { rangeHeight: 44, barThickness: 8, trendHeight: 72, trendBar: 10, rowMinHeight: 56, dateColumn: 64 },
  celebration: { figure: 148, figureCompact: 112, ring: 4, rowMinWidth: 360 },
  stroke: { control: t.stroke.control, emphasis: t.stroke.selection },
} as const;

/** Motion timings for the controls, from the Open Mat motion tokens. */
export const controlMotion = {
  press: t.motion.press,
  confirm: t.motion.confirm,
  sheet: t.motion.sheet,
  reduced: t.motion.reduced,
  /** Sheet entrance travel in points (small amplitude; Reduce Motion fades instead). */
  sheetRise: 120,
} as const;
