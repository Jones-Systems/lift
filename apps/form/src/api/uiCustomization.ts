import type { AppMode } from './domain';
import { defaultUiConfig, destinations, targetFor, v2SchemaId, uiConfigSchemaId, type DestinationId } from '../features/shared/customization/defaults';
import { themePresets } from '../features/shared/customization/tokens';

type Fields = Record<string, unknown>;
function record(value: unknown): value is Fields {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function exact(value: unknown, ...keys: string[]): value is Fields {
  return record(value) && Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k));
}
function member<T extends string>(value: unknown, list: readonly T[]): value is T {
  return typeof value === 'string' && list.some(item => value === item);
}
function unique<T extends string>(value: unknown, list: readonly T[]): value is T[] {
  return Array.isArray(value) && value.length > 0 && value.length <= list.length
    && value.every(x => member(x, list)) && new Set(value).size === value.length;
}
function count(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 && value <= max;
}
function timestamp(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 19) === value.slice(0, 19);
}

const icons = ['house', 'sun', 'dumbbell', 'activity', 'timer', 'calendar', 'calendar-days', 'calendar-check', 'list', 'list-checks',
  'clipboard-list', 'message-circle', 'sparkles', 'chart-no-axes-combined', 'trending-up', 'target', 'star', 'heart', 'zap', 'user-round'] as const;
export type NavigationItem = { destination: DestinationId; label: string | null; icon: typeof icons[number] | null };

function validLabel(value: unknown, limit = 10): value is string {
  if (typeof value !== 'string' || !value || value !== value.trim() || /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(value)
    || /\p{Cf}/u.test(value.replaceAll('\u200d', ''))) return false;
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    return [...new Intl.Segmenter('en').segment(value)].length <= limit;
  }
  const { countGraphemes } = require('unicode-segmenter/grapheme') as typeof import('unicode-segmenter/grapheme');
  return countGraphemes(value) <= limit;
}

function navigation(value: unknown, screens?: CustomScreen[]) {
  if (!exact(value, 'items') || !Array.isArray(value.items) || value.items.length < 2 || value.items.length > 6) return null;
  const items: NavigationItem[] = [], labels = new Set<string>();
  for (const item of value.items) {
    if (!exact(item, 'destination', 'label', 'icon')) return null;
    const { destination, label, icon } = item;
    if (typeof destination !== 'string' || (!screens && !Object.hasOwn(destinations, destination))) return null;
    const id = destination as DestinationId;
    const target = targetFor(id, screens);
    if (!target || (label !== null && !validLabel(label))
      || (icon !== null && !member(icon, icons)) || items.some(x => x.destination === destination)) return null;
    items.push({ destination: id, label, icon });
    labels.add((label ?? target.label).normalize('NFC').toLocaleLowerCase('en'));
  }
  return labels.size === items.length && items.some(x => x.destination === 'home')
    && items.filter(x => targetFor(x.destination, screens)?.kind === 'screen').length >= 2 ? { items } : null;
}

const reports = ['workouts_completed', 'confirmed_sets', 'repetitions', 'volume', 'estimated_strength', 'personal_records', 'movement_balance', 'streak'] as const;
const shortcuts = ['activity', 'community', 'body', 'plans', 'exercises', 'calendar'] as const;
type BlockSettings = {
  greeting: { showIllustration: boolean };
  workout: { viewMode: 'today_card' | 'calendar_week' | 'calendar_month' | 'list'; listDays: 7 | 14 | 28 };
  report: { range: 'weekly' | 'monthly' | '90d'; viewMode: 'cards' | 'chart' | 'compact'; reportTypes: typeof reports[number][]; maxReports: number };
  recent_workouts: { count: number };
  plan_summary: { showMovements: boolean };
  coach_prompt: { style: 'banner' | 'compact' };
  shortcuts: { items: typeof shortcuts[number][] };
} & Record<'totals' | 'by_movement' | 'trends_link' | 'form_checks' | 'workout_start' | 'plan_list', Record<string, never>>;
type BlockType = keyof BlockSettings;
export type UiBlock = { [K in BlockType]: { id: string; type: K; hidden: boolean; settings: BlockSettings[K] } }[BlockType];
export type SettingsFor<K extends BlockType> = BlockSettings[K];

