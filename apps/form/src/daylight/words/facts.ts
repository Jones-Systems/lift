// What a changed word does to the plan. Plain functions over the shared facts; only how this version remembers a workout's full form is its own.
import { movementById, movements } from '../../movements/data/movements';
import { fits, helpFor, insteadOf, whyNot } from '../../whole/core/care';
import { addDays, dayIds, daysBetween, longDay, monday, TODAY, weekday } from '../../whole/core/dates';
import { carryLoad, countSets, moveWorkout, plannedFrom, workoutOn } from '../../whole/core/facts';
import type { DayId, Facts, PlannedMove, SetGoal, Workout } from '../../whole/core/types';
import { sayList } from './say';

export type Gear = 'dumbbells' | 'none';
type Kept = { /** A workout as it was before a word made it shorter or changed its weights. */ whole: Record<string, Workout>; heavy: DayId[] };
const keptOf = (f: Facts): Kept => ({ whole: {}, heavy: ['wed'], ...(f.areas.words as Partial<Kept> | undefined) });
const keep = (f: Facts, patch: Partial<Kept>): Facts => ({ ...f, areas: { ...f.areas, words: { ...f.areas.words, ...patch } } });
const put = (f: Facts, w: Workout): Facts => ({ ...f, workouts: f.workouts.map((x) => (x.id === w.id ? w : x)) });
/** A change made by hand is the new full form of that workout. */
export const byHand = (id: string, update: (f: Facts) => Facts) => (f: Facts): Facts => { const next = update(f); if (next === f) return f; const { [id]: _, ...whole } = keptOf(next).whole; return keep(next, { whole }); };

const usesWeights = (id: string) => !!movementById[id]?.gear.includes('dumbbells');
export const gearOf = (w: Pick<Workout, 'moves'>): Gear => (w.moves.some((m) => usesWeights(m.id)) ? 'dumbbells' : 'none');
export const sayGear = (g: Gear) => (g === 'none' ? 'no weights' : 'dumbbells');

