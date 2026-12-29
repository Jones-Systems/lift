// iPhone and tests: the live person is WebGL2 and only runs on web (Turntable.web.tsx), so the still picture stays.
import { useEffect } from 'react';
import type { MoveId } from './moves';
import type { StageProps } from './stage';

export function Turntable({ onLive }: StageProps): null {
  useEffect(() => { onLive?.(false); }, [onLive]);
  return null;
}
export function warmAthlete(_moves: readonly MoveId[]): void {}
export const athleteLoaded = () => false;
export const useAthleteLoaded = () => false;
