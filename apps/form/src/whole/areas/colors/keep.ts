// Which color each part of the body has, and how sets are counted for it.
// One set is one dot, for the one part its movement is mostly for. So the dots always add up to the sets someone really did.
import type { Family, Muscle } from '../../../movements/contract';
import { movementById } from '../../../movements/data/movements';
import { muscles } from '../../../movements/data/muscles';
import { families, familyName } from '../../../movements/find';
import { addDays, monday, TODAY } from '../../core/dates';
import { doneMoves } from '../../core/facts';
import type { Facts } from '../../core/types';
import { colors, type ColorId } from './tokens';

export { families as parts, familyName as partName };
export type { Family as Part };
export type Kept = { on: boolean; /** Only what someone changed. */ of: Partial<Record<Family, ColorId>> };
export const none: Kept = { on: false, of: {} };
export const first: Record<Family, ColorId> = { legs: 'yellow', hips: 'orange', chest: 'purple', back: 'teal', arms: 'blue', middle: 'green' };
type Has = Pick<Facts, 'areas'>;
/** This is a try-out. Nothing of it shows, in Settings either, unless an address asked for it. */
export const offered = (f: Has) => !!f.areas.colors;
export const keptOf = (f: Has): Kept => ({ ...none, ...(f.areas.colors as Partial<Kept> | undefined) });
export const colorOf = (k: Kept, part: Family): ColorId => k.of[part] ?? first[part];
/** Two parts never share a color: the part that had it takes the other one. */
export function recolor(k: Kept, part: Family, to: ColorId): { next: Kept; swapped?: Family } {
  const was = colorOf(k, part), swapped = families.find((p) => p !== part && colorOf(k, p) === to);
  return { next: { ...k, of: { ...k.of, [part]: to, ...(swapped && { [swapped]: was }) } }, swapped };
}

/** An address turns it on: `&colors=1`, or `&colors=off` for the same app without them. `&colors=back:green,legs:blue` starts with someone's own. */
export function withColors<T extends Facts>(f: T, asked: string | null): T {
  if (!asked) return f;
  const own = asked.split(',').map((x) => x.split(':') as [Family, ColorId]).filter(([part, to]) => families.includes(part) && to in colors);
  const kept = own.reduce<Kept>((k, [part, to]) => recolor(k, part, to).next, { ...none, on: asked !== 'off' });
  return { ...f, areas: { ...f.areas, colors: kept } };
}

export const partOf = (id: string): Family => movementById[id]?.family ?? 'middle';
const home: Partial<Record<Muscle, Family>> = { 'front-thighs': 'legs', calves: 'legs', glutes: 'hips', 'back-thighs': 'hips', chest: 'chest', 'upper-back': 'back', 'lower-back': 'back', shoulders: 'arms', 'front-arms': 'arms', 'back-arms': 'arms', middle: 'middle' };
/** What else a movement works, in words, as only one part gets the dot. "glutes", or "back arms and shoulders". */
export function alsoWorks(id: string): string {
  const m = movementById[id]; if (!m) return '';
  const list = [...m.main, ...m.also].filter((x, i, all) => home[x] && home[x] !== m.family && all.indexOf(x) === i).slice(0, 2).map((x) => muscles[x].short.toLowerCase());
  return list.join(' and ');
}

export type Counts = Record<Family, number>;
type Moves = readonly { id: string; sets: readonly unknown[] }[];
export const zero = (): Counts => ({ legs: 0, hips: 0, chest: 0, back: 0, arms: 0, middle: 0 });
export const countParts = (moves: Moves): Counts => moves.reduce((n, m) => ({ ...n, [partOf(m.id)]: n[partOf(m.id)] + m.sets.length }), zero());
export const total = (n: Counts) => families.reduce((sum, p) => sum + n[p], 0);
/** One mark for each set, part by part. */
export const spread = (n: Counts): Family[] => families.flatMap((p) => Array.from({ length: n[p] }, () => p));

export type Day = { date: string; done: Counts; /** Still to come that day. */ plan: Counts; /** What to open. */ session?: string };
/** A week from Monday, day by day: every set logged, with the workout under way, and every set still planned. */
export function daysOf(f: Facts, from = monday(TODAY)): Day[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(from, i), logged = f.sessions.filter((s) => s.date === date), live = date === TODAY ? f.live : null;
    const toCome = date >= TODAY ? f.workouts.filter((w) => w.date === date && !w.done && w.id !== f.live?.workoutId).flatMap((w) => w.moves) : [];
    // A movement someone has moved past in the workout under way is over, even with sets left.
    const left = live ? live.moves.slice(live.at).map((m) => ({ id: m.id, sets: m.sets.slice(live.done[m.key]?.length ?? 0) })) : [];
    return { date, done: countParts([...logged.flatMap((s) => s.moves), ...(live ? doneMoves(live) : [])]), plan: countParts([...toCome, ...left]), session: logged.length === 1 ? logged[0].id : undefined };
  });
}
export const add = (all: readonly Counts[]): Counts => all.reduce((n, x) => Object.fromEntries(families.map((p) => [p, n[p] + x[p]])) as Counts, zero());
export const weekOf = (f: Facts, from?: string) => { const days = daysOf(f, from); return { days, done: add(days.map((d) => d.done)), plan: add(days.map((d) => d.plan)) }; };
/** "Legs 5, Back 3" */
export const sayParts = (n: Counts) => families.filter((p) => n[p]).map((p) => `${familyName[p]} ${n[p]}`).join(', ');
