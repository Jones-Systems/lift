// Say it. Every page is one plain sentence, and the app is changed by changing its words. See README.md one folder up.
import { screens as today } from '../../whole/areas/today';
import { screens as learn } from '../../whole/areas/learn';
import { sayLimit } from '../../whole/core/care';
import { TODAY } from '../../whole/core/dates';
import { beginWorkout, endRest, finishWorkout, logSet, markSeen, pause, todays } from '../../whole/core/facts';
import type { Facts } from '../../whole/core/types';
import type { Version } from '../shared/version';
import { CuesPage, Finish, Pause, Sets } from './Around';
import { WordPage } from './Change';
import { Frame } from './Frame';
import { setDays, shape } from './facts';
import { LiveGuide, LiveMic } from './Coaching';
import { liveStates } from '../../whole/areas/people/live';
import { Listen } from './Listen';
import { Menu } from './Menu';
import { Movement } from './Movement';
import { Day, Plan } from './Plan';
import { Progress, SessionPage } from './Progress';
import { First } from './First';
import { asked } from './question';
import { Safety, Seen, Trouble, Waiting } from './Safe';
import { Today } from './Today';
import { screens as bodyScreens } from '../../whole/areas/body';
import { Body, BodyWeight, GetHelp, Health, Sore, Spot, Unwell } from './Body';
import { screens as peopleScreens } from '../../whole/areas/people';
import { AboutYou, FindGroup, Join, Manage, MessagePage, Person, Trainer } from './Crowd';
import { Library } from './Library';
import { ChatAdd, ChatLog, Group, People, Share } from './People';
import { screens as accountScreens } from '../../whole/areas/account';
import { screens as snackScreens } from '../../whole/areas/snacks';
import type { ScreenDef, Screens } from '../../whole/core/screen';
import { AccountPage, CancelPlan, ChangePlan, DeleteAccount, Deleted, DeleteLast, Membership, PayPage, PlusCode, Restore, SignedOut, SignInPage, SignOut, YourData } from './Account';
import { CheckIn, FeltPage, Goal, Goals, LaterWord, OwnGoal, SortGoals } from './Goals';
import { Article, askPage, Help, History, Learn, Permissions, Practice, Settings, TellUs } from './Settings';
import { Reminders, Snacks, WeekBody } from './Short';
import { Workout } from './Workout';

