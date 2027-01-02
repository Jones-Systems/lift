// At a glance: the whole workout on one page, every set a round mark, and one bar that changes or logs the mark you tap.
import type { ScreenDef, Screens } from '../../whole/core/screen';
import type { Params } from '../../whole/core/types';
import type { Version } from '../shared/version';
import { finishStates, Finish, workoutStates } from './Finish';
import { Frame } from './Frame';
import { Jump } from './glance';
import { screens as body } from '../../whole/areas/body';
import { screens as learn } from '../../whole/areas/learn';
import { screens as snacks } from '../../whole/areas/snacks';
import { screens as people } from '../../whole/areas/people';
import { screens as account } from '../../whole/areas/account';
import { screens as signIn } from '../../whole/areas/sign-in';
import { screens as today } from '../../whole/areas/today';
import { screens as workout } from '../../whole/areas/workout';
import { liveStates } from './coaching';
import { Menu } from './Menu';
import { Movement } from './Movement';
import { Numbers } from './Numbers';
import { Plan } from './Plan';
import { Library } from './Library';
import { Body, GetHelp, HealthNumbers, Limits, Sore } from './Health';
import { Safety, Seen, Unwell } from './Unwell';
import { CheckIn, FeltPage, Goals, SortGoals } from './Goals';
import { AlignCheck, Alignment, Clip, Learn, Practice } from './Learning';
import { Short, WeekBody } from './Short';
import { FindGroup, People } from './People';
import { ChatLog, Share, Trainer } from './Share';
import { Account, Broken, DeleteAccount, Deleted, DeleteLast, Help, OldVersion, SignedOut, SignInPage, SignInSet, SignOut, TellUs, Trouble, Waiting, YourData } from './Account';
import { First } from './First';
import { AboutYou } from './Known';
import { CancelPlan, ChangePlan, Membership, Pay, PlusCode, Restore } from './Member';
import { askPage, Permissions, Settings, TodayParts } from './Settings';
import { WarmUp } from './WarmUp';
import { Today, todayStates } from './Today';
import { HomeScreen, Reminders } from './Phone';
import { LiveGuide, LiveMic } from './Voice';

