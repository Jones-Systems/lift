// Together. See README.md one folder up for the idea. Addresses: `at` names a screen, `state` one of the moments below.
import { addDays, TODAY } from '../../whole/core/dates';
import { beginWorkout, endRest, finishWorkout, logSet, markSeen, todays } from '../../whole/core/facts';
import { proStart, type Pro } from '../../whole/areas/people/groups';
import type { Facts } from '../../whole/core/types';
import type { Screens } from '../../whole/core/screen';
import { screens as accountScreens } from '../../whole/areas/account';
import { screens as bodyScreens } from '../../whole/areas/body';
import { screens as libraryScreens } from '../../whole/areas/library';
import { screens as peopleScreens } from '../../whole/areas/people';
import { screens as learnScreens } from '../../whole/areas/learn';
import { screens as signInScreens } from '../../whole/areas/sign-in';
import { screens as snackScreens } from '../../whole/areas/snacks';
import { screens as workoutScreens } from '../../whole/areas/workout';
import type { Version } from '../shared/version';
import { AccountPage, Deleted, DeleteAccount, DeleteLast, SignedOut, SignInBelow, SignOut, Waiting, YourData } from './Account';
import { Broken, HelpPage, OldVersion, TellUs, Trouble } from './Aid';
import { exact, LiveLock, SignInMoments, WarmUp } from './Around';
import { Body, Sore, SpotPage } from './Body';
import { Help, Limits, Safety, Seen, Unwell } from './Care';
import { AddMove, AddWorkout, Day, MoveDay } from './Day';
import { First } from './First';
import { Finish, Share } from './Finish';
import { Frame } from './Frame';
import { Friend, Together } from './Friend';
import { CheckIn, CheckInLater, ClipSheet, FeltPage, Goal, Goals, OwnGoal, SortGoals } from './Goals';
import { Health, Reads, Weigh, Weight } from './Health';
import { AboutMessage, Block, FindGroup, Group, Join, Manage } from './Group';
import { AlignCheck, Alignment, Article, Learn, Practice } from './Learn';
import { Knows } from './Knows';
import { ByGear, ByLevel, ByMuscle, BySort, Library } from './Library';
import { LiveGuide, LiveMic, liveStates, pacing } from './Live';
import { More } from './More';
import { Movement } from './Movement';
import { onMyOwn, withKept, withPeople, type Size } from './people';
import { Plan, Suggest } from './Plan';
import { HomeScreen, Reminders } from './Phone';
import { CancelPlan, ChangePlan, Membership, PaySheet, PlusCode, Restore } from './Plus';
import { ChooseMovement, Entry, History, MovementsDone } from './Past';
import { Progress, Trend } from './Progress';
import { Snacks, WeekBody } from './Short';
import { askFor, Permissions, Settings, TodayParts } from './Settings';
import { Today } from './Today';
import { Trainer } from './Trainer';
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
const pro = (stage: Pro['stage']) => (f: Facts) => withPeople(f, { trainer: { ...proStart, stage } });
const empty = (f: Facts): Facts => ({ ...f, sessions: [], workouts: f.workouts.map((w) => ({ ...w, done: undefined })) });

/** The same address, places and sample moments as the shared page, with this version's own page in it. */
const ours = (from: Screens, pages: Record<string, Screens[string]['Component']>): Screens => Object.fromEntries(Object.entries(pages).map(([id, Component]) => [id, { ...from[id], Component }]));

