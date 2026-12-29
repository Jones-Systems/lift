// What is chosen and what is under way. Experience, figure and detail are three separate values, and none of them touches the
// workout, so changing any of them mid-set loses nothing.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { Platform } from 'react-native';
import { COMING, comingOf, MOVES, SESSIONS, setCount, setLb, TODAY, WORKOUTS, type Coming, type Item, type Session, type SetDone, type SetPlan, type Workout } from './data';
import type { Detail, Experience, Skin } from './theme';
import { crossLight } from './motion/crossLight';

export type Screen = 'choose' | 'today' | 'confirm' | 'set' | 'rest' | 'finish' | 'movement' | 'progress' | 'history' | 'plan' | 'settings' | 'coach';
export type Spot = { item: number; set: number };
export type Live = { workout: string; started: number; /** Milliseconds spent paused so far. */ away: number; pausedAt: number | null; at: Spot; log: Record<string, SetDone>; restFrom: number; restFor: number; /** What has been typed for a set but not logged yet. */ draft: Record<string, SetDone> };
export type State = {
  as: Experience; /** Each experience remembers its own figure. */ skins: Record<Experience, Skin>; detail: Detail; night: boolean; large: boolean;
  screen: Screen; /** Where Back goes. */ from: Screen[]; /** The movement open in detail. */ move: string; /** Workouts this person has changed. Everything else comes from the plan. */ edits: Record<string, Item[]>;
  /** The figure folded away during a workout. */ folded: boolean; /** Which cue this person wants to see first, by movement. */ cues: Record<string, number>;
  /** The workout on each coming day, today first. */ week: string[]; /** The day Plan is showing, and whether it opened ready to change. */ day: number; editing: boolean; live: Live | null; done: Session[];
};
export type Act =
  | { do: 'go'; screen: Screen; move?: string; day?: number; edit?: boolean; replace?: boolean } | { do: 'use'; /** This day's workout trades places with today's. */ day: number } | { do: 'back' } | { do: 'as'; as: Experience } | { do: 'skin'; skin: Skin } | { do: 'detail'; detail: Detail } | { do: 'night'; on: boolean } | { do: 'large'; on: boolean }
  | { do: 'start'; workout: string } | { do: 'log'; set: SetDone } | { do: 'correct'; at: Spot; set: SetDone } | { do: 'spot'; at: Spot } | { do: 'rest'; add: number } | { do: 'work' } | { do: 'pause' } | { do: 'resume' } | { do: 'finish' } | { do: 'stop' }
  | { do: 'draft'; set: SetDone; at?: Spot } | { do: 'fold'; on: boolean } | { do: 'cue'; move: string; first: number }
  | { do: 'swap'; workout: string; item: number; move: string } | { do: 'edit'; workout: string; /** Null goes back to the plan. */ items: Item[] | null; /** Where each exercise stood before, or -1 when it is new, so finished sets stay with their own exercise. */ from?: number[]; /** Takes an edit back, finished sets included. */ back?: Pick<Live, 'log' | 'draft' | 'at'> };

