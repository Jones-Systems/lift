// The sample week and the rules that keep it workable when something moves. Pure functions: no React and no clock.
// "Today" is always Wednesday of a made-up week.
import type { MoveId } from '../../../variants/d/moves';

export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const TODAY = 2;
export const LAST_DAY = DAY_NAMES.length - 1;
export const DAY_LIST: readonly number[] = DAY_NAMES.map((_, day) => day);

export type WorkoutId = 'legs' | 'upper' | 'full' | 'walk' | 'stretch';
export type MoveLine = { move: MoveId; name: string; sets: number; reps: number; /** Null means bodyweight. */ kg: number | null; /** Added to the count of reps, such as "each side". */ per?: string };
export type Workout = {
  name: string; /** Fits a day of the week strip. */ short: string; /** How it reads inside a sentence. */ inline: string;
  /** A walk or a stretch: fine next to anything. */ light: boolean; minutes: number; moves: readonly MoveLine[]; about?: string;
};

const line = (move: MoveId, name: string, sets: number, reps: number, kg: number | null, per?: string): MoveLine => ({ move, name, sets, reps, kg, per });

export const WORKOUTS: Record<WorkoutId, Workout> = {
  legs: { name: 'Lower body', short: 'Lower', inline: 'lower body', light: false, minutes: 40, moves: [
    line('back-squat', 'Back squat', 3, 8, 40), line('romanian-deadlift', 'Romanian deadlift', 3, 8, 35),
    line('reverse-lunge', 'Reverse lunge', 2, 8, 6, 'each side'), line('calf-raise', 'Calf raise', 2, 12, 8)] },
  upper: { name: 'Upper body', short: 'Upper', inline: 'upper body', light: false, minutes: 35, moves: [
    line('bench-press', 'Bench press', 3, 8, 30), line('bent-over-row', 'Bent-over row', 3, 8, 30),
    line('overhead-press', 'Overhead press', 2, 8, 20), line('biceps-curl', 'Biceps curl', 2, 10, 8)] },
  full: { name: 'Full body', short: 'Full', inline: 'full body', light: false, minutes: 35, moves: [
    line('deadlift', 'Deadlift', 3, 6, 50), line('push-up', 'Push-up', 3, 8, null),
    line('bent-over-row', 'Bent-over row', 2, 8, 30), line('calf-raise', 'Calf raise', 2, 12, 8)] },
  walk: { name: 'Walk', short: 'Walk', inline: 'the walk', light: true, minutes: 25, moves: [], about: 'A steady walk, at a pace where you can still talk. Anywhere you like.' },
  stretch: { name: 'Stretch', short: 'Stretch', inline: 'the stretch', light: true, minutes: 10, moves: [], about: 'Hips, calves, chest and shoulders. Slow and easy, on the floor or beside a chair.' },
};

/** "3 sets of 8, 40 kg". */
export function lineDetail({ sets, reps, kg, per }: MoveLine): string {
  return `${sets} sets of ${reps}${per ? ` ${per}` : ''}, ${kg === null ? 'bodyweight' : `${kg} kg`}`;
}

/** One set as it was done. `line` is its movement's place in the workout. */
export type LoggedSet = { line: number; reps: number; kg: number | null };
/** What was really done: "8, 8 and 7 reps, 40 kg". A change of weight starts a new part. */
export function doneDetail(line: number, log: readonly LoggedSet[]): string {
  const parts: { kg: number | null; reps: number[] }[] = [];
  for (const set of log) if (set.line === line) { const last = parts[parts.length - 1]; if (last && last.kg === set.kg) last.reps.push(set.reps); else parts.push({ kg: set.kg, reps: [set.reps] }); }
  return parts.length ? capital(parts.map(({ kg, reps }) => `${list(reps.map(String))} reps, ${kg === null ? 'bodyweight' : `${kg} kg`}`).join(', then ')) : 'Not this time';
}

/**
 * `day` is null for a workout left out of the week. `home` is the day it was planned on. `wanted` is the day the person
 * last chose for it, when that is not home: a workout that only made room goes back there as soon as it can.
 */
export type Item = { id: string; workout: WorkoutId; day: number | null; home: number; wanted?: number | null; done: boolean; /** What was logged, once done. Missing when it was only marked as done. */ log?: readonly LoggedSet[] };
export type Week = { items: readonly Item[]; /** Days the person keeps free. Nothing moves there by itself. */ free: readonly number[] };

