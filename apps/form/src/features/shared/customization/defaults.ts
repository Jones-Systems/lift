import type { UiBlock, UiCustomizationConfig } from '../../../api/uiCustomization';

// Mobile's local v1 defaults also supply the untouched layout while the account read is pending.
export const uiConfigSchemaId = 'form.ui-customization/v1';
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
export type DestinationId = keyof typeof destinations | 'history' | `screen:${string}`;
export const v2SchemaId = 'form.ui-customization/v2';
export const defaultAppearance = { experience: 'friendly', figure: 'illustrated', lettering: 'casual' } as const;
export function targetFor(id: DestinationId, screens: UiCustomizationConfig['screens']) {
  if (id === 'history') return { kind: 'screen', label: 'History', icon: 'list-checks' } as const;
  if (Object.hasOwn(destinations, id)) return destinations[id as keyof typeof destinations];
  const screen = screens?.find(screen => 'screen:' + screen.id === id);
  return screen && { kind: 'screen' as const, label: screen.title, icon: screen.icon };
}
export const defaultDestinations = ['home', 'plans', 'workouts', 'coach', 'reports'] as const;

/** Project a saved layout for this build only. Keep the original for other clients and later releases. */
export function freeTrainingLayout(config: UiCustomizationConfig, mode: 'basic' | 'advanced'): UiCustomizationConfig {
  const defaults = defaultUiConfig(mode);
  const available = (blocks: UiBlock[]) => blocks.flatMap((block): UiBlock[] => {
    if (block.type === 'coach_prompt') return [];
    if (block.type !== 'shortcuts') return [block];
    const items = block.settings.items.filter(item => item !== 'community' && item !== 'activity');
    return items.length ? [{ ...block, settings: { items } }] : [];
  });
  const visible = (block: UiBlock) => !block.hidden;
  const home = available(config.home.blocks);
  const layout = config.screens ? {
    ...config, screens: config.screens.map(screen => ({ ...screen, blocks: available(screen.blocks) }))
      .filter(screen => screen.blocks.some(visible)),
  } : config;
  const items = config.navigation.items.filter(item => item.destination !== 'coach' && targetFor(item.destination, layout.screens));
  const coreTabs = items.some(item => item.destination === 'workouts') && items.some(item => item.destination === 'reports');
  return {
    ...layout,
    navigation: { items: coreTabs ? items : defaults.navigation.items.filter(item => item.destination !== 'coach') },
    home: { blocks: home.some(visible) ? home : available(defaults.home.blocks) },
    reports: config.reports.blocks.some(block => visible(block) && block.type === 'recent_workouts')
      || (coreTabs && items.some(item => item.destination === 'history')) ? config.reports : defaults.reports,
  };
}

export function defaultUiConfig(appMode: 'basic' | 'advanced'): UiCustomizationConfig {
  const advanced = appMode === 'advanced';
  const nav = (destination: DestinationId) => ({ destination, label: null, icon: null });
  return {
    schema: uiConfigSchemaId,
    navigation: { items: defaultDestinations.map(nav) },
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
