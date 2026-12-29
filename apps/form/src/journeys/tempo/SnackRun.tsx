import { useEffect, useReducer } from 'react';
import type { Movement } from '../athlete/contract';
import { kgFromDisplay } from '../../features/training/model';
import type { Journey } from '../model';
import { previous } from '../training/progress';
import { shownLoad } from '../weight';
import { moveName, needsWeight, pace, repsOf, type SnackPlan } from './SnackModel';
import type { SnackSet } from './store';

/** One set of one movement: `at` is the movement's place in the snack, `n` its set number. */
export type Spot = { at: number; n: number };
export type Mark = Spot & Omit<SnackSet, 'movement' | 'number'>;
export type Mode = 'time' | 'count';
type Kept = Pick<Run, 'marks' | 'targets' | 'spot' | 'phase' | 'left'>;
export type Run = {
  plan: SnackPlan; mode: Mode; spot: Spot; paused: boolean;
  /** Moving, changing over to the next movement, or every set is done. */
  phase: 'work' | 'change' | 'over';
  marks: Mark[]; /** How many sets each movement has. */ targets: number[];
  /** Milliseconds: left in this turn, spent so far, and since the last tap. */
  left: number; spent: number; idle: number;
  loads: (number | null)[]; draft: { reps?: number; kg?: number };
  /** What just changed, with the way back. */
  note: { text: string; before: Kept } | null;
  /** The last turn ran out by itself, so the snack is over. */
  finished: boolean;
};

const work = pace.work * 1000, change = pace.change * 1000;
const same = (a: Spot, b: Spot) => a.at === b.at && a.n === b.n;
export const markAt = (run: Run, spot: Spot) => run.marks.find(mark => same(mark, spot));
/** Round by round, the order the snack is done in. */
export const orderOf = ({ targets }: Pick<Run, 'targets'>): Spot[] => targets.flatMap((sets, at) => Array.from({ length: sets }, (_, i) => ({ at, n: i + 1 })))
  .sort((a, b) => a.n - b.n || a.at - b.at);
const indexOf = (run: Run) => orderOf(run).findIndex(spot => same(spot, run.spot));
/** The next set still to do: later in the order first, then anything passed over when `wrap` is on. */
export function openAfter(run: Run, wrap = false): Spot | undefined {
  const order = orderOf(run), from = indexOf(run);
  const open = (spot: Spot) => !markAt(run, spot);
  return order.slice(from + 1).find(open) ?? (wrap ? order.slice(0, from + 1).find(open) : undefined);
}
const keep = ({ marks, targets, spot, phase, left }: Run): Kept => ({ marks, targets, spot, phase, left });
const put = (marks: Mark[], mark: Mark) => [...marks.filter(item => !same(item, mark)), mark];

export const loadOf = (run: Run) => {
  const { at } = run.spot;
  return run.loads[at] === null ? null : run.draft.kg ?? markAt(run, run.spot)?.kg ?? run.loads[at];
};
export const repsNow = (run: Run) => {
  const { at } = run.spot, last = run.marks.filter(mark => mark.at === at && mark.reps !== null).pop();
  return run.draft.reps ?? markAt(run, run.spot)?.reps ?? last?.reps ?? repsOf({ movement: run.plan.moves[at], reps: null });
};

type Act = { type: 'tick'; ms: number } | { type: 'pause' | 'resume' | 'next' | 'back' | 'log' | 'add' | 'remove' | 'undo' | 'hush' }
  | { type: 'mode'; mode: Mode } | { type: 'choose'; spot: Spot } | { type: 'reps' | 'load'; value: number };

/** Goes on to the next turn, or ends the snack after the last one. */
function advance(run: Run): Run {
  const next = openAfter(run);
  return next ? { ...run, spot: next, phase: 'change', left: change, draft: {} } : { ...run, phase: 'over', left: 0, finished: true };
}
function moveTo(run: Run, by: 1 | -1): Run {
  const count = run.targets.length, at = (run.spot.at + by + count) % count;
  const open = Array.from({ length: run.targets[at] }, (_, i) => i + 1).find(n => !markAt(run, { at, n }));
  return { ...run, spot: { at, n: open ?? run.targets[at] }, phase: 'work', left: work, draft: {}, note: null };
}

