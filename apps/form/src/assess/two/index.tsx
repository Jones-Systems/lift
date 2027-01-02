// Version 2. There is no separate assessment: two checks are the first sets of the first workout, one question follows the first real set, and today's sets change as someone answers.
// Addresses: `at=check-do&id=ankles&side=left&step=show|count|answer|feel|where|easier|unseen|changed` (`sec=6` holds the count still), `at=check-before&step=well|steady|hurts|near`,
// `at=check-finish&step=done|results|plan|next`, `at=check-scan&step=height|wall|result|none`, `at=workout&state=firstset`. In this version `done` and `applied` have the whole first workout behind them.
import type { ComponentType } from 'react';
import { wearLetters } from '../../daylight/shared/lettering/tokens';
import { endRest, finishWorkout, logSet, setDraft } from '../../whole/core/facts';
import { TODAY } from '../../whole/core/dates';
import type { Screens } from '../../whole/core/screen';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { SheetBody, Txt } from '../../whole/kit';
import { screens as workout } from '../../whole/areas/workout';
import type { CheckId } from '../checks';
import { moments, sampleSaid } from '../moments';
import type { SaidAll } from '../results';
import { keptOf, putBack, START, type Kept } from '../useCheck';
import type { CheckVersion } from '../version';
import { Plan, Progress, Today, Workout } from './After';
import { Do } from './Do';
import { Finish, Gathered } from './Finish';
import { carry, moreOf, SHORT, takeUp } from './flow';
import { Scan } from './Scan';
import { Carry, SetsSheet } from './Sets';
import { Again, More, Stop } from './Sheets';
import { Before, Held, Rested, Start } from './Start';
import { letters } from './tokens';

