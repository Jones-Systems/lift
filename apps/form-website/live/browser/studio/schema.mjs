import { contrastFailures, themePresets } from './theme.mjs';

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
};
export const iconIds = ['house', 'sun', 'dumbbell', 'activity', 'timer', 'calendar', 'calendar-days', 'calendar-check', 'list', 'list-checks',
  'clipboard-list', 'message-circle', 'sparkles', 'chart-no-axes-combined', 'trending-up', 'target', 'star', 'heart', 'zap', 'user-round'];

/** Allowed block types with the most of each per screen. `locked` blocks are always present and visible. */
export const screenRules = {
  home:     { allowed: { greeting: 1, workout: 2, report: 2, recent_workouts: 1, plan_summary: 1, coach_prompt: 1, shortcuts: 1 }, locked: [] },
  workouts: { allowed: { workout_start: 1, workout: 2, recent_workouts: 1, plan_summary: 1 }, locked: ['workout_start'] },
  reports:  { allowed: { report: 4, totals: 1, by_movement: 1, recent_workouts: 1, trends_link: 1, form_checks: 1 }, locked: [] },
  plans:    { allowed: { plan_list: 1, workout: 1 }, locked: ['plan_list'] },
};

const nav = destination => ({ destination, label: null, icon: null });
export function defaultUiConfig(appMode = 'basic') {
  const advanced = appMode === 'advanced';
  return {
    schema: uiConfigSchemaId,
    navigation: { items: [nav('home'), nav('plans'), nav('workouts'), nav('coach'), nav('reports')] },
    home: { blocks: [
      { id: 'greeting', type: 'greeting', hidden: false, settings: { showIllustration: true } },
      { id: 'workout', type: 'workout', hidden: false, settings: { viewMode: 'today_card', listDays: 7 } },
      { id: 'week', type: 'report', hidden: !advanced, settings: { range: 'weekly', viewMode: 'compact', reportTypes: ['workouts_completed', 'confirmed_sets'], maxReports: 2 } },
      { id: 'shortcuts', type: 'shortcuts', hidden: false, settings: { items: ['activity', 'community', 'body'] } },
    ] },
    workouts: { blocks: [{ id: 'start', type: 'workout_start', hidden: false, settings: {} }], session: { showRestTimer: true, showCues: true } },
    reports: { blocks: [
      { id: 'totals', type: 'totals', hidden: false, settings: {} },
      { id: 'weeks', type: 'report', hidden: !advanced, settings: { range: 'weekly', viewMode: 'chart', reportTypes: ['workouts_completed'], maxReports: 1 } },
      { id: 'movements', type: 'by_movement', hidden: !advanced, settings: {} },
      { id: 'trends', type: 'trends_link', hidden: false, settings: {} },
      { id: 'checks', type: 'form_checks', hidden: false, settings: {} },
      { id: 'recent', type: 'recent_workouts', hidden: false, settings: { count: 3 } },
    ] },
    coach: { inputDefault: 'text', showQuickChips: false, quickChips: ['shorter_today', 'swap_movement', 'explain_plan'], showPlanBanner: false, density: 'theme' },
    plans: { blocks: [{ id: 'plans', type: 'plan_list', hidden: false, settings: {} }] },
    theme: { preset: 'open_mat', colors: { primary: null, accent: null, paper: null, surface: null }, corners: 'pill', density: 'comfortable', fontScale: 'standard' },
  };
}

export const reportTypes = ['workouts_completed', 'confirmed_sets', 'repetitions', 'volume', 'estimated_strength',
  'personal_records', 'movement_balance', 'streak'];
export const coachChips = ['shorter_today', 'swap_movement', 'explain_plan', 'log_help'];
export const shortcuts = ['activity', 'community', 'body', 'plans', 'exercises', 'calendar'];
export const webShortcuts = { plans: 'Plans', exercises: 'Exercises', calendar: 'Calendar' };
export const ranges = ['weekly', 'monthly', '90d'];
export const views = ['today_card', 'calendar_week', 'calendar_month', 'list'];
export const densities = ['compact', 'comfortable', 'spacious'];