function step(run: Run, act: Act): Run {
  if (act.type === 'tick') {
    if (run.paused || run.phase === 'over' && run.mode === 'time') return run;
    if (run.mode === 'count') return { ...run, idle: run.idle + act.ms, spent: run.spent + (run.idle < pace.idle * 1000 ? act.ms : 0) };
    const left = run.left - act.ms, next = { ...run, left, spent: run.spent + Math.min(act.ms, run.left) };
    if (left > 0) return next;
    if (run.phase === 'change') return { ...next, phase: 'work', left: work };
    return advance({ ...next, marks: put(run.marks, { ...run.spot, reps: null, kg: run.loads[run.spot.at], seconds: pace.work }) });
  }
  const now = { ...run, idle: 0 };
  const { spot } = run;
  switch (act.type) {
    case 'pause': return { ...now, paused: true };
    case 'resume': return { ...now, paused: false };
    case 'hush': return { ...now, note: null };
    case 'mode': {
      if (act.mode === run.mode) return run;
      if (act.mode === 'count') return { ...now, mode: 'count', paused: false, phase: run.phase === 'over' ? 'over' : 'work', left: run.phase === 'work' ? run.left : work };
      const open = markAt(run, spot) ? openAfter(run, true) : spot;
      if (!open) return { ...now, mode: 'time', phase: 'over', left: 0, note: null };
      return { ...now, mode: 'time', spot: open, phase: 'work', left: same(open, spot) ? run.left || work : work, draft: {}, note: null };
    }
    case 'next': {
      if (run.mode === 'count') return moveTo(now, 1);
      if (run.phase === 'change') return { ...now, phase: 'work', left: work, paused: false };
      const seconds = Math.round((work - run.left) / 1000);
      return advance({ ...now, paused: false, ...(seconds >= pace.enough && { marks: put(run.marks, { ...spot, reps: null, kg: run.loads[spot.at], seconds }) }) });
    }
    case 'back': {
      if (run.mode === 'count') return moveTo(now, -1);
      const before = orderOf(run)[indexOf(run) - 1];
      if (!before) return { ...now, phase: 'work', left: work, paused: false };
      return { ...now, spot: before, phase: 'work', left: work, paused: false, marks: run.marks.filter(mark => !(same(mark, before) && mark.reps === null)) };
    }
    case 'choose': return { ...now, spot: act.spot, phase: 'work', left: work, draft: {}, note: null };
    case 'reps': return { ...now, draft: { ...run.draft, reps: act.value }, note: null };
    case 'load': {
      const loads = run.loads.map((kg, i) => i === spot.at ? act.value : kg);
      return { ...now, loads, draft: run.mode === 'count' ? { ...run.draft, kg: act.value } : {}, note: null };
    }
    case 'log': {
      const prior = markAt(run, spot), kg = loadOf(run), reps = repsNow(run);
      const marks = put(run.marks, { ...spot, reps, kg, seconds: prior?.seconds ?? null });
      const next = { ...now, marks, draft: {}, loads: run.loads.map((load, i) => i === spot.at ? kg : load),
        note: { text: prior ? `Set ${spot.n} changed.` : `Set ${spot.n} logged.`, before: keep(run) } };
      const mine = Array.from({ length: run.targets[spot.at] }, (_, i) => ({ at: spot.at, n: i + 1 })).find(item => !markAt(next, item));
      const after = openAfter(next, true);
      if (!mine && !after) return { ...next, phase: 'over', left: 0 };
      if (mine) return { ...next, spot: mine, phase: 'work', left: work };
      // On to the next exercise, from its first open set; the line says which exercise the set belonged to.
      const { at } = after!, n = Array.from({ length: run.targets[at] }, (_, i) => i + 1).find(item => !markAt(next, { at, n: item }))!;
      return { ...next, spot: { at, n }, phase: 'work', left: work, note: { ...next.note, text: `${moveName(run.plan.moves[spot.at])} done.` } };
    }
    case 'add': {
      const targets = run.targets.map((sets, i) => i === spot.at ? sets + 1 : sets);
      return { ...now, targets, spot: { at: spot.at, n: targets[spot.at] }, phase: 'work', left: work, draft: {}, note: { text: 'One more set added.', before: keep(run) } };
    }
    case 'remove': {
      const last = spot.n === run.targets[spot.at] && spot.n > run.plan.rounds;
      const targets = last ? run.targets.map((sets, i) => i === spot.at ? sets - 1 : sets) : run.targets;
      const next = { ...now, targets, marks: run.marks.filter(mark => !same(mark, spot)), draft: {}, note: { text: `Set ${spot.n} removed.`, before: keep(run) } };
      return last ? { ...next, spot: { at: spot.at, n: targets[spot.at] } } : { ...next, phase: 'work', left: work };
    }
    case 'undo': {
      if (!run.note) return now;
      const { before } = run.note, was = markAt(run, before.spot), had = before.marks.some(mark => same(mark, before.spot));
      // Taking back a set keeps its numbers ready, so nothing has to be entered twice.
      const draft = was && !had ? { reps: was.reps ?? undefined, kg: was.kg ?? undefined } : {};
      return { ...now, ...before, draft, note: null };
    }
  }
}

