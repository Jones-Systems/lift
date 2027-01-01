import type { Screens } from '../../core/screen';
import { TODAY } from '../../core/dates';
import { AddMove, Day, MoveDay } from './Day';
import { Plan } from './Plan';
import { Today } from './Today';

export const screens: Screens = {
  today: { title: 'Today', Component: Today, place: 'tab', states: {
    done: (f) => { const w = f.workouts.find((x) => x.date === TODAY)!; const id = 's-today'; return { ...f, workouts: f.workouts.map((x) => (x === w ? { ...x, done: id } : x)), sessions: [{ id, date: TODAY, name: w.name, minutes: 34, moves: w.moves.map((m) => ({ id: m.id, sets: m.sets })) }, ...f.sessions] }; },
    off: (f) => ({ ...f, workouts: f.workouts.filter((w) => w.date !== TODAY) }),
    hold: (f) => ({ ...f, profile: { ...f.profile, onHold: true } }),
  } },
  plan: { title: 'Plan', Component: Plan, place: 'tab' },
  day: { title: 'Workout', Component: Day, place: 'page', tab: 'plan', sample: { id: 'w1-full' } },
  'move-day': { title: 'Move to another day', Component: MoveDay, place: 'sheet', tab: 'plan', under: 'day', sample: { id: 'w1-full' } },
  'add-move': { title: 'Choose a movement', Component: AddMove, place: 'sheet', tab: 'plan', under: 'day', sample: { id: 'w1-full' } },
};
