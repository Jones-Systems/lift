// The moving figure, started late. Waking the live body takes a moment, so a screen that is still arriving or a row that is
// still opening shows the picture of the same position first and stays smooth.
import { useEffect, useState } from 'react';
import { Figure, type FigureProps } from './body';
import { TIME } from './plan-tokens';

/** True once the screen has finished arriving. */
export function useArrived(): boolean {
  const [there, setThere] = useState(false);
  useEffect(() => { const id = setTimeout(() => setThere(true), TIME.arrive); return () => clearTimeout(id); }, []);
  return there;
}
/** Each movement gets its own figure. One picture of it stands there from the start and stays until the live body has drawn its first frame. */
export function LateFigure(props: FigureProps & { live: boolean }) {
  return <Figure key={props.move} {...props} />;
}
