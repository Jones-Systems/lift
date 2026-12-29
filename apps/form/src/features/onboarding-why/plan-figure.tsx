// The moving figure, started late. Waking the live body takes a moment, so a screen that is still arriving shows the
// picture of the same position first and stays smooth.
import { useEffect, useState } from 'react';
import { Figure, type FigureProps } from './body';
import { Still } from './body/Still';
import { TIME } from './plan-tokens';

/** True once the screen has finished arriving. */
export function useArrived(): boolean {
  const [there, setThere] = useState(false);
  useEffect(() => { const id = setTimeout(() => setThere(true), TIME.arrive); return () => clearTimeout(id); }, []);
  return there;
}
/** Each movement gets its own figure: until the live body is ready for it, the picture of that movement stands there, never the last one. */
export function LateFigure({ live, ...props }: FigureProps & { live: boolean }) {
  return live ? <Figure key={props.move} {...props} /> : <Still {...props} />;
}
