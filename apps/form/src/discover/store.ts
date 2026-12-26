import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useState } from 'react';
import type { Host, PlannedWorkout, Prefs, Reading } from './contract';
import { sampleFavourites, samplePrefs, sampleWorkouts } from './data/sample';
import { useLatest } from './nav';

const place = 'form.discover.sample.v1';
type Saved = { day: string; workouts: PlannedWorkout[]; favourites: string[]; reading: Record<string, Reading>; prefs: Prefs };
const fresh = (): Saved => {
  const workouts = sampleWorkouts();
  return { day: workouts[0].date, workouts, favourites: sampleFavourites, reading: {}, prefs: samplePrefs };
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
      if (live && saved?.prefs) setState(now => ({ ...now, ...saved, prefs: { ...saved.prefs, ...override },
        workouts: saved.day === now.day ? saved.workouts : now.workouts, day: now.day }));
    }).catch(() => undefined).finally(() => { if (live) setLoaded(true); });
    return () => { live = false; };
  }, []);
  useEffect(() => { if (keep && loaded) void AsyncStorage.setItem(place, JSON.stringify(state)).catch(() => undefined); }, [state, keep, loaded]);

  const actions = useMemo(() => {
    const plan = (id: string, change: (w: PlannedWorkout) => PlannedWorkout) =>
      setState(s => ({ ...s, workouts: s.workouts.map(w => w.id === id ? change(w) : w) }));
    const drop = (id: string, key: string) => plan(id, w => ({ ...w, moves: w.moves.filter(m => m.key !== key) }));
    return {
      add(id: string, move: PlannedWorkout['moves'][number]) {
        plan(id, w => ({ ...w, moves: [...w.moves, move] }));
        return () => drop(id, move.key);
      },
      remove(id: string, key: string) {
        const moves = latest.current.workouts.find(w => w.id === id)?.moves ?? [];
        const index = moves.findIndex(m => m.key === key);
        drop(id, key);
        return () => { if (index >= 0) plan(id, w => ({ ...w, moves: [...w.moves.slice(0, index), moves[index], ...w.moves.slice(index)] })); };
      },
      swap(id: string, key: string, move: PlannedWorkout['moves'][number]) {
        const old = latest.current.workouts.find(w => w.id === id)?.moves.find(m => m.key === key);
        const put = (from: string, to: typeof move) => plan(id, w => ({ ...w, moves: w.moves.map(m => m.key === from ? to : m) }));
        put(key, move);
        return () => { if (old) put(move.key, old); };
      },
      favourite: (id: string) => setState(s => ({ ...s,
        favourites: s.favourites.includes(id) ? s.favourites.filter(x => x !== id) : [id, ...s.favourites] })),
      read: (slug: string, patch: Partial<Reading>) => setState(s => ({ ...s,
        reading: { ...s.reading, [slug]: { ...(s.reading[slug] ?? { at: 0, done: false, ticks: [] }), ...patch } } })),
      setPrefs: (patch: Partial<Prefs>) => setState(s => ({ ...s, prefs: { ...s.prefs, ...patch } })),
      reset: () => setState(fresh()),
    };
  }, [latest]);
  return { ...state, ...actions };
}
