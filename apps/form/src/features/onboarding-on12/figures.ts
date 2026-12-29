import { MOVES, type MoveId } from './body/moves';
import type { Age } from './body/tokens';
import type { Slot } from './model';

/** Whether the 3D person can show exactly this movement. There is never a stand-in. */
export const hasFigure = (id: string | null): id is MoveId => id !== null && MOVES.some((m) => m.id === id);

/** Two people share the movements between them, the same one for the same part each time. Nobody is matched to an answer. */
export const personFor = (slot: Slot): Age => (slot === 'push' || slot === 'pull' || slot === 'shoulders' ? 'younger' : 'older');