/** A sensible first weight: what was last used for this exercise, or something lighter than the practice weight for the arms. */
function firstLoad(j: Journey, id: Movement): number | null {
  if (!needsWeight(id)) return null;
  const last = previous(j.data.history, id)?.kg;
  if (last) return last;
  const { unit } = j.data.prefs, base = shownLoad(j.data.sample?.setup.practiceKg ?? 0, unit);
  const jump = unit === 'lb' ? 5 : 2.5, light = id === 'bicep-curl' || id === 'overhead-press' ? base / 2 : base;
  return kgFromDisplay(Math.max(jump, Math.round(light / jump) * jump), unit);
}
const begin = ({ j, plan, mode }: { j: Journey; plan: SnackPlan; mode: Mode }): Run => ({
  plan, mode, spot: { at: 0, n: 1 }, paused: false, phase: 'work', marks: [], targets: plan.moves.map(() => plan.rounds),
  left: work, spent: 0, idle: 0, loads: plan.moves.map(id => firstLoad(j, id)), draft: {}, note: null, finished: false,
});

/** The running snack. Its clock beats on whole seconds and holds by itself when the phone was put away. */
export function useSnackRun(j: Journey, plan: SnackPlan, mode: Mode, held: boolean) {
  const [run, act] = useReducer(step, { j, plan, mode }, begin);
  const { left, paused, phase, mode: now, idle } = run;
  const still = paused || held || phase === 'over' && now === 'time';
  useEffect(() => {
    if (still) return;
    const from = Date.now();
    const wait = now === 'time' ? Math.max(60, left % 1000 || 1000) : 1000;
    const beat = setTimeout(() => {
      const ms = Date.now() - from;
      if (ms > wait + pace.away * 1000) { if (now === 'time') act({ type: 'pause' }); else act({ type: 'tick', ms: wait }); }
      else act({ type: 'tick', ms });
    }, wait);
    return () => clearTimeout(beat);
  }, [idle, left, now, still]);
  return [run, act] as const;
}
export type SnackAct = ReturnType<typeof useSnackRun>[1];

export const setsOfRun = ({ plan, marks }: Run): SnackSet[] => [...marks].sort((a, b) => a.at - b.at || a.n - b.n)
  .map(({ at, n, reps, kg, seconds }) => ({ movement: plan.moves[at], number: n, reps, kg, seconds }));
export const minutesOfRun = (run: Run) => Math.max(1, Math.round(run.spent / 60_000));
/** Worth asking about before it is thrown away. */
export const hasWork = (run: Run) => run.marks.length > 0 || run.spent >= pace.worth * 1000;