export function createBlock(type, id = type) {
  const settings = {
    greeting: { showIllustration: true },
    workout: { viewMode: 'today_card', listDays: 7 },
    report: { range: 'weekly', viewMode: 'cards', reportTypes: reportTypes.slice(0, 2), maxReports: 2 },
    recent_workouts: { count: 3 }, plan_summary: { showMovements: true },
    coach_prompt: { style: 'banner' }, shortcuts: { items: shortcuts.slice(0, 3) },
  };
  return { type, id, hidden: false, settings: settings[type] ?? {} };
}

export const layoutPresets = {
  form_default: 'Form default', simple: 'Simple', numbers_first: 'Numbers first',
  coach_led: 'Coach led', planner: 'Planner',
};

export function layoutConfig(name, appMode = 'basic') {
  if (!Object.hasOwn(layoutPresets, name)) throw new RangeError('Unknown layout');
  const config = defaultUiConfig(name === 'numbers_first' ? 'advanced' : appMode);
  const home = (...types) => { config.home.blocks = types.map(type => createBlock(type)); };
  const tabs = (...items) => { config.navigation.items = items.map(nav); };
  switch (name) {
    case 'simple':
      home('greeting', 'workout');
      tabs('home', 'workouts', 'coach');
      config.reports.blocks = [createBlock('totals')];
      config.theme.preset = 'lagoon';
      break;
    case 'numbers_first':
      home('report', 'workout', 'recent_workouts');
      tabs('home', 'reports', 'workouts', 'plans', 'coach');
      config.theme.preset = 'big_sky';
      break;
    case 'coach_led':
      home('coach_prompt', 'workout', 'plan_summary');
      tabs('home', 'coach', 'workouts', 'reports');
      Object.assign(config.coach, { showQuickChips: true, showPlanBanner: true });
      config.theme.preset = 'grape';
      break;
    case 'planner':
      home('plan_summary', 'workout', 'shortcuts');
      config.home.blocks[1].settings.viewMode = 'calendar_week';
      tabs('home', 'plans', 'calendar', 'workouts', 'reports');
      config.theme.preset = 'meadow';
  }
  return config;
}

const bool = value => typeof value === 'boolean';
const oneOf = values => value => values.includes(value);
const integer = max => value => Number.isInteger(value) && value >= 1 && value <= max;
const unique = values => value => Array.isArray(value) && value.length >= 1 &&
  value.length <= values.length && value.every(oneOf(values)) && new Set(value).size === value.length;
