import { createContext } from 'react';
import type { FigureMovement } from '../../features/shared/illustration';

export type Grip = 'standard' | 'empty' | 'goblet';

// Workouts supply the set load and previews supply the displayed target.
// Figures without either keep their usual equipment, including unweighted squat practice.
export const AthleteGrip = createContext<Grip>('standard');

/** The figure's own patch of floor. Turn it off where the scene already has ground under its feet. */
export const AthleteMat = createContext(true);

export function workoutGrip(movement: FigureMovement | null, id: string, name: string, loadKg?: number): Grip {
  if (loadKg === undefined) return 'standard';
  if (!Number.isFinite(loadKg) || loadKg <= 0) return 'empty';
  const goblet = (value: string) => /^goblet[\s_-]+squat$/i.test(value.trim());
  return movement === 'squat' && (id === 'goblet' || goblet(id) || goblet(name)) ? 'goblet' : 'standard';
}