/** The movements closest to this one in what they work, that suit this person, closest first. */
export function near(f: Facts, id: string, taken: readonly string[] = [], noWeights = false): string[] {
  const m = movementById[id]; if (!m) return [];
  const lower = (family: string) => family === 'legs' || family === 'hips', score = (x: (typeof movements)[number]) => 3 * x.main.filter((y) => m.main.includes(y)).length + (x.family === m.family ? 2 : lower(x.family) && lower(m.family) ? 1 : 0) + x.also.filter((y) => m.main.includes(y)).length - Math.abs(x.level - m.level) / 2 - (helpFor(f, x.id) ? 1 : 0);
  return movements.filter((x) => x.id !== id && !taken.includes(x.id) && x.level <= Math.max(2, m.level) && fits(f, x.id) && !(noWeights && usesWeights(x.id)) && (x.main.some((y) => m.main.includes(y)) || x.family === m.family)).map((x) => ({ id: x.id, n: score(x) })).sort((a, b) => b.n - a.n).map((x) => x.id);
}
/** The same work without weights. What has no match is left out. */
function bare(f: Facts, moves: readonly PlannedMove[]): PlannedMove[] {
  const out: PlannedMove[] = [];
  for (const m of moves) {
    if (!usesWeights(m.id)) { out.push(m); continue; }
    const id = near(f, m.id, [...moves.map((x) => x.id), ...out.map((x) => x.id)], true)[0]; if (!id) continue;
    const fresh = carryLoad(f, plannedFrom(id)); out.push({ ...fresh, key: m.key, sets: m.sets.map((_, i) => ({ ...fresh.sets[Math.min(i, fresh.sets.length - 1)] })) });
  }
  return out.length ? out : [...moves];
}
/** Planned movements that no longer suit this person. */
export const misfits = (f: Facts, w: Pick<Workout, 'moves'>) => w.moves.filter((m) => whyNot(f, m.id));
/** Every coming workout with the closest movement that suits in the place of one that does not. Without a match it is left out. */
export function suit(f: Facts): Facts {
  const fixed = new Map<string, Workout>();
  for (const w of coming(f)) {
    if (!misfits(f, w).length) continue; const moves: PlannedMove[] = [];
    for (const m of w.moves) {
      if (!whyNot(f, m.id)) { moves.push(m); continue; }
      const taken = [...w.moves, ...moves].map((x) => x.id), bareOnly = gearOf(w) === 'none', best = insteadOf(f, m.id, taken), id = best && !(bareOnly && usesWeights(best)) ? best : near(f, m.id, taken, bareOnly)[0]; if (!id) continue;
      const fresh = carryLoad(f, plannedFrom(id)); moves.push({ ...fresh, key: m.key, sets: m.sets.map((_, i) => ({ ...fresh.sets[Math.min(i, fresh.sets.length - 1)] })) });
    }
    if (moves.length) fixed.set(w.id, { ...w, moves });
  }
  const whole = Object.fromEntries(Object.entries(keptOf(f).whole).filter(([id]) => !fixed.has(id)));
  return fixed.size ? keep({ ...f, workouts: f.workouts.map((w) => fixed.get(w.id) ?? w) }, { whole }) : f;
}
/** As many sets as the time holds: first the third and fourth sets go, then the last movements. More time adds sets from the top. */
export function fit(moves: readonly PlannedMove[], sets: number): PlannedMove[] {
  let list = moves.map((m) => ({ ...m, sets: [...m.sets] })); const total = () => countSets(list);
  while (total() > sets) {
    const most = Math.max(...list.map((m) => m.sets.length));
    if (most > 2) { const at = list.map((m) => m.sets.length).lastIndexOf(most); list[at].sets.pop(); } else if (list.length > 2) list = list.slice(0, -1); else if (most > 1) list[list.map((m) => m.sets.length).lastIndexOf(most)].sets.pop(); else break;
  }
  while (total() < sets) { const least = Math.min(...list.map((m) => m.sets.length)); if (least >= 5) break; const m = list.find((x) => x.sets.length === least)!; m.sets.push({ ...m.sets[m.sets.length - 1] }); }
  return list;
}
/** The workout in this much time, with these things. Its full form is kept, so more time brings everything back. */
export function shape(f: Facts, id: string, want: { minutes?: number; gear?: Gear }): Facts {
  const now = f.workouts.find((w) => w.id === id); if (!now || now.done) return f;
  const kept = keptOf(f), whole = kept.whole[id] ?? now, minutes = want.minutes ?? now.minutes, gear = want.gear ?? gearOf(now), pace = whole.minutes / Math.max(1, countSets(whole.moves));
  const moves = gear === 'none' ? bare(f, whole.moves) : whole.moves, same = minutes === whole.minutes;
  return put(keep(f, { whole: { ...kept.whole, [id]: whole } }), { ...now, minutes, moves: same ? moves : fit(moves, Math.max(2, Math.round(minutes / pace))) });
}

/* ---------------- days ---------------- */

