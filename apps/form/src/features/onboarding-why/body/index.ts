// The 3D person of this onboarding. Everything the rest of the feature may use is exported here.
import anatomy from '../../../../assets/figure/anatomy.json';

export { Figure, prepareFigure } from './Figure';
export type { FigureProps } from './figureProps';
export { cuesOf, FIGURE_MOVES, farOf, moveName, type FigureMoveId } from './moves';

/** The body model and the movements are both built on this anatomy. Show it wherever the figure appears. */
export const FIGURE_CREDIT: string = `3D body: ${anatomy.body}. Muscles: ${anatomy.attribution}.`;
