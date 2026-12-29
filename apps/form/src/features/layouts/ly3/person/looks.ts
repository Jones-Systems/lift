// Clothes and light for the 3D person: a plain grey-blue shirt, dark shorts, no mat and no props. Each look belongs to one
// background colour, because the person stands directly on the page.
import type { Look } from '../../../../variants/d/body/looks';
import { CLOTHES, ROOMS, type LookId } from '../tokens';

export type { LookId } from '../tokens';

export const isSplit = (id: LookId): boolean => id.startsWith('split');
const made = new Map<LookId, Look>();
export function lookFor(id: LookId): Look {
  const hit = made.get(id); if (hit) return hit; const r = ROOMS[id];
  const look: Look = {
    sky: r.sky, disc: r.rim, mat: r.sky[1], matEdge: r.sky[1], main: [r.mark, r.mark, r.mark], help: [r.mark, r.mark, r.mark], halo: [r.mark, r.mark],
    ...CLOTHES,
    shadeTint: r.tint, shadow: r.shadow, shade: r.shade,
  };
  made.set(id, look); return look;
}
