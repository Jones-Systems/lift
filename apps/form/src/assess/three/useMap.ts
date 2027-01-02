// What the map knows on top of the shared check: someone not steady today, an answer that is half given, and the earlier check beside a new one.
import { useMemo } from 'react';
import { useForm } from '../../whole/core/store';
import type { Facts } from '../../whole/core/types';
import { checks, type CheckId, type Side } from '../checks';
import type { Change, Said, SaidAll } from '../results';
import { applied, keptOf, useCheck } from '../useCheck';

export type Step = 'about' | 'camera' | 'how' | 'try' | 'count' | 'answer' | 'more' | 'after' | 'where' | 'ways' | 'easier' | 'unseen';
/** An answer on its way: what was given so far and where to go on. */
export type Draft = Partial<Omit<Said, 'state'>> & { step: Step; side: Side; easier?: boolean };
export type More = { steady?: boolean; drafts?: Partial<Record<CheckId, Draft>>; /** Movements they chose to leave as they were. */ keep?: string[]; /** The check before this one. */ earlier?: SaidAll; earlierOn?: string; scan?: 'found' | 'nothing' };
export const moreOf = (f: Pick<Facts, 'areas'>) => keptOf(f).more as More;
/** The plan takes up the results, without the movements someone wants left as they were. */
export function takeUp(f: Facts, changes: readonly Change[], keep: readonly string[]): Facts {
  const next = applied(f), back = changes.filter((c) => keep.includes(c.from.key)); if (!back.length) return next;
  return { ...next, workouts: next.workouts.map((w) => (w.done ? w : { ...w, moves: w.moves.map((m) => { const c = back.find((x) => x.to.id === m.id); return c ? { ...c.from, key: m.key } : m; }) })) };
}
export function useMap() {
  const check = useCheck(), { set } = useForm();
  return useMemo(() => {
    const more = check.more as More, { said } = check, out = { ...check.out }; if (more.steady === false && !out.balance) out.balance = 'You don’t feel steady on your feet today';
    const open = checks.filter((c) => !said[c.id] && !out[c.id]), filled = checks.filter((c) => said[c.id]?.state === 'done').length;
    const draft = (id: CheckId, d: Draft | null) => { const drafts = { ...more.drafts }; if (d) drafts[id] = d; else delete drafts[id]; check.remember({ drafts }); };
    return { ...check, more, out, open, filled, next: open.find((c) => more.drafts?.[c.id]) ?? open[0] ?? null, draft, set, full: !open.length };
  }, [check, set]);
}
export type UseMap = ReturnType<typeof useMap>;
/** Starts a new check and keeps the one before it, so the two can be read side by side. */
export const again = (f: Facts): Facts => { const kept = keptOf(f); return { ...f, areas: { ...f.areas, check: { ...kept, said: {}, ready: false, hurts: [], unwell: false, finished: null, applied: false, before: null, again: null, more: { earlier: kept.said, earlierOn: kept.finished } } } }; };
