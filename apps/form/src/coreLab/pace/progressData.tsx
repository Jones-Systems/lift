import type { FigureMovement } from '../../features/shared/illustration';
import { liftedKg } from '../demoStore';
import { laneFor, p } from './kit';
import { bars, dayStart, library, minutesOf, plural, weekStart, wholeWeight, type PacePlan, type PaceSession, type Span } from './model';

/*
 * What Progress says about saved work. Every figure is added up from the history, so nothing here is a goal,
 * an estimate or a score. Weight and minutes are rounded once, for each saved workout, the way History shows
 * them. Every larger total adds those same numbers, so no two places can disagree.
 */

type Unit = 'lb' | 'kg';
export type Exercise = { id: string; name: string; weighted: boolean; sets: number; movement?: FigureMovement; fill: string; bed: string; deep: string };

/** Weight lifted in one workout, or in one exercise of it, in whole pounds or kilograms. */
export const liftedIn = (item: PaceSession, unit: Unit, id?: string) =>
  wholeWeight(liftedKg({ entries: id ? item.entries.filter(entry => entry.moveId === id) : item.entries }), unit);
const repsIn = (item: PaceSession, id?: string) => item.entries.reduce((sum, entry) => sum + (!id || entry.moveId === id ? entry.reps : 0), 0);
export const minutesIn = (items: readonly PaceSession[]) => items.reduce((sum, item) => sum + minutesOf(item.seconds), 0);

/** Every exercise in the history, today's first, each in the colour it has on every other screen. */
export function exercisesOf(history: readonly PaceSession[], plan: PacePlan): Exercise[] {
  const found = new Map<string, { sets: number; weighted: boolean; name: string; movement?: FigureMovement }>();
  for (const item of history) for (const entry of item.entries) {
    const known = found.get(entry.moveId);
    const move = item.plan.moves.find(one => one.id === entry.moveId);
    found.set(entry.moveId, {
      sets: (known?.sets ?? 0) + 1, weighted: (known?.weighted ?? false) || entry.kg > 0,
      name: library[entry.moveId]?.name ?? move?.name ?? 'Exercise', movement: library[entry.moveId]?.movement ?? move?.movement,
    });
  }
  const planned = plan.moves.map(move => move.id);
  const others = [...found.keys()].filter(id => !planned.includes(id)).sort((a, b) => found.get(b)!.sets - found.get(a)!.sets);
  // Two exercises can share a home colour. Where both can stand in one bar, the second takes the deep shade of it.
  const mixed = [...found.values()].some(one => one.weighted);
  const taken = new Map<string, number>();
  return [...planned, ...others].flatMap(id => {
    const known = found.get(id);
    if (!known) return [];
    const lane = laneFor(plan.moves.find(move => move.id === id) ?? { id });
    const together = known.weighted || !mixed;
    const turn = together ? taken.get(lane.tone) ?? 0 : 0;
    if (together) taken.set(lane.tone, turn + 1);
    return [{ id, ...known, fill: [lane.fill, lane.deep, p.theme.muted][turn] ?? p.theme.line, bed: lane.bed, deep: lane.deep }];
  });
}

export type Column = {
  /** Printed under the bar. */ label: string; /** Read aloud and shown when the bar is chosen. */ name: string;
  from: number; to: number; current: boolean; /** Hasn't happened yet. */ later: boolean;
  /** Pounds, kilograms or reps, whichever this chart counts. */ amount: number; /** The same split by exercise, in the order given. */ parts: number[];
  minutes: number; snackMinutes: number; workouts: number; snacks: number;
};

/** The weeks of this calendar month. The first and last are cut where the month is, so together they are exactly the month. */
function weeksOfMonth(now: number) {
  const today = new Date(now);
  const end = new Date(today.getFullYear(), today.getMonth() + 1, 1).getTime();
  const month = today.toLocaleDateString('en-US', { month: 'short' });
  const weeks: { from: number; to: number; label: string; name: string }[] = [];
  for (let from = new Date(today.getFullYear(), today.getMonth(), 1).getTime(); from < end; from = weeks[weeks.length - 1].to) {
    const to = Math.min(end, dayStart(weekStart(from), 7));
    const [first, last] = [new Date(from).getDate(), new Date(dayStart(to, -1)).getDate()];
    const name = first === last ? `${month} ${first}` : `${month} ${first} to ${last}`;
    weeks.push({ from, to, label: first === last ? `${first}` : `${first}\u2013${last}`, name: now >= from && now < to ? `This week, ${name}` : name });
  }
  return weeks;
}

/** Seven days, the weeks of this month, or every month since the first workout. */
export function columnsOf(history: readonly PaceSession[], span: Span, now: number, exercises: readonly Exercise[], unit: Unit, reps: boolean, picked?: Exercise): Column[] {
  const edges = span === 'month' ? weeksOfMonth(now) : bars(history, span, now);
  return edges.map(({ from, to, label, name }) => {
    const inside = history.filter(item => item.savedAt >= from && item.savedAt < to && (!picked || item.entries.some(entry => entry.moveId === picked.id)));
    const add = (id?: string) => inside.reduce((sum, item) => sum + (reps ? repsIn(item, id) : liftedIn(item, unit, id)), 0);
    const [workouts, snacks] = [inside.filter(item => !item.snack), inside.filter(item => item.snack)];
    return {
      label, name, from, to, current: now >= from && now < to, later: from > now,
      amount: add(picked?.id), parts: exercises.map(one => picked && picked.id !== one.id ? 0 : add(one.id)),
      minutes: minutesIn(workouts), snackMinutes: minutesIn(snacks), workouts: workouts.length, snacks: snacks.length,
    };
  });
}

