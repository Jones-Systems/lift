// Which movements the 3D person can show. The catalogue itself lives with the figure.
import anatomy from '../../../assets/figure/anatomy.json';

export const FIGURES: ReadonlySet<string> = new Set<string>();
export const FIGURE_CREDIT: string = (anatomy as { attribution?: string }).attribution ?? '';