const empty = (s: unknown) => exact(s);
const valid: Record<BlockType, (s: unknown, v2: boolean) => boolean> = {
  greeting: s => exact(s, 'showIllustration') && typeof s.showIllustration === 'boolean',
  workout: s => exact(s, 'viewMode', 'listDays') && member(s.viewMode, ['today_card', 'calendar_week', 'calendar_month', 'list'])
    && (s.listDays === 7 || s.listDays === 14 || s.listDays === 28),
  report: (s, v2) => exact(s, 'range', 'viewMode', 'reportTypes', 'maxReports') && member(s.range, ['weekly', 'monthly', '90d'])
    && member(s.viewMode, ['cards', 'chart', 'compact']) && unique(s.reportTypes, reports)
    && count(s.maxReports, Math.min(v2 ? 8 : 4, s.reportTypes.length)) && (s.range === 'weekly' || !s.reportTypes.includes('movement_balance')),
  recent_workouts: s => exact(s, 'count') && count(s.count, 5),
  plan_summary: s => exact(s, 'showMovements') && typeof s.showMovements === 'boolean',
  coach_prompt: s => exact(s, 'style') && member(s.style, ['banner', 'compact']),
  shortcuts: s => exact(s, 'items') && unique(s.items, shortcuts),
  totals: empty, by_movement: empty, trends_link: empty, form_checks: empty, workout_start: empty, plan_list: empty,
};
type Page = 'custom' | 'home' | 'reports' | 'plans' | 'workouts';
const limits: Record<Page, Partial<Record<BlockType, number>>> = {
  custom: { report: 8, totals: 1, by_movement: 1, recent_workouts: 1, trends_link: 1, workout: 2, plan_summary: 1, coach_prompt: 1, shortcuts: 1 },
  home: { greeting: 1, workout: 2, report: 2, recent_workouts: 1, plan_summary: 1, coach_prompt: 1, shortcuts: 1 },
  workouts: { workout_start: 1, workout: 2, recent_workouts: 1, plan_summary: 1 },
  reports: { report: 4, totals: 1, by_movement: 1, recent_workouts: 1, trends_link: 1, form_checks: 1 },
  plans: { plan_list: 1, workout: 1 },
};
function blocks(value: unknown, page: Page, v2: boolean, strict: boolean) {
  const allowed = v2 && (page === 'home' || page === 'reports')
    ? { ...limits[page], report: page === 'home' ? 6 : 12 } : limits[page];
  if (!Array.isArray(value) || !count(value.length, v2 ? 16 : 10)) return null;
  const required = page === 'workouts' ? 'workout_start' : page === 'plans' ? 'plan_list' : null;
  const result: UiBlock[] = [];
  for (const block of value) {
    if (!record(block) || typeof block.type !== 'string') return null;
    if (!Object.hasOwn(valid, block.type)) { if (strict) return null; continue; } // New block variants do not invalidate their siblings.
    const type = block.type as BlockType;
    if (!exact(block, 'id', 'type', 'hidden', 'settings') || typeof block.id !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,39}$/.test(block.id)
      || result.some(x => x.id === block.id) || typeof block.hidden !== 'boolean' || (type === required && block.hidden)
      || result.filter(x => x.type === type).length >= (allowed[type] ?? 0) || !valid[type](block.settings, v2)) return null;
    result.push({ id: block.id, type, hidden: block.hidden, settings: block.settings } as UiBlock);
  }
  return result.some(x => !x.hidden) && (!required || result.some(x => x.type === required)) ? result : null;
}

const densities = ['compact', 'comfortable', 'spacious'] as const;
const chips = ['shorter_today', 'swap_movement', 'explain_plan', 'log_help'] as const;
type Coach = { inputDefault: 'text' | 'voice'; showQuickChips: boolean; quickChips: typeof chips[number][];
  showPlanBanner: boolean; density: 'theme' | typeof densities[number] };
type Theme = { preset: keyof typeof themePresets; colors: Record<'primary' | 'accent' | 'paper' | 'surface', string | null>;
  corners: 'sharp' | 'balanced' | 'pill'; density: typeof densities[number]; fontScale: 'standard' | 'large' | 'larger' };
