// Version 2. There is no separate assessment: the checks are the warm-up and the first sets of the first workout, and today's sets change as someone answers.
// Addresses: `at=check-do&id=ankles&side=left&step=show|count|answer|feel|where|easier|changed` (`sec=6` holds the count still), `at=check-before&step=well|steady|hurts|near`,
// `at=check-finish&step=done|results|plan|next`, `at=check-scan&step=result|none`. In this version `done` and `applied` have the whole first workout behind them.
import { wearLetters } from '../../daylight/shared/lettering/tokens';
import { endRest, finishWorkout, logSet, setDraft } from '../../whole/core/facts';
import type { Screens } from '../../whole/core/screen';
import type { Facts } from '../../whole/core/types';
import { screens as workout } from '../../whole/areas/workout';
import { moments } from '../moments';
import { keptOf } from '../useCheck';
import type { CheckVersion } from '../version';
import { Plan, Progress, Today, Workout } from './After';
import { Do } from './Do';
import { Finish, Gathered } from './Finish';
import { carry, moreOf, takeUp } from './flow';
import { Scan } from './Scan';
import { Carry, SetsSheet } from './Sets';
import { Again, Stop, Ways } from './Sheets';
import { Before, Rested, Start } from './Start';
import { letters } from './tokens';

/* Ready-made people for a link. They go through the same steps a person would. */
type Make = (f: Facts) => Facts;
const more = (f: Facts, patch: Partial<ReturnType<typeof moreOf>>): Facts => ({ ...f, areas: { ...f.areas, check: { ...f.areas.check, more: { ...moreOf(keptOf(f)), ...patch } } } });
const SPENT = 14 * 60, now = () => Date.now();
const under = (f: Facts) => carry(more(f, { spent: SPENT }), now());
/** The rest of the workout, every set logged. A first weight is the light one to try. */
const whole: Make = (f) => { let x = under(f); while (x.live && x.live.at < x.live.moves.length) { if (x.live.moves[x.live.at].find) x = setDraft(x, { load: 10 }); x = endRest(logSet(x, now())); } return finishWorkout(x.live ? { ...x, live: { ...x.live, startedAt: now() - 33 * 60_000 } } : x, now()); };
const open = (f: Facts): Facts => ({ ...f, areas: { ...f.areas, check: { ...f.areas.check, finished: null } } });
const versionMoments: Record<string, Make> = {
  done: (f) => whole(moments.done(f)), applied: (f) => takeUp(whole(moments.done(f))), unsure: (f) => whole(moments.unsure(f)), unseen: (f) => whole(moments.unseen(f)), none: (f) => whole(moments.none(f)), gentle: (f) => whole(moments.gentle(f)),
  /** Every check answered, the rest of the workout still to do. */ checked: (f) => more(open(moments.done(f)), { spent: SPENT }), /** The fitted sets, under way. */ carrying: (f) => under(open(moments.done(f))),
  /** One check a day. */ spread: (f) => more(moments.part(f), { spread: true }), /** One line put back by hand. */ back: (f) => more(whole(moments.done(f)), { back: ['overhead-press'] }), unsteady: (f) => more(moments.ready(f), { unsteady: true }),
};
const cover = { place: 'cover', tab: 'today' } as const, sheet = { place: 'sheet', tab: 'today', under: 'check-do' } as const;
const screens: Screens = {
  'check-start': { title: 'Your first workout', Component: Start, ...cover }, 'check-before': { title: 'Before you start', Component: Before, ...cover }, 'check-rested': { title: 'That’s it for today', Component: Rested, ...cover },
  'check-do': { title: 'Your first workout', Component: Do, ...cover }, 'check-carry': { title: 'The rest of your workout', Component: Carry, ...cover }, 'check-finish': { title: 'Your first workout', Component: Gathered, ...cover }, 'check-scan': { title: 'Body lengths', Component: Scan, ...cover },
  'check-sets': { title: 'Today’s sets', Component: SetsSheet, ...sheet }, 'check-ways': { title: 'Not this one?', Component: Ways, ...sheet }, 'check-stop': { title: 'Stop for now?', Component: Stop, ...sheet }, 'check-again': { title: 'When to look again', Component: Again, place: 'sheet', tab: 'plan' },
  workout: { ...workout.workout, Component: Workout }, finish: { ...workout.finish, Component: Finish },
};
export const two: CheckVersion = { name: 'In your first workout', line: 'The checks are the start of your first workout, and the sets change as you go.', entry: 'check-start', screens, extras: { today: Today, plan: Plan, progress: Progress }, moments: versionMoments, before: () => wearLetters(letters) };
