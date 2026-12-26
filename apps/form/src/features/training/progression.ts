// What to do next on each movement, and which starter workout comes next, from finished workouts only.
// Pure: nothing is stored, no plan is changed and no weight is ever raised without the person choosing it.
import type { Plan, Schedule } from '../../api/domain';
export type LiftKind = 'weight' | 'band' | 'body';
export type LiftSet = Readonly<{ reps: number; weightKg: number }>;
export type LiftRecord = Readonly<{ date: string; sets: readonly LiftSet[] }>;
export type LiftTarget = Readonly<{ setTarget: number; repMin: number; repMax: number }>;
export type NextAction = 'find_weight' | 'same' | 'more_reps_beyond_range' | 'offer_step_up' | 'slower_reps'
  | 'lighter' | 'much_lighter' | 'harder_version' | 'easier_version';
/** `weightKg` is what the app fills in. `offerKg` is only suggested, on the condition that last time felt comfortable. */
export type NextTarget = Readonly<{ action: NextAction; weightKg: number | null; aim: number; reason: NextReason; offerKg?: number }>;
export type NextReason = 'first' | 'building' | 'ready' | 'stopped_early' | 'one_hard' | 'two_hard' | 'step_too_big' | 'short_break' | 'break' | 'long_break' | 'unclear' | 'below_bar';

const DAY = 86_400_000;
const ordinaryBarKg = 20; // A 20 kg bar can also be logged with the display set to pounds.
const tidy = (kg: number) => Math.round(kg * 1000) / 1000;
const downTo = (kg: number, step: number) => tidy(Math.max(0, Math.floor(kg / step + 1e-6) * step));

/** The weight used for every set or, when it varied, the heaviest one that reached the bottom of the range. */
function workingWeight(sets: readonly LiftSet[], repMin: number): number {
  const made = sets.filter(set => set.reps >= repMin).map(set => set.weightKg);
  return made.length ? Math.max(...made) : Math.min(...sets.map(set => set.weightKg));
}

