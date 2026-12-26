import type { UiCustomizationConfig } from '../../../api/uiCustomization';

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
