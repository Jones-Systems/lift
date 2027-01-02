// What someone agrees to: the plan that follows their answers, with any movement they would rather keep left as it was.
import { addDays, longDay, shortDate, TODAY } from '../../whole/core/dates';
import type { Facts } from '../../whole/core/types';
import { ease } from '../../movements/figure/poses';
import type { CheckId } from '../checks';
import type { Answer, SaidAll } from '../results';
import { applied, keptOf } from '../useCheck';

type More = { /** Movements left as they were, by library id. */ stays?: string[]; /** The answers the plan was made from. */ from?: string; /** They didn't feel steady today. */ steady?: boolean; /** The day they felt unwell. The check waits until another day. */ unwellOn?: string };
export const moreOf = (f: Pick<Facts, 'areas'>) => keptOf(f).more as More;
/** Takes up the results, apart from what stays. */
export function agreed(f: Facts, stays: readonly string[]): Facts {
  const before = keptOf(f).before ?? f.workouts, next = applied(f), k = keptOf(next);
  const workouts = next.workouts.map((w) => { const old = before.find((x) => x.id === w.id); return w.done || !old ? w : { ...w, moves: w.moves.map((m) => { const was = old.moves.find((x) => x.key === m.key); return was && stays.includes(was.id) ? was : m; }) }; });
  return { ...next, workouts, areas: { ...next.areas, check: { ...next.areas.check, more: { ...k.more, stays: [...stays], from: JSON.stringify(k.said) } } } };
}
/** An answer was put right after the plan took it up. */
export const answersMoved = (f: Pick<Facts, 'areas'>) => { const k = keptOf(f), from = moreOf(f).from; return k.applied && !!from && from !== JSON.stringify(k.said); };
export const sayDate = (iso: string) => `${longDay(iso)}, ${shortDate(iso).replace(' ', '\u00a0')}`;
export const weeksFrom = (days: number) => addDays(TODAY, days);

/** Where in the loop the person shows someone's own answer, for the two movements where the pose can. */
export function poseFor(id: CheckId, a?: Answer): number | undefined {
  const lift = id === 'hips' ? { level: 0.93, below: 0.7 }[String(a)] : id === 'shoulders' ? { near: 0.95, far: 0.86 }[String(a)] : undefined; if (!lift) return undefined;
  let low = 0.03, high = 0.3; for (let i = 0; i < 20; i += 1) { const mid = (low + high) / 2; if (ease(mid, 0.03, 0.3) < lift) low = mid; else high = mid; } return low;
}
export const nothingSaid = (said: SaidAll) => !Object.values(said).some((x) => x?.state === 'done');
