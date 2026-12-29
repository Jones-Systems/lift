import type { MoveId } from './moves';
import type { Age } from './tokens';

/** Pictures of the live person: the start of each movement and its middle. */
export const STILLS: Partial<Record<Age, Partial<Record<MoveId, readonly [start: number, middle: number]>>>> = {};
