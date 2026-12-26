import { uiConfigSchemaId, type DestinationId, type UiCustomizationConfig } from './schemas.js';

export function defaultUiCustomizationConfig(appMode: 'basic' | 'advanced'): UiCustomizationConfig {
  const advanced = appMode === 'advanced';
  const nav = (destination: DestinationId) => ({ destination, label: null, icon: null });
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