/* Ready-made moments of one workout, for addresses and checks. */
const begun = (f: Facts, ago = 0) => (f.live ? f : beginWorkout(f, todays(f)!, Date.now() - ago));
const logged = (f: Facts, sets: number) => { let x = f; for (let i = 0; i < sets; i += 1) x = logSet(endRest(x), Date.now()); return x; };
const seen = (f: Facts) => (f.live?.moves[f.live.at] ? markSeen(f, f.live.moves[f.live.at].key) : f);
const moments: Record<string, (f: Facts) => Facts> = {
  start: (f) => begun(f), cues: (f) => seen(begun(f, 42_000)), rest: (f) => logged(begun(f, 130_000), 1), 'rest-new': (f) => logged(begun(f, 560_000), 3), own: (f) => seen(endRest(logged(begun(f, 1_000_000), 6))), last: (f) => seen(endRest(logged(begun(f, 2_000_000), 12))), done: (f) => logged(begun(f, 2_040_000), 13),
  hold: (f) => { const w = f.workouts.find((x) => x.id === 'w2-legs')!; return seen(beginWorkout(f, { ...w, moves: w.moves.slice(-1) }, Date.now())); }, find: (f) => { const w = todays(f)!; return seen(beginWorkout(f, { ...w, moves: w.moves.map((m) => ({ ...m, find: true, sets: m.sets.map((x) => ({ ...x, load: null })) })) }, Date.now())); },
};
/** The shared screens with this version's own page in each: the same addresses and the same ready-made moments. */
const own = (from: Screens, pages: Record<string, ScreenDef['Component']>, more: Partial<ScreenDef> = {}): Screens => Object.fromEntries(Object.entries(pages).map(([name, Component]) => [name, { ...from[name], Component, ...more }]));
export const words: Version = {
  name: 'Say it', line: 'Every page is one plain sentence, and you change the app by changing its words.', Frame, First, standIns: [],
  screens: {
    today: { title: 'Today', Component: Today, place: 'tab', states: { ...today.today.states, short: (f) => shape(f, todays(f)!.id, { minutes: 20 }), 'no-weights': (f) => shape(f, todays(f)!.id, { gear: 'none' }), live: (f) => logged(begun(f, 130_000), 1), knee: (f) => ({ ...f, areas: { ...f.areas, body: { ...f.areas.body, sore: ['knee'] } } }), 'no-floor': (f) => ({ ...f, profile: sayLimit(f.profile, 'floor', 'cant') }) } },
    plan: { title: 'My plan', Component: Plan, place: 'tab', states: { many: (f) => setDays(f, ['mon', 'tue', 'wed', 'thu', 'fri', 'sat']), empty: (f) => ({ ...f, workouts: [] }) } }, progress: { title: 'How I’m doing', Component: Progress, place: 'tab', states: { ...learn.progress.states, one: (f) => asked(f, { what: 'heaviest', move: 'goblet-squat' }), minutes: (f) => asked(f, { what: 'minutes', span: 'year' }) } },
    more: { title: 'Menu', Component: Menu, place: 'tab' }, menu: { title: 'Menu', Component: Menu, place: 'cover' },
    day: { title: 'Workout', Component: Day, place: 'page', tab: 'plan', sample: { id: 'w1-hips' } }, session: { title: 'Past workout', Component: SessionPage, place: 'page', tab: 'progress', sample: { id: 's-0-0' } }, movement: { title: 'Movement', Component: Movement, place: 'page', tab: 'today', sample: { id: 'goblet-squat' } },
    workout: { title: 'Workout', Component: Workout, place: 'cover', states: { ...moments, ...liveStates, none: (f) => f } }, pause: { title: 'Paused', Component: Pause, place: 'cover', under: 'workout', states: { start: (f) => pause(logged(begun(f, 240_000), 2), Date.now()) } }, sets: { title: 'Your sets', Component: Sets, place: 'cover', under: 'workout', states: { start: (f) => logged(begun(f, 560_000), 4) } }, cues: { title: 'Cues', Component: CuesPage, place: 'cover', sample: { id: 'goblet-squat' } },
    finish: { title: 'Finished', Component: Finish, place: 'cover', states: { none: (f) => f, start: (f) => finishWorkout(logged(begun(f, 34 * 60_000), 13), Date.now()), own: (f) => finishWorkout(logged(begun({ ...f, workouts: f.workouts.filter((w) => w.date !== TODAY).concat({ ...f.workouts.find((w) => w.id === 'w1-hips')!, id: 'own', date: TODAY, moves: todays(f)!.moves.slice(-1) }) }, 5 * 60_000), 2), Date.now()) } },
    body: { ...bodyScreens.body, title: 'My body', Component: Body }, sore: { ...bodyScreens.sore, Component: Sore }, spot: { ...bodyScreens.spot, Component: Spot }, unwell: { ...bodyScreens.unwell, Component: Unwell }, 'get-help': { ...bodyScreens['get-help'], Component: GetHelp }, health: { ...bodyScreens.health, Component: Health }, 'body-weight': { ...learn['body-weight'], Component: BodyWeight },
    limits: { ...bodyScreens.limits, place: 'cover', under: 'body', Component: () => <WordPage p={{ kind: 'limits' }} /> }, weigh: { ...bodyScreens.weigh, place: 'cover', Component: () => <WordPage p={{ kind: 'weigh' }} /> },
    safety: { ...bodyScreens.safety, Component: Safety }, seen: { ...bodyScreens.seen, place: 'page', Component: Seen }, trouble: { ...accountScreens.trouble, Component: Trouble }, waiting: { ...accountScreens.waiting, place: 'page', Component: Waiting },
    /* Addresses other parts of the app use, for things this version does by changing a word. */
    'move-day': { ...today['move-day'], place: 'cover', Component: ({ p }) => <WordPage p={{ kind: 'when', id: p.id }} /> }, 'add-move': { ...today['add-move'], place: 'cover', Component: ({ p }) => <WordPage p={{ kind: 'moves', id: p.id }} /> }, 'hands-free': { ...peopleScreens['live-mic'], title: 'How Coach hears you', states: undefined, Component: LiveMic },
    'live-guide': { ...peopleScreens['live-guide'], Component: LiveGuide }, 'live-mic': { ...peopleScreens['live-mic'], title: 'How Coach hears you', Component: LiveMic },
    change: { title: 'Change this movement', place: 'cover', under: 'workout', states: { start: moments.cues }, Component: () => <WordPage p={{ kind: 'now' }} /> },
    library: { title: 'Movements', Component: Library, place: 'page', tab: 'today' },
    people: { ...peopleScreens.people, title: 'My people', Component: People }, group: { ...peopleScreens.group, Component: Group }, 'group-manage': { ...peopleScreens['group-manage'], Component: Manage }, 'find-group': { ...peopleScreens['find-group'], Component: FindGroup }, join: { ...peopleScreens.join, place: 'page', Component: Join }, person: { ...peopleScreens.person, place: 'page', Component: Person }, message: { ...peopleScreens.message, place: 'page', Component: MessagePage },
    'chat-add': { ...peopleScreens['chat-add'], place: 'page', Component: ChatAdd }, 'chat-log': { ...peopleScreens['chat-log'], place: 'page', Component: ChatLog }, share: { ...peopleScreens.share, place: 'page', Component: Share }, trainer: { ...peopleScreens.trainer, Component: Trainer }, 'about-you': { ...peopleScreens['about-you'], Component: AboutYou },
    ...own(learn, { goals: Goals, goal: Goal, learn: Learn, article: Article, history: History }), ...own(learn, { 'sort-goals': SortGoals, 'check-in': CheckIn, felt: FeltPage, practice: Practice }, { place: 'cover' }), ...own(learn, { 'own-goal': OwnGoal, 'check-in-later': LaterWord }, { place: 'cover' }),
    ...own(snackScreens, { snacks: Snacks, 'week-body': WeekBody, reminders: Reminders }),
    ...own(accountScreens, { settings: Settings, permissions: Permissions, help: Help, membership: Membership, account: AccountPage, 'your-data': YourData, 'delete-account': DeleteAccount, 'signed-out': SignedOut, deleted: Deleted }), ...own(accountScreens, { pay: PayPage, 'change-plan': ChangePlan, 'cancel-plan': CancelPlan, restore: Restore, 'sign-in': SignInPage, 'sign-out': SignOut, 'delete-last': DeleteLast, 'ask-camera': askPage('camera'), 'ask-mic': askPage('mic'), 'ask-health': askPage('health'), 'ask-alerts': askPage('alerts') }, { place: 'page' }), ...own(accountScreens, { 'tell-us': TellUs, 'plus-code': PlusCode }, { place: 'cover' }),
    word: { title: 'Change a word', Component: WordPage, place: 'cover', sample: { kind: 'minutes', id: 'w1-full', part: 'what', i: '0', key: 'b-goblet-squat' } }, listen: { title: 'Listening', Component: Listen, place: 'cover' },
  },
};
