// What the record screens read. Every figure comes from the finished sessions, and each session is split into its exercises and
// sets so that the parts always add up to the session's own total, to the pound.
import { DAY, monthDay, monthName, monthShort, MOVES, setLb, TODAY, WORKOUTS, type Session, type SetPlan } from '../../data';

export type Part = { move: string; sets: SetPlan[] };
/** Each exercise belongs to one area only, the one its first muscle is in, so areas add up to the whole. */
export const AREAS = ['Legs and hips', 'Chest and shoulders', 'Back and arms'] as const;
const AREA: Record<string, number> = { Quads: 0, Glutes: 0, Hamstrings: 0, Calves: 0, Chest: 1, Shoulders: 1, 'Front shoulders': 1, 'Side shoulders': 1, Lats: 2, Biceps: 2 };
export const areaOf = (move: string): string => AREAS[AREA[MOVES[move].muscles[0]] ?? 0];

const STEP = 2.5, split = new WeakMap<Session, Part[]>(), sumLb = (sets: SetPlan[]) => sets.reduce((n, x) => n + setLb(x), 0);
export const partLb = (p: Part) => sumLb(p.sets);
/** The exercises and sets of one session. A session that kept its sets shows those. */
export function partsOf(x: Session): Part[] {
  let parts = split.get(x);
  if (!parts) { parts = x.items ?? fit(x); split.set(x, parts); }
  return parts;
}
/** The sample year keeps totals only, so its weights are worked out from the plan in steps of 2.5 lb until they match the total. */
function fit(x: Session): Part[] {
  let room = x.sets; const parts: Part[] = [];
  for (const i of WORKOUTS[x.workout].items) { const sets = i.sets.slice(0, room).map(q => ({ ...q })); room -= sets.length; if (sets.length) parts.push({ move: i.move, sets }); }
  const heavy = parts.filter(p => p.sets[0].lb !== null), all = heavy.flatMap(p => p.sets), full = sumLb(all);
  if (!full) return parts;
  for (const q of all) q.lb = Math.max(STEP, Math.round(q.lb! * x.lb / full / STEP) * STEP);
  // Last sets take what is missing and first sets give back what is over, so the weight never drops from one set to the next.
  const last = heavy.map(p => p.sets[p.sets.length - 1]), first = heavy.map(p => p.sets[0]);
  for (let turn = 0; turn < 80; turn += 1) {
    const off = x.lb - sumLb(all); if (!off) break;
    const up = off > 0, from = up ? last : first, give = (q: SetPlan) => (up ? STEP : -STEP) * q.reps;
    const pair = from.flatMap(a => all.map(b => [a, b] as const)).find(([a, b]) => a !== b && give(a) - give(b) === off);
    if (pair) { pair[0].lb! += up ? STEP : -STEP; pair[1].lb! -= up ? STEP : -STEP; continue; }
    [...from].sort((a, b) => Math.abs(off - give(a)) - Math.abs(off - give(b)))[0].lb! += up ? STEP : -STEP;
  }
  return parts;
}

export type Slice = { by: 'all' | 'workout' | 'area' | 'move'; is: string };
export const ALL: Slice = { by: 'all', is: '' };
/** The weight of one session that belongs to the slice. */
export const lbIn = (x: Session, f: Slice) => f.by === 'all' ? x.lb : f.by === 'workout' ? (x.workout === f.is ? x.lb : 0) : partsOf(x).reduce((n, p) => n + ((f.by === 'area' ? areaOf(p.move) : p.move) === f.is ? partLb(p) : 0), 0);

export const setsIn = (x: Session, f: Slice) => f.by === 'all' ? x.sets : f.by === 'workout' ? (x.workout === f.is ? x.sets : 0) : partsOf(x).reduce((n, p) => n + ((f.by === 'area' ? areaOf(p.move) : p.move) === f.is ? p.sets.length : 0), 0);

export type Bucket = { from: number; /** Not included. */ to: number; name: string; tick: string; dates: string; now: boolean; sessions: Session[] };
const sundayOf = (at: number) => at - new Date(at).getUTCDay() * DAY;
const monthOf = (at: number, add = 0) => { const d = new Date(at); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + add, 1); };
export const span = (from: number, to: number) => from === to ? monthDay(from) : monthShort(from) === monthShort(to) ? `${monthDay(from)} to ${new Date(to).getUTCDate()}` : `${monthDay(from)} to ${monthDay(to)}`;
/** Weeks or months from the first session until now, none left out, with the sessions in each. */
export function buckets(sessions: Session[], per: 'week' | 'month'): Bucket[] {
  const out: Bucket[] = [];
  for (let from = per === 'week' ? sundayOf(sessions[0].at) : monthOf(sessions[0].at); from <= TODAY; from = out[out.length - 1].to) {
    const to = per === 'week' ? from + 7 * DAY : monthOf(from, 1), ago = Math.round((sundayOf(TODAY) - from) / DAY / 7);
    out.push({ from, to, now: to > TODAY, sessions: [], dates: span(from, Math.min(to - DAY, TODAY)), tick: per === 'week' ? monthDay(from) : monthShort(from), name: per === 'month' ? monthName(from) : ago === 0 ? 'This week' : ago === 1 ? 'Last week' : span(from, to - DAY) });
  }
  let n = 0; for (const x of sessions) { while (n < out.length - 1 && x.at >= out[n].to) n += 1; out[n].sessions.push(x); }
  return out;
}
export const isSnack = (x: Session) => x.workout === 'snack';
export const minutesOf = (list: Session[]) => list.reduce((n, x) => n + x.minutes, 0);
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
export const listed = (words: string[]) => words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
/** Quads and glutes. */
export const muscles = (words: string[]) => listed(words.map((w, i) => i ? w.toLowerCase() : w));
/** 3 sets of 10, or 8, 8, 6 reps. */
export const repsLine = (sets: SetPlan[]) => sets.every(x => x.reps === sets[0].reps) ? `${plural(sets.length, 'set')} of ${sets[0].reps}` : `${sets.map(x => x.reps).join(', ')} reps`;
export const loadLine = (sets: SetPlan[]) => { const lb = sets.map(x => x.lb ?? 0), lo = Math.min(...lb), hi = Math.max(...lb); return hi === 0 ? 'bodyweight' : lo === hi ? `${hi} lb` : `${lo} to ${hi} lb`; };
/** The same sets, told the friendly way. */
export const kindLine = (sets: SetPlan[]) => { const lb = sets.map(x => x.lb ?? 0), hi = Math.max(...lb), n = plural(sets.length, 'set'); return hi === 0 ? `${n} with your own weight` : lb.every(x => x === hi) ? `${n} with ${hi} lb` : lb[0] < hi ? `${n}, up to ${hi} lb` : `${n}, starting at ${lb[0]} lb`; };
