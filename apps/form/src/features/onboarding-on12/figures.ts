import { MOVES, type MoveId } from './body/moves';

/** Whether the 3D person can show exactly this movement. There is never a stand-in. */
export const hasFigure = (id: string | null): id is MoveId => id !== null && MOVES.some((m) => m.id === id);
