// iPhone and tests: the live person is WebGL2 and only runs on web (Turntable.web.tsx), so the still picture stays.
import { useEffect } from 'react';
import type { StageProps } from './stage';

export function Turntable({ onLive }: StageProps): null {
  useEffect(() => { onLive?.(false); }, [onLive]);
  return null;
}
export const useAthleteLoaded = () => false;
