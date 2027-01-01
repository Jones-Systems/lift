import { beginWorkout, finishWorkout, logSet, endRest, markSeen, todays } from '../../core/facts';
import type { Screens } from '../../core/screen';
import type { Facts } from '../../core/types';
import { Change, Cues, Pause } from './Sheets';
import { Finish } from './Finish';
import { Workout } from './Workout';

const now = () => Date.now(), open = (f: Facts) => (f.live || !todays(f) ? f : beginWorkout(f, todays(f)!, now() - 4 * 60_000));
const later = (f: Facts) => { const live = open(f); return endRest(logSet(live.live ? markSeen(live, live.live.moves[0].key) : live, now())); };
const all = (f: Facts) => { let x = open(f); for (let i = 0; i < 40 && x.live && x.live.at < x.live.moves.length; i += 1) x = endRest(logSet(x, now())); return x.live ? { ...x, live: { ...x.live, startedAt: now() - 34 * 60_000 } } : x; };
export const screens: Screens = {
  workout: { title: 'Workout', Component: Workout, place: 'cover', states: { start: open, cues: later, rest: (f) => logSet(open(f), now()), timed: (f) => { let x = open(f); const live = x.live!; x = { ...x, live: { ...live, moves: [{ key: 't', id: 'forearm-plank', sets: [{ secs: 30, load: null }, { secs: 30, load: null }] }, ...live.moves], draft: { secs: 30, load: null } } }; return x; } } },
  change: { title: 'Change this workout', Component: Change, place: 'sheet', under: 'workout', states: { start: later } },
  pause: { title: 'Paused', Component: Pause, place: 'sheet', under: 'workout', states: { start: later } },
  cues: { title: 'Your cues', Component: Cues, place: 'sheet', under: 'movement', sample: { id: 'goblet-squat' } },
  finish: { title: 'Finished', Component: Finish, place: 'cover', states: { start: (f) => finishWorkout(all(f), now()), early: (f) => finishWorkout(later(f), now()) } },
};