/** `records` are finished workouts containing this movement, oldest first, with confirmed sets only. `lightest` is the least the equipment can weigh. */
export function nextTarget(target: LiftTarget, kind: LiftKind, records: readonly LiftRecord[], now: number, stepKg: number, lightest = 0): NextTarget {
  const { repMin, repMax, setTarget } = target;
  const usable = records.filter(({ date, sets }) => Number.isFinite(Date.parse(date)) && Date.parse(date) <= now && sets.length > 0
    && (kind !== 'weight' || sets.every(set => set.weightKg > 0)));
  const last = usable.at(-1);
  // A newer record that cannot be read means the history no longer describes what the person did last.
  if (!last || last !== records.at(-1)) return { action: 'find_weight', weightKg: null, aim: repMin, reason: 'first' };
  const weight = workingWeight(last.sets, repMin), at = kind === 'weight' ? weight : null;
  const result = (action: NextAction, reason: NextReason, aim: number, weightKg: number | null = at): NextTarget => ({ action, reason, aim, weightKg });
  // The same working weight below an ordinary empty bar in two workouts suggests a lighter bar. Once could be a typing slip.
  const used = usable.map(record => workingWeight(record.sets, repMin));
  const lighterBars = used.filter((kg, i) => kg < lightest && used.indexOf(kg) < i);
  const floor = Math.max(stepKg, Math.min(lightest, ...lighterBars));
  const easier = (share: number, reason: NextReason): NextTarget => kind !== 'weight' ? result('easier_version', reason, repMin)
    : weight <= floor ? result('same', reason, repMin)
      : result(share > 0.15 ? 'much_lighter' : 'lighter', reason, repMin, Math.max(floor, Math.min(tidy(weight - stepKg), downTo(weight * (1 - share), stepKg))));

  const days = (now - Date.parse(last.date)) / DAY;
  if (days >= 84) return { action: 'find_weight', weightKg: null, aim: repMin, reason: 'long_break' };
  const before = usable.at(-2), heaviest = Math.max(...last.sets.map(set => set.weightKg));
  // A jump this large is more likely a slip in the log than a real lift, so nothing is built on it, even after a break.
  if (kind === 'weight' && heaviest > (before ? 1.5 * Math.max(...before.sets.map(set => set.weightKg)) : 3 * Math.min(...last.sets.map(set => set.weightKg))))
    return { action: 'find_weight', weightKg: null, aim: repMin, reason: 'unclear' };
  if (kind === 'weight' && weight < Math.min(lightest, ordinaryBarKg, ...lighterBars)) return { action: 'find_weight', weightKg: null, aim: repMin, reason: 'below_bar' };
  if (days >= 42) return easier(0.2, 'break');
  if (days >= 21) return easier(0.1, 'break');

  const lowest = Math.min(...last.sets.map(set => set.reps));
  const steady = last.sets.every(set => set.weightKg === weight);
  const same = !!before && before.sets.every(set => set.weightKg === weight);
  const missed = (record: LiftRecord) => record.sets.some(set => set.reps < repMin);
  // Weights that changed within the workout: carry on from the heaviest that worked.
  if (!steady) return result(weight < last.sets[0]!.weightKg ? 'lighter' : 'same', missed(last) ? 'one_hard' : 'building', repMin);
  if (missed(last)) {
    // An increase that went badly is undone at once; otherwise one hard day changes nothing.
    const misses = last.sets.filter(set => set.reps < repMin).length;
    if (kind === 'weight' && before && workingWeight(before.sets, repMin) < weight && (misses > 1 || lowest < repMin - 2))
      return weight <= floor ? result('same', 'two_hard', repMin) : result('lighter', 'two_hard', repMin, Math.max(floor, workingWeight(before.sets, repMin)));
    if (same && missed(before)) return easier(0.1, 'two_hard');
    return result('same', 'one_hard', repMin);
  }
  if (days >= 14) return result('same', 'short_break', repMin);
  if (last.sets.length < setTarget) return result('same', 'stopped_early', Math.min(repMax, Math.max(repMin, lowest)));
  const reached = (record: LiftRecord, reps: number) => record.sets.length >= setTarget && record.sets.every(set => set.reps >= reps);
  const twice = (reps: number) => same && reached(last, reps) && reached(before, reps);
  if (!twice(repMax)) return result('same', 'building', Math.min(repMax, lowest + 1));
  if (kind !== 'weight') return result('harder_version', 'ready', repMin);
  const share = stepKg / weight, extra = Math.min(20, repMax + 3);
  if (share > 0.2) return result('slower_reps', 'step_too_big', repMin);
  if (share > 0.1 && !twice(extra)) return result('more_reps_beyond_range', 'step_too_big', extra);
  return { ...result('offer_step_up', 'ready', repMin), offerKg: tidy(weight + stepKg) };
}

type Items = readonly Readonly<{ id: string }>[];
export type RotationPlan = Readonly<{ id: string; createdAt: string; updatedAt: string; items: Items }>;
export type FinishedWorkout = Readonly<{ planId: string; completedAt: string | null; sets: readonly Readonly<{ status: string }>[];
  planSnapshot?: Readonly<{ items: Items }> }>;

/** The usual next step for a movement in kilograms, from its catalog load label. A guess: nobody is asked which weights they own. */
export function stepKg(loadLabel: string | undefined, unit: 'kg' | 'lb'): number {
  const [kg, lb] = /machine/i.test(loadLabel ?? '') ? [5, 10] : /bar\b/i.test(loadLabel ?? '') ? [2.5, 5] : [2, 5];
  return unit === 'kg' ? kg : lb * 0.45359237;
}

/** An ordinary empty bar. Lighter ones exist, so a lighter weight in the person's own log takes over. */
export function lightestKg(loadLabel: string | undefined, unit: 'kg' | 'lb'): number {
  return !/\bbar\b/i.test(loadLabel ?? '') ? 0 : unit === 'kg' ? ordinaryBarKg : 45 * 0.45359237;
}

type LoggedWorkout = Readonly<{
  id: string; status: string; startedAt: string; completedAt: string | null;
  occurrences: readonly Readonly<{ id: string; exerciseId: string }>[];
  sets: readonly Readonly<{ occurrenceId: string; setNumber: number; status: string; reps: number; weightKg: number }>[];
}>;

