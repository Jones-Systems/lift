// Short sessions, the week by body part, reminders, and Form on the home screen and lock screen.
import { addDays, TODAY } from '../../core/dates';
import { beginWorkout, endRest, logSet, stopWorkout, todays } from '../../core/facts';
import type { Screens } from '../../core/screen';
import type { Facts, Session } from '../../core/types';
import { BodyPage } from './BodyWeek';
import { HomeScreen } from './Home';
import { withKeep } from './keep';
import { Reminders } from './Reminders';
import { Snacks } from './Snacks';

const fresh = (f: Facts): Facts => ({ ...f, sessions: [], workouts: f.workouts.map((w) => ({ ...w, done: undefined })) });
const hold = (f: Facts): Facts => ({ ...f, profile: { ...f.profile, onHold: true } });
const floor = (f: Facts): Facts => ({ ...f, profile: { ...f.profile, limits: ['floor'] } });
const sore = (...spots: string[]) => (f: Facts): Facts => ({ ...f, areas: { ...f.areas, body: { ...f.areas.body, sore: spots } } });
const under = (f: Facts): Facts => { const w = todays(f); return w ? endRest(logSet(beginWorkout(f, w, Date.now() - 4 * 60_000), Date.now())) : f; };
const ten = (id: string, reps = 10, load: number | null = null) => ({ id, sets: [{ reps, load }, { reps, load }] });
/** A few short ones this week, so there is something to add up. */
const some: Session[] = [
  { id: 'short-c', date: TODAY, name: 'Two sets for your calves', minutes: 2, snack: true, moves: [ten('calf-raise', 12)] },
  { id: 'short-b', date: addDays(TODAY, -1), name: 'Three minutes by a wall', minutes: 3, snack: true, moves: [ten('wall-push-up'), { id: 'side-leg-lift', sets: [{ reps: 10, load: null }] }] },
  { id: 'short-a', date: addDays(TODAY, -2), name: 'Two sets for your front arms', minutes: 2, snack: true, moves: [ten('bicep-curl', 10, 15)] },
];
const added = (f: Facts): Facts => ({ ...f, sessions: [...some, ...f.sessions] });
/** Every planned workout of the week done, and the small parts too. */
const full = (f: Facts): Facts => ({ ...added(f), sessions: [...some, { id: 'short-d', date: TODAY, name: 'A few more', minutes: 5, snack: true, moves: [ten('hammer-curl', 10, 15), ten('back-lift', 8), ten('back-lift', 8)] }, ...f.workouts.filter((w) => !w.done && w.date <= addDays(TODAY, 2)).map((w): Session => ({ id: `s-${w.id}`, date: TODAY, name: w.name, minutes: w.minutes, moves: w.moves.map((m) => ({ id: m.id, sets: m.sets })) })), ...f.sessions], workouts: f.workouts.map((w) => (w.date <= addDays(TODAY, 2) ? { ...w, done: w.done ?? `s-${w.id}` } : w)) });

export const screens: Screens = {
  snacks: { title: 'Short sessions', Component: Snacks, place: 'page', tab: 'more', states: {
    wall: (f) => withKeep(f, { where: 'wall' }), standing: (f) => withKeep(f, { where: 'standing', minutes: 5 }), added, first: fresh, 'no-floor': (f) => withKeep(floor(f), { where: 'floor' }), sore: sore('knee', 'hip'), nothing: (f) => withKeep(sore('knee', 'hip', 'shoulder')(floor(f)), { where: 'wall' }), hold, live: under } },
  reminders: { title: 'Reminders', Component: Reminders, place: 'page', tab: 'more', states: {
    short: (f) => withKeep(f, { snack: true }), both: (f) => withKeep(f, { workout: true, snack: true, most: 4 }), quiet: (f) => withKeep(f, { workout: true, snack: true, most: 4, quiet: ['sat', 'sun'] }), blocked: (f) => withKeep(f, { workout: true, blocked: true }), hold: (f) => withKeep(hold(f), { workout: true }) } },
  'home-screen': { title: 'On your phone', Component: HomeScreen, place: 'page', tab: 'more', states: {
    locked: (f) => withKeep(f, { show: 'lock' }), working: (f) => withKeep(f, { show: 'live' }), live: (f) => withKeep(under(f), { show: 'live' }), private: (f) => withKeep(f, { show: 'live', open: false }), 'rest-day': (f) => ({ ...f, workouts: f.workouts.filter((w) => w.date !== TODAY) }), hold } },
  'week-body': { title: 'Your body this week', Component: BodyPage, place: 'page', tab: 'today', states: {
    added, full, first: (f) => stopWorkout(fresh(f)), 'no-floor': floor, sore: sore('knee'), hold, live: under, rest: (f) => withKeep(f, { restOn: TODAY }) } },
};