/** A screen that is a row on one of the pages here. Opening it by name goes to that row. */
const row = (name: string) => function Row({ p }: { p: Params }) { return <Jump name={name} p={p} />; };
/** The shared app's addresses and ready-made moments for a screen, drawn here. */
const as = (def: ScreenDef, Component: ScreenDef['Component'], more: Partial<ScreenDef> = {}): ScreenDef => ({ ...def, place: def.place === 'sheet' ? 'page' : def.place, under: undefined, ...more, Component });
const shown = (show: string) => function Shown({ p }: { p: Params }) { return <Library p={{ ...p, show }} />; };
const given = (C: ScreenDef['Component'], more: Params) => function Given({ p }: { p: Params }) { return <C p={{ ...p, ...more }} />; };
/** A moment of the shared account, each with its own page here. */
const mine = (name: string, Component: ScreenDef['Component']): Screens => ({ [name]: as(account[name], Component) });
const Reads = ({ p }: { p: Params }) => <HealthNumbers p={{ ...p, choose: '1' }} />;
const Cues = ({ p }: { p: Params }) => <Movement p={{ ...p, edit: '1' }} />;
const screens: Screens = {
  today: { title: 'Today', Component: Today, place: 'tab', states: todayStates }, plan: { title: 'Plan', Component: Plan, place: 'tab' }, more: { title: 'Menu', Component: Menu, place: 'tab' },
  progress: { title: 'Numbers', Component: Numbers, place: 'tab', states: { empty: (f) => ({ ...f, sessions: [], workouts: f.workouts.map((w) => ({ ...w, done: undefined })) }) } },
  day: { title: 'Plan', Component: row('day'), place: 'page', tab: 'plan', sample: { id: 'w1-full' } }, 'move-day': { title: 'Another day', Component: row('move-day'), place: 'page', tab: 'plan', sample: { id: 'w1-full' } }, 'add-move': { title: 'Add a movement', Component: row('add-move'), place: 'page', tab: 'plan', sample: { id: 'w1-full' } },
  trend: { title: 'Over time', Component: row('trend'), place: 'page', tab: 'progress', sample: { id: 'goblet-squat' } }, session: { title: 'Past workout', Component: row('session'), place: 'page', tab: 'progress', sample: { id: 's-0-0' } },
  workout: { title: 'Workout', Component: row('workout'), place: 'page', tab: 'today', states: { ...workoutStates, ...liveStates, none: (f) => f, hold: (f) => ({ ...f, profile: { ...f.profile, onHold: true } }) } }, change: { title: 'Change this movement', Component: row('change'), place: 'page', tab: 'today', states: { start: workoutStates.cues } }, pause: { title: 'Paused', Component: row('pause'), place: 'page', tab: 'today', states: { start: workoutStates.middle } },
  'live-guide': { title: 'What Coach can do', Component: LiveGuide, place: 'page', tab: 'today', states: { start: workoutStates.cues } },
  'live-mic': { title: 'How Coach hears you', Component: LiveMic, place: 'page', tab: 'today', states: { start: liveStates.live, always: liveStates['live-always'], off: liveStates['live-mic-off'], refused: liveStates['live-refused'] } },
  'live-lock': { title: 'On a locked phone', Component: given(HomeScreen, { show: 'live' }), place: 'page', tab: 'today', states: { start: liveStates['live-always'], muted: liveStates['live-muted'], hold: liveStates['live-hold-wait'], rest: liveStates['live-always-rest'] } },
  finish: { title: 'Finished', Component: Finish, place: 'cover', states: finishStates },
  movement: { title: 'Movement', Component: Movement, place: 'page', tab: 'today', sample: { id: 'goblet-squat' } }, cues: { title: 'Your cues', Component: Cues, place: 'page', tab: 'today', sample: { id: 'goblet-squat' } },
  library: { title: 'Movements', Component: Library, place: 'page', tab: 'more' }, 'library-muscle': { title: 'Movements', Component: shown('muscle'), place: 'page', tab: 'more' }, 'library-level': { title: 'Movements', Component: shown('level'), place: 'page', tab: 'more' }, 'library-sort': { title: 'Movements', Component: shown('sort'), place: 'page', tab: 'more' },
  people: as(people.people, People), group: as(people.group, row('group')), 'group-manage': as(people['group-manage'], row('group-manage')), person: as(people.person, row('person')), message: as(people.message, row('message')), 'chat-add': as(people['chat-add'], row('chat-add')),
  'find-group': as(people['find-group'], FindGroup), join: as(people.join, FindGroup), share: as(people.share, Share), 'chat-log': as(people['chat-log'], ChatLog), trainer: as(people.trainer, Trainer),
  body: as(body.body, Body), spot: as(body.spot, Body), sore: as(body.sore, Sore), unwell: as(body.unwell, Unwell), health: as(body.health, HealthNumbers), reads: as(body.reads, Reads), safety: as(body.safety, Safety), seen: as(body.seen, Seen), limits: as(body.limits, Limits), 'get-help': as(body['get-help'], GetHelp),
  'body-weight': as(learn['body-weight'], row('body-weight')), weigh: as(body.weigh, row('weigh')), snacks: as(snacks.snacks, Short), 'week-body': as(snacks['week-body'], WeekBody),
  goals: as(learn.goals, Goals), goal: as(learn.goal, Goals), 'sort-goals': as(learn['sort-goals'], SortGoals, { place: 'page' }), 'own-goal': as(learn['own-goal'], given(Goals, { own: '1' })), 'check-in': as(learn['check-in'], CheckIn, { place: 'page' }), 'check-in-later': as(learn['check-in-later'], given(Goals, { later: '1' })), felt: as(learn.felt, FeltPage, { place: 'page' }), clip: as(learn.clip, Clip),
  history: as(learn.history, row('history')), 'movements-done': as(learn['movements-done'], row('movements-done')), 'choose-movement': as(learn['choose-movement'], row('choose-movement')),
  reminders: as(snacks.reminders, Reminders), 'home-screen': as(snacks['home-screen'], HomeScreen),
  ...mine('account', Account), ...mine('your-data', YourData), ...mine('sign-in', SignInPage), ...mine('sign-out', SignOut), ...mine('signed-out', SignedOut), ...mine('delete-account', DeleteAccount), ...mine('delete-last', DeleteLast), ...mine('deleted', Deleted),
  ...mine('membership', Membership), ...mine('pay', Pay), ...mine('change-plan', ChangePlan), ...mine('cancel-plan', CancelPlan), ...mine('restore', Restore), ...mine('plus-code', PlusCode), ...mine('settings', Settings), ...mine('today-parts', TodayParts), ...mine('permissions', Permissions),
  ...mine('ask-camera', askPage('camera')), ...mine('ask-mic', askPage('mic')), ...mine('ask-health', askPage('health')), ...mine('ask-alerts', askPage('alerts')), ...mine('help', Help), ...mine('trouble', Trouble), ...mine('tell-us', TellUs), ...mine('waiting', Waiting), ...mine('old-version', OldVersion), ...mine('broken', Broken),
  'about-you': as(people['about-you'], AboutYou), 'sign-in-set': as(signIn['sign-in-set'], SignInSet), 'add-workout': as(today['add-workout'], row('add-workout')), 'warm-up': { title: 'Warm up', Component: WarmUp, place: 'page', tab: 'today' }, weight: as(workout.weight, row('weight'), { tab: 'today' }), reps: as(workout.reps, row('reps'), { tab: 'today' }), seconds: as(workout.seconds, row('seconds'), { tab: 'today' }), 'hands-free': as(workout['hands-free'], LiveGuide, { place: 'page', tab: 'today' }),
  learn: as(learn.learn, Learn), article: as(learn.article, Learn), practice: as(learn.practice, Practice, { place: 'page' }), alignment: as(learn.alignment, Alignment), 'align-check': as(learn['align-check'], AlignCheck, { place: 'page' }),
};
export const tally: Version = { name: 'At a glance', line: 'The whole workout sits on one page, and you log any set where it stands.', Frame, First, screens, standIns: [] };
