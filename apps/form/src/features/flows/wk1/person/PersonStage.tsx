// Native and tests: the still picture. The live person is WebGL2 and runs on web only (PersonStage.web.tsx).
import { useEffect } from 'react';
import type { StageProps } from './stageProps';
import { Still } from './Still';

export function PersonStage({ move, frames, share, onLive }: StageProps) {
  useEffect(() => { onLive(false); }, [onLive]);
  return <Still move={move} frames={frames} share={share} pair />;
}
