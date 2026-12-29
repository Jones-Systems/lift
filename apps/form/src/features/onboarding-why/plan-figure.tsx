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
export function LateFigure({ live, ...props }: FigureProps & { live: boolean }) {
  return live ? <Figure {...props} /> : <Still {...props} />;
}