const screens: Screens = {
  today: { title: 'Today', Component: Today, place: 'tab', states: { ...groups, done: all, 'done-alone': (f) => all(onMyOwn(f)), off: (f) => ({ ...f, workouts: f.workouts.filter((w) => w.date !== TODAY) }), hold: (f) => ({ ...f, profile: { ...f.profile, onHold: true } }), live: (f) => endRest(sets(4)(f)), new: (f) => empty(onMyOwn(f)), shared: (f) => { const x = all(f); return withKept(x, { given: [{ id: 'mine-1', session: x.sessions[0].id, to: ['jo', 'robin', 'reed', 'sam'], weights: true, words: 'Squats moved well today.' }] }); } } },
  plan: { title: 'Plan', Component: Plan, place: 'tab', states: groups },
  progress: { title: 'Progress', Component: Progress, place: 'tab', states: { ...groups, empty } },
  ...ours(accountScreens, { more: More, account: AccountPage, 'your-data': YourData, 'sign-in': SignInBelow, 'sign-out': SignOut, 'signed-out': SignedOut, 'delete-account': DeleteAccount, 'delete-last': DeleteLast, deleted: Deleted, membership: Membership, pay: PaySheet, 'change-plan': ChangePlan, 'cancel-plan': CancelPlan, restore: Restore, 'plus-code': PlusCode, settings: Settings, permissions: Permissions, help: HelpPage, trouble: Trouble, 'tell-us': TellUs, waiting: Waiting, 'ask-camera': askFor('camera'), 'ask-mic': askFor('mic'), 'ask-health': askFor('health'), 'ask-alerts': askFor('alerts'), 'old-version': OldVersion, broken: Broken }),
  'today-parts': { title: 'What shows on Today', Component: TodayParts, place: 'sheet', tab: 'more', under: 'settings' },
  friend: { title: 'Someone in your group', Component: Friend, place: 'page', tab: 'today', sample: { id: 'robin' }, states: { twelve: of('twelve'), quiet: of('quiet') } },
  day: { title: 'Workout', Component: Day, place: 'page', tab: 'plan', sample: { id: 'w1-full' }, states: { ...groups, limited } },
  'move-day': { title: 'Which day?', Component: MoveDay, place: 'sheet', tab: 'plan', under: 'day', sample: { id: 'w1-full' }, states: groups },
  'add-move': { title: 'Choose a movement', Component: AddMove, place: 'sheet', tab: 'plan', under: 'day', sample: { id: 'w1-full' }, states: { limited } },
  'add-workout': { title: 'Add a workout', Component: AddWorkout, place: 'sheet', tab: 'plan', under: 'plan', sample: { date: addDays(TODAY, 1) } },
  suggest: { title: 'Train together', Component: Suggest, place: 'sheet', tab: 'plan', under: 'day', sample: { id: 'w1-full' }, states: groups },
  together: { title: 'Start alongside', Component: Together, place: 'sheet', tab: 'today', under: 'friend', sample: { id: 'robin' } },
  block: { title: 'Block or report', Component: Block, place: 'sheet', tab: 'today', under: 'friend', sample: { id: 'robin' } },
  people: { title: 'Your group', Component: Group, place: 'tab', states: { ...groups, family: (f) => withKept(f, { group: 'family' }), sunday: (f) => withKept(withPeople(f, { joined: ['sunday'] }), { group: 'sunday' }), made: (f) => withKept(withPeople(f, { made: [{ id: 'own-1', name: 'The Wednesday lifters', friends: [], messages: [] }] }), { group: 'own-1' }), trainer: pro('on') } },
  group: { title: 'Your group', Component: Group, place: 'page', tab: 'people', sample: { id: 'family' } },
  'group-manage': { title: 'What they see of you', Component: Manage, place: 'page', tab: 'people', sample: { id: 'movers' }, states: { blocked: (f) => withPeople(f, { blocked: ['Reed'] }) } },
  'find-group': { title: 'Start or join a group', Component: FindGroup, place: 'page', tab: 'people', states: { alone: onMyOwn } },
  join: { title: 'Join a group', Component: Join, place: 'sheet', tab: 'people', under: 'find-group', sample: { id: 'sunday' } },
  person: { title: 'Block or report', Component: Block, place: 'sheet', tab: 'people', under: 'people', sample: { id: 'robin' } },
  message: { title: 'This message', Component: AboutMessage, place: 'sheet', tab: 'people', under: 'people', sample: { id: 'm3', group: 'movers' } },
  'chat-add': { title: 'Share a workout', Component: Share, place: 'sheet', tab: 'people', under: 'people' },
  'chat-log': { title: 'Share a workout', Component: Share, place: 'sheet', tab: 'people', under: 'people' },
  trainer: { title: 'Trainer or therapist', Component: Trainer, place: 'page', tab: 'people', states: { on: pro('on'), sent: pro('sent'), ended: pro('ended'), floor: (f) => limited(pro('on')(f)) } },
  ...ours(bodyScreens, { body: Body, sore: Sore, spot: SpotPage, unwell: Unwell, health: Health, weigh: Weigh, reads: Reads, safety: Safety, seen: Seen, limits: Limits, 'get-help': Help }),
  ...ours(snackScreens, { snacks: Snacks, reminders: Reminders, 'home-screen': HomeScreen, 'week-body': WeekBody }),
  ...ours(learnScreens, { 'body-weight': Weight, goals: Goals, goal: Goal, 'sort-goals': SortGoals, 'own-goal': OwnGoal, 'check-in': CheckIn, 'check-in-later': CheckInLater, felt: FeltPage, clip: ClipSheet, alignment: Alignment, 'align-check': AlignCheck, learn: Learn, article: Article, practice: Practice, history: History, 'choose-movement': ChooseMovement, 'movements-done': MovementsDone }),
  ...ours(peopleScreens, { 'about-you': Knows, 'live-lock': LiveLock }),
  ...ours(workoutScreens, { weight: exact('load'), reps: exact('reps'), seconds: exact('secs'), 'hands-free': LiveGuide }),
  ...ours(signInScreens, { 'sign-in-set': SignInMoments }),
  library: { title: 'Movements', Component: Library, place: 'page', tab: 'more', states: { limited, ...groups } },
  ...ours(libraryScreens, { 'library-muscle': ByMuscle, 'library-level': ByLevel, 'library-sort': BySort }),
  'library-gear': { title: 'Equipment', Component: ByGear, place: 'sheet', tab: 'more', under: 'library' },
  session: { title: 'Past workout', Component: Entry, place: 'page', tab: 'progress', sample: { id: 's-0-0' } },
  trend: { title: 'Over time', Component: Trend, place: 'page', tab: 'progress', sample: { id: 'goblet-squat' } },
  movement: { title: 'How it is done', Component: Movement, place: 'page', tab: 'plan', sample: { id: 'goblet-squat' }, states: { limited } },
  workout: { title: 'Workout', Component: Workout, place: 'cover', states: { start: open, show: (f) => withKept(open(f), { show: true }), cues: (f) => endRest(sets(1)(f)), rest: (f) => withKept(sets(1)(f), { show: true }), next: sets(3), alone: (f) => endRest(sets(4)(onMyOwn(f))), 'alone-rest': (f) => sets(4)(onMyOwn(f)), body: (f) => endRest(sets(6)(f)), timed, slow: (f) => pacing(endRest(sets(1)(f))), none: (f) => ({ ...f, live: null }), hold: (f) => ({ ...f, live: null, profile: { ...f.profile, onHold: true } }), ...liveStates } },
  'warm-up': { title: 'Warm-up', Component: WarmUp, place: 'cover', states: { start: open } },
  'live-guide': { title: 'Coach while you train', Component: LiveGuide, place: 'sheet', under: 'workout', states: { start: open } },
  'live-mic': { title: 'How Coach hears you', Component: LiveMic, place: 'sheet', under: 'workout', states: { live: liveStates['live-always'] } },
  change: { title: 'Change this workout', Component: Change, place: 'sheet', under: 'workout', states: { start: (f) => endRest(sets(2)(f)) } },
  pause: { title: 'Paused', Component: Pause, place: 'sheet', under: 'workout', states: { start: (f) => endRest(sets(2)(f)) } },
  cues: { title: 'Your cues', Component: Cues, place: 'sheet', under: 'movement', tab: 'plan', sample: { id: 'goblet-squat' } },
  finish: { title: 'Finished', Component: Finish, place: 'cover', states: { start: all, none: empty, alone: (f) => all(onMyOwn(f)), twelve: (f) => all(of('twelve')(f)), early: (f) => finishWorkout(endRest(sets(4)(f)), now()) } },
  share: { title: 'Share a workout', Component: Share, place: 'sheet', tab: 'progress', under: 'progress', states: groups },
};
export const crew: Version = { name: 'Together', line: 'You move around by the people you train with, and your own day sits beside theirs.', Frame, First, screens, standIns: [] };
