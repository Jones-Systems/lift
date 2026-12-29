// One state for all ten versions. Every change says where it happened, so Undo can stand right beside it.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { GROUP, type Audience, type NearId, type PersonId } from './data';

export type SheetName = 'settings' | 'leave' | 'report' | 'note' | 'ask' | 'answer' | 'together';
export type Asked = { text: string; to: Audience };
export type Data = {
  inGroup: boolean; hidden: readonly NearId[]; reported: readonly NearId[]; notes: Readonly<Partial<Record<NearId, string>>>; hellos: readonly NearId[];
  tries: readonly string[]; asked: Asked | null; answer: string | null; mine: Readonly<Record<string, number>>; slot: string | null;
  audience: Audience; shares: { days: boolean; weights: boolean; notes: boolean }; paused: boolean; said: readonly string[];
};
export const START: Data = {
  inGroup: true, hidden: [], reported: [], notes: {}, hellos: [], tries: [], asked: null, answer: null, mine: {}, slot: null,
  audience: 'group', shares: { days: true, weights: false, notes: true }, paused: false, said: [],
};
export type Last = { where: string; label: string; before: Data };
export type Store = {
  s: Data; last: Last | null; sheet: { name: SheetName; who?: NearId } | null;
  /** Makes one change. `where` is the spot on screen that shows it with Undo. */ act: (where: string, label: string, patch: Partial<Data>) => void;
  undo: () => void; open: (name: SheetName, who?: NearId) => void; close: () => void;
  /** Group members still on screen. */ people: readonly PersonId[]; visible: (id: NearId) => boolean;
};
const Ctx = createContext<Store | null>(null);
export const useStore = (): Store => { const c = useContext(Ctx); if (!c) throw new Error('StoreProvider is missing'); return c; };

/** `?state=` names open a version part way through. */
export function startFor(state: string | null): { s: Data; sheet: Store['sheet'] } {
  switch (state) {
    case 'settings': case 'ask': case 'together': case 'answer': case 'leave': return { s: START, sheet: { name: state } };
    case 'report': case 'note': return { s: START, sheet: { name: state, who: 'ruth' } };
    case 'left': return { s: { ...START, inGroup: false }, sheet: null };
    case 'hidden': return { s: { ...START, hidden: ['ruth'], reported: ['ruth'] }, sheet: null };
    case 'joined': return { s: { ...START, slot: 'sat9' }, sheet: null };
    default: return { s: START, sheet: null };
  }
}
export function StoreProvider({ state = null, children }: { state?: string | null; children: ReactNode }) {
  const [first] = useState(() => startFor(state)), [s, setS] = useState<Data>(first.s), [sheet, setSheet] = useState(first.sheet), [last, setLast] = useState<Last | null>(null);
  const act = useCallback<Store['act']>((where, label, patch) => { setLast({ where, label, before: s }); setS({ ...s, ...patch }); }, [s]);
  const undo = useCallback(() => { if (last) setS(last.before); setLast(null); }, [last]);
  const value = useMemo<Store>(() => ({
    s, last, sheet, act, undo, open: (name, who) => setSheet({ name, who }), close: () => setSheet(null),
    people: GROUP.people.filter((id) => !s.hidden.includes(id)), visible: (id) => !s.hidden.includes(id),
  }), [s, last, sheet, act, undo]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
