import type { ReactNode } from 'react';
import type { Move } from '../contract';
import { AthleteGrip, workoutGrip } from './grip';

export function PlannedGrip({ move, children }: { move?: Move; children: ReactNode }) {
  const grip = move ? workoutGrip(move.movement, move.id, move.name, move.weighted ? move.kg : 0) : 'standard';
  return <AthleteGrip.Provider value={grip}>{children}</AthleteGrip.Provider>;
}
