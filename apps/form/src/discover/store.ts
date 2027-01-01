import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useState } from 'react';
import type { Finished, Host, Live, PlannedSet, PlannedWorkout, Prefs, Reading } from './contract';
import { sampleFavourites, samplePrefs, sampleWorkouts } from './data/sample';
import { doneIn, minutesFor, setsDone, sumUp } from './data/record';
import { useLatest } from './nav';

const place = 'form.discover.sample.v1';
type Saved = { day: string; workouts: PlannedWorkout[]; favourites: string[]; reading: Record<string, Reading>; prefs: Prefs; live: Live | null; finished: Finished[] };
const fresh = (): Saved => {
  const workouts = sampleWorkouts();
  return { day: workouts[0].date, workouts, favourites: sampleFavourites, reading: {}, prefs: samplePrefs, live: null, finished: [] };
};

/** A stand-in for the real app: everything lives on this device. A host app replaces this whole file. */
export function useSampleHost(override: Partial<Prefs>, keep: boolean): Host & { reset(): void } {
  const [state, setState] = useState<Saved>(() => { const start = fresh(); return { ...start, prefs: { ...start.prefs, ...override } }; });
  const [loaded, setLoaded] = useState(!keep);
  const latest = useLatest(state);
  useEffect(() => {
    if (!keep) return;
    let live = true;
    AsyncStorage.getItem(place).then(text => {
      const saved = text ? JSON.parse(text) as Saved : null;
      // Plans belong to a day, so a sample from yesterday starts over. Favourites and reading carry on.
      if (live && saved?.prefs) setState(now => ({ ...now, ...saved, prefs: { ...samplePrefs, ...saved.prefs, ...override },
        workouts: saved.day === now.day ? saved.workouts : now.workouts, day: now.day,
        live: saved.day === now.day ? saved.live ?? null : null, finished: saved.day === now.day ? saved.finished ?? [] : [] }));
    }).catch(() => undefined).finally(() => { if (live) setLoaded(true); });
    return () => { live = false; };
  }, []);
  useEffect(() => { if (keep && loaded) void AsyncStorage.setItem(place, JSON.stringify(state)).catch(() => undefined); }, [state, keep, loaded]);

  const actions = useMemo(() => {
    // A workout under way stays on the movement someone is doing, whatever moves around it. `onto` names another to go to.
    const plan = (id: string, change: (w: PlannedWorkout) => PlannedWorkout, onto?: [from: string, to: string]) => setState(s => {
      const workouts = s.workouts.map(w => w.id === id ? change(w) : w);
      if (s.live?.workoutId !== id) return { ...s, workouts };
      const before = s.workouts.find(w => w.id === id)?.moves ?? [], after = workouts.find(w => w.id === id)?.moves ?? [];
      const here = before[s.live.at]?.key, key = onto && onto[0] === here ? onto[1] : here;
      const at = after.findIndex(m => m.key === key);
      return { ...s, workouts, live: { ...s.live, at: at >= 0 ? at : Math.max(0, Math.min(s.live.at, after.length - 1)) } };
    });
    const doneOf = (id: string, key: string) => doneIn(latest.current, id, key);
    /** Another workout still open is saved with what was done, never written over. */
    const keepOpen = (s: Saved, next: string): Finished[] => {
      const open = s.live && s.live.workoutId !== next && setsDone(s.live) ? s.workouts.find(w => w.id === s.live?.workoutId) : undefined;
      return open && s.live ? [sumUp({ ...open, minutes: minutesFor(open.moves, s.prefs.rest) }, s.live), ...s.finished] : s.finished;
    };
    const drop = (id: string, key: string) => plan(id, w => ({ ...w, moves: w.moves.filter(m => m.key !== key) }));
    return {
      add(id: string, move: PlannedWorkout['moves'][number]) {
        plan(id, w => ({ ...w, moves: [...w.moves, move] }));
        return () => drop(id, move.key);
      },
      remove(id: string, key: string) {
        const moves = latest.current.workouts.find(w => w.id === id)?.moves ?? [];
        const index = moves.findIndex(m => m.key === key), done = doneOf(id, key);
        if (index >= 0 && done.length) {
          // What was done stays in the record. Only the rest of it goes.
          const put = (sets: PlannedSet[]) => plan(id, w => ({ ...w, moves: w.moves.map(m => m.key === key ? { ...m, sets } : m) }));
          put(moves[index].sets.slice(0, done.length));
          return () => put(moves[index].sets);
        }
        drop(id, key);
        return () => { if (index >= 0) plan(id, w => ({ ...w, moves: [...w.moves.slice(0, index), moves[index], ...w.moves.slice(index)] })); };
      },
      swap(id: string, key: string, move: PlannedWorkout['moves'][number]) {
        const old = latest.current.workouts.find(w => w.id === id)?.moves.find(m => m.key === key);
        const done = doneOf(id, key).length;
        if (old && done && old.id !== move.id) {
          // The sets done stay with the old movement. The new one takes the sets that are left.
          const next = { ...move, key: `${key}.${done}`, sets: move.sets.length > done ? move.sets.slice(done) : move.sets.slice(-1) };
          plan(id, w => ({ ...w, moves: w.moves.flatMap(m => m.key === key ? [{ ...old, sets: old.sets.slice(0, done) }, next] : [m]) }), [key, next.key]);
          return () => plan(id, w => ({ ...w, moves: w.moves.flatMap(m => m.key === next.key ? [] : [m.key === key ? old : m]) }), [next.key, key]);
        }
        const put = (from: string, to: typeof move) => plan(id, w => ({ ...w, moves: w.moves.map(m => m.key === from ? to : m) }));
        put(key, move);
        return () => { if (old) put(move.key, old); };
      },
      arrange(id: string, keys: string[]) {
        const was = latest.current.workouts.find(w => w.id === id)?.moves.map(m => m.key) ?? [];
        const sort = (order: string[]) => plan(id, w => ({ ...w, moves: [...w.moves].sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key)) }));
        sort(keys);
        return () => sort(was);
      },
      setLive: (live: Live | null) => setState(s => ({ ...s, live })),
      finish(session: Finished) {
        const was = latest.current.live, live = was && { ...was, pausedAt: was.pausedAt ?? Date.now() };
        setState(s => ({ ...s, live: null, finished: [session, ...s.finished] }));
        return () => setState(s => ({ ...s, live, finished: (live ? keepOpen(s, live.workoutId) : s.finished).filter(f => f.id !== session.id) }));
      },
      reopen: (id: string) => setState(s => {
        const left = s.finished.find(f => f.id === id)?.left;
        if (!left) return s;
        const at = (s.workouts.find(w => w.id === left.workoutId)?.moves ?? []).findIndex(m => (left.done[m.key]?.length ?? 0) < m.sets.length);
        return { ...s, live: { ...left, at: Math.max(0, at) }, finished: keepOpen(s, left.workoutId).filter(f => f.id !== id) };
      }),
      favourite: (id: string) => setState(s => ({ ...s,
        favourites: s.favourites.includes(id) ? s.favourites.filter(x => x !== id) : [id, ...s.favourites] })),
      read: (slug: string, patch: Partial<Reading>) => setState(s => ({ ...s,
        reading: { ...s.reading, [slug]: { ...(s.reading[slug] ?? { at: 0, done: false, ticks: [] }), ...patch } } })),
      setPrefs: (patch: Partial<Prefs>) => setState(s => ({ ...s, prefs: { ...s.prefs, ...patch } })),
      reset: () => setState(fresh()),
    };
  }, [latest]);
  // The minutes follow whatever is in the workout now, and how long someone likes to rest.
  const workouts = useMemo(() => state.workouts.map(w => ({ ...w, minutes: minutesFor(w.moves, state.prefs.rest) })), [state.workouts, state.prefs.rest]);
  return { ...state, workouts, ...actions };
}
