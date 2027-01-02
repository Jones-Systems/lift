// Two quick ways to change a planned workout: another exercise for the same part of the body, and another length. Both keep what
// they started from, so the length can always go back and a swap never offers what someone just left.
import type { Gear, MovementItem } from '../../movements/contract';
import { movementById } from '../../movements/data/movements';
import { suitable } from './care';
import { carryLoad, countSets, plannedFrom } from './facts';
import type { Facts, PlannedMove, Workout } from './types';

type Kept = { /** What each place in a workout has held, by `workout:key`. The last one is there now. */ tried: Record<string, string[]>; /** A workout at the length it was planned for, and the length picked since. */ full: Record<string, { minutes: number; moves: PlannedMove[]; now: number; gave: string }> };
const keptOf = (f: Facts): Kept => ({ tried: {}, full: {}, ...(f.areas.tune as Partial<Kept> | undefined) });
const keep = (f: Facts, patch: Partial<Kept>): Facts => ({ ...f, areas: { ...f.areas, tune: { ...f.areas.tune, ...patch } } });
const put = (f: Facts, id: string, make: (w: Workout) => Workout): Facts => ({ ...f, workouts: f.workouts.map((w) => (w.id === id ? make(w) : w)) });
const same = (moves: readonly PlannedMove[]) => JSON.stringify(moves.map((m) => [m.key, m.id, m.sets]));

/* ---------------- another exercise ---------------- */

/** What could stand in for the movement at `key`, closest first: the same main muscles, what this person has, and what suits them. */
export function standIns(f: Facts, id: string, key: string): string[] {
  const w = f.workouts.find((x) => x.id === id), m = w?.moves.find((x) => x.key === key); if (!w || !m) return [];
  const tried = keptOf(f).tried[`${id}:${key}`], from = movementById[tried?.[0] ?? m.id], now = movementById[m.id]; if (!from || !now) return [];
  const have = new Set<Gear>(['chair', 'wall', ...from.gear, ...[...f.workouts, ...f.sessions].flatMap((x) => x.moves.flatMap((y) => movementById[y.id]?.gear ?? []))]), most = Math.max(from.level, 2);
  const close = (x: MovementItem) => 3 * x.main.filter((y) => from.main.includes(y)).length + (x.family === from.family ? 2 : 0) + x.also.filter((y) => from.main.includes(y) || from.also.includes(y)).length - Math.abs(x.level - from.level) / 2;
  return suitable(f).filter((x) => x.id !== m.id && !w.moves.some((y) => y.id === x.id) && x.level <= most && x.main.some((y) => from.main.includes(y)) && x.gear.every((g) => have.has(g))).sort((a, b) => close(b) - close(a)).map((x) => x.id);
}
/** The next one. It goes through all of them before any comes back, and never straight back to the one just left. */
export function swapNext(f: Facts, id: string, key: string): { f: Facts; to: string } | null {
  const list = standIns(f, id, key), name = `${id}:${key}`, now = f.workouts.find((x) => x.id === id)?.moves.find((x) => x.key === key); if (!now || !list.length) return null;
  const k = keptOf(f), was = k.tried[name] ?? [], tried = was[was.length - 1] === now.id ? was : [...was, now.id], left = tried[tried.length - 2];
  const fresh = list.filter((x) => !tried.includes(x)), again = tried.find((x) => x !== left && list.includes(x)), to = fresh[0] ?? again ?? null; if (!to) return null;
  // The part of the body stays the one it began with. Someone who has seen them all goes round again.
  const next = fresh.length ? [...tried, to] : [tried[0], ...tried.slice(1).filter((x) => x !== to), to], sets = now.sets.length;
  const made = { ...carryLoad(f, plannedFrom(to)), key }, move = { ...made, sets: Array.from({ length: sets }, (_, i) => ({ ...(made.sets[i] ?? made.sets[made.sets.length - 1]) })) }, full = k.full[id];
  const out = put(f, id, (w) => ({ ...w, moves: w.moves.map((m) => (m.key === key ? move : m)) })), after = out.workouts.find((w) => w.id === id)!;
  return { to, f: keep(out, { tried: { ...k.tried, [name]: next }, ...(full ? { full: { ...k.full, [id]: { ...full, gave: same(after.moves), moves: full.moves.map((m) => (m.key === key ? { ...move, sets: m.sets.map((_x, i) => ({ ...(move.sets[i] ?? move.sets[move.sets.length - 1]) })) } : m)) } } } : null) }) };
}

/* ---------------- another length ---------------- */

const LEAST = 2, MOST = 5;
/** What this workout is at its own length. Anything someone changed since makes the changed one the new start. */
function fullOf(f: Facts, w: Workout): { minutes: number; moves: PlannedMove[] } { const x = keptOf(f).full[w.id]; return x && x.gave === same(w.moves) ? x : { minutes: w.minutes, moves: w.moves }; }
/** A short one, its own length, and a long one. */
export function lengthsFor(f: Facts, w: Workout): number[] { const own = fullOf(f, w).minutes; return own <= 25 ? [own, 35, 50] : own >= 45 ? [20, 35, own] : [20, own, 50]; }
/** The same workout in this many minutes: sets come off or go on evenly, and the last movements leave when there is no room. */
export function setLength(f: Facts, id: string, minutes: number): Facts {
  const w = f.workouts.find((x) => x.id === id); if (!w || w.done) return f;
  const full = fullOf(f, w), all = full.moves.map((m) => m.sets.length), want = Math.max(1, Math.round((countSets(full.moves) * minutes) / Math.max(1, full.minutes))), many = [...all], total = () => many.reduce((n, x) => n + x, 0);
  for (let go = true; total() > want && go;) { go = false; for (let i = many.length - 1; i >= 0 && total() > want; i -= 1) if (many[i] > Math.min(LEAST, all[i])) { many[i] -= 1; go = true; } }
  for (let i = many.length - 1; i > 0 && total() > want; i -= 1) many[i] = 0;
  for (let go = true; total() < want && go;) { go = false; for (let i = 0; i < many.length && total() < want; i += 1) if (many[i] && many[i] < MOST) { many[i] += 1; go = true; } }
  const moves = full.moves.flatMap((m, i) => (many[i] ? [{ ...m, sets: Array.from({ length: many[i] }, (_, n) => ({ ...(m.sets[n] ?? m.sets[m.sets.length - 1]) })) }] : [])), own = minutes === full.minutes, k = keptOf(f), now = own ? full.moves : moves;
  return keep(put(f, id, (x) => ({ ...x, minutes, moves: now })), { full: { ...k.full, [id]: { minutes: full.minutes, moves: full.moves, now: minutes, gave: same(now) } } });
}
