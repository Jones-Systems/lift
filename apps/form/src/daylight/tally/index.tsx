// At a glance: the whole workout on one page, every set a round mark, and one bar that changes or logs the mark you tap.
import type { Screens } from '../../whole/core/screen';
import type { Params } from '../../whole/core/types';
import type { Version } from '../shared/version';
import { finishStates, Finish, workoutStates } from './Finish';
import { Frame } from './Frame';
import { Jump } from './glance';
import { liveStates } from './coaching';
import { Menu } from './Menu';
import { Movement } from './Movement';
import { Numbers } from './Numbers';
import { Plan } from './Plan';
import { Today, todayStates } from './Today';
import { LiveGuide } from './Voice';

/** A screen that is a row on one of the pages here. Opening it by name goes to that row. */
const row = (name: string) => function Row({ p }: { p: Params }) { return <Jump name={name} p={p} />; };
const Cues = ({ p }: { p: Params }) => <Movement p={{ ...p, edit: '1' }} />;
const screens: Screens = {
  today: { title: 'Today', Component: Today, place: 'tab', states: todayStates }, plan: { title: 'Plan', Component: Plan, place: 'tab' }, more: { title: 'Menu', Component: Menu, place: 'tab' },
  progress: { title: 'Numbers', Component: Numbers, place: 'tab', states: { empty: (f) => ({ ...f, sessions: [], workouts: f.workouts.map((w) => ({ ...w, done: undefined })) }) } },
  day: { title: 'Plan', Component: row('day'), place: 'page', tab: 'plan', sample: { id: 'w1-full' } }, 'move-day': { title: 'Another day', Component: row('move-day'), place: 'page', tab: 'plan', sample: { id: 'w1-full' } }, 'add-move': { title: 'Add a movement', Component: row('add-move'), place: 'page', tab: 'plan', sample: { id: 'w1-full' } },
  trend: { title: 'Over time', Component: row('trend'), place: 'page', tab: 'progress', sample: { id: 'goblet-squat' } }, session: { title: 'Past workout', Component: row('session'), place: 'page', tab: 'progress', sample: { id: 's-0-0' } },
  workout: { title: 'Workout', Component: row('workout'), place: 'page', tab: 'today', states: { ...workoutStates, ...liveStates } }, change: { title: 'Change this movement', Component: row('change'), place: 'page', tab: 'today', states: { start: workoutStates.cues } }, pause: { title: 'Paused', Component: row('pause'), place: 'page', tab: 'today', states: { start: workoutStates.middle } },
  'live-guide': { title: 'What Coach can do', Component: LiveGuide, place: 'page', tab: 'today', states: { start: workoutStates.cues } },
  finish: { title: 'Finished', Component: Finish, place: 'cover', states: finishStates },
  movement: { title: 'Movement', Component: Movement, place: 'page', tab: 'today', sample: { id: 'goblet-squat' } }, cues: { title: 'Your cues', Component: Cues, place: 'page', tab: 'today', sample: { id: 'goblet-squat' } },
};
export const tally: Version = { name: 'At a glance', line: 'The whole workout sits on one page, and you log any set where it stands.', Frame, screens, standIns: [] };