export const SAMPLE_WEEK: Week = {
  items: [
    { id: 'upper', workout: 'upper', day: 0, home: 0, done: false },
    { id: 'walk-1', workout: 'walk', day: 1, home: 1, done: true },
    { id: 'legs', workout: 'legs', day: 2, home: 2, done: false },
    { id: 'full', workout: 'full', day: 4, home: 4, done: false },
    { id: 'walk-2', workout: 'walk', day: 5, home: 5, done: false },
  ],
  free: [],
};

export const workoutOf = (item: Item): Workout => WORKOUTS[item.workout];
export const isMissed = (item: Item): boolean => !item.done && item.day !== null && item.day < TODAY;
/** Main workout first, then the light one that shares the day. */
export const onDay = (week: Week, day: number): Item[] => week.items.filter((i) => i.day === day).sort((a, b) => Number(workoutOf(a).light) - Number(workoutOf(b).light));
/** Something planned here that has since moved to another day, when nothing took its place. */
export const movedFrom = (week: Week, day: number): Item | null => (onDay(week, day).length ? null : week.items.find((i) => i.home === day && i.day !== day && !i.done) ?? null);

const wantedOf = (item: Item): number | null => (item.wanted === undefined ? item.home : item.wanted);

export type Shift = { id: string; to: number | null; why: 'room' | 'gap' | 'back' };
export type Outcome = { week: Week; /** What else had to change. */ shifts: readonly Shift[]; /** Strength workouts now on the day before or after the moved one. */ nextTo: readonly Item[]; /** Anything else on the same day. */ shares: readonly Item[]; cost: number };

/* What a rearrangement costs. The cheapest week wins, so the fewest things move, and the shortest way. */
const COST = { leftOut: 100, clash: 1000, share: 14, backToBack: 30, shift: 10, perDay: 2, refill: 8, reorder: 2, earlier: 0.5, /** Staying where it only made room, against going back. */ away: 4, back: 1 };

function weekCost(items: readonly Item[]): number {
  let cost = 0;
  const strength = new Set<number>();
  for (const day of DAY_LIST) {
    const here = items.filter((i) => i.day === day && !isMissed(i)), heavy = here.filter((i) => !workoutOf(i).light).length;
    if (heavy) strength.add(day);
    if (heavy > 1) cost += COST.clash * (heavy - 1);
    if (here.length > 1 && here.some((i) => workoutOf(i).light)) cost += COST.share;
  }
  for (const day of strength) if (strength.has(day + 1)) cost += COST.backToBack;
  return cost;
}

/**
 * Puts one workout on a day and works out the rest of the week round it. The rules, in plain words: the day the person
 * chose always wins; one strength workout a day; a day between strength workouts where there is room; as little else
 * moves as possible; what only made room goes back when it can; nothing new ever lands on today or on a day kept free.
 */
export function moveTo(week: Week, id: string, to: number): Outcome {
  const moving = week.items.find((i) => i.id === id)!, from = moving.day;
  // One that had no room before may come back. One the person left out stays out.
  const others = week.items.filter((i) => i.id !== id && !i.done && (i.day ?? wantedOf(i) ?? -1) >= TODAY);
  const fixed = week.items.filter((i) => i.id !== id && !others.includes(i));
  const placed: Item = { ...moving, day: to, wanted: to };
  const choices = others.map((o): (number | null)[] => [o.day, ...DAY_LIST.filter((day) => day !== o.day && (day > TODAY || day === wantedOf(o)) && day >= TODAY && !week.free.includes(day)), ...(o.day === null ? [] : [null])]);
  const best = { items: [] as Item[], cost: Infinity };
  const walk = (n: number, chosen: Item[], cost: number) => {
    if (cost >= best.cost) return;
    if (n === others.length) {
      const items = [...fixed, placed, ...chosen], order = chosen.filter((i) => !workoutOf(i).light && i.day !== null);
      let total = cost + weekCost(items);
      for (const a of order) for (const b of order) if (a.home < b.home && a.day! > b.day!) total += COST.reorder;
      if (total < best.cost) { best.items = items; best.cost = total; }
      return;
    }
    const o = others[n], wanted = wantedOf(o), was = o.day ?? wanted!;
    for (const day of choices[n]) {
      let extra = 0;
      if (day === null) extra = COST.leftOut;
      else if (day === wanted) extra = day === o.day ? 0 : COST.back;
      else if (day === o.day) extra = COST.away;
      else extra = COST.shift + COST.perDay * Math.abs(day - was) + (day < was ? COST.earlier : 0) + (day === from && o.day !== to ? COST.refill : 0);
      walk(n + 1, [...chosen, { ...o, day }], cost + extra);
    }
  };
  walk(0, [], 0);
  const byId = new Map(best.items.map((i) => [i.id, i] as const));
  const shifts = others.flatMap((o): Shift[] => {
    const now = byId.get(o.id)!.day; if (now === o.day) return [];
    return [{ id: o.id, to: now, why: now === wantedOf(o) ? 'back' : o.day === to || workoutOf(o).light ? 'room' : 'gap' }];
  });
  const next: Week = { items: week.items.map((i) => byId.get(i.id)!), free: week.free.filter((day) => day !== to) };
  const live = next.items.filter((i) => i.id !== id && i.day !== null && !isMissed(i));
  return {
    week: next, shifts, cost: best.cost,
    nextTo: workoutOf(moving).light ? [] : live.filter((i) => !workoutOf(i).light && Math.abs(i.day! - to) === 1),
    shares: live.filter((i) => i.day === to),
  };
}

