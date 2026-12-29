// The figure where live 3D is not available: iPhone builds and tests. It shows a finished picture of the movement at its most
// telling moment. The live body is index.web.tsx.
import type { MoveFigureProps } from './contract';
import { Standin } from './Standin';
import { Still } from './Still';

export { FIGURE_CREDIT } from './contract';
export type { FigureMove, MoveFigureProps } from './contract';

export function MoveFigure({ move, height, onToggle, tone = 'light', label }: MoveFigureProps) {
  return <Standin height={height} onToggle={onToggle} label={label}><Still move={move} tone={tone} /></Standin>;
}

/** Gets the live figure ready ahead of time. There is none here, so there is nothing to do. */
export function warmFigure(): void {}
