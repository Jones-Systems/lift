// What it is for. See README.md one folder up for the idea.
import { beginWorkout, endRest, finishWorkout, logSet, markSeen, swapMove, todays } from '../../whole/core/facts';
import { insteadOf, whyNot } from '../../whole/core/care';
import { TODAY } from '../../whole/core/dates';
import type { Screens } from '../../whole/core/screen';
import type { Facts } from '../../whole/core/types';
import type { Version } from '../shared/version';
import { liveStates } from '../../whole/areas/people/live';
import { screens as areas } from '../../whole/areas/account';
import { screens as minutes } from '../../whole/areas/snacks';
import { screens as bodies } from '../../whole/areas/body';
import { screens as shelf } from '../../whole/areas/library';
import { screens as crew } from '../../whole/areas/people';
import { AddWorkout } from './AddWorkout';
import { AboutYou, LiveLock } from './About';
import { screens as lessons } from '../../whole/areas/learn';
import { screens as entry } from '../../whole/areas/sign-in';
import { NowNumbers, SignInSet, TodayParts, WarmUp } from './Before';
import { Body, Sore, SpotPage, Unwell } from './Body';
import { First } from './First';
import { CheckIn, CheckInLater, ClipSheet, FeltPage, Reasons } from './Goals';
import { BodyWeight, GetHelp, Health, Limits, Reads, Safety, Seen, Weigh } from './Safety';
import { Broken, Help, OldVersion, TellUs, Trouble, Waiting } from './Help';
import { CancelPlan, ChangePlan, Membership, PaySheet, PlusCode, Restore } from './Membership';
import { HomeScreen, Reminders } from './Reminders';
import { Account, askFor, DeleteAccount, Deleted, DeleteLast, Permissions, Settings, SignedOut, SignInSheet, SignOut, YourData } from './Settings';
import { ChatAdd, ChatLog, Share, Trainer } from './Share';
import { BodyWeek, Snacks } from './Short';
import { Frame } from './Frame';
import { Finish } from './Finish';
import { Home } from './Home';
import { AlignCheck, Alignment, Article, Learn, Practice } from './Learn';
import { Library, LibraryLevel, LibraryMuscle, LibrarySort } from './Library';
import { Menu } from './Menu';
import { Movement } from './Movement';
import { AddMove, DayPage, MoveDay, Plan, Planned } from './Plan';
import { ChooseMovement, History, MovementsDone } from './Past';
import { FindGroup, Group, Join, Manage, MessageSheet, People, Person } from './People';
import { Progress, SessionPage, Trend } from './Progress';
import { Ready } from './Ready';
import { Reason } from './Reason';
import { LiveGuide, LiveMic } from './Live';
import { Workout } from './Workout';
import { Change, Cues, Pause } from './WorkoutSheets';
import { keep, liveChapters, reach, reasonById, toBegin, type Pick } from './why';

const now = () => Date.now(), picked = (...picks: Pick[]) => (f: Facts) => keep(f, { picks }), pick = (...kinds: string[]) => picked(...kinds.map((kind) => ({ id: kind, kind })));
/** A plan that already minds the limits, as set-up would have made it. */
const without = (limit: string) => (f: Facts): Facts => { let x: Facts = { ...f, profile: { ...f.profile, limits: [limit] } }; for (const w of x.workouts.filter((y) => !y.done)) for (const m of w.moves) if (whyNot(x, m.id)) { const to = insteadOf(x, m.id, x.workouts.find((y) => y.id === w.id)!.moves.map((y) => y.id)); if (to) x = swapMove(x, w.id, m.key, to); } return x; };

/* ---------------- a workout, at each of its moments ---------------- */