export const key = (at: Spot) => `${at.item}.${at.set}`;
/** Seconds the sets and rests take, near enough to scale a workout's own minutes when its sets change. */
const span = (items: Item[]) => items.reduce((n, i) => n + i.sets.length * (i.rest + 40), 0);
export const planned = (state: Pick<State, 'edits'>, id: string): Workout => { const w = WORKOUTS[id], items = state.edits[id]; return items ? { ...w, items, minutes: Math.max(1, Math.round(w.minutes * span(items) / span(w.items))) } : w; };
/** The same sets for another movement: its own planned reps and weights if it has any, and no weight when it uses none. */
export function setsFor(move: string, sets: SetPlan[]): SetPlan[] {
  const usual = Object.values(WORKOUTS).flatMap(w => w.items).find(i => i.move === move)?.sets ?? [], own = MOVES[move].kind === 'bodyweight';
  return sets.map((x, n) => { const u = usual[Math.min(n, usual.length - 1)]; return { reps: u?.reps ?? x.reps, lb: own ? null : u?.lb ?? x.lb ?? 20 }; });
}
export const spots = (w: Workout): Spot[] => w.items.flatMap((i, item) => i.sets.map((_, set) => ({ item, set })));
export const nextOpen = (w: Workout, log: Live['log'], after: Spot): Spot | null => {
  const all = spots(w), n = all.findIndex(x => key(x) === key(after));
  return [...all.slice(n + 1), ...all.slice(0, n + 1)].find(x => !log[key(x)]) ?? null;
};
/** The live workout after the workout under it changed: finished sets go with their exercise, and the set on screen is a real one. */
function carry(live: Live, was: Item[], w: Workout, from: number[]): Live {
  const place = (k: string) => { const [item, set] = k.split('.').map(Number), to = from.indexOf(item); return to >= 0 && w.items[to].sets[set] ? key({ item: to, set }) : null; };
  const log: Live['log'] = {}, draft: Live['draft'] = {};
  for (const k in live.log) { const to = place(k); if (to) log[to] = live.log[k]; }
  // A set typed but not logged only stays while its exercise is just as it was.
  for (const k in live.draft) { const to = place(k), n = Number(k.split('.')[0]); if (to && was[n].move === w.items[from.indexOf(n)].move && was[n].sets === w.items[from.indexOf(n)].sets) draft[to] = live.draft[k]; }
  const here = place(key(live.at)), at = here ? { item: Number(here.split('.')[0]), set: live.at.set } : nextOpen(w, log, { item: w.items.length - 1, set: w.items[w.items.length - 1].sets.length - 1 }) ?? { item: 0, set: 0 };
  return { ...live, log, draft, at };
}
/** Where a workout is taken up again: the rest that was running, else the set. */
export const resumeAt = (live: Live): Screen => live.restFor && (live.pausedAt ?? Date.now()) - live.restFrom < live.restFor * 1000 ? 'rest' : 'set';
export const elapsed = (live: Live, now = Date.now()) => ((live.pausedAt ?? now) - live.started - live.away) / 1000;
export const tally = (live: Live) => Object.values(live.log).reduce<{ sets: number; reps: number; lb: number }>((n, x) => ({ sets: n.sets + 1, reps: n.reps + x.reps, lb: n.lb + setLb(x) }), { sets: 0, reps: 0, lb: 0 });

/** A workout already part way through, for opening a screen directly. */
export function sampleLive(done: number, minutes: number): Live {
  const w = WORKOUTS.squat, all = spots(w), log: Live['log'] = {};
  all.slice(0, done).forEach(x => { log[key(x)] = { ...w.items[x.item].sets[x.set], move: w.items[x.item].move }; });
  return { workout: 'squat', started: Date.now() - minutes * 60000, away: 0, pausedAt: null, at: all[Math.min(done, all.length - 1)], log, restFrom: Date.now() - (done ? 24000 : 0), restFor: w.items[all[Math.max(0, done - 1)].item].rest, draft: {} };
}

