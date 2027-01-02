// The app's state and how a screen reaches it.
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { screens } from '../areas';
import { sample } from './sample';
import type { Facts, Nav, Notice, Params, Route, State, TabId } from './types';

export const TAB_IDS: readonly TabId[] = ['today', 'plan', 'progress', 'people', 'more'];
let keys = 0;
const route = (name: string, p: Params = {}): Route => ({ name, p, key: `${name}-${(keys += 1)}` });
const emptyNav = (): Nav => ({ tab: 'today', stacks: Object.fromEntries(TAB_IDS.map((id) => [id, [route(id)]])) as Nav['stacks'], covers: [], sheet: null, coach: false });
const factsOf = ({ profile, prefs, workouts, sessions, live, favorites, cues, areas }: State): Facts => ({ profile, prefs, workouts, sessions, live, favorites, cues, areas });

/** Opens a screen where it belongs: its tab, a page on top of it, full screen, or a sheet. */
export function opened(nav: Nav, name: string, p: Params = {}): Nav {
  const def = screens[name]; if (!def) return nav;
  if (def.place === 'tab') return { ...nav, tab: name as TabId, covers: [], sheet: null, coach: false, stacks: { ...nav.stacks, [name]: nav.tab === name || !nav.stacks[name as TabId]?.length ? [route(name, p)] : nav.stacks[name as TabId] } };
  if (def.place === 'sheet') return { ...nav, sheet: route(name, p), coach: false };
  if (def.place === 'cover' || nav.covers.length) return { ...nav, covers: [...nav.covers, route(name, p)], sheet: null, coach: false };
  return { ...nav, stacks: { ...nav.stacks, [nav.tab]: [...nav.stacks[nav.tab], route(name, p)] }, sheet: null, coach: false };
}
/** One step back. False when there is nowhere to go back to. */
export function wentBack(nav: Nav): Nav {
  if (nav.coach) return { ...nav, coach: false };
  if (nav.sheet) return { ...nav, sheet: null };
  if (nav.covers.length) return { ...nav, covers: nav.covers.slice(0, -1) };
  const stack = nav.stacks[nav.tab]; return stack.length > 1 ? { ...nav, stacks: { ...nav.stacks, [nav.tab]: stack.slice(0, -1) } } : nav.tab === 'today' ? nav : { ...nav, tab: 'today' };
}
/** The app as an address asks for it: `at` names a screen, `state` one of its area's ready-made moments. `coach` opens Coach over it, with words to begin with. */
export function launch(at?: string | null, state?: string | null, first?: boolean, p: Params = {}): State {
  let s: State = { ...sample(), first: !!first, nav: emptyNav(), notice: null };
  const def = at ? screens[at] : undefined; if (!at || !def) return s;
  const ready = def.states?.[state ?? 'start'] ?? def.states?.start; if (ready) s = { ...s, ...ready(factsOf(s)) };
  if (def.place !== 'tab' && def.tab) s = { ...s, nav: { ...s.nav, tab: def.tab } };
  if (def.under) s = { ...s, nav: opened(s.nav, def.under, { ...screens[def.under]?.sample, ...p }) };
  const nav = opened(s.nav, at, { ...def.sample, ...p });
  return p.coach === undefined ? { ...s, nav } : { ...s, areas: { ...s.areas, coach: { ...s.areas.coach, begin: p.coach } }, nav: { ...nav, coach: true } };
}

export type Form = {
  s: State; go: (name: string, p?: Params) => void; back: () => void;
  /** Closes sheets and full-screen moments, then opens a tab. */ home: (tab?: TabId) => void;
  /** A quiet change, such as logging or a setting. */ set: (update: (facts: Facts) => Facts) => void;
  /** A change someone may regret. Says what changed and offers Undo. Nothing happens, and nothing is said, when the update changes nothing. */ change: (words: string, update: (facts: Facts) => Facts) => void;
  say: (words: string) => void; undo: () => void; hush: () => void; coach: (open: boolean) => void;
  /** What only one area keeps. */ mine: <T extends object>(area: string, start: T) => [T, (patch: Partial<T>, words?: string) => void];
  startFirst: () => void; endFirst: (update: (facts: Facts) => Facts) => void;
};
const FormContext = createContext<Form | null>(null);
export function useForm(): Form { const form = useContext(FormContext); if (!form) throw new Error('This screen needs the Form app around it'); return form; }

export function FormProvider({ start, children }: { start: () => State; children: ReactNode }) {
  const [s, setS] = useState(start), notices = useRef(0);
  const set = useCallback((update: (facts: Facts) => Facts) => setS((was) => ({ ...was, ...update(factsOf(was)) })), []);
  const note = useCallback((text: string, before?: Facts): Notice => ({ id: (notices.current += 1), text, before }), []);
  const change = useCallback((words: string, update: (facts: Facts) => Facts) => setS((was) => {
    const before = factsOf(was), after = update(before); return after === before ? was : { ...was, ...after, notice: note(words, before) };
  }), [note]);
  const nav = useCallback((make: (nav: Nav) => Nav) => setS((was) => { const next = make(was.nav); return next === was.nav ? was : { ...was, nav: next }; }), []);
  const fixed = useMemo(() => ({
    set, change,
    go: (name: string, p?: Params) => nav((n) => opened(n, name, p)), back: () => nav(wentBack),
    home: (tab: TabId = 'today') => nav((n) => ({ ...n, tab, covers: [], sheet: null, coach: false })),
    say: (words: string) => setS((was) => ({ ...was, notice: note(words) })),
    undo: () => setS((was) => (was.notice?.before ? { ...was, ...was.notice.before, notice: note('Put back.') } : was)),
    hush: () => setS((was) => (was.notice ? { ...was, notice: null } : was)),
    coach: (open: boolean) => nav((n) => ({ ...n, coach: open, sheet: open ? null : n.sheet })),
    startFirst: () => setS((was) => ({ ...was, first: true })),
    endFirst: (update: (facts: Facts) => Facts) => setS((was) => ({ ...was, ...update(factsOf(was)), first: false, nav: emptyNav(), notice: null })),
  }), [set, change, nav, note]);
  const areas = s.areas;
  const mine = useCallback(<T extends object>(area: string, first: T): [T, (patch: Partial<T>, words?: string) => void] => [
    { ...first, ...(areas[area] as Partial<T> | undefined) },
    (patch, words) => { const update = (facts: Facts): Facts => ({ ...facts, areas: { ...facts.areas, [area]: { ...facts.areas[area], ...patch } } }); if (words) change(words, update); else set(update); },
  ], [areas, change, set]);
  const form = useMemo<Form>(() => ({ s, mine, ...fixed }), [s, mine, fixed]);
  return <FormContext.Provider value={form}>{children}</FormContext.Provider>;
}
