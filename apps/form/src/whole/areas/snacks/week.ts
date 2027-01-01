// The week by body part. Counts only sets that were really logged, and only for the part that did most of the work.
import { muscles } from '../../../movements/data/muscles';
import type { MovementItem, Muscle } from '../../../movements/contract';
import { movementById, movements } from '../../../movements/data/movements';
import { avoids, fits, limitIds, limits, sayPlace, soreSpots, suitable, type LimitId, type Place } from '../../core/care';
import { addDays, TODAY, weekOf } from '../../core/dates';
import { carryLoad, doneMoves, plannedFrom } from '../../core/facts';
import type { DoneMove, Facts, PlannedMove, Workout } from '../../core/types';
import { keepOf, type Pace } from './keep';

/** Seen from the front, then from behind. Forearms have no goal: they work whenever someone holds a weight. */
export const sides: Record<'front' | 'back', Muscle[]> = {
  front: ['shoulders', 'chest', 'front-arms', 'middle', 'front-thighs'],
  back: ['upper-back', 'back-arms', 'lower-back', 'glutes', 'back-thighs', 'calves'],
};
export const allParts: Muscle[] = [...sides.front, ...sides.back];
export const sideOf = (m: Muscle) => (sides.back.includes(m) ? 'back' : 'front');
export const partName = (m: Muscle) => muscles[m].short;
export const lowName = (m: Muscle) => partName(m).toLowerCase();

/** Sets a week to start from. Big parts ask for a little more than small ones. Not checked by a trainer or a clinician. */
const start: Partial<Record<Muscle, number>> = { chest: 6, 'upper-back': 6, middle: 6, 'front-thighs': 6, glutes: 6, 'back-thighs': 6, shoulders: 4, 'front-arms': 4, 'back-arms': 4, calves: 4, 'lower-back': 3 };
const share: Record<Pace, number> = { light: 0.5, steady: 1, more: 1.5 };
export const MOST = 20;
export const goalOf = (f: Pick<Facts, 'areas'>, m: Muscle) => { const k = keepOf(f); return k.goals[m] ?? Math.round((start[m] ?? 4) * share[k.aim]); };

/** What to leave alone while a spot is sore. */
const rests: Partial<Record<Place, Muscle[]>> = { knee: ['front-thighs', 'calves'], shin: ['calves'], ankle: ['calves'], hip: ['glutes', 'front-thighs', 'back-thighs'], 'lower-back': ['lower-back', 'back-thighs'], shoulders: ['shoulders', 'chest', 'upper-back'], elbow: ['front-arms', 'back-arms'], wrist: ['chest', 'front-arms', 'back-arms'], neck: ['shoulders'] };
/** The sore spot a part rests for, in words. An old spot to be careful with only leaves out what is hard for it. */
export const soreFor = (f: Pick<Facts, 'areas'>, m: Muscle): string | undefined => { const spot = soreSpots(f).find((x) => x.feel !== 'careful' && x.stage === 0 && (x.place === m || rests[x.place]?.includes(m))); return spot && sayPlace(spot); };

type Logged = { id: string; date: string; name: string; moves: DoneMove[] };
/** This week's sessions, oldest first, with the sets of a workout still under way. */
export function loggedThisWeek(f: Facts): Logged[] {
  const week = weekOf(TODAY), now = f.live ? doneMoves(f.live) : [];
  return [...f.sessions.filter((s) => week.includes(s.date)).map(({ id, date, name, moves }) => ({ id, date, name, moves })).reverse(), ...(f.live && now.length ? [{ id: 'live', date: TODAY, name: f.live.name, moves: now }] : [])];
}
const works = (id: string, m: Muscle) => !!movementById[id]?.main.includes(m);
const setsIn = (moves: readonly { id: string; sets: readonly unknown[] }[], m: Muscle) => moves.reduce((n, x) => n + (works(x.id, m) ? x.sets.length : 0), 0);
/** Every set that counted for a part, by day and movement. */
export const logFor = (f: Facts, m: Muscle) => loggedThisWeek(f).flatMap((s) => s.moves.filter((x) => works(x.id, m)).map((x) => ({ ...x, date: s.date, session: s.id, name: s.name })));