const open = (f: Facts): Facts => { const w = todays(f); return f.live || !w ? f : beginWorkout(keep(f, { only: null }), { ...w, moves: toBegin(f, w) }, now() - 4 * 60_000); };
const seen = (f: Facts) => (f.live ? f.live.moves.reduce((x, m) => markSeen(x, m.key), f) : f);
const sets = (n: number) => (f: Facts) => { let x = open(f); for (let i = 0; i < n && x.live && x.live.at < x.live.moves.length; i += 1) x = endRest(logSet(x, now())); return x; };
const ended = (n: number) => (f: Facts) => { const x = sets(n)(f); return finishWorkout(x.live ? { ...x, live: { ...x.live, startedAt: now() - (n < 13 ? 12 : 34) * 60_000 } } : x, now()); };
/** The sets before the last one of the first reason. */
const lastOfFirst = (f: Facts) => { const x = open(f), c = x.live ? liveChapters(x, x.live)[0] : undefined; return Math.max(0, (c?.moves.reduce((n, m) => n + m.sets.length, 0) ?? 1) - 1); };
/** The shared coach's ready-made moments, on this version's own workout. */
const live = Object.fromEntries(Object.entries(liveStates).map(([id, make]) => [id, (f: Facts) => make(open(f))]));
const hold = (f: Facts) => { const x = open(f), live = x.live!; return { ...x, live: { ...live, moves: [{ key: 'hold', id: 'forearm-plank', sets: [{ secs: 30, load: null }, { secs: 30, load: null }] }, ...live.moves], draft: { secs: 30, load: null }, seen: ['hold'] } }; };

