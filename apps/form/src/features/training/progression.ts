// What to do next on each movement, and which starter workout comes next, from finished workouts only.
// Pure: nothing is stored, no plan is changed and no weight is ever raised without the person choosing it.
export type LiftKind = 'weight' | 'band' | 'body';
export type LiftSet = Readonly<{ reps: number; weightKg: number }>;
export type LiftRecord = Readonly<{ date: string; sets: readonly LiftSet[] }>;
export type LiftTarget = Readonly<{ setTarget: number; repMin: number; repMax: number }>;
export type NextAction = 'find_weight' | 'same' | 'more_reps_beyond_range' | 'offer_step_up' | 'slower_reps'
  | 'lighter' | 'much_lighter' | 'harder_version' | 'easier_version';
/** `weightKg` is what the app fills in. `offerKg` is only suggested, on the condition that last time felt comfortable. */
export type NextTarget = Readonly<{ action: NextAction; weightKg: number | null; aim: number; reason: NextReason; offerKg?: number }>;
export type NextReason = 'first' | 'building' | 'ready' | 'stopped_early' | 'one_hard' | 'two_hard' | 'step_too_big' | 'short_break' | 'break' | 'long_break' | 'unclear';

const DAY = 86_400_000;
const tidy = (kg: number) => Math.round(kg * 1000) / 1000;
const downTo = (kg: number, step: number) => tidy(Math.max(0, Math.floor(kg / step + 1e-6) * step));

/** The weight used for every set or, when it varied, the heaviest one that reached the bottom of the range. */
function workingWeight(sets: readonly LiftSet[], repMin: number): number {
  const made = sets.filter(set => set.reps >= repMin).map(set => set.weightKg);
  return made.length ? Math.max(...made) : Math.min(...sets.map(set => set.weightKg));
}

/** `records` are finished workouts containing this movement, oldest first, with confirmed sets only. */
export function nextTarget(target: LiftTarget, kind: LiftKind, records: readonly LiftRecord[], now: number, stepKg: number): NextTarget {
  const { repMin, repMax, setTarget } = target;
  const usable = records.filter(({ date, sets }) => Number.isFinite(Date.parse(date)) && Date.parse(date) <= now && sets.length > 0
    && (kind !== 'weight' || sets.every(set => set.weightKg > 0)));
  const last = usable.at(-1);
  // A newer record that cannot be read means the history no longer describes what the person did last.
  if (!last || last !== records.at(-1)) return { action: 'find_weight', weightKg: null, aim: repMin, reason: 'first' };
  const weight = workingWeight(last.sets, repMin), at = kind === 'weight' ? weight : null;
  const result = (action: NextAction, reason: NextReason, aim: number, weightKg: number | null = at): NextTarget => ({ action, reason, aim, weightKg });
  const easier = (share: number, reason: NextReason): NextTarget => kind !== 'weight' ? result('easier_version', reason, repMin)
    : weight <= stepKg ? result('same', reason, repMin)
      : result(share > 0.15 ? 'much_lighter' : 'lighter', reason, repMin, Math.max(stepKg, Math.min(tidy(weight - stepKg), downTo(weight * (1 - share), stepKg))));

  const days = (now - Date.parse(last.date)) / DAY;
  if (days >= 84) return { action: 'find_weight', weightKg: null, aim: repMin, reason: 'long_break' };
  const before = usable.at(-2), heaviest = Math.max(...last.sets.map(set => set.weightKg));
  // A jump this large is more likely a slip in the log than a real lift, so nothing is built on it, even after a break.
  if (kind === 'weight' && heaviest > (before ? 1.5 * Math.max(...before.sets.map(set => set.weightKg)) : 3 * Math.min(...last.sets.map(set => set.weightKg))))
    return { action: 'find_weight', weightKg: null, aim: repMin, reason: 'unclear' };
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
      return result('lighter', 'two_hard', repMin, workingWeight(before.sets, repMin));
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

export type RotationPlan = Readonly<{ id: string; createdAt: string; updatedAt: string; items: readonly Readonly<{ id: string }>[] }>;
export type FinishedWorkout = Readonly<{ planId: string; completedAt: string | null; sets: readonly Readonly<{ status: string }>[] }>;

/** The usual next step for a movement in kilograms, from its catalog load label. A guess: nobody is asked which weights they own. */
export function stepKg(loadLabel: string | undefined, unit: 'kg' | 'lb'): number {
  const [kg, lb] = /machine/i.test(loadLabel ?? '') ? [5, 10] : /bar\b/i.test(loadLabel ?? '') ? [2.5, 5] : [2, 5];
  return unit === 'kg' ? kg : lb * 0.45359237;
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

/** A starter workout's place in its set, kept in its item ids so it survives edits. */
export function starterPlace(plan: RotationPlan): { place: number; of: number } | null {
  for (const { id } of plan.items) {
    const match = /^starter-w([1-4])of([2-4])-/.exec(id);
    if (match) return { place: Number(match[1]), of: Number(match[2]) };
  }
  return null;
}

// The server saves a starter week in one step. A missing or unreadable day must not be filled from an older week.
const savedTogether = (a: RotationPlan, b: RotationPlan) => Math.abs(Date.parse(a.createdAt) - Date.parse(b.createdAt)) <= 2000;

/**
 * The workout to offer: the starter workout finished longest ago, where finished means at least one confirmed set. A missed day never skips one, and a removed one is
 * simply left out. When the most recently saved plan is not a starter workout, that plan is offered as before.
 */
export function nextWorkout<P extends RotationPlan>(plans: readonly P[], history: readonly FinishedWorkout[]): P | null {
  const first = plans[0];
  const own = first && starterPlace(first);
  if (!first || !own) return first ?? null;
  const newest = new Map<number, P>();
  for (const plan of [...plans].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))) {
    if (plan !== first && !savedTogether(first, plan)) continue;
    const place = starterPlace(plan);
    if (place && place.of === own.of && !newest.has(place.place)) newest.set(place.place, plan);
  }
  const finished = (plan: P) => history.reduce((latest, row) =>
    row.planId === plan.id && row.completedAt && row.sets.some(set => set.status === 'confirmed') ? Math.max(latest, Date.parse(row.completedAt)) : latest, 0);
  return [...newest].sort(([a, x], [b, y]) => finished(x) - finished(y) || a - b)[0]![1];
}

/** One plain line for the workout screen. `load` formats kilograms in the person's unit. */
export function nextLine(next: NextTarget, kind: LiftKind, target: LiftTarget, last: LiftRecord | null, load: (kg: number) => string): string | null {
  if (next.reason === 'first' || !last) return null;
  const { repMin, repMax } = target;
  if (next.reason === 'unclear') return 'Last time’s weight looks unusually high. Check it, and start light today.';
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
