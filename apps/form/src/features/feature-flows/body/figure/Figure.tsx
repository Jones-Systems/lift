// The body on iPhone and in tests: pictures of the same 3D body. The live body is WebGL2 and only runs on web (Figure.web.tsx).
import { useEffect, useRef } from 'react';
import { Stills } from './Stills';
import type { FigureProps } from './types';

export function Figure(props: FigureProps) {
  const ready = useRef(props.onReady);
  useEffect(() => { ready.current?.(); }, []);
  return <Stills {...props} />;
}