function validTheme(t: unknown): t is Theme {
  return exact(t, 'preset', 'colors', 'corners', 'density', 'fontScale') && typeof t.preset === 'string' && Object.hasOwn(themePresets, t.preset)
    && exact(t.colors, 'primary', 'accent', 'paper', 'surface')
    && Object.values(t.colors).every(c => c === null || (typeof c === 'string' && /^#[0-9a-f]{6}$/.test(c)))
    && member(t.corners, ['sharp', 'balanced', 'pill']) && member(t.density, densities) && member(t.fontScale, ['standard', 'large', 'larger']);
}
function validCoach(c: unknown): c is Coach {
  return exact(c, 'inputDefault', 'showQuickChips', 'quickChips', 'showPlanBanner', 'density')
    && member(c.inputDefault, ['text', 'voice']) && typeof c.showQuickChips === 'boolean' && unique(c.quickChips, chips)
    && typeof c.showPlanBanner === 'boolean' && member(c.density, ['theme', ...densities]);
}
type Layout = { blocks: UiBlock[] };
export type Appearance = { experience: 'friendly' | 'muted' | 'clinical'; figure: 'illustrated' | 'anatomy'; lettering: 'casual' | 'formal' };
export type CustomScreen = Layout & { id: string; title: string; icon: typeof icons[number] };
export type UiCustomizationConfig = (
  { schema: typeof uiConfigSchemaId; appearance?: never; screens?: never } |
  { schema: typeof v2SchemaId; appearance: Appearance; screens: CustomScreen[] }
) & {
  navigation: { items: NavigationItem[] }; home: Layout; plans: Layout; reports: Layout;
  workouts: Layout & { session: { showRestTimer: boolean; showCues: boolean } }; coach: Coach; theme: Theme;
};
export type UiCustomization = { config: UiCustomizationConfig } & (
  { revision: 0; derived: true; updatedAt: null } | { revision: number; derived: false; updatedAt: string }
);

function invalid(): never { throw new Error('invalid_ui_customization'); }

export function decodeUiCustomization(value: unknown, mode: AppMode = 'basic', strict = false): UiCustomization {
  const config = defaultUiConfig(mode);
  if (!exact(value, 'revision', 'derived', 'updatedAt', 'config')) invalid();
  const { revision, derived, updatedAt, config: raw } = value;
  const metadata = revision === 0 && derived === true && updatedAt === null ? { revision, derived, updatedAt } as const
    : count(revision, Number.MAX_SAFE_INTEGER) && derived === false && timestamp(updatedAt) ? { revision, derived, updatedAt } as const
    : invalid();
  if (!record(raw)) invalid();
  const v2 = raw.schema === v2SchemaId;
  if ((!v2 && raw.schema !== uiConfigSchemaId) || !exact(raw, ...Object.keys(config), ...(v2 ? ['appearance', 'screens'] : []))
    || new TextEncoder().encode(JSON.stringify(raw)).length > (v2 ? 32 : 16) * 1024) invalid();
  const rejectPartial = v2 || strict || metadata.derived;
  function fallback<T>(section: T) { return rejectPartial ? invalid() : section; }
  let extra: { schema: typeof v2SchemaId; appearance: Appearance; screens: CustomScreen[] } | undefined;
  if (v2) {
    const { appearance, screens } = raw;
    if (!exact(appearance, 'experience', 'figure', 'lettering') || !member(appearance.experience, ['friendly', 'muted', 'clinical'] as const)
      || !member(appearance.figure, ['illustrated', 'anatomy'] as const) || !member(appearance.lettering, ['casual', 'formal'] as const)
      || !Array.isArray(screens) || screens.length > 4) invalid();
    const custom: CustomScreen[] = [];
    for (const screen of screens) {
      if (!exact(screen, 'id', 'title', 'icon', 'blocks') || typeof screen.id !== 'string' || !/^s_[a-z0-9]{1,16}$/.test(screen.id)
        || custom.some(x => x.id === screen.id) || !validLabel(screen.title, 20) || !member(screen.icon, icons)) invalid();
      const list = blocks(screen.blocks, 'custom', true, true);
      if (!list) invalid();
      custom.push({ id: screen.id, title: screen.title, icon: screen.icon, blocks: list });
    }
    extra = { schema: v2SchemaId, screens: custom, appearance: { experience: appearance.experience,
      figure: appearance.figure, lettering: appearance.lettering } };
  }
  config.navigation = navigation(raw.navigation, extra?.screens) ?? fallback(config.navigation);
  for (const page of ['home', 'reports', 'plans'] as const) {
    const section = raw[page];
    const list = exact(section, 'blocks') ? blocks(section.blocks, page, v2, rejectPartial) : null;
    config[page].blocks = list ?? fallback(config[page].blocks);
  }
  const workouts = raw.workouts;
  let workoutLayout: UiCustomizationConfig['workouts'] | null = null;
  if (exact(workouts, 'blocks', 'session') && exact(workouts.session, 'showRestTimer', 'showCues')) {
    const list = blocks(workouts.blocks, 'workouts', v2, rejectPartial);
    const { showRestTimer, showCues } = workouts.session;
    if (list && typeof showRestTimer === 'boolean' && typeof showCues === 'boolean') {
      workoutLayout = { blocks: list, session: { showRestTimer, showCues } };
    }
  }
  config.workouts = workoutLayout ?? fallback(config.workouts);
  config.coach = validCoach(raw.coach) ? raw.coach : fallback(config.coach);
  config.theme = validTheme(raw.theme) ? raw.theme : fallback(config.theme);
  return { ...metadata, config: extra ? { ...config, ...extra } : config };
}