export function reduce(s: State, a: Act): State {
  const live = s.live;
  switch (a.do) {
    case 'go': return { ...s, screen: a.screen, move: a.move ?? s.move, day: a.day ?? s.day, editing: !!a.edit, from: a.replace || a.screen === s.screen ? s.from : [...s.from.slice(-8), s.screen] };
    case 'use': { const week = [...s.week]; [week[0], week[a.day]] = [week[a.day], week[0]]; return { ...s, week, day: 0 }; }
    case 'back': return { ...s, screen: s.from[s.from.length - 1] ?? 'today', from: s.from.slice(0, -1) };
    case 'as': return { ...s, as: a.as };
    case 'skin': return { ...s, skins: { ...s.skins, [s.as]: a.skin } };
    case 'detail': return { ...s, detail: a.detail };
    case 'night': return { ...s, night: a.on };
    case 'large': return { ...s, large: a.on };
    case 'start': return { ...s, screen: 'set', from: ['today'], live: { workout: a.workout, started: Date.now(), away: 0, pausedAt: null, at: { item: 0, set: 0 }, log: {}, restFrom: 0, restFor: 0, draft: {} } };
    case 'log': {
      if (!live) return s;
      const w = planned(s, live.workout), log = { ...live.log, [key(live.at)]: a.set }, next = nextOpen(w, log, live.at), { [key(live.at)]: _, ...draft } = live.draft;
      // Putting an earlier set right is not a new set, so the rest that was running goes on.
      if (live.log[key(live.at)] && next) return { ...s, screen: resumeAt(live), live: { ...live, log, draft, at: next } };
      return { ...s, screen: next ? 'rest' : 'finish', live: { ...live, log, draft, at: next ?? live.at, restFrom: Date.now(), restFor: w.items[live.at.item].rest, pausedAt: next ? null : Date.now() } };
    }
    case 'correct': { if (!live) return s; const { [key(a.at)]: _, ...draft } = live.draft; return { ...s, live: { ...live, draft, log: { ...live.log, [key(a.at)]: a.set } } }; }
    case 'spot': return live ? { ...s, screen: 'set', live: { ...live, at: a.at } } : s;
    case 'draft': return live ? { ...s, live: { ...live, draft: { ...live.draft, [key(a.at ?? live.at)]: a.set } } } : s;
    case 'fold': return { ...s, folded: a.on };
    case 'cue': return { ...s, cues: { ...s.cues, [a.move]: a.first } };
    case 'rest': return live ? { ...s, live: { ...live, restFor: Math.max(10, live.restFor + a.add) } } : s;
    case 'work': return { ...s, screen: 'set', live: live && { ...live, restFor: 0 } };
    case 'pause': return live && !live.pausedAt ? { ...s, live: { ...live, pausedAt: Date.now() } } : s;
    case 'resume': { if (!live?.pausedAt) return s; const gap = Date.now() - live.pausedAt; return { ...s, live: { ...live, pausedAt: null, away: live.away + gap, restFrom: live.restFrom + gap } }; }
    case 'finish': return live ? { ...s, screen: 'finish', live: { ...live, pausedAt: live.pausedAt ?? Date.now() } } : s;
    case 'stop': {
      if (!live) return s;
      const t = tally(live), items = planned(s, live.workout).items.map((i, item) => ({ ...i, sets: i.sets.flatMap((_, set) => live.log[key({ item, set })] ?? []) })).filter(i => i.sets.length), record: Session = { id: `live-${live.started}`, at: TODAY, workout: live.workout, minutes: Math.max(1, Math.round(elapsed(live) / 60)), lb: t.lb, sets: t.sets, reps: t.reps, items, ...(t.sets < setCount(planned(s, live.workout)) ? { of: setCount(planned(s, live.workout)) } : {}) };
      return { ...s, live: null, done: t.sets ? [...s.done, record] : s.done };
    }
    case 'swap': { const items = planned(s, a.workout).items.map((i, n) => n === a.item ? { ...i, move: a.move, sets: setsFor(a.move, i.sets) } : i); return reduce(s, { do: 'edit', workout: a.workout, items }); }
    case 'edit': {
      const { [a.workout]: _, ...rest } = s.edits, items = a.items ?? WORKOUTS[a.workout].items;
      const edits = a.items ? { ...rest, [a.workout]: a.items } : rest, was = planned(s, a.workout).items;
      return { ...s, edits, live: live?.workout !== a.workout ? live : a.back ? { ...live, ...a.back } : carry(live, was, planned({ edits }, a.workout), a.from ?? items.map((_, n) => n < was.length ? n : -1)) };
    }
  }
}

