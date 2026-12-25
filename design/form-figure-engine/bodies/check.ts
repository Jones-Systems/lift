// The engine's whole-rep audit, asked about a reshaped body. Two of its outlines are written in metres for the figure's own
// trunk and head, so they are moved for the length of one call and then put back.
import { audit, HEAD_OUTLINE, TRUNK_WIDTH, type Audit } from '../../../apps/form/src/features/shared/figure3d/audit';
import type { Exercise } from '../../../apps/form/src/features/shared/figure3d/exercise';
import type { Shaped } from './shape';

export type Check = Audit & { /** Ranges that were written for the standard body, so another body may leave them. */ ranges: string[]; /** Anything else. These must stay empty. */ faults: string[] };
export function checkRep({ body, skin, size }: Shaped, exercise: Exercise): Check {
  const head = HEAD_OUTLINE as unknown as number[][], trunk = TRUNK_WIDTH as unknown as number[][], own = [...head, ...trunk].map((l) => [...l]);
  try {
    head.forEach((l) => { [l[0], l[1]] = skin(l[0], l[1]); }); trunk.forEach((l) => { l[0] = skin(l[0], 0)[0]; l[1] *= size; });
    const result = audit(body, exercise), codes = result.findings.map((f) => f.code);
    return { ...result, ranges: codes.filter((c) => c.startsWith('range:')), faults: codes.filter((c) => !c.startsWith('range:')) };
  } finally { [...head, ...trunk].forEach((l, i) => l.splice(0, l.length, ...own[i])); }
}
