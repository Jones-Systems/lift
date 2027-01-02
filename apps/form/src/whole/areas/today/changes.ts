// What moving, adding and easing a workout really does, as plain functions. The screens show the outcome first, then apply it.
import { movementById } from '../../../movements/data/movements';
import { answerFor, fits, insteadOf, whyNot } from '../../core/care';
import { addDays, daysBetween, longDay, monday, shortDate, TODAY } from '../../core/dates';
import { carryLoad, countSets, movesFrom, plannedFrom, shorten, swapMove, workoutOn } from '../../core/facts';
import type { Facts, FirstPlace, PlannedMove, Session, SetGoal, Workout } from '../../core/types';

type Dated = Pick<Facts, 'workouts'>;
type Lived = Pick<Facts, 'workouts' | 'sessions'>;

/* ---------------- saying a day ---------------- */

/** "today", "tomorrow", "Friday" in this week, or "Monday, Jan 11" in any other, where the name alone could mean two days. */
export function dayWord(iso: string): string {
  const d = daysBetween(TODAY, iso);
  return d === 0 ? 'today' : d === 1 ? 'tomorrow' : d === -1 ? 'yesterday' : monday(iso) === monday(TODAY) ? longDay(iso) : `${longDay(iso)}, ${shortDate(iso)}`;
}
export const onDay = (iso: string) => (Math.abs(daysBetween(TODAY, iso)) < 2 ? dayWord(iso) : `on ${dayWord(iso)}`);
export const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);
/** Minutes after midnight, as people say it. */
export const clock = (v: number) => { const h = Math.floor(v / 60), m = v % 60; return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
export function minutesAt(time?: string): number | null {
  const m = time?.match(/^(\d+):(\d+) (AM|PM)$/); return m ? (Number(m[1]) % 12) * 60 + Number(m[2]) + (m[3] === 'PM' ? 720 : 0) : null;
}

/* ---------------- what a day holds ---------------- */

/** The full workout someone logged on a day. A short session does not fill the day. */
export const loggedOn = (f: Lived, date: string): Session | undefined => {
  const w = workoutOn(f, date); return f.sessions.find((x) => (w?.done ? x.id === w.done : x.date === date && !x.snack));
};
export type DayIs = 'done' | 'planned' | 'missed' | 'free';
export const dayIs = (f: Lived, date: string): DayIs => { const w = workoutOn(f, date); return w?.done || (!w && loggedOn(f, date)) ? 'done' : !w ? 'free' : date < TODAY ? 'missed' : 'planned'; };
/** Planned earlier this week and not done. Never called late. */
export const waiting = (f: Lived): Workout | undefined => [...f.workouts].sort((a, b) => b.date.localeCompare(a.date)).find((w) => !w.done && w.date < TODAY && w.date >= monday(TODAY));
export const weekDone = (f: Lived, date = TODAY) => { const from = monday(date), to = addDays(from, 7), list = f.workouts.filter((w) => w.date >= from && w.date < to); return { done: list.filter((w) => w.done).length, of: list.length }; };

/* ---------------- moving ---------------- */

/** One workout going from one day to another. A move is one or more of these, applied together. */
export type Shift = { id: string; name: string; from: string; to: string };
/** For a day that already has a workout: the two change places, or that one goes to the next good day. */
export type How = 'swap' | 'along';

export function canGo(f: Facts, id: string, date: string): boolean {
  const w = f.workouts.find((x) => x.id === id), there = workoutOn(f, date);
  return !!w && !w.done && w.date !== date && date >= TODAY && f.live?.workoutId !== id && dayIs(f, date) !== 'done' && !(there && f.live?.workoutId === there.id);
}
/** Changing places would put the other workout in the past, so then it can only go along. */
export const canSwap = (from: string) => from >= TODAY;
export const place = <T extends Dated>(f: T, shifts: readonly Shift[]): T => ({ ...f, workouts: f.workouts.map((w) => { const to = shifts.find((x) => x.id === w.id)?.to; return to ? { ...w, date: to } : w; }) });
const busyBeside = (f: Dated, date: string, but: string) => [-1, 1].filter((by) => { const w = workoutOn(f, addDays(date, by)); return !!w && w.id !== but; }).length;
/** The next free day after one, with a day off beside it when the next few days allow. */
export function nextFree(f: Dated, after: string, id: string): string {
  const free = Array.from({ length: 14 }, (_, i) => addDays(after, i + 1)).filter((d) => d >= TODAY && !workoutOn(f, d));
  const soon = free.filter((d) => daysBetween(after, d) <= 4);
  return [...soon].sort((a, b) => busyBeside(f, a, id) - busyBeside(f, b, id) || a.localeCompare(b))[0] ?? free[0] ?? addDays(after, 15);
}
const shift = (w: Workout, to: string): Shift => ({ id: w.id, name: w.name, from: w.date, to });
/** Everything that changes when a workout goes to a day. */
export function shiftsFor(f: Facts, id: string, date: string, how: How = 'swap'): Shift[] {
  const w = f.workouts.find((x) => x.id === id), there = workoutOn(f, date); if (!w || !canGo(f, id, date)) return [];
  const first = shift(w, date); if (!there) return [first];
  if (how === 'swap' && canSwap(w.date)) return [first, shift(there, w.date)];
  // The day it leaves is free again, unless that day is over.
  const then = place(f, [first]); return [first, shift(there, nextFree({ workouts: then.workouts.filter((x) => x.id !== there.id) }, date, there.id))];
}
export type Near = { /** The workout on the day before or after. */ other: Workout; /** Where that one could go to leave a day off between. */ ease?: Shift };
/** After a move: is there a workout the day before or the day after? */
export function near(f: Dated, id: string): Near | null {
  const w = f.workouts.find((x) => x.id === id); if (!w) return null;
  const after = workoutOn(f, addDays(w.date, 1)), before = workoutOn(f, addDays(w.date, -1));
  if (after && !after.done) {
    const rest = { workouts: f.workouts.filter((x) => x.id !== after.id) }, to = [2, 3].map((by) => addDays(w.date, by)).find((d) => !workoutOn(rest, d) && !busyBeside(rest, d, after.id));
    return { other: after, ease: to ? shift(after, to) : undefined };
  }
  return before ? { other: before } : null;
}
/** "Full body moved to Friday. Hips and back moved to today." */
export const sayShifts = (shifts: readonly Shift[]) => shifts.map((x) => `${x.name} moved to ${dayWord(x.to)}.`).join(' ');
/** Said while a workout is held over a day, before letting go. */
export function sayOver(f: Facts, id: string, date: string | null): string {
  const w = f.workouts.find((x) => x.id === id); if (!w) return '';
  if (!date || date === w.date) return `Moving ${w.name}`;
  if (!canGo(f, id, date)) return date < TODAY ? 'That day has passed' : 'That day is done';
  const [, other] = shiftsFor(f, id, date); return `To ${dayWord(date)}${other ? `. ${other.name} goes to ${dayWord(other.to)}` : ''}`;
}

/* ---------------- lighter, shorter, and back ---------------- */

export type Mode = 'plan' | 'light' | 'short';
/** What a workout was before it was eased, so it can always go back. */
type Was = { how: Mode; minutes: number; sets: Record<string, SetGoal[]>; cut: PlannedMove[] };
export type TodayKept = { was: Record<string, Was>; /** The day open on Plan. */ day: string; /** Movements kept although they would rather skip them. */ own: string[]; /** Where a workout is done when not in its usual place, and what it holds in each place. */ where: Record<string, Where> };
type Where = { at: string; held: Record<string, Pick<Workout, 'minutes' | 'moves'>> };
export const todayStart: TodayKept = { was: {}, day: '', own: [], where: {} };
const kept = (f: Facts): TodayKept => ({ ...todayStart, ...(f.areas.today as Partial<TodayKept> | undefined) });
const keep = (f: Facts, patch: Partial<TodayKept>): Facts => ({ ...f, areas: { ...f.areas, today: { ...f.areas.today, ...patch } } });
export const modeOf = (f: Facts, id: string): Mode => kept(f).was[id]?.how ?? 'plan';
export const openDay = (f: Facts, day: string): Facts => keep(f, { day });
const change = (f: Facts, id: string, make: (w: Workout) => Workout): Facts => ({ ...f, workouts: f.workouts.map((w) => (w.id === id ? make(w) : w)) });
const ease = (s: SetGoal): SetGoal => (s.load ? { ...s, load: Math.max(5, s.load - Math.max(5, Math.round((s.load * 0.15) / 5) * 5)) } : s.secs !== undefined ? { ...s, secs: Math.max(10, s.secs - 10) } : { ...s, reps: Math.max(4, (s.reps ?? 8) - 2) });
/** Puts back what easing took away. Anything someone added or took out since then stays that way. */
function asPlanned(f: Facts, id: string): Facts {
  const all = kept(f).was, was = all[id]; if (!was) return f;
  const { [id]: _gone, ...rest } = all;
  return keep(change(f, id, (w) => ({ ...w, minutes: was.minutes, moves: [...w.moves.map((m) => (was.sets[m.key] ? { ...m, sets: was.sets[m.key] } : m)), ...was.cut.filter((m) => !w.moves.some((x) => x.key === m.key || x.id === m.id))] })), { was: rest });
}
export function setMode(f: Facts, id: string, how: Mode): Facts {
  if (how === modeOf(f, id)) return f;
  const back = asPlanned(f, id), w = back.workouts.find((x) => x.id === id); if (!w || how === 'plan') return back;
  const next = how === 'short' ? shorten(back, id) : change(back, id, (x) => ({ ...x, moves: x.moves.map((m) => ({ ...m, sets: m.sets.map(ease) })) })), left = next.workouts.find((x) => x.id === id)!;
  return keep(next, { was: { ...kept(next).was, [id]: { how, minutes: w.minutes, sets: Object.fromEntries(w.moves.map((m) => [m.key, m.sets])), cut: w.moves.filter((m) => !left.moves.some((x) => x.key === m.key)) } } });
}
export const SHORT = 20;
export const canShorten = (w: Workout) => w.minutes > SHORT;

/* ---------------- more than one place ---------------- */

/** The place a workout was planned for. The others go by their own names. */
export const USUAL = 'usual';
type Told = { place?: string; places?: FirstPlace[]; /** A workout's own plan for the other places, by workout. It comes before the shared one. */ own?: Record<string, FirstPlace[]> };
const told = (f: Facts): Told => (f.areas.first as Told | undefined) ?? {};
const others = (f: Facts, id: string) => (told(f).own?.[id] ?? told(f).places ?? []).filter((p) => movesFrom('', p.moves).length);
export const placeName = (f: Facts, at: string) => (at === USUAL ? told(f).place ?? 'Usual place' : at);
/** Every place this workout can be done, its usual one first. Empty when there is only one, or while workouts are on hold. */
export const placesOf = (f: Facts, id: string): string[] => { const list = others(f, id); return list.length && !f.profile.onHold ? [USUAL, ...list.map((p) => p.name)] : []; };
export const placeOf = (f: Facts, id: string) => kept(f).where[id]?.at ?? USUAL;
/** The same day and time in another place. What someone changed in either place is there again when they switch back. */
export function goTo(f: Facts, id: string, to: string): Facts {
  const here = placeOf(f, id), how = modeOf(f, id), full = setMode(f, id, 'plan'), w = full.workouts.find((x) => x.id === id); if (!w || w.done || to === here) return f;
  const held = { ...kept(f).where[id]?.held, [here]: { minutes: w.minutes, moves: w.moves } }, plan = others(f, id).find((p) => p.name === to), usual = held[USUAL]; if (!held[to] && !plan) return f;
  const put = (now: Pick<Workout, 'minutes' | 'moves'>) => keep(change(full, id, (x) => ({ ...x, ...now })), { where: { ...kept(f).where, [id]: { at: to, held } } });
  if (held[to]) return setMode(put(held[to]), id, how);
  const moves = movesFrom(`${id}-${to}`, plan!.moves).map((m) => carryLoad(f, m)), minutes = Math.max(5, Math.round((usual.minutes * countSets(moves)) / Math.max(1, countSets(usual.moves))));
  return setMode(edit(put({ minutes, moves }), id, (x) => workAround(x, id)), id, how);
}
/** "Now at a gym. 3 of 5 movements change. Still today, 7:30 AM." */
export function sayPlace(f: Facts, id: string, to: string): string {
  const was = f.workouts.find((x) => x.id === id), now = goTo(f, id, to).workouts.find((x) => x.id === id); if (!was || !now) return '';
  const fresh = now.moves.filter((m) => !was.moves.some((x) => x.id === m.id)).length, of = now.moves.length, name = placeName(f, to);
  return `Now ${name === 'Usual place' ? 'in your usual place' : name.charAt(0).toLowerCase() + name.slice(1)}. ${fresh === 0 ? 'The movements stay the same.' : fresh === of ? `All ${of} movements change.` : `${fresh} of ${of} movements change.`} Still ${[dayWord(was.date), was.time].filter(Boolean).join(', ')}.`;
}
/** A workout as it was first planned: full length, in its usual place. Copies for other days start from this. */
const asMade = (f: Facts, w: Workout): Workout => goTo(setMode(f, w.id, 'plan'), w.id, USUAL).workouts.find((x) => x.id === w.id) ?? w;

/* ---------------- editing ---------------- */

/** Any change to what is in a workout. Its minutes follow the number of sets. */
export function edit(f: Facts, id: string, make: (f: Facts) => Facts): Facts {
  const sets = (x: Facts) => countSets(x.workouts.find((w) => w.id === id)?.moves ?? []), next = make(f), before = sets(f), after = sets(next);
  return before && after && before !== after ? change(next, id, (w) => ({ ...w, minutes: Math.max(5, Math.round((w.minutes * after) / before)) })) : next;
}
export const setOrder = (f: Facts, id: string, keys: readonly string[]) => change(f, id, (w) => ({ ...w, moves: keys.flatMap((k) => w.moves.find((m) => m.key === k) ?? []) }));
export const leaveOut = (f: Facts, id: string): Facts => ({ ...f, workouts: f.workouts.filter((w) => w.id !== id) });
let made = 0;
/** What a new workout is made from. With an id, it is a copy of one that is planned. */
type Like = Pick<Workout, 'name' | 'minutes' | 'moves'> & Partial<Pick<Workout, 'id'>>;
/** The same workout again on another day, with its own copy of every set, and the same plan for other places. */
export function addWorkout(f: Facts, like: Like, date: string): Facts {
  const id = `added-${(made += 1)}-${date}`, own = like.id ? told(f).own?.[like.id] : undefined;
  return { ...f, ...(own && { areas: { ...f.areas, first: { ...f.areas.first, own: { ...told(f).own, [id]: own } } } }), workouts: [...f.workouts, { id, name: like.name, minutes: like.minutes, date, moves: like.moves.map((m, i) => ({ ...m, key: `${id}-${i}`, sets: m.sets.map((s) => ({ ...s })) })) }] };
}
/** Workouts someone could add: the ones in their plan, then ones they have done, then a gentle one to begin with. */
export function kinds(f: Facts): Like[] {
  const done: Like[] = f.sessions.filter((x) => !x.snack && x.moves.length).map((x) => ({ name: x.name, minutes: x.minutes, moves: x.moves.map((m, i) => ({ key: `${x.id}-${i}`, id: m.id, sets: m.sets })) }));
  const all: Like[] = [...f.workouts.map((w) => asMade(f, w)), ...done].filter((w, i, list) => w.moves.length && list.findIndex((x) => x.name === w.name) === i);
  return all.length ? all : [{ name: 'Full body', minutes: 20, moves: ['sit-to-stand', 'supported-row', 'wall-push-up', 'hip-hinge'].filter((id) => fits(f, id)).map(plannedFrom) }];
}
export const lastPlanned = (f: Dated) => f.workouts.reduce((last, w) => (w.date > last ? w.date : last), '');
/** The last planned week, twice more. */
export function addWeeks(f: Facts): Facts {
  const from = monday(lastPlanned(f) || TODAY), week = f.workouts.filter((w) => w.date >= from);
  return [7, 14].reduce((all, by) => week.reduce((x, w) => addWorkout(x, asMade(f, w), addDays(w.date, by)), all), f);
}

/* ---------------- around a limit or a sore spot ---------------- */

/** Something they would rather skip, kept because they said so. Form stops asking about it. */
export const keepAnyway = (f: Facts, ids: readonly string[]): Facts => keep(f, { own: [...new Set([...kept(f).own, ...ids])] });
/** Movements in a workout that are not right for this person now. On hold, the whole plan waits instead. */
export const unfit = (f: Facts, w: Pick<Workout, 'moves'>) => (f.profile.onHold ? [] : w.moves.filter((m) => { const { is } = answerFor(f, m.id); return is === 'never' || (is === 'rather' && !kept(f).own.includes(m.id)); }));
/** What would go in for each of them. Undefined when nothing is close. */
export function swapsFor(f: Facts, w: Pick<Workout, 'id' | 'moves'>): { m: PlannedMove; why: string; to?: string }[] {
  // Only things used in the same place count as things this person has there.
  const taken = w.moves.map((m) => m.id), here = { ...f, workouts: f.workouts.filter((x) => placeOf(f, x.id) === placeOf(f, w.id)) };
  return unfit(f, w).map((m) => { const to = insteadOf(here, m.id, taken) ?? undefined; if (to) taken.push(to); return { m, why: whyNot(f, m.id) ?? '', to }; });
}
/** Makes those swaps. A movement with nothing close to it is taken out, unless it is the only one. */
export function workAround(f: Facts, id: string): Facts {
  const w = f.workouts.find((x) => x.id === id); if (!w) return f;
  return swapsFor(f, w).reduce((x, { m, why, to }) => {
    if (to) return swapMove(x, id, m.key, to, `In place of ${movementById[m.id]?.name.toLowerCase() ?? 'another movement'}: ${why.charAt(0).toLowerCase()}${why.slice(1)}.`);
    return change(x, id, (y) => (y.moves.length > 1 ? { ...y, moves: y.moves.filter((z) => z.key !== m.key) } : y));
  }, f);
}
