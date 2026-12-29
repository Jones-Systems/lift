// The stage on a phone app and in tests: a picture of the body. The live body is WebGL2 and only runs on web (BodyStage.web.tsx).
import { useEffect } from 'react';
import type { BodyStageProps } from './stageProps';
import { Stills } from './Stills';

export { FIGURE_CREDIT } from './credit';

export function BodyStage(props: BodyStageProps) {
  const { onLive } = props;
  useEffect(() => { onLive?.(false); }, [onLive]);
  return <Stills {...props} />;
}
