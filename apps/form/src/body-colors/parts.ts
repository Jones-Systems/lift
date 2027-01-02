// The week in five parts of the body: how many sets each has had, on which days, and what is still planned.
// A set counts once, for the part its movement is mostly for. Hips go with legs, and shoulders with arms.
import type { Family, Muscle } from '../movements/contract';
import { movementById } from '../movements/data/movements';
import { quickFor } from '../whole/areas/snacks/week';
import { addDays, longDay, monday, TODAY, weekOf } from '../whole/core/dates';
import { doneMoves } from '../whole/core/facts';
import type { Facts } from '../whole/core/types';
import { k, type PartId } from './tokens';

export const parts: readonly PartId[] = ['legs', 'chest', 'back', 'arms', 'core'];
export const nameOfPart: Record<PartId, string> = { legs: 'Legs', chest: 'Chest', back: 'Back', arms: 'Arms', core: 'Core' };
const home: Record<Family, PartId> = { legs: 'legs', hips: 'legs', chest: 'chest', back: 'back', arms: 'arms', middle: 'core' };
/** The muscles inside each part, for something quick to do. */
const inside: Record<PartId, Muscle[]> = { legs: ['front-thighs', 'glutes', 'back-thighs', 'calves'], chest: ['chest'], back: ['upper-back', 'lower-back'], arms: ['shoulders', 'front-arms', 'back-arms'], core: ['middle'] };
export const partOf = (id: string): PartId => home[movementById[id]?.family ?? 'middle'];

export type Counts = Record<PartId, number>;
type Moves = readonly { id: string; sets: readonly unknown[] }[];
export const count = (moves: Moves): Counts => moves.reduce<Counts>((n, m) => { const p = partOf(m.id); return { ...n, [p]: n[p] + m.sets.length }; }, { legs: 0, chest: 0, back: 0, arms: 0, core: 0 });
/** A day's movements: what was logged, the workout under way with it, and what is still to come. */
export function dayOf(f: Facts, date: string): { done: Moves; plan: Moves } {
  const live = date === TODAY ? f.live : null, toCome = date < TODAY ? [] : f.workouts.filter((w) => w.date === date && !w.done && w.id !== f.live?.workoutId).flatMap((w) => w.moves);
  // A movement someone has moved past in the workout under way is over, even with sets left.
  const left = live ? live.moves.slice(live.at).map((m) => ({ id: m.id, sets: m.sets.slice(live.done[m.key]?.length ?? 0) })) : [];
  return { done: [...f.sessions.filter((x) => x.date === date).flatMap((x) => x.moves), ...(live ? doneMoves(live) : [])], plan: [...toCome, ...left].filter((m) => m.sets.length) };
}
export type Day = { date: string; done: Counts; plan: Counts };
export const daysOf = (f: Facts, from = TODAY): Day[] => weekOf(from).map((date) => { const d = dayOf(f, date); return { date, done: count(d.done), plan: count(d.plan) }; });
export type Part = { id: PartId; done: number; /** Still to come. */ planned: number; /** What this week's workouts ask for, done ones too. Zero when nothing was planned, and then only the sets are shown. */ aim: number; /** Days it was worked. */ on: string[]; /** The next day it is planned. */ next?: string };
const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0), inWeek = (f: Facts) => f.workouts.filter((w) => weekOf(TODAY).includes(w.date));
/** The parts someone trains: in their plan now, or in something they did these last four weeks. */
export function trained(f: Facts): PartId[] { const from = addDays(TODAY, -28), n = count([...f.workouts.flatMap((w) => w.moves), ...f.sessions.filter((x) => x.date > from).flatMap((x) => x.moves)]); return parts.filter((p) => n[p]); }
export function partsOf(f: Facts): Part[] {
  const days = daysOf(f), aim = count(inWeek(f).flatMap((w) => w.moves));
  return trained(f).map((id) => ({ id, done: sum(days.map((d) => d.done[id])), planned: sum(days.map((d) => d.plan[id])), aim: aim[id], on: days.filter((d) => d.done[id]).map((d) => d.date), next: days.find((d) => d.plan[id])?.date }));
}
/** The muscles inside a part, with their own sets. One set can count for two of them. */
export function musclesIn(f: Facts, p: PartId): { id: Muscle; done: number; aim: number }[] {
  const of = (moves: Moves, m: Muscle) => sum(moves.map((x) => (movementById[x.id]?.main.includes(m) ? x.sets.length : 0))), did = weekOf(TODAY).flatMap((d) => [...dayOf(f, d).done]), ask = inWeek(f).flatMap((w) => w.moves);
  return inside[p].map((id) => ({ id, done: of(did, id), aim: of(ask, id) })).filter((m) => m.done || m.aim);
}
/** What is planned for a part this week, and what counted: movement by movement. */
export const linesOf = (f: Facts, p: PartId, which: 'done' | 'plan') => weekOf(TODAY).flatMap((date) => dayOf(f, date)[which].filter((m) => partOf(m.id) === p).map((m) => ({ date, id: m.id, sets: m.sets.length })));

