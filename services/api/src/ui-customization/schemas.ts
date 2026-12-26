import { z } from 'zod';
import { contrastFailures, themePresets } from './theme.js';

export const uiConfigSchemaId = 'form.ui-customization/v1';
export const uiConfigMaxBytes = 16 * 1024;

/** `screen` stays selected in the bar; `action` opens over the current screen. Never stored in the config. */
export const destinations = {
  home:      { kind: 'screen', label: 'Today',     icon: 'house' },
  workouts:  { kind: 'screen', label: 'Workout',   icon: 'dumbbell' },
  coach:     { kind: 'screen', label: 'Coach',     icon: 'message-circle' },
  reports:   { kind: 'screen', label: 'Progress',  icon: 'chart-no-axes-combined' },
  plans:     { kind: 'action', label: 'Plan',      icon: 'calendar-days' },
  exercises: { kind: 'action', label: 'Exercises', icon: 'list' },
  calendar:  { kind: 'action', label: 'Calendar',  icon: 'calendar' },
  profile:   { kind: 'action', label: 'You',       icon: 'user-round' },
} as const;
export type DestinationId = keyof typeof destinations;
export const iconIds = ['house', 'sun', 'dumbbell', 'activity', 'timer', 'calendar', 'calendar-days', 'calendar-check', 'list', 'list-checks',
  'clipboard-list', 'message-circle', 'sparkles', 'chart-no-axes-combined', 'trending-up', 'target', 'star', 'heart', 'zap', 'user-round'] as const;

