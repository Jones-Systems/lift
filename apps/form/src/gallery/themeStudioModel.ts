// Theme Studio model: the choices, the addresses of the live frames, the keep-alive order and the audit numbers shown
// beside each theme. Pure data and functions (no React, no DOM), so the page stays a thin shell and this file is tested
// on its own. Development surface only, like the rest of `src/gallery`. Nothing here sends or stores anything.
import { tokens as openMat } from '../variants/a/tokens';
import { contrastRatio } from '../features/shared/contrast';
import { variantThemeRegistry, type VariantTheme } from '../features/shared/tokens';

export type StudioThemeId = 'core' | `${number}${number}`;
export const CORE_ID = 'core' as const;
export const STUDIO_THEME_IDS: readonly StudioThemeId[] = [CORE_ID, ...Object.keys(variantThemeRegistry).sort()] as StudioThemeId[];

/** Standard, the Accessibility 2 band and Large, the same three the lane galleries offer. */
export const STUDIO_TEXT = ['standard', 'ax2', 'large'] as const;
export type StudioText = (typeof STUDIO_TEXT)[number];
export const STUDIO_TEXT_LABEL: Record<StudioText, string> = { standard: 'Standard', ax2: 'AX2', large: 'Large' };

/**
 * Every view is a live, clickable page of this same web export, opened with `theme=` so it applies its own theme at load.
 * `text` is honoured by every page that has a text-size choice (the prototype shell, onboarding and the workout page).
 */
export const STUDIO_VIEWS = [
  { id: 'today', label: 'Today', key: '1', query: 'gallery=1&direction=a&screen=today' },
  { id: 'plan', label: 'Plan', key: '2', query: 'gallery=1&direction=a&screen=plan' },
  { id: 'workout', label: 'Workout', key: '3', query: 'gallery=1&direction=a&screen=workout' },
  { id: 'progress', label: 'Progress', key: '4', query: 'gallery=1&direction=a&screen=progress' },
  { id: 'onboarding', label: 'Onboarding', key: '5', query: 'gallery=1&page=onboarding-v3&chrome=0' },
  { id: 'coach', label: 'Coach', key: '6', query: 'gallery=1&direction=a&screen=coach' },
  { id: 'logging', label: 'Live logging', key: '7', query: 'gallery=1&page=workout-delight&chrome=0&fixture=fresh' },
] as const;
export type StudioViewId = (typeof STUDIO_VIEWS)[number]['id'];
export const STUDIO_VIEW_IDS: readonly StudioViewId[] = STUDIO_VIEWS.map((view) => view.id);

/** Frames kept alive at once. Older ones are dropped (and reload on the next visit) so a long session stays light. */
export const STUDIO_KEEP_ALIVE = 12;

export type StudioChoice = { theme: StudioThemeId; view: StudioViewId; text: StudioText };

export const frameKey = ({ theme, view, text }: StudioChoice): string => `${theme}:${view}:${text}`;

/** The address of one live frame: the view's page with the theme and text size, under `base` (the export's own path). */
export function frameAddress(base: string, choice: StudioChoice): string {
  const view = STUDIO_VIEWS.find((candidate) => candidate.id === choice.view) ?? STUDIO_VIEWS[0];
  const text = choice.text === 'standard' ? '' : `&text=${choice.text}`;
  return `${base}?${view.query}&theme=${choice.theme}${text}`;
}

/** Most recently shown first, no repeats, at most `cap` keys. `evicted` lists what fell off the end. */
export function touchFrames(order: readonly string[], key: string, cap: number = STUDIO_KEEP_ALIVE): { order: string[]; evicted: string[] } {
  const next = [key, ...order.filter((existing) => existing !== key)];
  return { order: next.slice(0, cap), evicted: next.slice(cap) };
}

/** The theme `delta` steps away, wrapping around the ends (Core is first). */
export function stepTheme(id: StudioThemeId, delta: number): StudioThemeId {
  const index = STUDIO_THEME_IDS.indexOf(id);
  const from = index < 0 ? 0 : index;
  const count = STUDIO_THEME_IDS.length;
  return STUDIO_THEME_IDS[(from + delta + count) % count];
}

