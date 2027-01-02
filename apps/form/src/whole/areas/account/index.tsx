// More, the account, membership, settings, permissions, help, and when things go wrong.
import { addDays, TODAY } from '../../core/dates';
import { beginWorkout, endRest, finishWorkout, logSet, todays } from '../../core/facts';
import { spotAt } from '../../core/care';
import type { ScreenDef, Screens } from '../../core/screen';
import type { Facts } from '../../core/types';
import { AccountPage, Deleted, DeleteAccount, DeleteLast, SignedOut, SignInSheet, SignOut, YourData } from './Account';
import { accountOf, loseNet, withAccount, type Account, type Answer, type Ask, type Plus } from './facts';
import { Help } from './Help';
import { CancelPlan, ChangePlan, Membership, PaySheet, PlusCode, Restore } from './Membership';
import { More } from './More';
import { askSheet, Permissions } from './Permissions';
import { Settings, TodayParts } from './Settings';
import { Broken, OldVersion, TellUs, Trouble, Waiting } from './Trouble';

export { PlusLine } from './Membership';
export { usePermission } from './Permissions';
export { shows } from './Settings';
export { Kept } from './Trouble';

/* ---------------- ready-made moments ---------------- */

type Make = (f: Facts) => Facts;
const now = () => Date.now(), put = (patch: Partial<Account>): Make => (f) => withAccount(f, patch), plus = (kind: Plus['kind'], days: number, pay: Plus['pay'] = 'year') => put({ plus: { kind, pay, date: addDays(TODAY, days) } });
const fresh: Make = (f) => ({ ...f, sessions: [], workouts: f.workouts.map((w) => ({ ...w, done: undefined })), favorites: [] });
const open: Make = (f) => (f.live || !todays(f) ? f : beginWorkout(f, todays(f)!, now() - 4 * 60_000)), log = (n: number): Make => (f) => { let x = f; for (let i = 0; i < n; i += 1) x = endRest(logSet(x, now())); return x; };
/** One set sent, then no connection, then two more. */
const offline: Make = (f) => log(2)(loseNet(log(1)(open(f)))), after: Make = (f) => finishWorkout(log(20)(loseNet(open(f))), now());
const failed: Make = (f) => { const x = offline(f); return withAccount(x, { offline: false, failed: true }); };
const hold: Make = (f) => ({ ...f, profile: { ...f.profile, onHold: true } }), sore: Make = (f) => ({ ...f, areas: { ...f.areas, body: { sore: ['knee'] } } }), floor: Make = (f) => ({ ...f, profile: { ...f.profile, limits: ['floor'] } });
/** Each of the three answers, a sore spot, and a doctor's advice. */
const told: Make = (f) => ({ ...f, profile: { ...f.profile, limits: ['floor'], helped: ['kneel'], rather: ['overhead'] }, areas: { ...f.areas, body: { sore: [spotAt('knee', 'hurts', 'left')], avoid: 'Heavy lifting above my head' } } });
const long: Make = (f) => ({ ...f, profile: { ...f.profile, name: 'Alexandrina Montgomery-Featherstone' } }), guest = put({ way: null, email: '', tablet: false });
const answered = (what: Ask, a: Answer): Make => (f) => withAccount(f, { asks: { ...accountOf(f).asks, [what]: a } });
const ask = (what: Ask, title: string): ScreenDef => ({ title, Component: askSheet(what), place: 'sheet', tab: 'more', under: 'permissions', states: { no: answered(what, 'off'), on: answered(what, 'on') } });
const page = (title: string, C: ScreenDef['Component'], states?: ScreenDef['states']): ScreenDef => ({ title, Component: C, place: 'page', tab: 'more', states });
const sheet = (title: string, C: ScreenDef['Component'], under: string, more: Partial<ScreenDef> = {}): ScreenDef => ({ title, Component: C, place: 'sheet', tab: 'more', under, ...more });
const cover = (title: string, C: ScreenDef['Component'], more: Partial<ScreenDef> = {}): ScreenDef => ({ title, Component: C, place: 'cover', tab: 'more', ...more });

export const screens: Screens = {
  more: { title: 'More', Component: More, place: 'tab', states: { new: (f) => guest(fresh(f)), hold, sore, floor, long, workout: (f) => log(2)(open(f)), offline, unpaid: plus('unpaid', 10), old: put({ old: 'soon' }) } },
  account: page('Your account', AccountPage, { guest, offline, long, new: fresh }), 'your-data': page('Your data', YourData, { new: fresh, health: told }),
  'sign-in': sheet('Sign in', SignInSheet, 'account', { states: { start: guest } }), 'sign-out': sheet('Sign out?', SignOut, 'account', { states: { workout: (f) => log(2)(open(f)), offline } }),
  'signed-out': cover('Signed out', SignedOut, { states: { start: put({ way: null }), waiting: (f) => withAccount(after(f), { way: null }) } }),
  'delete-account': page('Delete account', DeleteAccount, { plus: plus('on', 120) }), 'delete-last': sheet('Last step', DeleteLast, 'delete-account'), deleted: cover('Deleted', Deleted),
  membership: page('Membership', Membership, { start: plus('on', 120), monthly: plus('on', 20, 'month'), choose: plus('new', 0), ending: plus('ending', 120), unpaid: plus('unpaid', 10), ended: plus('ended', -2), hold: (f) => hold(plus('new', 0)(f)), new: (f) => fresh(plus('new', 0)(f)), floor, sore }),
  pay: sheet('Confirm', PaySheet, 'membership', { sample: { pay: 'year' }, states: { start: plus('new', 0) } }), 'change-plan': sheet('How you pay', ChangePlan, 'membership', { states: { start: plus('on', 120) } }), 'cancel-plan': sheet('Cancel Plus?', CancelPlan, 'membership', { states: { start: plus('on', 120) } }),
  restore: sheet('Find my membership', Restore, 'membership', { states: { found: plus('ended', -2) } }), 'plus-code': sheet('Use a code', PlusCode, 'membership'),
  settings: page('Settings', Settings, { clear: (f) => ({ ...f, prefs: { ...f.prefs, palette: 'clear' } }), evening: (f) => ({ ...f, prefs: { ...f.prefs, palette: 'evening' } }), sore, floor }), 'today-parts': page('What shows on Today', TodayParts),
  permissions: page('Permissions', Permissions, { health: told, mixed: (f) => answered('alerts', 'on')(answered('camera', 'off')(f)) }),
  'ask-camera': ask('camera', 'Use the camera?'), 'ask-mic': ask('mic', 'Use the microphone?'), 'ask-health': ask('health', 'Read Apple Health?'), 'ask-alerts': ask('alerts', 'Send you reminders?'),
  help: page('Help', Help), trouble: page('Something isn’t working', Trouble, { offline, failed, after }), 'tell-us': sheet('Write to us', TellUs, 'help', { states: { offline: loseNet } }),
  waiting: sheet('Where your sets are', Waiting, 'trouble', { states: { start: offline, failed, after } }), 'old-version': cover('Update Form', OldVersion, { states: { start: put({ old: 'soon' }), now: (f) => withAccount(after(f), { offline: false, old: 'now' }) } }),
  broken: cover('Something broke', () => <Broken />, { states: { workout: (f) => log(2)(open(f)) } }),
};