export const monthName = (at: number, now: number) => new Date(at).toLocaleDateString('en-US', new Date(at).getFullYear() === new Date(now).getFullYear() ? { month: 'long' } : { month: 'long', year: 'numeric' });
/** The stretch of time on screen, said the same way beside every total. */
export function stretchOf(history: readonly PaceSession[], span: Span, now: number) {
  return span === 'week' ? 'this week' : span === 'month' ? `in ${monthName(now, now)}` : `since ${monthName(Math.min(now, ...history.map(item => item.savedAt)), now)}`;
}

/** What was done by this same day last week or last month, or null when no workout reaches that far back. */
export function before(history: readonly PaceSession[], span: Span, now: number, unit: Unit, reps: boolean, picked?: Exercise): number | null {
  if (span === 'lifetime') return null;
  const today = new Date(now);
  const from = span === 'week' ? dayStart(weekStart(now), -7) : new Date(today.getFullYear(), today.getMonth() - 1, 1).getTime();
  const last = new Date(today.getFullYear(), today.getMonth(), 0).getDate();
  const day = span === 'week' ? dayStart(now, -7) : new Date(today.getFullYear(), today.getMonth() - 1, Math.min(last, today.getDate())).getTime();
  if (!history.some(item => item.savedAt < (span === 'week' ? weekStart(now) : dayStart(now, 1 - today.getDate())))) return null;
  return history.filter(item => item.savedAt >= from && item.savedAt < dayStart(day, 1))
    .reduce((sum, item) => sum + (reps ? repsIn(item, picked?.id) : liftedIn(item, unit, picked?.id)), 0);
}

export const bare = (amount: number) => amount.toLocaleString('en-US');
export const spelled = (amount: number, reps: boolean, unit: Unit) => reps ? plural(amount, 'rep').replace(/^\d+/, bare(amount)) : `${bare(amount)} ${unit}`;

/** One kind line about how this stretch compares with the one before, up to the same day. */
export function comparison(span: Span, columns: readonly Column[], earlier: number | null, now: number, reps: boolean, unit: Unit) {
  const total = columns.reduce((sum, column) => sum + column.amount, 0);
  if (span === 'lifetime') {
    const best = columns.reduce((top, column) => column.amount > top.amount ? column : top, columns[0]);
    if (!best?.amount) return 'It all adds up from here.';
    const month = monthName(best.from, now);
    return best.current && columns.length > 1 ? `${month} is your biggest month so far.` : `Your biggest month was ${month}, with ${spelled(best.amount, reps, unit)}.`;
  }
  if (earlier === null) return 'Your starting point. It builds from here.';
  const then = span === 'week' ? 'by this day last week' : `by this day in ${new Date(new Date(now).getFullYear(), new Date(now).getMonth() - 1, 1).toLocaleDateString('en-US', { month: 'long' })}`;
  if (total > earlier) return `${spelled(total - earlier, reps, unit)} more than ${then}.`;
  if (!total) return `Nothing ${reps ? 'counted' : 'lifted'} yet this ${span}. Ready when you are.`;
  return total === earlier ? `The same as ${then}. Nice and steady.` : `A lighter ${span} so far, and that’s fine.`;
}

/** Weeks with a workout, month by month (a week belongs to the month that has most of it), and how long the run of them is. A week still under way doesn't end the run. */
export function steadyWeeks(history: readonly PaceSession[], now: number, most: number) {
  const starts = history.filter(item => !item.snack).map(item => weekStart(item.savedAt));
  const did = new Set(starts);
  const step = (ago: number) => dayStart(weekStart(now), -7 * ago);
  const from = did.has(step(0)) ? 0 : 1;
  let row = 0;
  while (did.has(step(from + row))) row++;
  const first = starts.length ? Math.min(...starts) : weekStart(now);
  const months: { name: string; label: string; weeks: { from: number; done: boolean }[] }[] = [];
  for (let week = first; week <= now; week = dayStart(week, 7)) {
    const middle = dayStart(week, 3);
    const name = new Date(middle).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    if (months[months.length - 1]?.name !== name) months.push({ name, label: new Date(middle).toLocaleDateString('en-US', { month: 'short' }), weeks: [] });
    months[months.length - 1].weeks.push({ from: week, done: did.has(week) });
  }
  const shown = months.slice(-most);
  const weeks = shown.flatMap(month => month.weeks);
  const began = step(from + Math.max(0, row - 1));
  const since = Math.min(now, ...history.filter(item => !item.snack && item.savedAt >= began).map(item => item.savedAt));
  return { row, since, open: from === 1, months: shown, active: weeks.filter(week => week.done).length, of: weeks.length };
}

/** The heaviest set, then the one with the most reps. The latest wins a tie. */
export function strongestSet(history: readonly PaceSession[]) {
  let best: { entry: PaceSession['entries'][number]; item: PaceSession } | undefined;
  for (const item of history) for (const entry of item.snack ? [] : item.entries) {
    if (!best || entry.kg > best.entry.kg || (entry.kg === best.entry.kg && entry.reps > best.entry.reps)) best = { entry, item };
  }
  return best && { ...best, move: best.item.plan.moves.find(move => move.id === best.entry.moveId) };
}

/** Running total at the end of each month, for the hill. */
export function climb(history: readonly PaceSession[], now: number, unit: Unit) {
  let sum = 0;
  return columnsOf(history, 'lifetime', now, [], unit, false).map(month => ({ label: month.label, name: month.name, total: sum += month.amount }));
}

export const totals = (history: readonly PaceSession[], unit: Unit) => ({
  workouts: history.filter(item => !item.snack).length,
  snacks: history.filter(item => item.snack).length,
  minutes: minutesIn(history),
  lifted: history.reduce((sum, item) => sum + liftedIn(item, unit), 0),
});