/** Neighbours worth loading in the background so an arrow key switches instantly. */
export function neighbourThemes(id: StudioThemeId): StudioThemeId[] {
  return [stepTheme(id, 1), stepTheme(id, -1)];
}

/* ---------------- what is shown beside a theme ---------------- */

type Palette = Pick<VariantTheme['color'], 'canvas' | 'surface' | 'ink' | 'secondary' | 'action' | 'onAction' | 'success' | 'successSurface'
  | 'warning' | 'warningSurface' | 'error' | 'errorSurface' | 'selection'> & { actionText?: string };

function paletteOf(id: StudioThemeId): Palette {
  if (id === CORE_ID) return openMat.color;
  return variantThemeRegistry[id].color;
}

export function studioThemeName(id: StudioThemeId): string {
  return id === CORE_ID ? 'Core Open Mat' : variantThemeRegistry[id].name;
}

export function studioThemeAppearance(id: StudioThemeId): 'light' | 'dark' {
  return id === CORE_ID ? 'light' : variantThemeRegistry[id].appearance;
}

export type Swatch = { name: string; color: string };
export function studioSwatches(id: StudioThemeId): Swatch[] {
  const c = paletteOf(id);
  const extra = id === CORE_ID ? null : (variantThemeRegistry[id].color as unknown as Record<string, string | undefined>).changeAccent;
  return [
    { name: 'Canvas', color: c.canvas }, { name: 'Surface', color: c.surface }, { name: 'Ink', color: c.ink },
    { name: 'Action', color: c.action }, { name: 'Saved', color: c.success }, { name: 'Problem', color: c.error },
    ...(extra ? [{ name: 'Change', color: extra }] : []),
  ];
}

export type StudioCheck = { label: string; ratio: number; need: number; pass: boolean };

/** The pairs a reader notices first, each against its WCAG AA need (4.5 for text, 3 for lines and controls). */
export function studioChecks(id: StudioThemeId): StudioCheck[] {
  const c = paletteOf(id);
  const rows: [string, string, string, number][] = [
    ['Ink on canvas', c.ink, c.canvas, 4.5],
    ['Secondary on surface', c.secondary, c.surface, 4.5],
    ['Button label on action', c.onAction, c.action, 4.5],
    ['Link on canvas', c.actionText ?? c.action, c.canvas, 4.5],
    ['Saved on its surface', c.success, c.successSurface, 4.5],
    ['Problem on its surface', c.error, c.errorSurface, 4.5],
  ];
  return rows.map(([label, fg, bg, need]) => {
    const ratio = Math.round(contrastRatio(fg, bg) * 100) / 100;
    return { label, ratio, need, pass: ratio >= need };
  });
}

/** One line per theme on what it is for and what it fixes, shown in the Studio's side panel. */
export const STUDIO_NOTES: Record<StudioThemeId, string> = {
  core: 'The shipped Open Mat look: the reference every theme is compared with.',
  '01': 'Hairline rules, tabular figures and an editorial Progress: 4-week, 12-week and all-time ranges, weight lifted and a date-first history.',
  '02': 'Dark base with crisp card edges and a mature lime that is kept for focus and completion.',
  '03': 'Warm hierarchy, a stronger lift on cards and darker secondary text for legibility.',
  '04': 'Every set number clears 4.5:1, the ochre rings gave way to forest ones, and the workout nav sits inside the forest stage.',
  '05': 'Hard-shadow blocks, logged sets as solid ink, and a set that failed to save can never look logged.',
  '06': 'A ruled grid with tabular figures: red is the one primary colour, and the destructive action is black.',
  '07': 'Whole fields of colour that flood as you move. Saved is blue with a check, a change is tangerine, a problem is crimson with a bar, and the focus ring is ink.',
  '08': 'A hand-drawn journal: ink and brush colour on loose pages, a honey wash for changes and a rust mark for problems.',
  '09': 'Crisper control edges, larger hit targets and a thicker focus ring, checked at 200% text.',
  '10': 'Twilight depth with a soft glow instead of neon, and warning and problem states with their own hues.',
};