/** Finished workouts with at least one confirmed set of this movement, oldest first. */
export function liftRecords(history: readonly LoggedWorkout[], exerciseId: string): LiftRecord[] {
  return history.flatMap(workout => {
    if (workout.status !== 'completed' || !workout.completedAt) return [];
    const ids = new Set(workout.occurrences.filter(row => row.exerciseId === exerciseId).map(row => row.id));
    const sets = workout.sets.filter(set => ids.has(set.occurrenceId) && set.status === 'confirmed')
      .sort((a, b) => a.setNumber - b.setNumber).map(({ reps, weightKg }) => ({ reps, weightKg }));
    return sets.length ? [{ date: workout.completedAt, sets }] : [];
  }).sort((a, b) => a.date.localeCompare(b.date));
}

/** A starter workout's place in its week, from most of its item ids, so moving one movement in from another workout changes nothing. */
function starterPlace(items: Items): { place: number; of: number } | null {
  const votes = new Map<string, number>();
  for (const { id } of items) {
    const found = /^starter-w([1-4]of[2-4])-/.exec(id)?.[1];
    if (found) votes.set(found, (votes.get(found) ?? 0) + 1);
  }
  const [first, second] = [...votes].sort((a, b) => b[1] - a[1]), best = first && first[1] !== second?.[1] ? first[0] : null;
  return best ? { place: Number(best[0]), of: Number(best.at(-1)) } : null;
}

// The server saves a starter week in one step, so its workouts are created moments apart. A person saving two plans takes longer.
const savedTogether = (a: RotationPlan, b: RotationPlan) => Math.abs(Date.parse(a.createdAt) - Date.parse(b.createdAt)) <= 2000;

/** Even if every movement was replaced, history may identify a starter week saved together. */
export function mayRotate(plans: readonly RotationPlan[]): boolean {
  const first = plans[0];
  return !!first && plans.some(plan => plan !== first && savedTogether(first, plan));
}

/**
 * The starter week in turn order, longest ago first. Finished means at least one confirmed set. A missed day never skips one,
 * and a removed one is simply left out. When the most recently saved plan is not from a starter week, that plan is offered as before.
 */
export function workoutRotation<P extends RotationPlan>(plans: readonly P[], history: readonly FinishedWorkout[]): P[] {
  const first = plans[0];
  if (!first) return [];
  const together = plans.filter(plan => plan === first || savedTogether(first, plan))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    // Replacing every movement removes the place from the plan, but not from a workout already finished with it.
    .map(plan => ({ plan, known: starterPlace(plan.items)
      ?? history.flatMap(row => row.planId === plan.id && row.planSnapshot ? starterPlace(row.planSnapshot.items) ?? [] : [])[0] ?? null }));
  const of = together.findLast(row => row.known)?.known?.of;
  if (!of) return [first];
  // Two weeks saved in the same moment: only the newest one counts.
  const newest = together.filter(({ known }, i) => !known || (known.of === of && !together.some((other, j) => j > i && other.known?.of === of && other.known.place === known.place))).slice(-of);
  const week = newest.map(row => row.plan), known = newest.map(row => row.known);
  // The first workout is saved last. Workouts that lost their place take the free ones in that order.
  const free = [...Array.from({ length: of - 1 }, (_, i) => i + 2), 1].filter(place => !known.some(row => row?.place === place));
  const finished = (plan: P) => history.reduce((latest, row) =>
    row.planId === plan.id && row.completedAt && row.sets.some(set => set.status === 'confirmed') ? Math.max(latest, Date.parse(row.completedAt)) : latest, 0);
  return week.map((plan, i) => ({ plan, at: finished(plan), place: known[i]?.place ?? free.shift() ?? of }))
    .sort((a, b) => a.at - b.at || a.place - b.place).map(row => row.plan);
}

export function nextWorkout<P extends RotationPlan>(plans: readonly P[], history: readonly FinishedWorkout[]): P | null {
  return workoutRotation(plans, history)[0] ?? null;
}