const id = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,39}$/);
const hex = z.string().regex(/^#[0-9a-f]{6}$/);
const keys = <T extends object>(value: T) => Object.keys(value) as [keyof T & string, ...(keyof T & string)[]];
const uniqueList = <T extends z.ZodType>(item: T, min: number, max: number) =>
  z.array(item).min(min).max(max).refine(x => new Set(x).size === x.length, { message: 'duplicate' });
const graphemes = new Intl.Segmenter('en');
const label = z.string().min(1).refine(x => {
  if (x !== x.trim() || /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(x) || /\p{Cf}/u.test(x.replaceAll('\u200d', ''))) return false;
  let count = 0;
  for (const _ of graphemes.segment(x)) if (++count > 10) return false;
  return true;
}, { message: 'label_format' });

export const navigation = z.object({
  items: z.array(z.object({ destination: z.enum(keys(destinations)), label: label.nullable(), icon: z.enum(iconIds).nullable() }).strict()).min(2).max(6),
}).strict();

export const reportTypes = ['workouts_completed', 'confirmed_sets', 'repetitions', 'volume', 'estimated_strength', 'personal_records', 'movement_balance', 'streak'] as const;
const block = <T extends string, S extends z.ZodRawShape>(type: T, settings: S) =>
  z.object({ id, type: z.literal(type), hidden: z.boolean(), settings: z.object(settings).strict() }).strict();
export const blocks = {
  greeting:        block('greeting', { showIllustration: z.boolean() }),
  workout:         block('workout', { viewMode: z.enum(['today_card', 'calendar_week', 'calendar_month', 'list']), listDays: z.union([z.literal(7), z.literal(14), z.literal(28)]) }),
  report:          block('report', { range: z.enum(['weekly', 'monthly', '90d']), viewMode: z.enum(['cards', 'chart', 'compact']),
    reportTypes: uniqueList(z.enum(reportTypes), 1, 8), maxReports: z.number().int().min(1).max(4) }),
  totals:          block('totals', {}),
  by_movement:     block('by_movement', {}),
  recent_workouts: block('recent_workouts', { count: z.number().int().min(1).max(5) }),
  trends_link:     block('trends_link', {}),
  form_checks:     block('form_checks', {}),
  plan_summary:    block('plan_summary', { showMovements: z.boolean() }),
  coach_prompt:    block('coach_prompt', { style: z.enum(['banner', 'compact']) }),
  shortcuts:       block('shortcuts', { items: uniqueList(z.enum(['activity', 'community', 'body', 'plans', 'exercises', 'calendar']), 1, 6) }),
  workout_start:   block('workout_start', {}),
  plan_list:       block('plan_list', {}),
} as const;
export type BlockType = keyof typeof blocks;
export type ScreenId = 'home' | 'workouts' | 'reports' | 'plans';
/** Allowed block types with the most of each per screen. `locked` blocks are always present and visible. */
export const screenRules: Record<ScreenId, { allowed: Partial<Record<BlockType, number>>; locked: BlockType[] }> = {
  home:     { allowed: { greeting: 1, workout: 2, report: 2, recent_workouts: 1, plan_summary: 1, coach_prompt: 1, shortcuts: 1 }, locked: [] },
  workouts: { allowed: { workout_start: 1, workout: 2, recent_workouts: 1, plan_summary: 1 }, locked: ['workout_start'] },
  reports:  { allowed: { report: 4, totals: 1, by_movement: 1, recent_workouts: 1, trends_link: 1, form_checks: 1 }, locked: [] },
  plans:    { allowed: { plan_list: 1, workout: 1 }, locked: ['plan_list'] },
};
const anyBlock = z.discriminatedUnion('type', [blocks.greeting, blocks.workout, blocks.report, blocks.totals, blocks.by_movement, blocks.recent_workouts,
  blocks.trends_link, blocks.form_checks, blocks.plan_summary, blocks.coach_prompt, blocks.shortcuts, blocks.workout_start, blocks.plan_list]);
const blockList = z.array(anyBlock).min(1).max(10);

export const coachChips = ['shorter_today', 'swap_movement', 'explain_plan', 'log_help'] as const;
export const uiSections = z.object({
  navigation,
  home: z.object({ blocks: blockList }).strict(),
  workouts: z.object({ blocks: blockList, session: z.object({ showRestTimer: z.boolean(), showCues: z.boolean() }).strict() }).strict(),
  reports: z.object({ blocks: blockList }).strict(),
  coach: z.object({ inputDefault: z.enum(['text', 'voice']), showQuickChips: z.boolean(), quickChips: uniqueList(z.enum(coachChips), 1, 4),
    showPlanBanner: z.boolean(), density: z.enum(['theme', 'compact', 'comfortable', 'spacious']) }).strict(),
  plans: z.object({ blocks: blockList }).strict(),
  theme: z.object({ preset: z.enum(keys(themePresets)),
    colors: z.object({ primary: hex.nullable(), accent: hex.nullable(), paper: hex.nullable(), surface: hex.nullable() }).strict(),
    corners: z.enum(['sharp', 'balanced', 'pill']), density: z.enum(['compact', 'comfortable', 'spacious']), fontScale: z.enum(['standard', 'large', 'larger']) }).strict(),
}).strict();

const configShape = uiSections.extend({ schema: z.literal(uiConfigSchemaId) }).strict().superRefine((config, ctx) => {
  const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });
  const items = config.navigation.items, used = items.map(x => x.destination);
  if (new Set(used).size !== used.length) issue(['navigation', 'items'], 'duplicate_destination');
  if (!used.includes('home')) issue(['navigation', 'items'], 'home_required');
  if (used.filter(x => destinations[x].kind === 'screen').length < 2) issue(['navigation', 'items'], 'two_screens_required');
  const labels = items.map(x => (x.label ?? destinations[x.destination].label).normalize('NFC').toLocaleLowerCase('en'));
  if (new Set(labels).size !== labels.length) issue(['navigation', 'items'], 'duplicate_label');
  for (const screen of ['home', 'workouts', 'reports', 'plans'] as const) {
    const list = config[screen].blocks, rules = screenRules[screen], path = [screen, 'blocks'];
    if (new Set(list.map(x => x.id)).size !== list.length) issue(path, 'duplicate_block_id');
    if (list.every(x => x.hidden)) issue(path, 'visible_block_required');
    const count = new Map<BlockType, number>();
    list.forEach((x, index) => {
      const n = (count.get(x.type) ?? 0) + 1, max = rules.allowed[x.type]; count.set(x.type, n);
      if (max === undefined) issue([...path, index], 'block_not_allowed'); else if (n > max) issue([...path, index], 'too_many_of_block');
      if (rules.locked.includes(x.type) && x.hidden) issue([...path, index, 'hidden'], 'locked_block_hidden');
      if (x.type === 'report') {
        if (x.settings.maxReports > x.settings.reportTypes.length) issue([...path, index, 'settings', 'maxReports'], 'more_than_selected');
        if (x.settings.range !== 'weekly' && x.settings.reportTypes.includes('movement_balance')) issue([...path, index, 'settings', 'reportTypes'], 'movement_balance_weekly_only');
      }
    });
    for (const type of rules.locked) if (!count.has(type)) issue(path, 'locked_block_missing');
  }
  for (const f of contrastFailures(config.theme)) issue(['theme', 'colors', f.field], `contrast:${f.id}`);
});

// Check the submitted JSON before strict parsing can discard oversized unknown fields.
const boundedConfig = z.unknown().refine(value => Buffer.byteLength(JSON.stringify(value) ?? '') <= uiConfigMaxBytes,
  { message: 'config_too_large' });
export const uiCustomizationConfig = boundedConfig.pipe(configShape);
export type UiCustomizationConfig = z.infer<typeof uiCustomizationConfig>;
export type UiSection = keyof z.infer<typeof uiSections>;

/** Whole sections only; at least one. Each section sent replaces the stored section. */
export const uiConfigPatch = uiSections.partial().extend({ expectedRevision: z.number().int().nonnegative() }).strict()
  .refine(x => Object.keys(x).length > 1, { message: 'section_required' });

export const uiConfigReset = z.object({ expectedRevision: z.number().int().nonnegative() }).strict();
export const uiConfigPut = uiConfigReset.extend({ config: uiCustomizationConfig });
