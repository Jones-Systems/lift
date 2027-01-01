// The stage on iPhone and in tests: pictures of the 3D body. The live body is WebGL2 and only runs on web (Stage.web.tsx).
import { useEffect } from 'react';
import type { StageProps } from './stageProps';
import { Stills } from './Stills';

export function Stage({ move, world, top, bottom, label, testID, onLive }: StageProps) {
  useEffect(() => { onLive?.(false); }, [onLive]);
  return <Stills move={move} world={world} top={top} bottom={bottom} label={label} testID={testID} pair />;
}
