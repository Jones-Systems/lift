// Short ways to say things on these pages.
import { movementById } from '../../movements/data/movements';
import { muscles } from '../../movements/data/muscles';
import { totalLifted } from '../../whole/core/facts';
import type { DoneMove, PlannedMove } from '../../whole/core/types';

export type Units = 'lb' | 'kg';
/** "Front thighs, glutes" */
export const partsOf = (id: string, most = 2) => { const m = movementById[id]; if (!m) return ''; const list = [...m.main, ...(m.main.length < 2 ? m.also.slice(0, 1) : [])].slice(0, most).map((x) => muscles[x].short); return [list[0], ...list.slice(1).map((x) => x.toLowerCase())].join(', '); };
/** Everything lifted, as a whole number in the person's own units. */
export const weightOf = (moves: readonly (DoneMove | PlannedMove)[], units: Units) => Math.round(totalLifted(moves) / (units === 'kg' ? 2.205 : 1));
export const comma = (n: number) => n.toLocaleString('en-US');
export const low = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);
export const join = (x: readonly string[], word = 'and') => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} ${word} ${x.at(-1)}`);
export const one = (id: string) => low(movementById[id]?.name ?? 'movement');
