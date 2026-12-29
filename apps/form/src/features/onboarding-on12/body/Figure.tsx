// The person on iPhone and in tests: a picture of the 3D body. The live one is WebGL2 and only runs on web (Figure.web.tsx).
import { useEffect } from 'react';
import type { FigureProps } from './figureProps';
import { Still } from './Still';

export function Figure({ move, playing, age, label, testID, onLive }: FigureProps) {
  useEffect(() => { onLive?.(false); }, [onLive]);
  return <Still move={move} age={age} middle={playing} label={label} testID={testID} />;
}
