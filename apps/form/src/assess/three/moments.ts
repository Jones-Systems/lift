// More made-up moments for this version: one side done, a check that is due again, and a new check beside the old one.
import type { Facts } from '../../whole/core/types';
import { moments as shared, sampleSaid } from '../moments';
import type { Answer } from '../results';
import { keptOf, type Kept } from '../useCheck';
import { again, type More } from './useMap';

const keep = (f: Facts, p: Partial<Kept>): Facts => ({ ...f, areas: { ...f.areas, check: { ...keptOf(f), ...p } } }), FIRST = '2026-12-02', sides = (left: Answer, right: Answer) => ({ state: 'done' as const, left, right });
const { state: _done, ...given } = { ...sides('fist', 'unsure'), right: undefined };
export const moments: Record<string, (f: Facts) => Facts> = {
  /** Their left knee is done, their right one isn't. */ half: (f) => keep(shared.part(f), { said: { shoulders: sampleSaid.shoulders }, more: { drafts: { ankles: { step: 'try', side: 'right', ...given } } } satisfies More as Record<string, unknown> }),
  /** An answer in first launch means: see someone first. */ hold: (f) => { const x = shared.start(f); return { ...x, profile: { ...x.profile, onHold: true } }; },
  /** Not steady today. */ unsteady: (f) => keep(shared.ready(f), { more: { steady: false } }),
  /** Five weeks later, the next check is due. */ due: (f) => keep(shared.applied(f), { finished: FIRST, again: '2027-01-06' }),
  /** Some of it done again, with the earlier answers kept. */ then: (f) => keep(again(keep(shared.applied(f), { finished: FIRST })), { ready: true, said: { shoulders: sides('touch', 'touch'), ankles: sides('fist', 'fingers'), balance: sides(10, 9) } }),
};
