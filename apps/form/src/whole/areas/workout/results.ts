// What a finished workout adds up to. Everything said at the finish is worked out from the logged sets.
import { longDay, TODAY, weekOf } from '../../core/dates';
import { countSets, heaviest, lastTime, lifted, nextWorkout, perSide, totalLifted } from '../../core/facts';
import type { DoneMove, Facts, Session, SetGoal } from '../../core/types';
import { wentUp } from './moves';

export type Plate = { move: number; /** How much the big number grows when this one lands. */ adds: number; best: boolean };
export type Results = {
  title: string; /** The big number, and what it counts. */ total: number; of: string; sets: number; plates: Plate[];
  best: { id: string; set: SetGoal } | null; ups: { id: string; words: string }[]; /** Weights used for the first time. */ found: { id: string; load: number }[];
  planned: number; finished: number; next: string | null;
};
export function resultsOf(f: Pick<Facts, 'sessions' | 'workouts' | 'profile'>, done: Session): Results {
  const { units, name } = f.profile, moves = done.moves, at = f.sessions.indexOf(done), before = { sessions: f.sessions.slice(at + 1) }, pounds = totalLifted(moves), sets = countSets(moves);
  const both = (m: DoneMove) => (perSide(m.id) ? 2 : 1), reps = moves.reduce((n, m) => n + m.sets.reduce((x, s) => x + (s.reps ?? 0), 0) * both(m), 0);
  const secs = moves.reduce((n, m) => n + m.sets.reduce((x, s) => x + (s.secs ?? 0), 0) * both(m), 0), kind = pounds ? 'load' : reps ? 'reps' : 'secs', share = (s: SetGoal, m: DoneMove) => (kind === 'load' ? lifted(s, m.id) / (units === 'kg' ? 2.205 : 1) : kind === 'reps' ? (s.reps ?? 0) * both(m) : (s.secs ?? 0) * both(m));
  const best = heaviest(moves), plan = f.workouts.find((w) => w.done === done.id), week = f.workouts.filter((w) => weekOf(TODAY).includes(w.date)), finished = week.filter((w) => w.done).length, next = nextWorkout(f), who = name ? `, ${name}` : '';
  const all = !plan || sets >= countSets(plan.moves), whole = !!plan && all && week.length > 1 && finished === week.length;
  return {
    title: !before.sessions.length && !done.snack ? `Your first one${who}` : whole ? `Your whole week, done${who}` : all ? `You did it${who}` : `That counts${who}`,
    total: Math.round(kind === 'load' ? pounds / (units === 'kg' ? 2.205 : 1) : kind === 'reps' ? reps : secs), of: kind === 'load' ? (units === 'kg' ? 'kilograms lifted' : 'pounds lifted') : kind === 'reps' ? 'reps done' : 'seconds held', sets,
    plates: moves.flatMap((m, move) => m.sets.map((s) => ({ move, adds: share(s, m), best: best?.set === s }))), best,
    ups: moves.flatMap((m) => { const words = wentUp(before, m.id, m.sets, units); return words ? [{ id: m.id, words }] : []; }),
    found: moves.flatMap((m) => { const load = m.sets.at(-1)?.load; return load && !lastTime(before, m.id) ? [{ id: m.id, load }] : []; }),
    planned: week.length, finished, next: next ? `Next: ${nextName(next.name)} on ${longDay(next.date)}.` : null,
  };
}
const nextName = (name: string) => name.charAt(0).toLowerCase() + name.slice(1);
export const fixDone = (f: Facts, session: string, move: number, index: number, set: SetGoal): Facts => ({ ...f, sessions: f.sessions.map((x) => (x.id !== session ? x : { ...x, moves: x.moves.map((m, i) => (i !== move ? m : { ...m, sets: m.sets.map((s, n) => (n === index ? set : s)) })) })) });
