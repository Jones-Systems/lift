// Changes this version makes set by set, as plain functions over the shared facts.
import { movementById } from '../../movements/data/movements';
import { fits, helpFor, insteadOf } from '../../whole/core/care';
import { correctSet, setSets } from '../../whole/core/facts';
import type { Facts, Live, PlannedMove, SetGoal } from '../../whole/core/types';

export const sameSet = (a: SetGoal, b: SetGoal) => a.reps === b.reps && a.secs === b.secs && (a.load || null) === (b.load || null);
/** A step up or down for what a set counts, or for its weight. */
export const stepAmount = (s: SetGoal, by: 1 | -1): SetGoal => (s.secs !== undefined ? { ...s, secs: Math.max(5, s.secs + by * 5) } : { ...s, reps: Math.max(1, (s.reps ?? 1) + by) });
export const stepLoad = (s: SetGoal, by: 1 | -1): SetGoal => ({ ...s, load: Math.max(5, (s.load ?? 0) + by * 5) });

const moveIn = (f: Facts, workout: string, key: string) => f.workouts.find((w) => w.id === workout)?.moves.find((m) => m.key === key);
/** A weight someone chose is found. */
const found = (f: Facts, workout: string, key: string, sets: SetGoal[]): Facts => { const next = setSets(f, workout, key, sets); return sets.some((x) => x.load) ? { ...next, workouts: next.workouts.map((w) => (w.id === workout ? { ...w, moves: w.moves.map((m) => (m.key === key ? { ...m, find: undefined } : m)) } : w)) } : next; };
/** Changes one planned set, or every set of that movement. */
export function planSet(f: Facts, workout: string, key: string, i: number, set: SetGoal, all?: boolean): Facts {
  const m = moveIn(f, workout, key); if (!m || (all ? m.sets.every((x) => sameSet(x, set)) : sameSet(m.sets[i], set))) return f;
  return found(f, workout, key, m.sets.map((x, n) => (all || n === i ? { ...set } : x)));
}
export const dropSet = (f: Facts, workout: string, key: string, i: number): Facts => { const m = moveIn(f, workout, key); return m && m.sets.length > 1 ? setSets(f, workout, key, m.sets.filter((_, n) => n !== i)) : f; };
export const moreSets = (f: Facts, workout: string, key: string): Facts => { const m = moveIn(f, workout, key); return m && m.sets.length < MOST ? setSets(f, workout, key, [...m.sets, { ...m.sets[m.sets.length - 1] }]) : f; };
export const MOST = 6;
/** Every weight in a workout, a step lighter or heavier. */
export const allLoads = (f: Facts, workout: string, by: number): Facts => ({ ...f, workouts: f.workouts.map((w) => (w.id === workout ? { ...w, moves: w.moves.map((m) => ({ ...m, sets: m.sets.map((s) => (s.load ? { ...s, load: Math.max(5, s.load + by) } : s)) })) } : w)) });

/* ---------------- while a workout is open ---------------- */

const onLive = (f: Facts, make: (live: Live) => Live): Facts => (f.live ? { ...f, live: make(f.live) } : f);
/** One set of the workout under way: a logged one is corrected, one still to come is planned anew. */
export function liveSet(f: Facts, key: string, i: number, set: SetGoal): Facts {
  const { live } = f; if (!live) return f; if (i < (live.done[key]?.length ?? 0)) return sameSet(live.done[key][i], set) ? f : correctSet(f, key, i, set);
  const at = live.moves.findIndex((m) => m.key === key), m = live.moves[at]; if (!m || sameSet(m.sets[i], set)) return f;
  return onLive(f, (x) => ({ ...x, moves: x.moves.map((y, n) => (n === at ? { ...y, sets: y.sets.map((z, k) => (k === i ? set : z)) } : y)), draft: at === x.at && i === x.set ? { ...set } : x.draft }));
}
export const moreNow = (f: Facts): Facts => onLive(f, (x) => ({ ...x, moves: x.moves.map((m, i) => (i === x.at && m.sets.length < MOST ? { ...m, sets: [...m.sets, { ...m.sets[m.sets.length - 1], load: x.draft.load }] } : m)) }));

/* ---------------- what to offer instead ---------------- */

/** Movements close to this one that suit this person, closest first. */
export function near(f: Facts, id: string, taken: readonly string[] = [], most = 3): string[] {
  const m = movementById[id], first = insteadOf(f, id, taken); if (!m) return [];
  const same = Object.values(movementById).filter((x) => x.family === m.family && x.level <= m.level).sort((a, b) => b.main.filter((y) => m.main.includes(y)).length - a.main.filter((y) => m.main.includes(y)).length).map((x) => x.id);
  return [first, m.easier?.id, m.harder?.id, ...same].filter((x, i, all): x is string => !!x && x !== id && !taken.includes(x) && all.indexOf(x) === i && fits(f, x)).slice(0, most);
}
/** What this workout lacks most, for adding one. */
export function goodToAdd(f: Facts, moves: readonly PlannedMove[], most = 3): string[] {
  const have = new Set(moves.map((m) => movementById[m.id]?.family)), taken = moves.map((m) => m.id), gear = new Set(['chair', 'wall', ...f.workouts.flatMap((w) => w.moves.flatMap((m) => movementById[m.id]?.gear ?? []))]);
  return Object.values(movementById).filter((x) => !taken.includes(x.id) && fits(f, x.id) && x.level <= 2 && x.gear.every((g) => gear.has(g))).sort((a, b) => Number(have.has(a.family)) - Number(have.has(b.family)) || Number(!!helpFor(f, a.id)) - Number(!!helpFor(f, b.id))).filter((x, i, all) => all.findIndex((y) => y.family === x.family) === i || have.has(x.family)).slice(0, most).map((x) => x.id);
}