const screens: Screens = {
  today: { title: 'Today', Component: Home, place: 'tab', states: {
    done: ended(40), off: (f) => ({ ...f, workouts: f.workouts.filter((w) => w.date !== TODAY) }), hold: (f) => ({ ...f, profile: { ...f.profile, onHold: true } }), during: (f) => (sets(4)(f)),
    one: pick('stairs'), none: pick(), fit: pick('pushup', 'tennis'), floor: without('floor'), long: picked({ id: 'own-a', kind: 'kids', title: 'Chase the grandchildren around the park and still cook dinner' }, { id: 'carry', kind: 'carry' }, { id: 'own-b', kind: 'reach', title: 'Put the kayak back on the roof without asking anyone' }),
    old: (f) => ({ ...f, profile: { ...f.profile, limits: ['floor'] } }),
  } },
  reason: { title: 'A reason', Component: Reason, place: 'page', tab: 'today', sample: { id: 'stairs' }, states: { floor: without('floor'), fit: pick('tennis', 'pushup') } },
  reasons: { title: 'Your reasons', Component: Reasons, place: 'page', tab: 'today', states: { none: pick(), many: pick('stairs', 'carry', 'floor', 'hike', 'garden'), reached: (f) => reach(f, reasonById(f, 'carry')!) } },
  'check-in': { title: 'Check-in', Component: CheckIn, place: 'cover', sample: { reason: 'stairs' } },
  goals: { title: 'Your reasons', Component: Reasons, place: 'page', tab: 'today' }, goal: { title: 'A reason', Component: Reason, place: 'page', tab: 'today', sample: { id: 'carry' } }, 'sort-goals': { title: 'Your reasons', Component: Reasons, place: 'page', tab: 'today' }, 'own-goal': { title: 'In your own words', Component: Reasons, place: 'page', tab: 'today', sample: { own: '1' } },
  'check-in-later': { title: 'When to ask', Component: CheckInLater, place: 'sheet', under: 'reason', sample: { id: 'stairs' } }, felt: { title: 'How it felt', Component: FeltPage, place: 'cover', sample: { id: 'goblet-squat' } }, clip: { title: 'Your clips', Component: ClipSheet, place: 'sheet', under: 'reason', sample: { id: 'stairs' } },
  ready: { title: 'Ready to start?', Component: Ready, place: 'sheet', sample: { id: 'w1-full' } },
  workout: { title: 'Workout', Component: Workout, place: 'cover', states: { start: open, none: (f) => f, hold: (f) => ({ ...f, profile: { ...f.profile, onHold: true } }), person: open, cues: (f) => seen(sets(1)(f)), rest: (f) => seen(logSet(sets(1)(f), now())), chapter: (f) => logSet(sets(lastOfFirst(f))(f), now()), timed: hold, last: (f) => seen(sets(12)(f)), all: sets(40), ...live } },
  'live-guide': { title: 'What Coach can do', Component: LiveGuide, place: 'sheet', under: 'workout', states: { start: live['live-guide'] } },
  'live-mic': { title: 'How Coach hears you', Component: LiveMic, place: 'sheet', under: 'workout', states: { start: live.live, always: live['live-always'], refused: live['live-refused'] } },
  change: { title: 'Change this workout', Component: Change, place: 'sheet', under: 'workout', states: { start: (f) => seen((sets(4)(f))) } },
  pause: { title: 'Paused', Component: Pause, place: 'sheet', under: 'workout', states: { start: (f) => seen((sets(4)(f))) } },
  cues: { title: 'Your cues', Component: Cues, place: 'sheet', under: 'movement', sample: { id: 'goblet-squat' } },
  finish: { title: 'Finished', Component: Finish, place: 'cover', states: { none: (f) => ({ ...f, sessions: [] }), start: ended(40), early: ended(4) } },
  plan: { title: 'Your plan', Component: Plan, place: 'tab', states: { thin: pick('stairs', 'hike', 'carry') } },
  day: { title: 'Workout', Component: DayPage, place: 'page', tab: 'plan', sample: { id: 'w1-full' }, states: { thin: pick('stairs', 'hike', 'carry') } },
  planned: { title: 'Change this movement', Component: Planned, place: 'sheet', tab: 'plan', under: 'day', sample: { id: 'w1-full', key: 'b-goblet-squat' } },
  'move-day': { title: 'Another day', Component: MoveDay, place: 'sheet', tab: 'plan', under: 'day', sample: { id: 'w1-full' } },
  'add-move': { title: 'Add a movement', Component: AddMove, place: 'sheet', tab: 'plan', under: 'day', sample: { id: 'w1-full' } },
  'add-workout': { title: 'Add a workout', Component: AddWorkout, place: 'sheet', tab: 'plan', under: 'plan', sample: { date: '2027-01-07' }, states: { floor: without('floor') } },
  progress: { title: 'Progress', Component: Progress, place: 'tab', states: { empty: (f) => ({ ...f, sessions: [], workouts: f.workouts.map((w) => ({ ...w, done: undefined })) }) } },
  session: { title: 'Past workout', Component: SessionPage, place: 'page', tab: 'progress', sample: { id: 's-0-0' } },
  trend: { title: 'Over time', Component: Trend, place: 'page', tab: 'progress', sample: { id: 'goblet-squat' } },
  movement: { title: 'Movement', Component: Movement, place: 'page', tab: 'today', sample: { id: 'goblet-squat' } },
  settings: { ...areas.settings, Component: Settings }, account: { ...areas.account, Component: Account }, 'sign-in': { ...areas['sign-in'], Component: SignInSheet }, 'sign-out': { ...areas['sign-out'], Component: SignOut }, 'signed-out': { ...areas['signed-out'], Component: SignedOut }, 'your-data': { ...areas['your-data'], Component: YourData },
  'delete-account': { ...areas['delete-account'], Component: DeleteAccount }, 'delete-last': { ...areas['delete-last'], Component: DeleteLast }, deleted: { ...areas.deleted, Component: Deleted }, permissions: { ...areas.permissions, Component: Permissions },
  'ask-camera': { ...areas['ask-camera'], Component: askFor('camera') }, 'ask-mic': { ...areas['ask-mic'], Component: askFor('mic') }, 'ask-health': { ...areas['ask-health'], Component: askFor('health') }, 'ask-alerts': { ...areas['ask-alerts'], Component: askFor('alerts') },
  membership: { ...areas.membership, Component: Membership }, pay: { ...areas.pay, Component: PaySheet }, 'change-plan': { ...areas['change-plan'], Component: ChangePlan }, 'cancel-plan': { ...areas['cancel-plan'], Component: CancelPlan }, restore: { ...areas.restore, Component: Restore }, 'plus-code': { ...areas['plus-code'], Component: PlusCode },
  help: { ...areas.help, Component: Help }, trouble: { ...areas.trouble, Component: Trouble }, waiting: { ...areas.waiting, Component: Waiting }, 'tell-us': { ...areas['tell-us'], Component: TellUs }, 'old-version': { ...areas['old-version'], Component: OldVersion }, broken: { ...areas.broken, Component: Broken },
  reminders: { ...minutes.reminders, Component: Reminders }, 'home-screen': { ...minutes['home-screen'], Component: HomeScreen }, snacks: { ...minutes.snacks, Component: Snacks }, 'week-body': { ...minutes['week-body'], Component: BodyWeek },
  body: { ...bodies.body, Component: Body }, sore: { ...bodies.sore, Component: Sore }, spot: { ...bodies.spot, Component: SpotPage }, unwell: { ...bodies.unwell, Component: Unwell }, health: { ...bodies.health, Component: Health }, weigh: { ...bodies.weigh, Component: Weigh }, reads: { ...bodies.reads, Component: Reads }, safety: { ...bodies.safety, Component: Safety }, seen: { ...bodies.seen, Component: Seen }, limits: { ...bodies.limits, Component: Limits }, 'get-help': { ...bodies['get-help'], Component: GetHelp }, 'body-weight': { title: 'Body weight', Component: BodyWeight, place: 'page', tab: 'progress', under: 'health' },
  library: { ...shelf.library, Component: Library, states: {} }, 'library-muscle': { ...shelf['library-muscle'], Component: LibraryMuscle }, 'library-level': { ...shelf['library-level'], Component: LibraryLevel }, 'library-sort': { ...shelf['library-sort'], title: 'In what order?', Component: LibrarySort },
  people: { ...crew.people, Component: People }, group: { ...crew.group, Component: Group }, 'group-manage': { ...crew['group-manage'], Component: Manage }, 'find-group': { ...crew['find-group'], Component: FindGroup }, join: { ...crew.join, Component: Join }, person: { ...crew.person, Component: Person }, message: { ...crew.message, Component: MessageSheet },
  'chat-add': { ...crew['chat-add'], Component: ChatAdd }, 'chat-log': { ...crew['chat-log'], Component: ChatLog }, share: { ...crew.share, Component: Share }, trainer: { ...crew.trainer, Component: Trainer }, 'about-you': { ...crew['about-you'], Component: AboutYou }, 'live-lock': { ...crew['live-lock'], Component: LiveLock },
  learn: { ...lessons.learn, Component: Learn }, article: { ...lessons.article, Component: Article }, practice: { ...lessons.practice, Component: Practice }, alignment: { ...lessons.alignment, Component: Alignment }, 'align-check': { ...lessons['align-check'], Component: AlignCheck },
  history: { ...lessons.history, Component: History, states: { movement: (f) => keep(f, { past: 'goblet-squat' }) } }, 'movements-done': { ...lessons['movements-done'], Component: MovementsDone }, 'choose-movement': { ...lessons['choose-movement'], Component: ChooseMovement, under: 'history' },
  'warm-up': { title: 'An easy start', Component: WarmUp, place: 'cover', under: 'workout', states: { start: open } }, weight: { title: 'This set', Component: NowNumbers, place: 'sheet', under: 'workout', states: { start: (f) => seen(sets(1)(f)) } }, reps: { title: 'This set', Component: NowNumbers, place: 'sheet', under: 'workout', states: { start: (f) => seen(sets(1)(f)) } }, seconds: { title: 'This set', Component: NowNumbers, place: 'sheet', under: 'workout', states: { start: hold } }, 'hands-free': { title: 'How Coach hears you', Component: LiveMic, place: 'sheet', under: 'workout', states: { start: live.live } },
  'today-parts': { ...areas['today-parts'], title: 'What home shows', Component: TodayParts }, 'sign-in-set': { ...entry['sign-in-set'], Component: SignInSet },
  more: { title: 'Everything else', Component: Menu, place: 'sheet' },
};
export const reasons: Version = { name: 'What it is for', line: 'Everything hangs from the things you want to be able to do.', Frame, screens, First, standIns: [] };
