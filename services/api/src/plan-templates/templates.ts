// Starter programs: static content written only from the public seed movements, with invented names.
// A program is read-only data; the app turns each session into a plan through the existing plan create route.
export type PlanTemplateLevel = 'new' | 'returning' | 'regular';
export type PlanTemplateItem = Readonly<{ exerciseId: string; setTarget: number; repMin: number; repMax: number }>;
export type PlanTemplateSession = Readonly<{ name: string; items: readonly PlanTemplateItem[] }>;
export type PlanTemplate = Readonly<{
  id: string; name: string; level: PlanTemplateLevel; daysPerWeek: number; minutes: number;
  equipment: readonly string[]; sessions: readonly PlanTemplateSession[];
}>;

const item = (exerciseId: string, setTarget: number, repMin: number, repMax: number): PlanTemplateItem =>
  Object.freeze({ exerciseId, setTarget, repMin, repMax });
const session = (name: string, ...items: PlanTemplateItem[]): PlanTemplateSession =>
  Object.freeze({ name, items: Object.freeze(items) });
const template = (value: Omit<PlanTemplate, 'equipment' | 'sessions'> & { equipment: string[]; sessions: PlanTemplateSession[] }): PlanTemplate =>
  Object.freeze({ ...value, equipment: Object.freeze(value.equipment), sessions: Object.freeze(value.sessions) });

export const planTemplates: readonly PlanTemplate[] = Object.freeze([
  template({
    id: 'steady-start', name: 'Steady Start', level: 'new', daysPerWeek: 2, minutes: 25, equipment: ['Dumbbells'],
    sessions: [
      session('Start A', item('goblet-squat', 2, 8, 10), item('floor-press', 2, 8, 10), item('supported-row', 2, 8, 10)),
      session('Start B', item('dumbbell-hinge', 2, 8, 10), item('floor-press', 2, 8, 10), item('supported-row', 2, 8, 10)),
    ],
  }),
  template({
    id: 'three-day-build', name: 'Three-Day Build', level: 'returning', daysPerWeek: 3, minutes: 40, equipment: ['Dumbbells'],
    sessions: [
      session('Build A', item('goblet-squat', 3, 8, 10), item('floor-press', 3, 8, 10), item('supported-row', 3, 8, 12)),
      session('Build B', item('dumbbell-hinge', 3, 8, 10), item('floor-press', 3, 6, 8), item('calf-raise', 2, 10, 15)),
      session('Build C', item('goblet-squat', 3, 6, 8), item('supported-row', 3, 8, 12), item('dumbbell-hinge', 2, 8, 10)),
    ],
  }),
  template({
    id: 'four-day-split', name: 'Four-Day Split', level: 'regular', daysPerWeek: 4, minutes: 45, equipment: ['Dumbbells', 'Bodyweight'],
    sessions: [
      session('Lower A', item('goblet-squat', 4, 6, 8), item('dumbbell-hinge', 3, 8, 10), item('calf-raise', 3, 10, 15)),
      session('Upper A', item('floor-press', 4, 6, 8), item('supported-row', 4, 8, 10)),
      session('Lower B', item('dumbbell-hinge', 4, 6, 8), item('goblet-squat', 3, 8, 12), item('calf-raise', 3, 12, 20)),
      session('Upper B', item('supported-row', 4, 6, 8), item('floor-press', 3, 8, 12)),
    ],
  }),
]);