const SAVED = 'form-h1/v2';
const SCREENS: Screen[] = ['choose', 'today', 'confirm', 'set', 'rest', 'finish', 'movement', 'progress', 'history', 'plan', 'settings', 'coach'];
export function open(q: URLSearchParams): State {
  const base: State = { as: 'friendly', skins: { friendly: 'person', clinical: 'muscle' }, detail: 'basic', night: false, large: false, screen: 'choose', from: [], move: 'back-squat', edits: {}, folded: false, cues: {}, week: COMING.map(c => c.workout), day: 0, editing: false, live: null, done: [] };
  // Reloading the page carries on exactly here. The browser keeps this with the page itself, so two pages side by side never mix.
  try { const here = (globalThis.history?.state as { h1?: State } | null)?.h1; if (here) return { ...base, ...here }; } catch { /* Not a browser. */ }
  const wanted = q.get('screen') as Screen | null;
  let s = base;
  // A direct address always opens the same sample. Without one, pick up where this person left off.
  if (!wanted) { try { const kept = globalThis.localStorage?.getItem(SAVED); if (kept) s = { ...base, ...JSON.parse(kept) as State }; } catch { s = base; } }
  const as = q.get('as'); if (as === 'friendly' || as === 'clinical') s = { ...s, as };
  if (q.get('detail') === 'advanced') s = { ...s, detail: 'advanced' };
  if (q.get('light') === 'night') s = { ...s, night: true };
  if (q.get('text') === 'large') s = { ...s, large: true };
  const skin = q.get('figure'); if (skin === 'person' || skin === 'muscle') s = { ...s, skins: { ...s.skins, [s.as]: skin } };
  if (q.get('move')) s = { ...s, move: q.get('move')! };
  if (wanted && SCREENS.includes(wanted)) {
    s = { ...s, screen: wanted };
    const done = Number(q.get('sets') ?? { set: 4, rest: 4, coach: 4, finish: 11 }[wanted as string] ?? 0);
    if (done || wanted === 'set' || wanted === 'rest') s = { ...s, live: sampleLive(done, wanted === 'finish' ? 37 : 14.4) };
    if (s.live && (wanted === 'finish' || wanted === 'coach')) s = { ...s, live: { ...s.live, pausedAt: Date.now() } };
  }
  return s;
}

type Store = { s: State; act: (a: Act) => void; skin: Skin; advanced: boolean; /** Every finished session, oldest first. */ sessions: Session[]; workout: (id: string) => Workout; coming: Coming[] };
const Context = createContext<Store | null>(null);
export const useForm = () => useContext(Context)!;

export function FormStore({ children }: { children: React.ReactNode }) {
  const [s, dispatch] = useReducer(reduce, null, () => open(new URLSearchParams(Platform.OS === 'web' ? window.location.search : '')));
  const now = useRef(s); now.current = s;
  useEffect(() => { try { globalThis.localStorage?.setItem(SAVED, JSON.stringify(s)); } catch { /* A private window keeps nothing, and that is fine. */ } }, [s]);
  // Only a change of light travels across the room. Everything else answers at once.
  const act = useCallback((a: Act) => {
    if (a.do === 'as' && a.as !== now.current.as) crossLight(a.as, () => dispatch(a));
    else dispatch(a);
  }, []);
  const value = useMemo<Store>(() => ({ s, act, skin: s.skins[s.as], advanced: s.detail === 'advanced', sessions: s.done.length ? [...SESSIONS, ...s.done] : SESSIONS, workout: id => planned(s, id), coming: comingOf(s.week) }), [s, act]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** What the set on screen says now: logged, else typed, else the plan. */
export function entry(live: Live, w: Workout, at: Spot = live.at): SetDone { return live.log[key(at)] ?? live.draft[key(at)] ?? w.items[at.item].sets[at.set]; }
/** The cues of a movement, with the one this person pinned first. */
export function cuesOf(s: State, list: string[], move: string): string[] { const n = s.cues[move] ?? 0; return [list[n], ...list.filter((_, i) => i !== n)]; }
