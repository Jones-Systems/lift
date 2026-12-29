// The moving figure where live 3D is not available: iPhone builds and tests. It keeps its place on the page and says what
// it stands for. The live body is index.web.tsx.
import type { MoveFigureProps } from './contract';
import { Standin } from './Standin';

export { FIGURE_CREDIT } from './contract';
export type { FigureMove, MoveFigureProps } from './contract';

export function MoveFigure({ height, onToggle, label }: MoveFigureProps) {
  return <Standin height={height} onToggle={onToggle} label={label} />;
}

/** Gets the live figure ready ahead of time. There is none here, so there is nothing to do. */
export function warmFigure(): void {}
