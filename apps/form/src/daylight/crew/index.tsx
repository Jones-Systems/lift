// Together. See README.md one folder up for the idea. Addresses: `at` names a screen, `state` one of the moments below.
import { TODAY } from '../../whole/core/dates';
import { beginWorkout, endRest, finishWorkout, logSet, markSeen, todays } from '../../whole/core/facts';
import type { Facts } from '../../whole/core/types';
import type { Screens } from '../../whole/core/screen';
import type { Version } from '../shared/version';
import { AddMove, Day, MoveDay } from './Day';
import { Finish, Share } from './Finish';
import { Frame } from './Frame';
import { Block, Friend, Together } from './Friend';
import { LiveGuide, LiveMic, liveStates, pacing } from './Live';
import { More } from './More';
import { Movement } from './Movement';
import { onMyOwn, withKept, type Size } from './people';
import { Plan, Suggest } from './Plan';
import { Entry, Progress, Trend } from './Progress';
import { Today } from './Today';
import { Change, Cues, Pause } from './WorkoutSheets';
import { Workout } from './Workout';

const now = () => Date.now(), of = (size: Size) => (f: Facts) => withKept(f, { size });
const open = (f: Facts) => (f.live || !todays(f) ? f : beginWorkout(f, todays(f)!, now() - 4 * 60_000));
const sets = (n: number) => (f: Facts) => { let x = open(f); for (let i = 0; i < n; i += 1) { const live = x.live!; x = logSet(endRest(markSeen(x, live.moves[Math.min(live.at, live.moves.length - 1)].key)), now()); } return x; };
const all = (f: Facts) => { const x = sets(13)(f); return finishWorkout({ ...x, live: { ...x.live!, startedAt: now() - 34 * 60_000 } }, now()); };
const timed = (f: Facts): Facts => { const x = open(f), live = x.live!, hold = { secs: 30, load: null }; return { ...x, live: { ...live, moves: [{ key: 't', id: 'forearm-plank', sets: [hold, { ...hold }] }, ...live.moves], draft: { ...hold } } }; };
const limited = (f: Facts): Facts => ({ ...f, profile: { ...f.profile, limits: ['floor'], helped: ['balance'] } });
/** The sizes a group comes in, for every page that shows people. */
const groups = { alone: onMyOwn, twelve: of('twelve'), quiet: of('quiet'), two: of('two') };
const empty = (f: Facts): Facts => ({ ...f, sessions: [], workouts: f.workouts.map((w) => ({ ...w, done: undefined })) });

const screens: Screens = {
  today: { title: 'Today', Component: Today, place: 'tab', states: { ...groups, done: all, 'done-alone': (f) => all(onMyOwn(f)), off: (f) => ({ ...f, workouts: f.workouts.filter((w) => w.date !== TODAY) }), hold: (f) => ({ ...f, profile: { ...f.profile, onHold: true } }), live: (f) => endRest(sets(4)(f)), new: (f) => empty(onMyOwn(f)), shared: (f) => { const x = all(f); return withKept(x, { given: [{ id: 'mine-1', session: x.sessions[0].id, to: ['jo', 'robin', 'reed', 'sam'], weights: true, words: 'Squats moved well today.' }] }); } } },
  plan: { title: 'Plan', Component: Plan, place: 'tab', states: groups },
  progress: { title: 'Progress', Component: Progress, place: 'tab', states: { ...groups, empty } },
  more: { title: 'More', Component: More, place: 'tab' },
  friend: { title: 'Someone in your group', Component: Friend, place: 'page', tab: 'today', sample: { id: 'robin' }, states: { twelve: of('twelve'), quiet: of('quiet') } },
  day: { title: 'Workout', Component: Day, place: 'page', tab: 'plan', sample: { id: 'w1-full' }, states: { ...groups, limited } },
  'move-day': { title: 'Which day?', Component: MoveDay, place: 'sheet', tab: 'plan', under: 'day', sample: { id: 'w1-full' }, states: groups },
  'add-move': { title: 'Choose a movement', Component: AddMove, place: 'sheet', tab: 'plan', under: 'day', sample: { id: 'w1-full' }, states: { limited } },
  suggest: { title: 'Train together', Component: Suggest, place: 'sheet', tab: 'plan', under: 'day', sample: { id: 'w1-full' }, states: groups },
  together: { title: 'Start alongside', Component: Together, place: 'sheet', tab: 'today', under: 'friend', sample: { id: 'robin' } },
  block: { title: 'Block or report', Component: Block, place: 'sheet', tab: 'today', under: 'friend', sample: { id: 'robin' } },
  session: { title: 'Past workout', Component: Entry, place: 'page', tab: 'progress', sample: { id: 's-0-0' } },
  trend: { title: 'Over time', Component: Trend, place: 'page', tab: 'progress', sample: { id: 'goblet-squat' } },
  movement: { title: 'How it is done', Component: Movement, place: 'page', tab: 'plan', sample: { id: 'goblet-squat' }, states: { limited } },
  workout: { title: 'Workout', Component: Workout, place: 'cover', states: { start: open, show: (f) => withKept(open(f), { show: true }), cues: (f) => endRest(sets(1)(f)), rest: (f) => withKept(sets(1)(f), { show: true }), next: sets(3), alone: (f) => endRest(sets(4)(onMyOwn(f))), 'alone-rest': (f) => sets(4)(onMyOwn(f)), body: (f) => endRest(sets(6)(f)), timed, slow: (f) => pacing(endRest(sets(1)(f))), none: (f) => ({ ...f, live: null }), hold: (f) => ({ ...f, live: null, profile: { ...f.profile, onHold: true } }), ...liveStates } },
  'live-guide': { title: 'Coach while you train', Component: LiveGuide, place: 'sheet', under: 'workout', states: { start: open } },
  'live-mic': { title: 'How Coach hears you', Component: LiveMic, place: 'sheet', under: 'workout', states: { live: liveStates['live-always'] } },
  change: { title: 'Change this workout', Component: Change, place: 'sheet', under: 'workout', states: { start: (f) => endRest(sets(2)(f)) } },
  pause: { title: 'Paused', Component: Pause, place: 'sheet', under: 'workout', states: { start: (f) => endRest(sets(2)(f)) } },
  cues: { title: 'Your cues', Component: Cues, place: 'sheet', under: 'movement', tab: 'plan', sample: { id: 'goblet-squat' } },
  finish: { title: 'Finished', Component: Finish, place: 'cover', states: { start: all, none: empty, alone: (f) => all(onMyOwn(f)), twelve: (f) => all(of('twelve')(f)), early: (f) => finishWorkout(endRest(sets(4)(f)), now()) } },
  share: { title: 'Share a workout', Component: Share, place: 'sheet', tab: 'progress', under: 'progress', states: groups },
};
export const crew: Version = { name: 'Together', line: 'You move around by the people you train with, and your own day sits beside theirs.', Frame, screens, standIns: [] };
