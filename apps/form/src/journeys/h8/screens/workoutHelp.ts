import { history, moves, setCount, weightOf, workouts, type MoveId, type PlannedMove } from '../data/sample';
import { doneIn, nextOpen, slot, type Live } from '../data/state';

/** Changes to the workout that is under way. The plan itself is left as it was, and nothing logged is ever lost. */
type Patch = Partial<Omit<Live, 'startedAt' | 'pausedAt' | 'pausedFor'>>;
const withMoves = (live: Live, list: PlannedMove[], logged = live.logged, at = live.at): Patch => {
  const workout = { ...live.workout, moves: list };
  const safe = { move: Math.min(at.move, list.length - 1), set: 0 };
  safe.set = at.move === safe.move ? Math.min(at.set, list[safe.move].sets.length - 1) : 0;
  return { workout, logged, at: nextOpen({ ...live, workout, logged }, safe) ?? safe };
};
const open = (live: Live, move: number, set: number) => !live.logged[slot(move, set)];

/** About a fifth lighter, in steps the dumbbells come in. */
export const lighterLoad = (move: MoveId, load: number) => {
  const step = moves[move].pair ? 10 : 5;
  return !load ? 0 : Math.max(step, Math.min(load - step, Math.round(load * 0.8 / step) * step));
};
export const lighter = (live: Live): Patch => withMoves(live, live.workout.moves.map((m, i) =>
  ({ ...m, sets: m.sets.map((x, k) => open(live, i, k) ? { ...x, load: lighterLoad(m.move, x.load) } : x) })));

/** One less set of every movement that still has more than one to go. */
export const shorter = (live: Live): Patch => withMoves(live, live.workout.moves.map((m, i) => {
  const left = m.sets.filter((_, k) => open(live, i, k)).length, last = m.sets.length - 1;
  return left && last > 0 && open(live, i, last) && (left > 1 || doneIn(live, i) > 0) ? { ...m, sets: m.sets.slice(0, -1) } : m;
}));
export const setsLeft = (list: PlannedMove[], live: Live) => setCount({ ...live.workout, moves: list }) - Object.keys(live.logged).length;

const usualLoad = (move: MoveId) => {
  if (moves[move].bodyweight) return 0;
  const past = history.find(e => e.sets?.[move]?.length)?.sets?.[move] ?? Object.values(workouts).flatMap(w => w.moves).find(m => m.move === move)?.sets;
  return past && weightOf(past) ? past[0].load : moves[move].pair ? 20 : 10;
};
/** Another movement for the sets that are left. Sets already done stay with the movement they were done in. */
export function swap(live: Live, index: number, to: MoveId): Patch {
  const m = live.workout.moves[index], load = usualLoad(to), done = doneIn(live, index);
  const fresh = (list: PlannedMove['sets']) => ({ ...m, move: to, sets: list.map(x => ({ reps: x.reps, load })) });
  if (!done) return withMoves(live, live.workout.moves.map((x, i) => i === index ? fresh(x.sets) : x), live.logged, { move: index, set: 0 });
  const kept = m.sets.map((x, k) => ({ x, k })).filter(({ k }) => !open(live, index, k)), rest = m.sets.filter((_, k) => open(live, index, k));
  const logged = Object.fromEntries(Object.entries(live.logged).map(([key, value]) => {
    const [i, k] = key.split('-').map(Number);
    return [i === index ? slot(i, kept.findIndex(x => x.k === k)) : i > index ? slot(i + 1, k) : key, value];
  }));
  const list = live.workout.moves.flatMap((x, i) => i === index ? [{ ...m, sets: kept.map(y => y.x) }, fresh(rest)] : [x]);
  return { ...withMoves(live, list, logged, { move: index + 1, set: 0 }), last: null };
}