export type Week = { from: string; done: Counts; /** On how many days each was worked. */ days: Counts; now: boolean };
/** The last weeks, oldest first. The last one is this week so far. */
export const weeksOf = (f: Facts, n: number = k.weeks): Week[] => Array.from({ length: n }, (_, i) => {
  const from = addDays(monday(TODAY), (i - n + 1) * 7), days = daysOf(f, from), all = (of: (d: Day, p: PartId) => number) => Object.fromEntries(parts.map((p) => [p, sum(days.map((d) => of(d, p)))])) as Counts;
  return { from, done: all((d, p) => d.done[p]), days: all((d, p) => (d.done[p] ? 1 : 0)), now: i === n - 1 };
});
/** Sets over the last four full weeks. */
export const lately = (weeks: readonly Week[], p: PartId) => sum(weeks.filter((w) => !w.now).slice(-k.average).map((w) => w.done[p]));

/** Up to three easy movements for a part, with the muscle each is offered for. */
export const quickOnes = (f: Facts, p: PartId): { id: string; muscle: Muscle }[] => { const seen = new Set<string>(); return inside[p].flatMap((muscle) => quickFor(f, muscle).filter((m) => partOf(m.id) === p).map((m) => ({ id: m.id, muscle }))).filter((x) => !seen.has(x.id) && !!seen.add(x.id)).slice(0, k.moves); };
/** The movement that stands for a part now: what is planned next, then what was done last. */
export const moveFor = (f: Facts, p: PartId): string => linesOf(f, p, 'plan')[0]?.id ?? f.sessions.flatMap((x) => x.moves).find((m) => partOf(m.id) === p)?.id ?? quickOnes(f, p)[0]?.id ?? 'goblet-squat';

/* ---------------- in words ---------------- */
const many = (list: readonly PartId[]) => list.length > 1 || list[0] === 'legs' || list[0] === 'arms';
/** "Back and arms" */
export const say = (list: readonly PartId[], low?: boolean) => { const words = list.map((p, i) => (i || low ? nameOfPart[p].toLowerCase() : nameOfPart[p])); return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`; };
export const be = (list: readonly PartId[], one = 'is', more = 'are') => `${say(list)} ${many(list) ? more : one}`;
/** "Back is in today’s workout. Arms are on Friday." And plainly, when nothing is planned for a part. */
export function whenNext(list: readonly Part[]): string {
  const days = [...new Set(list.map((p) => p.next))].sort((a, b) => (a ?? '9').localeCompare(b ?? '9'));
  return days.map((d) => { const ids = list.filter((p) => p.next === d).map((p) => p.id); return d === undefined ? `Nothing is planned for ${say(ids, true)}.` : d === TODAY ? `${be(ids)} in today’s workout.` : `${be(ids)} on ${longDay(d)}.`; }).join(' ');
}
/** "8 of 18", or only "8 sets" when nothing was planned. */
export const sayDone = (p: { done: number; aim: number }) => (p.aim && p.done <= p.aim ? `${p.done} of ${p.aim}` : `${p.done} ${p.done === 1 ? 'set' : 'sets'}`);
export const sayPart = (p: Part) => `${nameOfPart[p.id]}, ${p.aim ? `${p.done} of ${p.aim} sets` : `${p.done} sets`} this week${p.planned ? `, ${p.planned} still planned` : ''}`;
/** Nothing done, nothing planned, or a skipped workout's sets that no other day has taken on. */
export const shortBy = (p: Part) => Math.max(0, p.aim - p.done - p.planned);
/** What was worked and what was missed, then what takes care of it. */
export function answerFor(list: readonly Part[]): { main: string; more?: string } {
  const open = list.filter((p) => !p.done), ids = open.map((p) => p.id), gaps = list.filter((p) => p.done && shortBy(p) > 0), left = list.filter((p) => p.done && p.planned);
  if (!list.length) return { main: 'Nothing planned yet.', more: 'Finish a workout, and each part shows its sets here.' };
  if (open.length === list.length) return { main: 'Nothing yet this week.', more: whenNext(open) };
  if (open.length) return { main: `Nothing for ${say(ids, true).replace(' and ', ' or ')} yet.`, more: whenNext(open) };
  if (gaps.length) return { main: 'Every part has had some work.', more: `${be(gaps.map((p) => p.id))} short of this week’s plan.` };
  return left.length ? { main: 'Every part has had some work.', more: whenNext(left) } : { main: 'Every part got its sets this week.' };
}