const color = value => value === null || (typeof value === 'string' && /^#[0-9a-f]{6}$/.test(value));
const segmenter = new Intl.Segmenter('en');
function validLabel(value) {
  if (value === null) return true;
  if (!value || typeof value !== 'string' || value.trim() !== value ||
      /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(value) || /\p{Cf}/u.test(value.replaceAll('\u200d', ''))) return false;
  return [...segmenter.segment(value)].length <= 10;
}
const blockSettings = {
  greeting: { showIllustration: bool }, workout: { viewMode: oneOf(views), listDays: oneOf([7, 14, 28]) },
  report: { range: oneOf(ranges), viewMode: oneOf(['cards', 'chart', 'compact']),
    reportTypes: unique(reportTypes), maxReports: integer(4) },
  totals: {}, by_movement: {}, trends_link: {}, form_checks: {}, workout_start: {}, plan_list: {},
  recent_workouts: { count: integer(5) }, plan_summary: { showMovements: bool },
  coach_prompt: { style: oneOf(['banner', 'compact']) }, shortcuts: { items: unique(shortcuts) },
};
const themeFields = {
  preset: oneOf(Object.keys(themePresets)), colors: { primary: color, accent: color, paper: color, surface: color },
  corners: oneOf(['sharp', 'balanced', 'pill']), density: oneOf(densities), fontScale: oneOf(['standard', 'large', 'larger']),
};
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const shape = {
  schema: oneOf([uiConfigSchemaId]), navigation: { items: Array.isArray },
  home: { blocks: Array.isArray }, reports: { blocks: Array.isArray }, plans: { blocks: Array.isArray },
  workouts: { blocks: Array.isArray, session: { showRestTimer: bool, showCues: bool } },
  coach: { inputDefault: oneOf(['text', 'voice']), showQuickChips: bool, quickChips: unique(coachChips),
    showPlanBanner: bool, density: oneOf(['theme', ...densities]) }, theme: themeFields,
};

function checkObject(value, fields, path, issue) {
  if (!record(value)) return issue(path, 'invalid_object');
  for (const key of Object.keys(value)) if (!Object.hasOwn(fields, key)) issue([...path, key], 'Unrecognized key');
  for (const [key, rule] of Object.entries(fields)) {
    const field = [...path, key];
    if (typeof rule !== 'function') checkObject(value[key], rule, field, issue);
    else if (!rule(value[key])) {
      const message = rule === validLabel ? 'label_format' : rule === color ? 'must match #rrggbb' : 'invalid_value';
      issue(field, message);
    }
  }
}

function checkTabs(items, issue) {
  const path = ['navigation', 'items'];
  if (items.length < 2) issue(path, '>=2');
  if (items.length > 6) issue(path, '<=6');
  const used = new Set(), labels = new Set();
  let screens = 0;
  items.forEach((item, index) => {
    checkObject(item, { destination: oneOf(Object.keys(destinations)), label: validLabel,
      icon: oneOf([null, ...iconIds]) }, [...path, index], issue);
    if (!Object.hasOwn(destinations, item?.destination)) return;
    const destination = destinations[item.destination];
    if (destination.kind === 'screen') screens++;
    if (used.has(item.destination)) issue(path, 'duplicate_destination');
    used.add(item.destination);
    const label = item.label ?? destination.label;
    if (typeof label !== 'string') return;
    const normalized = label.normalize('NFC').toLocaleLowerCase('en');
    if (labels.has(normalized)) issue(path, 'duplicate_label');
    labels.add(normalized);
  });
  if (!used.has('home')) issue(path, 'home_required');
  if (screens < 2) issue(path, 'two_screens_required');
}

function checkStack(screen, blocks, issue) {
  const path = [screen, 'blocks'], { allowed, locked } = screenRules[screen];
  if (blocks.length < 1 || blocks.length > 10) issue(path, 'block_count');
  if (blocks.every(block => block?.hidden)) issue(path, 'visible_block_required');
  const ids = new Set(), counts = new Map();
  blocks.forEach((block, index) => {
    const at = [...path, index];
    checkObject(block, { id: id => typeof id === 'string' && /^[a-z0-9][a-z0-9_-]{0,39}$/.test(id),
      type: oneOf(Object.keys(blockSettings)), hidden: bool, settings: record }, at, issue);
    if (!record(block)) return;
    const { id, type, hidden, settings } = block;
    if (ids.has(id)) issue(path, 'duplicate_block_id');
    ids.add(id);
    counts.set(type, (counts.get(type) ?? 0) + 1);
    if (!Object.hasOwn(allowed, type)) issue(at, 'block_not_allowed');
    else if (counts.get(type) > allowed[type]) issue(at, 'too_many_of_block');
    if (hidden && locked.includes(type)) issue([...at, 'hidden'], 'locked_block_hidden');
    if (Object.hasOwn(blockSettings, type)) checkObject(settings, blockSettings[type], [...at, 'settings'], issue);
    if (type !== 'report' || !Array.isArray(settings?.reportTypes)) return;
    if (settings.maxReports > settings.reportTypes.length) issue([...at, 'settings', 'maxReports'], 'more_than_selected');
    if (settings.range !== 'weekly' && settings.reportTypes.includes('movement_balance')) {
      issue([...at, 'settings', 'reportTypes'], 'movement_balance_weekly_only');
    }
  });
  for (const type of locked) if (!counts.has(type)) issue(path, 'locked_block_missing');
}

/** Matches the API's field issue format. A valid config has no issues. */
export function validateUiConfig(config) {
  const errors = [];
  const issue = (path, message) => errors.push({ path, message });
  if (new TextEncoder().encode(JSON.stringify(config)).length > uiConfigMaxBytes) return [{ path: [], message: 'config_too_large' }];
  checkObject(config, shape, [], issue);
  if (Array.isArray(config?.navigation?.items)) checkTabs(config.navigation.items, issue);
  for (const screen of Object.keys(screenRules)) {
    if (Array.isArray(config?.[screen]?.blocks)) checkStack(screen, config[screen].blocks, issue);
  }
  if (!errors.some(error => error.path[0] === 'theme')) {
    if (record(config?.theme)) for (const fail of contrastFailures(config.theme)) issue(['theme', 'colors', fail.field], 'contrast:' + fail.id);
  }
  return errors;
}
