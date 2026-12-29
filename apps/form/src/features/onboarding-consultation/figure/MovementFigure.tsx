// The figure on iPhone and in tests. The live body needs WebGL2, which only the web version has (MovementFigure.web.tsx).
import { useEffect, useRef } from 'react';
import type { MovementFigureProps } from './props';

export function MovementFigure({ onUnavailable }: MovementFigureProps) {
  const tell = useRef(onUnavailable); tell.current = onUnavailable;
  useEffect(() => { tell.current?.(); }, []);
  return null;
}
