import type { Screens } from '../../core/screen';
import type { Facts } from '../../core/types';
import { addDays, TODAY } from '../../core/dates';
import { beginWorkout, endRest, fromFirst, logSet } from '../../core/facts';
import { AddMove, AddWorkout } from './Add';
import { Day } from './Day';
import { MoveDay } from './MoveDay';
import { Plan } from './Plan';
import { goTo, openDay, place } from './changes';
import { Today } from './Today';

const done = (f: Facts): Facts => { const w = f.workouts.find((x) => x.date === TODAY)!, id = 's-today'; return { ...f, workouts: f.workouts.map((x) => (x === w ? { ...x, done: id } : x)), sessions: [{ id, date: TODAY, name: w.name, minutes: 34, moves: w.moves.map((m) => ({ id: m.id, sets: m.sets })) }, ...f.sessions] }; };
const off = (f: Facts): Facts => ({ ...f, workouts: f.workouts.filter((w) => w.date !== TODAY) });
const missed = (f: Facts): Facts => ({ ...f, workouts: f.workouts.map((w) => (w.date < TODAY ? { ...w, done: undefined } : w)), sessions: f.sessions.filter((x) => x.id !== 's-0-0') });
const near = (f: Facts): Facts => place(f, [{ id: 'w1-hips', name: 'Hips and back', from: addDays(TODAY, 2), to: addDays(TODAY, 1) }]);
const live = (f: Facts): Facts => { const now = Date.now(); let x = beginWorkout(f, f.workouts.find((w) => w.date === TODAY)!, now - 9 * 60_000); for (let i = 0; i < 4; i += 1) x = endRest(logSet(x, now)); return x; };
const first = (f: Facts): Facts => fromFirst(f, { name: 'Kai', planName: 'Full body', minutes: 20, days: ['wed', 'sat'], units: 'lb', onHold: false, moves: ['goblet-squat', 'supported-row', 'wall-push-up', 'glute-bridge'].map((id) => ({ id, sets: 2, amount: 8, unit: 'reps' as const })) });
const floor = (f: Facts): Facts => ({ ...f, profile: { ...f.profile, limits: ['floor'] } });
const rather = (f: Facts): Facts => ({ ...f, profile: { ...f.profile, rather: ['lie'], helped: ['bend', 'grip'] } });
const sore = (f: Facts): Facts => ({ ...f, areas: { ...f.areas, body: { sore: ['knee'] } } });
const other = (ids: string[], sets = 3) => ids.map((id) => ({ id, sets, amount: 10, unit: 'reps' as const }));
/** Someone who trains in three places, and the same person after choosing the gym for today. */
const places = (f: Facts): Facts => ({ ...f, areas: { ...f.areas, first: { place: 'At home', places: [{ name: 'At a gym', moves: other(['goblet-squat', 'floor-press', 'bent-over-row', 'dumbbell-hinge', 'overhead-press']) }, { name: 'Outdoors', moves: other(['step-up', 'incline-push-up', 'reverse-lunge', 'hip-hinge', 'calf-raise'], 2) }] } } });
const gym = (f: Facts): Facts => goTo(places(f), 'w1-full', 'At a gym');
const hold = (f: Facts): Facts => ({ ...f, profile: { ...f.profile, onHold: true } });
const long = (f: Facts): Facts => ({ ...f, profile: { ...f.profile, name: 'Maximiliana-Josephine' }, workouts: f.workouts.map((w) => (w.date === TODAY ? { ...w, name: 'Full body strength and balance', moves: w.moves.map((m, i) => ({ ...m, id: ['single-leg-calf-raise', 'single-leg-sit', 'overhead-triceps', 'long-arm-back-lift', 'triceps-kickback'][i] ?? m.id })) } : w)) });
/** Opens Plan on a day, counted from today. */
const at = (days: number, after: (f: Facts) => Facts = (f) => f) => (f: Facts) => openDay(after(f), addDays(TODAY, days));

export const screens: Screens = {
  today: { title: 'Today', Component: Today, place: 'tab', states: { done, off, missed, near, live, first, floor, sore, rather, places, gym, hold, long, empty: (f) => ({ ...f, workouts: [], sessions: [] }) } },
  plan: { title: 'Plan', Component: Plan, place: 'tab', states: { done, live, hold, floor, missed: at(-2, missed), friday: at(2), rest: at(1), monday: at(-2), empty: (f) => ({ ...f, workouts: [], sessions: [] }) } },
  day: { title: 'Workout', Component: Day, place: 'page', tab: 'plan', sample: { id: 'w1-full' }, states: { done, live, hold, floor, sore, rather, places, gym } },
  'move-day': { title: 'Move to another day', Component: MoveDay, place: 'sheet', tab: 'plan', under: 'day', sample: { id: 'w1-full' }, states: { near, missed } },
  'add-move': { title: 'Choose a movement', Component: AddMove, place: 'sheet', tab: 'plan', under: 'day', sample: { id: 'w1-full' }, states: { floor, rather, sore, hold } },
  'add-workout': { title: 'Add a workout', Component: AddWorkout, place: 'sheet', tab: 'plan', under: 'plan', sample: { date: addDays(TODAY, 1) }, states: { empty: (f) => ({ ...f, workouts: [], sessions: [] }) } },
};
