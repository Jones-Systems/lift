import type { FigureMovement } from '../../features/shared/illustration';
import type { Entry } from '../contract';
import { liftedKg } from '../demoStore';
import { laneOf, p } from './kit';
import { bars, DAY, dayStart, library, plural, weekStart, wholeWeight, type Bar, type PacePlan, type PaceSession, type Span } from './model';

/*
 * What Progress says about saved work. Every figure is added up from the history, so nothing here is a goal,
 * an estimate or a score.
 */

type Unit = 'lb' | 'kg';
export type Exercise = { id: string; name: string; weighted: boolean; sets: number; movement?: FigureMovement; fill: string; bed: string; deep: string };

/** Every exercise in the history. Today's come first, in plan order, so each keeps the lane colour it has elsewhere. */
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
  return [...planned, ...others].flatMap((id, index) => {
    const known = found.get(id);
    if (!known) return [];
    // There are five lane colours. After those, a plain lane is clearer than a colour used twice.
    const lane = index < 5 ? laneOf(index) : { fill: p.theme.line, bed: p.theme.soft, deep: p.theme.ink };
    return [{ id, ...known, fill: lane.fill, bed: lane.bed, deep: lane.deep }];
  });
}

export type Column = Bar & {
  /** Kilograms, or reps when the chosen exercise uses bodyweight. */ amount: number;
  /** The same amount split by exercise, in the order given. */ parts: number[];
  /** Hasn't happened yet. */ later: boolean;
};
const amountOf = (entry: Entry, reps: boolean) => reps ? entry.reps : entry.reps * entry.kg;

export function columnsOf(history: readonly PaceSession[], span: Span, now: number, exercises: readonly Exercise[], picked?: Exercise): Column[] {
  const reps = !!picked && !picked.weighted;
  return bars(history, span, now, picked?.id).map(bar => {
    const entries = history.filter(item => item.savedAt >= bar.from && item.savedAt < bar.to).flatMap(item => item.entries);
    const parts = exercises.map(({ id, weighted }) => (picked ? picked.id !== id : !weighted) ? 0
      : entries.filter(entry => entry.moveId === id).reduce((sum, entry) => sum + amountOf(entry, reps), 0));
    return { ...bar, parts, amount: parts.reduce((sum, part) => sum + part, 0), later: bar.from > now };
  });
}

/** Everything lifted in the stretch just before the one on screen, or null when no record reaches that far back. */
export function before(history: readonly PaceSession[], span: Span, columns: readonly Column[], picked?: Exercise): number | null {
  if (span === 'lifetime' || !columns.length) return null;
  const to = columns[0].from;
  const from = dayStart(to, span === 'week' ? -7 : -35);
  if (!history.some(item => item.savedAt < to)) return null;
  const reps = !!picked && !picked.weighted;
  return history.filter(item => item.savedAt >= from && item.savedAt < to).flatMap(item => item.entries)
    .filter(entry => !picked || entry.moveId === picked.id).reduce((sum, entry) => sum + amountOf(entry, reps), 0);
}

/** "1,640" without its unit, for the numbers over the bars. */
export const bare = (amount: number, reps: boolean, unit: Unit) => (reps ? Math.round(amount) : wholeWeight(amount, unit)).toLocaleString('en-US');
export const spelled = (amount: number, reps: boolean, unit: Unit) => reps ? plural(Math.round(amount), 'rep') : `${bare(amount, false, unit)} ${unit}`;

/** One kind line about how this stretch compares with the last. */
export function comparison(span: Span, columns: readonly Column[], earlier: number | null, reps: boolean, unit: Unit) {
  const total = columns.reduce((sum, column) => sum + column.amount, 0);
  if (span === 'lifetime') {
    const best = columns.reduce((top, column) => column.amount > top.amount ? column : top, columns[0]);
    if (!best?.amount) return 'It all adds up from here.';
    return best.current && columns.length > 1 ? `${best.name.replace(/ \d+$/, '')} is your biggest month so far.` : `Your biggest month was ${best.name.replace(/ \d+$/, '')}, with ${spelled(best.amount, reps, unit)}.`;
  }
  const last = span === 'week' ? 'last week' : 'the 5 weeks before';
  if (earlier === null) return 'This is where your story starts.';
  const change = Number(bare(total, reps, unit).replace(/,/g, '')) - Number(bare(earlier, reps, unit).replace(/,/g, ''));
  if (change > 0) return `${change.toLocaleString('en-US')} ${reps ? change === 1 ? 'rep' : 'reps' : unit} more than ${last}.`;
  if (change === 0) return total ? `The same as ${last}. Nice and steady.` : 'A quiet stretch. Your track is ready when you are.';
  return span === 'week' ? 'A lighter week so far, and that’s fine.' : 'A lighter few weeks, and that’s fine.';
}

/** The last few weeks, oldest first, and how many in a row have a workout. An open week doesn't end the run. */
export function weekSteps(history: readonly PaceSession[], now: number, count: number) {
  const starts = history.filter(item => !item.snack).map(item => weekStart(item.savedAt));
  const did = new Set(starts);
  const step = (ago: number) => dayStart(weekStart(now), -7 * ago);
  const first = starts.length ? Math.min(...starts) : weekStart(now);
  let row = 0;
  for (let ago = did.has(step(0)) ? 0 : 1; did.has(step(ago)); ago++) row++;
  const known = Math.min(count, Math.round((weekStart(now) - first) / (7 * DAY)) + 1);
  const weeks = Array.from({ length: known }, (_, i) => ({ from: step(known - 1 - i), done: did.has(step(known - 1 - i)) }));
  return { row, weeks, active: weeks.filter(week => week.done).length };
}

/** The heaviest set, then the one with the most reps. The latest wins a tie. */
export function strongestSet(history: readonly PaceSession[]) {
  let best: { entry: Entry; item: PaceSession } | undefined;
  for (const item of history) for (const entry of item.snack ? [] : item.entries) {
    if (!best || entry.kg > best.entry.kg || (entry.kg === best.entry.kg && entry.reps > best.entry.reps)) best = { entry, item };
  }
  return best && { ...best, move: best.item.plan.moves.find(move => move.id === best.entry.moveId) };
}

/** Running total at the end of each month, for the hill. */
export function climb(history: readonly PaceSession[], now: number) {
  let sum = 0;
  return bars(history, 'lifetime', now).map(month => ({ label: month.label, name: month.name, kg: sum += month.kg }));
}

export const totals = (history: readonly PaceSession[]) => ({
  workouts: history.filter(item => !item.snack).length,
  snacks: history.filter(item => item.snack).length,
  minutes: Math.round(history.reduce((sum, item) => sum + item.seconds, 0) / 60),
  kg: history.reduce((sum, item) => sum + liftedKg(item), 0),
});

/** A full lap of the minutes chart: the next round amount of time above what was done. */
export function lapMinutes(minutes: number) {
  return [30, 60, 120, 180, 300, 600, 900, 1200, 1500, 2100, 3000, 4500, 6000, 9000, 12000].find(size => size >= minutes) ?? Math.ceil(minutes / 6000) * 6000;
}
export const lapWord = (minutes: number) => minutes < 60 ? 'half an hour' : plural(minutes / 60, 'hour');
