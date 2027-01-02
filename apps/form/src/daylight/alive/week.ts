// The shape of someone's week: which days, how long, how hard each day is and what time. Changing it reshapes every workout from
// today on that is not done, and keeps what each one was, so going back really goes back.
import { addWorkout, dayIs, kinds, loggedOn, modeOf, setMode } from '../../whole/areas/today/changes';
import { addDays, monday, TODAY, weekday } from '../../whole/core/dates';
import { countSets, workoutOn } from '../../whole/core/facts';
import type { Facts, PlannedMove, SetGoal, Workout } from '../../whole/core/types';

export type Hard = 'light' | 'plan' | 'heavy';
export type Week = { /** Monday is 0. */ days: number[]; minutes: number; hard: Record<number, Hard>; time?: string };
type Was = { minutes: number; moves: PlannedMove[]; /** What it was turned into, to see whether someone changed it since. */ made: string };
type Kept = { week?: Week; was?: Record<string, Was> };
const AREA = 'alive', LONGEST = 5, WEEKS = 2;
const kept = (f: Facts): Kept => (f.areas[AREA] as Kept | undefined) ?? {};
export const LENGTHS = { from: 10, to: 75, step: 5 } as const;

/** What they chose here, or what the plan itself shows. */
export function weekOfPlan(f: Facts): Week {
  const own = kept(f).week; if (own) return own;
  const list = f.workouts.filter((w) => w.date >= addDays(monday(TODAY), 7)), use = list.length ? list : f.workouts.filter((w) => w.date >= monday(TODAY)), mid = [...use].map((w) => w.minutes).sort((a, b) => a - b)[Math.floor(use.length / 2)] ?? 30;
  return { days: [...new Set(use.map((w) => weekday(w.date)))].sort(), minutes: Math.round(mid / 5) * 5, hard: {}, time: f.workouts.find((w) => w.date >= TODAY && w.time)?.time };
}
const step = (load: number) => Math.max(5, Math.round((load * 0.12) / 5) * 5);
export function hardness(x: SetGoal, how: Hard): SetGoal {
  if (how === 'plan') return x; const by = how === 'heavy' ? 1 : -1;
  if (x.load) return { ...x, load: Math.max(5, x.load + by * step(x.load)) };
  return x.secs !== undefined ? { ...x, secs: Math.max(10, x.secs + by * 10) } : { ...x, reps: Math.max(4, (x.reps ?? 8) + by * 2) };
}
/** As many sets as fit the time, taken from and given to each movement in turn. The last movement goes only when there is no other way. */
export function lengthen(moves: readonly PlannedMove[], from: number, to: number): PlannedMove[] {
  const all = countSets(moves), goal = Math.max(2, Math.round((to / Math.max(1, from)) * all)); let out = moves.map((m) => ({ ...m, sets: [...m.sets] })), now = all;
  for (let i = 0, still = 0; now !== goal && still <= out.length; i += 1) {
    const grow = now < goal, m = out[(grow ? i : out.length - 1 - (i % out.length)) % out.length];
    if (grow ? m.sets.length < LONGEST : m.sets.length > 1) { if (grow) m.sets.push({ ...m.sets[m.sets.length - 1] }); else m.sets.pop(); now += grow ? 1 : -1; still = 0; } else still += 1;
  }
  while (now > goal && out.length > 2) { out = out.slice(0, -1); now = countSets(out); }
  return out;
}
const near = (a: number, b: number) => Math.abs(a - b) < 5;
/** Every workout that is still to come, laid on the chosen days at the chosen length and effort. */
export function reshape(f: Facts, week: Week): Facts {
  const before = weekOfPlan(f); let x: Facts = { ...f, areas: { ...f.areas, [AREA]: { ...kept(f), week } } };
  const open = (w: Workout) => !w.done && w.date >= TODAY && x.live?.workoutId !== w.id, first = monday(TODAY);
  if (`${before.days}` !== `${week.days}`) {
    const last = Math.max(WEEKS, ...x.workouts.map((w) => Math.round((Date.parse(monday(w.date)) - Date.parse(first)) / 604_800_000) + 1));
    for (let n = 0; n < last; n += 1) {
      const from = addDays(first, n * 7), to = addDays(from, 6), here = x.workouts.filter((w) => open(w) && w.date >= from && w.date <= to).sort((a, b) => a.date.localeCompare(b.date));
      const days = week.days.map((d) => addDays(from, d)).filter((d) => d >= TODAY && dayIs(x, d) !== 'done' && !loggedOn(x, d) && !(workoutOn(x, d) && !open(workoutOn(x, d)!)));
      const stay = here.filter((w) => days.includes(w.date)), free = days.filter((d) => !stay.some((w) => w.date === d)), loose = here.filter((w) => !stay.includes(w)), goes = new Map(loose.slice(0, free.length).map((w, i) => [w.id, free[i]])), out = loose.slice(free.length).map((w) => w.id);
      x = { ...x, workouts: x.workouts.filter((w) => !out.includes(w.id)).map((w) => (goes.has(w.id) ? { ...w, date: goes.get(w.id)! } : w)) };
      // A new day takes the workout that week has least of.
      for (const d of free.slice(loose.length)) { const list = kinds(f), has = x.workouts.filter((w) => w.date >= from && w.date <= to).map((w) => w.name), next = [...list].sort((a, b) => has.filter((h) => h === a.name).length - has.filter((h) => h === b.name).length)[0]; if (next) x = addWorkout(x, next, d); }
    }
  }
  const was: Record<string, Was> = { ...kept(x).was }, longer = week.minutes !== before.minutes || kept(x).was !== undefined;
  x = { ...x, workouts: x.workouts.map((w) => {
    if (!open(w)) return w; const how = week.hard[weekday(w.date)] ?? 'plan', mark = JSON.stringify(w.moves), old = was[w.id], base = old && old.made === mark ? old : { minutes: w.minutes, moves: w.moves };
    const time = before.time !== week.time ? week.time : w.time ?? week.time, resize = longer && !near(base.minutes, week.minutes);
    if (modeOf(x, w.id) !== 'plan') return { ...w, time };
    const moves = (resize ? lengthen(base.moves, base.minutes, week.minutes) : base.moves).map((m) => ({ ...m, sets: m.sets.map((s) => hardness(s, how)) })), minutes = resize ? week.minutes : base.minutes;
    if (resize || how !== 'plan' || old) was[w.id] = { minutes: base.minutes, moves: base.moves, made: JSON.stringify(moves) }; return { ...w, time, minutes, moves };
  }) };
  return { ...x, areas: { ...x.areas, [AREA]: { week, was } } };
}
/** Anything eased by hand goes back first, so the week can shape it. */
export const planned = (f: Facts): Facts => f.workouts.filter((w) => !w.done && w.date >= TODAY && f.live?.workoutId !== w.id && modeOf(f, w.id) !== 'plan').reduce((x, w) => setMode(x, w.id, 'plan'), f);
