import { beginWorkout, endRest, finishWorkout, fromFirst, logSet, markSeen, plannedFrom, todays } from '../../core/facts';
import type { Screens } from '../../core/screen';
import type { Facts, FirstResult, Live, PlannedMove, SetGoal } from '../../core/types';
import { Amount } from './Amount';
import { Change } from './Change';
import { Cues } from './Cues';
import { Finish } from './Finish';
import { HandsFree } from './HandsFree';
import { answerTry, firstTry, SKIPS, warmOver } from './moves';
import { Pause } from './Pause';
import { keptStart } from './Reading';
import { Workout } from './Workout';
import { liveAs, liveStates } from '../people/live';
import { filmStates } from '../form';

/* Ready-made moments for a link. They go through the same steps a person would. */
const now = () => Date.now(), open = (f: Facts) => (f.live || !todays(f) ? f : beginWorkout(f, todays(f)!, now() - 4 * 60_000));
const live = (f: Facts, make: (live: Live) => Live): Facts => (f.live ? { ...f, live: make(f.live) } : f), seen = (f: Facts) => live(f, (x) => ({ ...x, seen: ['warm-up', ...x.moves.map((m) => m.key)] }));
/** Past the warm-up. */
const begun = (f: Facts) => warmOver(open(f));
const did = (f: Facts, sets: number): Facts => { let x = f; for (let i = 0; i < sets && x.live && x.live.at < x.live.moves.length; i += 1) x = endRest(logSet(x, now())); return x; }, later = (f: Facts) => did(seen(open(f)), 1), resting = (f: Facts, before: number) => logSet(did(seen(open(f)), before), now());
/** Starts on one movement, for showing it by itself. */
const only = (f: Facts, id: string, sets: SetGoal[], more: PlannedMove[] = []): Facts => beginWorkout(f, { id: null, name: 'Full body', moves: [{ key: `only-${id}`, id, sets }, ...more] }, now() - 4 * 60_000);
const took = (f: Facts, minutes: number) => live(f, (x) => ({ ...x, startedAt: now() - minutes * 60_000 })), whole = (f: Facts) => finishWorkout(took(did(open(f), 40), 34), now());
const kept = (f: Facts, patch: Record<string, unknown>): Facts => ({ ...f, areas: { ...f.areas, workout: { ...keptStart, ...patch } } });
const counting = (f: Facts, kind: 'hold' | 'slow', secs: number) => kept(f, { count: { kind, secs } });
/** The coach's own moments, looked up only when one is opened: its files and these load each other. */
const coached = (name: string) => (f: Facts) => liveStates[name](f);
const LIVE = ['live-guide', 'live', 'live-talking', 'live-hold', 'live-always', 'live-muted', 'live-mic-off', 'live-ask', 'live-hold-wait', 'live-always-rest', 'live-rest', 'live-call', 'live-time', 'live-over', 'live-refused', 'live-offline'];
const first: FirstResult = { name: 'Alex', planName: 'Full body', minutes: 20, days: ['wed', 'fri'], units: 'lb', onHold: false, moves: [{ id: 'goblet-squat', sets: 3, amount: 8, unit: 'reps' }, { id: 'supported-row', sets: 2, amount: 10, unit: 'reps' }, { id: 'wall-push-up', sets: 2, amount: 8, unit: 'reps' }] };
const firstDay = (f: Facts) => open(fromFirst(f, first)), tryOne = (f: Facts) => live(f, (x) => ({ ...x, draft: { ...x.draft, load: firstTry(x.moves[x.at].id) } }));
const firstAll = (f: Facts) => { let x = tryOne(seen(firstDay(f))); x = answerTry(logSet(x, now()), 'light'); x = tryOne(did(endRest(x), 2)); return finishWorkout(took(did(x, 9), 22), now()); };
const plank = (f: Facts) => only(f, 'forearm-plank', [{ secs: 30, load: null }, { secs: 30, load: null }], [plannedFrom('calf-raise')]);

