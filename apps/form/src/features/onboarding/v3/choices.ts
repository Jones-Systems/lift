// Multi-select rules for the v3 question screens (pure). Each result says whether the selection really changed
// (a selection haptic fires only then) and whether the tap was refused (a cap, which shakes and warns instead).
import { AREAS, EQUIPMENT, GOALS, MAX_GOALS, type InjuryArea } from '../model';

const GOAL_KEYS: ReadonlySet<string> = new Set(GOALS.map(goal => goal.key));
const EQUIPMENT_KEYS: ReadonlySet<string> = new Set(EQUIPMENT.map(item => item.key));
const AREA_KEYS: ReadonlySet<string> = new Set(AREAS.map(area => area.key));
export const BODYWEIGHT = 'bodyweight';

export type GoalToggle = { goals: string[]; changed: boolean; refused: boolean };

/** Up to three goals. A fourth, unselected tap is refused with no change; deselecting always works. */
export function toggleGoal(goals: readonly string[], key: string): GoalToggle {
  if (!GOAL_KEYS.has(key)) return { goals: [...goals], changed: false, refused: false };
  if (goals.includes(key)) return { goals: goals.filter(goal => goal !== key), changed: true, refused: false };
  if (goals.length >= MAX_GOALS) return { goals: [...goals], changed: false, refused: true };
  return { goals: [...goals, key], changed: true, refused: false };
}

export type EquipmentToggle = { equipment: string[]; changed: boolean };

/** Body weight only replaces every other item, and any other item replaces it. */
export function toggleEquipment(selected: readonly string[], key: string): EquipmentToggle {
  if (!EQUIPMENT_KEYS.has(key)) return { equipment: [...selected], changed: false };
  if (selected.includes(key)) return { equipment: selected.filter(item => item !== key), changed: true };
  if (key === BODYWEIGHT) return { equipment: [BODYWEIGHT], changed: true };
  return { equipment: [...selected.filter(item => item !== BODYWEIGHT), key], changed: true };
}

export type AreaToggle = { areas: InjuryArea[]; changed: boolean };

/** Work-around chips: any number, in the order they were picked. */
export function toggleArea(areas: readonly InjuryArea[], key: string): AreaToggle {
  if (!AREA_KEYS.has(key)) return { areas: [...areas], changed: false };
  const area = key as InjuryArea;
  return areas.includes(area)
    ? { areas: areas.filter(item => item !== area), changed: true }
    : { areas: [...areas, area], changed: true };
}

/** The goal echo shown while a goal is the most recent selection. */
export function goalEcho(key: string | null): string | null {
  return GOALS.find(goal => goal.key === key)?.echo ?? null;
}