/* Ready-made people for a link. They go through the same steps a person would. */
type Make = (f: Facts) => Facts;
const more = (f: Facts, patch: Partial<ReturnType<typeof moreOf>>): Facts => ({ ...f, areas: { ...f.areas, check: { ...f.areas.check, more: { ...moreOf(keptOf(f)), ...patch } } } });
const SPENT = 4 * 60, now = () => Date.now();
const under = (f: Facts) => carry(more(f, { spent: SPENT }), now());
/** The rest of the workout, every set logged. A first weight is the light one to try. */
const whole: Make = (f) => { let x = more(under(f), { asked: true }); while (x.live && x.live.at < x.live.moves.length) { if (x.live.moves[x.live.at].find) x = setDraft(x, { load: 10 }); x = endRest(logSet(x, now())); } x = finishWorkout(x.live ? { ...x, live: { ...x.live, startedAt: now() - 30 * 60_000 } } : x, now()); return { ...x, areas: { ...x.areas, check: { ...x.areas.check, finished: TODAY } } }; };
/** This version's short set, from a shared person: only these checks were asked. */
const short = (f: Facts, only: CheckId[] = SHORT, patch: Partial<Kept> = {}): Facts => { const k = keptOf(f), base = k.before ? putBack(f) : f; return { ...base, areas: { ...base.areas, check: { ...k, applied: false, before: null, finished: null, only, said: Object.fromEntries(only.filter((id) => k.said[id]).map((id) => [id, k.said[id]])), ...patch } } }; };
const both = (f: Facts) => short(moments.done(f)), one = (f: Facts, said: SaidAll) => short(moments.ready(f), SHORT, { said: { chair: said.chair, ...(said.pushup && { pushup: said.pushup }) } });
const versionMoments: Record<string, Make> = {
  start: (f) => short(moments.start(f)), later: (f) => short(moments.later(f)), ready: (f) => short(moments.ready(f)), unsteady: (f) => short(moments.unsteady(f)), limits: (f) => short(moments.limits(f)), camera: (f) => short(moments.camera(f)), warned: (f) => short(moments.warned(f)),
  /** The chair is done, the counter is next. */ part: (f) => one(f, { chair: sampleSaid.chair }), almost: (f) => one(f, { chair: sampleSaid.chair }), unwell: (f) => short(moments.unwell(f), SHORT, { said: { chair: sampleSaid.chair } }),
  /** Both checks answered, the rest of the workout still to do. */ checked: (f) => more(both(f), { spent: SPENT }), /** And one more, because they wanted to. */ extra: (f) => more(short(moments.done(f), [...SHORT, 'shoulders']), { spent: SPENT }),
  /** Plenty left in their legs, so the knee to the wall is offered, and measured with a tape. */ measured: (f) => { const x = moments.measured(f); return more(short(x, [...SHORT, 'ankles'], { said: { chair: { state: 'done', count: 14, hands: false, effort: 'easy' }, pushup: sampleSaid.pushup, ankles: keptOf(x).said.ankles } }), { spent: SPENT }); },
  hurt: (f) => short(moments.ready(f), SHORT, { hurts: ['knee'], said: { chair: { state: 'hurt', where: 'right knee' } } }),
  /** The fitted sets, under way. */ carrying: (f) => under(both(f)), /** The first real set is logged. */ firstset: (f) => logSet(under(both(f)), now()),
  done: (f) => whole(both(f)), applied: (f) => takeUp(whole(both(f))), unsure: (f) => whole(one(f, { ...sampleSaid, chair: { state: 'done', count: 'unsure' } })), unseen: (f) => whole({ ...one(f, { ...sampleSaid, chair: { state: 'unseen' } }) }), none: (f) => whole(one(f, { chair: { state: 'skipped' }, pushup: { state: 'skipped' } })), gentle: (f) => whole(short(moments.gentle(f))),
  /** One more check at the start of each workout to come. */ spread: (f) => more(takeUp(whole(both(f))), { spread: true }), /** One line put back by hand. */ back: (f) => more(whole(both(f)), { back: ['wall-push-up'] }),
};
/** While workouts are on hold, none of these screens shows an exercise. */
const safe = (Screen: ComponentType<{ p: Params }>) => function Safe(props: { p: Params }) { const { s } = useForm(); return s.profile.onHold ? <Held /> : <Screen {...props} />; };
const quiet = (Screen: ComponentType<{ p: Params }>) => function Quiet(props: { p: Params }) { const { s } = useForm(); return s.profile.onHold ? <SheetBody><Txt>Your workouts wait until a doctor or nurse says it’s fine.</Txt></SheetBody> : <Screen {...props} />; };
const cover = { place: 'cover', tab: 'today' } as const, sheet = { place: 'sheet', tab: 'today', under: 'check-do' } as const;
const screens: Screens = {
  'check-start': { title: 'Your first workout', Component: safe(Start), ...cover }, 'check-before': { title: 'Before you start', Component: safe(Before), ...cover }, 'check-rested': { title: 'That’s it for today', Component: safe(Rested), ...cover },
  'check-do': { title: 'Your first workout', Component: safe(Do), ...cover }, 'check-carry': { title: 'The rest of your workout', Component: safe(Carry), ...cover }, 'check-finish': { title: 'Your first workout', Component: safe(Gathered), ...cover }, 'check-scan': { title: 'Body lengths', Component: safe(Scan), ...cover },
  'check-sets': { title: 'Today’s sets', Component: quiet(SetsSheet), ...sheet }, 'check-more': { title: 'One more check', Component: quiet(More), place: 'sheet', tab: 'today', under: 'check-carry' }, 'check-stop': { title: 'Stop for now?', Component: quiet(Stop), ...sheet }, 'check-again': { title: 'When to look again', Component: quiet(Again), place: 'sheet', tab: 'plan' },
  workout: { ...workout.workout, Component: safe(Workout) }, finish: { ...workout.finish, Component: Finish },
};
export const two: CheckVersion = { name: 'In your first workout', line: 'Two checks are the first sets of your first workout, and the rest fits itself as you go.', entry: 'check-start', screens, extras: { today: Today, plan: Plan, progress: Progress }, moments: versionMoments, before: () => { wearLetters(letters); START.only = [...SHORT]; } };