/** Whether an unsaved week follows the starter rotation. A saved schedule keeps its own order. */
export const followsRotation = (schedule: Pick<Schedule, 'derived'>, rotation: readonly unknown[] | null | undefined): boolean =>
  schedule.derived && !!rotation && rotation.length > 1;

/**
 * The schedule with an unsaved week in turn order. Only open dates take a turn: the server still owns every date, status and session ID.
 * Each weekday of the suggested template gets the first workout shown on it. Null means the order is still loading.
 */
export function inTurnOrder(schedule: Schedule, rotation: readonly Pick<Plan, 'id' | 'name'>[] | null | undefined): Schedule | null {
  if (schedule.derived && rotation === null) return null;
  if (!rotation || !followsRotation(schedule, rotation)) return schedule;
  let turn = 0;
  const first = new Map<number, string>();
  const days = schedule.days.map(day => {
    if (day.date < schedule.today || day.status !== 'planned') return day;
    const plan = rotation[turn++ % rotation.length]!, weekday = new Date(`${day.date}T00:00:00Z`).getUTCDay() || 7;
    if (!first.has(weekday)) first.set(weekday, plan.id);
    return { ...day, planId: plan.id, planName: plan.name };
  });
  return { ...schedule, days, template: schedule.template.map(entry => ({ ...entry, planId: first.get(entry.weekday) ?? entry.planId })) };
}

/** One plain line for the workout screen. `load` formats kilograms in the person's unit. */
export function nextLine(next: NextTarget, kind: LiftKind, target: LiftTarget, last: LiftRecord | null, load: (kg: number) => string): string | null {
  if (next.reason === 'first' || !last) return null;
  const { repMin, repMax } = target;
  if (next.reason === 'unclear') return 'Last time’s weight looks unusually high. Check it, and start light today.';
  if (next.reason === 'below_bar') return `${load(Math.min(...last.sets.map(set => set.weightKg)))} is less than most empty bars. Check it, and count the bar in the weight.`;
  if (next.reason === 'long_break') return `It has been a while, so ${kind === 'weight' ? 'find your weight again from light' : 'start with an easier version'}. You may regain strength faster than when you first started.`;
  const reps = last.sets.map(set => set.reps).join(', ');
  const weights = new Set(last.sets.map(set => set.weightKg));
  const was = kind === 'weight' && weights.size === 1 ? `${load(last.sets[0]!.weightKg)} for ${reps}` : reps;
  const use = next.weightKg === null ? '' : load(next.weightKg);
  const start = `Last time: ${was} reps. `;
  const again = kind === 'weight' ? `Use ${use} again` : 'Do the same version again';
  switch (next.reason) {
    case 'break': return start + (next.action === 'same' ? `After the break, use ${use} and stop early if it feels hard.`
      : kind === 'weight' ? `After the break, start at ${use} and see how you feel.` : 'After the break, start with an easier version and see how you feel.');
    case 'short_break': return `${start}${again} and see how you feel. No need to catch up.`;
    case 'one_hard': return `${start}One hard day is normal. ${kind === 'weight' ? `Use ${use}` : 'Do the same version again'} and aim for ${repMin}.`;
    case 'two_hard': return start + (kind === 'weight' ? next.action === 'same' ? `Stay at ${use}, do fewer reps if you need to, and build back up to ${repMin}.` : `Go down to ${use} and build back up from ${repMin}.` : 'Use an easier version and build back up.');
    case 'stopped_early': return `${start}${again} and try to finish every set.`;
    case 'step_too_big': return start + (next.action === 'slower_reps' ? `The next weight up is a big jump. Stay at ${use} and lower for 3 seconds.`
      : `The next weight up is a big jump. Stay at ${use} and work up to ${next.aim} on every set first.`);
    case 'ready': return start + (next.offerKg !== undefined
      ? `If that felt comfortable, try the next weight up, about ${load(next.offerKg)}, from ${repMin} reps. If not, stay at ${use}.`
      : kind === 'band' ? `If that felt comfortable, try a stronger band from ${repMin} reps. If not, stay as you are.`
        : `If that felt comfortable, try a harder version: pause at the hardest point or lower for 3 seconds. If not, stay as you are.`);
    default: return `${start}${again} and add a rep to any set below ${repMax}.`;
  }
}
