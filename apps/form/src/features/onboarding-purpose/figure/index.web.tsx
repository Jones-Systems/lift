// The moving figure on web. (First version: keeps its place while the live body is being fitted.)
import type { MoveFigureProps } from './contract';
import { Standin } from './Standin';

export { FIGURE_CREDIT } from './contract';
export type { FigureMove, MoveFigureProps } from './contract';

export function MoveFigure({ height, onToggle, label }: MoveFigureProps) {
  return <Standin height={height} onToggle={onToggle} label={label} />;
}