/** `open` can use a set or two, `reached` has its goal, `resting` is sore, `out` was left out, `none` has nothing that suits this person. */
export type PartState = 'open' | 'reached' | 'resting' | 'out' | 'none';
export type Part = { id: Muscle; done: number; reps: number; /** Still to come in this week's plan. */ planned: number; goal: number; state: PartState; /** Worked today or yesterday. */ fresh: boolean; /** What neither the log nor the plan covers. */ short: number };
export function weekParts(f: Facts): Part[] {
  const k = keepOf(f), log = loggedThisWeek(f), week = weekOf(TODAY), toCome = f.workouts.filter((w) => !w.done && week.includes(w.date) && w.date >= TODAY && w.id !== f.live?.workoutId), near = [TODAY, addDays(TODAY, -1)];
  // A workout under way still holds the sets not yet done.
  const left = f.live ? f.live.moves.map((m) => ({ id: m.id, sets: m.sets.slice(f.live!.done[m.key]?.length ?? 0) })).slice(f.live.at) : [];
  return allParts.map((id) => {
    const moves = log.flatMap((s) => s.moves), done = setsIn(moves, id), goal = goalOf(f, id), planned = toCome.reduce((n, w) => n + setsIn(w.moves, id), 0) + setsIn(left, id);
    const state: PartState = soreFor(f, id) ? 'resting' : k.leave.includes(id) ? 'out' : done >= goal ? 'reached' : f.profile.onHold || quickFor(f, id).length ? 'open' : 'none';
    const reps = moves.reduce((n, x) => n + (works(x.id, id) ? x.sets.reduce((r, s) => r + (s.reps ?? 0), 0) : 0), 0), fresh = setsIn(log.filter((s) => near.includes(s.date)).flatMap((s) => s.moves), id) >= 2;
    return { id, done, reps, planned, goal, state, fresh, short: Math.max(0, goal - done - planned) };
  });
}
/** Parts worth a minute now: short of their goal even after the plan, and not worked since yesterday. The emptiest come first. */
export const roomFor = (f: Facts, parts = weekParts(f)) => (f.profile.onHold || keepOf(f).restOn === TODAY ? [] : parts.filter((p) => p.state === 'open' && p.short > 0 && !p.fresh).sort((a, b) => a.done / a.goal - b.done / b.goal || b.short - a.short));

/** Fine to offer now: suits this person, and leaves every sore part alone. */
export const gentle = (f: Pick<Facts, 'areas' | 'profile'>, id: string) => fits(f, id) && !movementById[id].main.some((m) => soreFor(f, m));
/** What someone can use: a chair and a wall, and anything their workouts already use. */
function gearOf(f: Facts): Set<string> { return new Set(['chair', 'wall', ...[...f.sessions, ...f.workouts].flatMap((s) => s.moves.flatMap((m) => movementById[m.id]?.gear ?? []))]); }
/** Up to three movements that work a part, suit this person now, and are easy to pick up. */
export function quickFor(f: Facts, m: Muscle): MovementItem[] {
  const have = gearOf(f), before = new Set(f.sessions.flatMap((s) => s.moves.map((x) => x.id))), cost = (x: MovementItem) => (x.gear.some((g) => g !== 'chair' && g !== 'wall') ? 3 : 0) + (before.has(x.id) ? 0 : 1) + x.level;
  return suitable(f).filter((x) => x.main.includes(m) && gentle(f, x.id) && x.gear.every((g) => have.has(g)) && (x.level <= 2 || (x.level === 3 && before.has(x.id)))).sort((a, b) => cost(a) - cost(b)).slice(0, 3);
}
/** Why a part has nothing to offer: everything for it asks for something they avoid, or needs something they don't have. */
export const nothingFor = (f: Facts, m: Muscle): LimitId | 'gear' => limitIds.find((id) => avoids(f, id) && movements.some((x) => x.main.includes(m) && x.level <= 2 && limits[id].out(x))) ?? 'gear';
/** Two sets, from the weight used last time. */
export function quickMove(f: Facts, id: string): PlannedMove { const m = carryLoad(f, plannedFrom(id)), one = m.sets[0]; return { ...m, sets: m.sets.length > 1 ? m.sets.slice(0, 2) : [one, { ...one }] }; }
export const quickSession = (f: Facts, m: Muscle, id: string): Pick<Workout, 'name' | 'moves'> & { id: null; snack: true } => ({ id: null, name: `Two sets for your ${lowName(m)}`, moves: [quickMove(f, id)], snack: true });

/** "3 of 6 sets". Once a goal is reached, only what was done. */
export const sayCount = (p: Part) => (p.state === 'open' ? `${p.done} of ${p.goal} sets` : `${p.done} ${p.done === 1 ? 'set' : 'sets'}`);
export const sayState = (p: Part) => ({ open: '', reached: 'Goal reached', resting: 'Resting', out: 'Left out', none: '' })[p.state];
/** The whole of it, for a screen reader. */
export const sayPart = (p: Part) => [partName(p.id), `${sayCount(p)} this week`, sayState(p), p.state === 'open' && p.planned ? `${p.planned} more in your plan` : ''].filter(Boolean).join(', ');
