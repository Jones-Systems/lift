import { tokens as v3 } from '../../features/shared/editions.tokens';
import type { Edition } from '../contract';

// Art-only paper colours. The lit, folded and reverse sides stay flat even in motion.
export const inks = v3.athlete satisfies Record<Edition, object>;

export type Inks = typeof inks[Edition];
export const edge = v3.color.edge;
export const cut = { stroke: edge, strokeWidth: v3.stroke.cut, strokeLinejoin: 'round' } as const;