const dayOf = (date: string) => dayIds[weekday(date)];
export const dayName = (d: DayId) => longDay(addDays(monday(TODAY), dayIds.indexOf(d)));
export const sayDays = (days: readonly DayId[]) => sayList(dayIds.filter((d) => days.includes(d)).map(dayName));
export const coming = (f: Facts) => f.workouts.filter((w) => !w.done && w.date >= TODAY && w.id !== f.live?.workoutId).sort((a, b) => a.date.localeCompare(b.date));
/** The days of a usual week: next week's, which no single change has touched. */
export function trainingDays(f: Facts): DayId[] {
  const next = addDays(monday(TODAY), 7), inWeek = (start: string) => f.workouts.filter((w) => w.date >= start && w.date < addDays(start, 7)).map((w) => dayOf(w.date)), days = inWeek(next);
  return dayIds.filter((d) => (days.length ? days : inWeek(addDays(next, -7))).includes(d));
}
/** The coming two weeks on these days, in the same order as before. */
export function setDays(f: Facts, days: readonly DayId[]): Facts {
  if (!days.length) return f;
  const start = monday(TODAY), still = f.workouts.filter((w) => w.done || w.date < TODAY || w.id === f.live?.workoutId), list = coming(f), all = [...f.workouts].sort((a, b) => a.date.localeCompare(b.date)); if (!all.length) return f;
  const dates = [0, 7].flatMap((week) => dayIds.filter((d) => days.includes(d)).map((d) => addDays(start, week + dayIds.indexOf(d)))).filter((d) => d >= TODAY && !still.some((w) => w.date === d));
  // After the workouts already planned, the same kinds come round again.
  const kinds = all.filter((w, i) => all.findIndex((x) => x.name === w.name) === i), after = (name?: string) => kinds[(kinds.findIndex((w) => w.name === name) + 1) % kinds.length];
  const made: Workout[] = []; for (const date of dates) { const w = list[made.length]; if (w) made.push({ ...w, date }); else { const kind = after(made.at(-1)?.name ?? still.at(-1)?.name); made.push({ ...kind, id: `more-${date}`, date, done: undefined, time: undefined, moves: kind.moves.map((m) => ({ ...m, key: `${date}-${m.id}` })) }); } }
  return { ...f, workouts: [...still, ...made].sort((a, b) => a.date.localeCompare(b.date)) };
}
export const usualMinutes = (f: Facts) => { const list = coming(f).length ? coming(f) : f.workouts; return list.length ? Math.round(list.reduce((n, w) => n + w.minutes, 0) / list.length / 5) * 5 : 30; };
export const setUsualMinutes = (f: Facts, minutes: number) => coming(f).reduce((x, w) => shape(x, w.id, { minutes }), f);

export const heavyDays = (f: Facts): DayId[] => { const on = trainingDays(f); return keptOf(f).heavy.filter((d) => on.includes(d)); };
const tilt = (s: SetGoal, way: 1 | -1): SetGoal => (s.load ? { ...s, load: Math.max(5, s.load + 5 * way), reps: s.reps === undefined ? undefined : Math.max(4, s.reps - 2 * way) } : s);
/** A heavier day asks for 5 lb more and two reps fewer. */
export function setHeavy(f: Facts, days: readonly DayId[]): Facts {
  const was = heavyDays(f), ids = coming(f).map((w) => w.id);
  return keep({ ...f, workouts: f.workouts.map((w) => { const d = dayOf(w.date), then = was.includes(d), now = days.includes(d); return ids.includes(w.id) && then !== now ? { ...w, moves: w.moves.map((m) => ({ ...m, sets: m.sets.map((s) => tilt(s, now ? 1 : -1)) })) } : w; }) }, { heavy: [...days], whole: {} });
}
export const sayHeavy = (days: readonly DayId[]) => (days.length ? `heavier on ${sayDays(days)}` : 'the same each day');

/** Workouts of another kind that could take this one's place. */
export const otherKinds = (f: Facts, w?: Workout) => coming(f).filter((x, i, all) => x.id !== w?.id && x.name !== w?.name && all.findIndex((y) => y.name === x.name) === i);
/** The next day without a workout. */
export const freeDay = (f: Facts, after = TODAY) => { let d = addDays(after, 1); while (workoutOn(f, d)) d = addDays(d, 1); return d; };
export const restInstead = (f: Facts, w: Workout) => moveWorkout(f, w.id, freeDay(f, w.date));
/** "today", "tomorrow", "Friday", "Friday, Jan 15" once it is more than a week away. */
export const onDay = (date: string, short: (iso: string) => string) => { const d = daysBetween(TODAY, date); return d === 0 ? 'today' : d === 1 ? 'tomorrow' : d < 7 ? longDay(date) : `${longDay(date)}, ${short(date)}`; };

/* ---------------- a time of day ---------------- */

export const clockAt = (min: number) => `${((Math.floor(min / 60) + 11) % 12) + 1}:${String(min % 60).padStart(2, '0')} ${min < 720 ? 'AM' : 'PM'}`;
export const minutesAt = (time?: string) => { const m = /(\d+):(\d+) (AM|PM)/.exec(time ?? ''); return m ? (Number(m[1]) % 12) * 60 + Number(m[2]) + (m[3] === 'PM' ? 720 : 0) : 7 * 60 + 30; };