/** The days a workout can go to, each with what it would do to the rest of the week. */
export function optionsFor(week: Week, id: string): { day: number; outcome: Outcome }[] {
  const item = week.items.find((i) => i.id === id)!;
  return DAY_LIST.filter((day) => day >= TODAY && day !== item.day).map((day) => ({ day, outcome: moveTo(week, id, day) }));
}

/** The day that disturbs the week least, after today and not kept free. Null when every day is kept free. */
export function bestDay(week: Week, id: string): number | null {
  const open = optionsFor(week, id).filter(({ day }) => day > TODAY && !week.free.includes(day));
  return open.length ? open.reduce((a, b) => (b.outcome.cost < a.outcome.cost ? b : a)).day : null;
}

/* ---------------- words ---------------- */

export const dayWord = (day: number): string => (day === TODAY ? 'today' : DAY_NAMES[day]);
export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const list = (parts: readonly string[]): string => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);
const nameIn = (week: Week, id: string) => workoutOf(week.items.find((i) => i.id === id)!).inline;

/** What choosing a day would do, said before it is chosen. */
export function consequence(week: Week, to: number, { shifts, nextTo, shares }: Outcome): { text: string; quiet: boolean } {
  const parts: string[] = [];
  shifts.filter((s) => s.to !== null).forEach((s, i) => parts.push(`${nameIn(week, s.id)} ${i ? '' : s.why === 'back' ? 'goes ' : 'moves '}${s.why === 'back' ? 'back ' : ''}to ${dayWord(s.to!)}`));
  if (shifts.some((s) => s.to === null)) parts.push(`no room for ${list(shifts.filter((s) => s.to === null).map((s) => nameIn(week, s.id)))}`);
  if (shares.length) parts.push(`same day as ${list(shares.map((i) => workoutOf(i).inline))}`);
  if (nextTo.length) parts.push(shifts.some((s) => s.id === nextTo[0].id) ? 'with no day between' : `the day ${nextTo[0].day! > to ? 'before' : 'after'} ${workoutOf(nextTo[0]).inline}`);
  return parts.length ? { text: capital(parts.join(', ')), quiet: false } : { text: 'Nothing else changes', quiet: true };
}

/** What a move did, said once it is done. */
export function moveNote(week: Week, id: string, to: number, outcome: Outcome): string {
  const kept = outcome.shifts.filter((s) => s.to !== null), out = outcome.shifts.filter((s) => s.to === null);
  let note = `${capital(nameIn(week, id))} moved to ${dayWord(to)}.`;
  // One change says why. Several say only where, so the note stays short enough to take in at a glance.
  if (kept.length) note += ` ${capital(list(kept.map((s) => `${nameIn(week, s.id)} ${s.why === 'back' ? 'back ' : ''}to ${dayWord(s.to!)}`)))}${kept.length > 1 || kept[0].why === 'back' ? '' : kept[0].why === 'gap' ? ', to keep a day between' : ', to make room'}.`;
  if (out.length) note += ` No room for ${list(out.map((s) => nameIn(week, s.id)))}, so left out.`;
  return note;
}

const COUNT = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
const count = (n: number) => COUNT[n] ?? String(n);
/** The week in one line, when nothing has just changed. */
export function weekLine(week: Week): string {
  const done = week.items.filter((i) => i.done).length, left = week.items.filter((i) => !i.done && i.day !== null && i.day >= TODAY).length;
  if (!left) return done ? `${capital(count(done))} done, and nothing left to do this week.` : 'Nothing planned for the rest of the week.';
  return `${done ? `${capital(count(done))} done, ${count(left)}` : capital(count(left))} still to come.`;
}