export const screens: Screens = {
  workout: { title: 'Workout', Component: Workout, place: 'cover', states: {
    start: open, movement: begun, 'warm-up-off': (f) => kept(open(f), { skips: SKIPS }), 'warm-up-help': (f) => open({ ...f, profile: { ...f.profile, helped: ['stand'] } }), cues: later, rest: (f) => resting(f, 0), same: (f) => resting(f, 1), 'rest-new': (f) => resting(f, 2), timed: (f) => seen(plank(f)), body: (f) => did(seen(open(f)), 6), long: (f) => seen(only(f, 'single-leg-sit', [{ reps: 5, load: null }, { reps: 5, load: null }])), many: (f) => did(seen(only(f, 'goblet-squat', Array.from({ length: 6 }, () => ({ reps: 8, load: 30 })))), 3),
    first: (f) => warmOver(firstDay(f)), 'first-cues': (f) => seen(firstDay(f)), 'first-rest': (f) => logSet(tryOne(seen(firstDay(f))), now()),
    floor: (f) => did(seen(open({ ...f, profile: { ...f.profile, limits: ['floor'] } })), 11), sore: (f) => seen(open({ ...f, areas: { ...f.areas, body: { sore: ['knee'] } } })), help: (f) => seen(open({ ...f, profile: { ...f.profile, helped: ['grip'] } })), rather: (f) => seen(open({ ...f, profile: { ...f.profile, rather: ['grip'] } })),
    last: (f) => did(seen(open(f)), 12), skipped: (f) => live(later(f), (x) => ({ ...x, at: x.moves.length, set: 0 })), hold: (f) => ({ ...f, profile: { ...f.profile, onHold: true } }), none: (f) => f,
    // Live coaching. What the coach is doing in each comes from the coach itself; the counts start part of the way in.
    ...Object.fromEntries(LIVE.map((name) => [name, coached(name)])), 'live-walk': (f) => warmOver(coached('live-walk')(f)), 'live-plank': (f) => liveAs()(seen(plank(f))), 'live-countdown': (f) => counting(liveAs()(seen(plank(f))), 'hold', 9), 'live-last-ten': (f) => counting(liveAs()(seen(plank(f))), 'hold', 19), 'live-slow': (f) => counting(liveAs()(later(f)), 'slow', 9),
    ...Object.fromEntries(['film', 'film-new', 'filming', 'filmed', 'film-looking', 'film-ready', 'film-try', 'film-next', 'film-two', 'film-none', 'film-bad'].map((name) => [name, (f: Facts) => filmStates[name](f)])),
    countdown: (f) => counting(seen(plank(f)), 'hold', 9), slow: (f) => counting(later(f), 'slow', 9), 'live-new': (f) => liveAs()(begun(f)), 'live-warm-up': (f) => liveAs()(open(f)),
  } },
  change: { title: 'Change this workout', Component: Change, place: 'sheet', under: 'workout', states: { start: later } },
  weight: { title: 'Weight', Component: () => <Amount what="load" />, place: 'sheet', under: 'workout', states: { start: later, first: (f) => tryOne(seen(firstDay(f))) } },
  reps: { title: 'Reps', Component: () => <Amount what="reps" />, place: 'sheet', under: 'workout', states: { start: later } },
  seconds: { title: 'Seconds', Component: () => <Amount what="secs" />, place: 'sheet', under: 'workout', states: { start: (f) => seen(plank(f)) } },
  'hands-free': { title: 'Live coaching', Component: HandsFree, place: 'sheet', under: 'workout', states: { start: later, on: coached('live-always'), over: coached('live-over') } },
  pause: { title: 'Paused', Component: Pause, place: 'sheet', under: 'workout', states: { start: later } },
  cues: { title: 'Your cues', Component: Cues, place: 'sheet', under: 'workout', sample: { id: 'goblet-squat' }, states: { start: later } },
  finish: { title: 'Finished', Component: Finish, place: 'cover', states: { start: whole, early: (f) => finishWorkout(took(did(open(f), 4), 12), now()), first: firstAll, body: (f) => finishWorkout(took(did(only(f, 'split-squat', [{ reps: 8, load: null }, { reps: 8, load: null }], [plannedFrom('glute-bridge')]), 9), 9), now()), timed: (f) => finishWorkout(took(did(only(f, 'forearm-plank', [{ secs: 30, load: null }, { secs: 30, load: null }]), 9), 3), now()), none: (f) => ({ ...f, sessions: [] }), filmed: (f) => filmStates['film-finish'](f) } },
};
