// One small state machine behind all ten versions: asking, Apple's sheet, and every way it can end. Pure, so it can be tested.
import { addDays, FIRST_CHARGE, money, offerLine, PRICE, reminderDate, shortDate, type Billing } from './data';

export type Status = 'idle' | 'sheet' | 'working' | 'failed' | 'pending' | 'restoring' | 'none' | 'already';
/** `week` is a week lent by Form with no payment details. It ends by itself. */
export type Access = 'free' | 'trial' | 'block' | 'week' | 'owned';
export type PayWith = 'card' | 'old-card' | 'family';
export type State = {
  view: 'home' | 'ask'; billing: Billing; status: Status; payWith: PayWith; access: Access;
  /** Stopped, and running until the paid or free time is over. */ stopped: boolean;
  /** How often someone has said no. */ declined: number;
  /** Days before the first charge that the reminder comes. */ remind: 1 | 2 | 3; calendar: boolean;
  /** Days the first charge moves, for someone who starts after a lent week. */ shift: number;
};
export type Action =
  | { type: 'open' } | { type: 'decline' } | { type: 'home' } | { type: 'bill'; billing: Billing } | { type: 'buy'; billing?: Billing } | { type: 'pay-with'; payWith: PayWith }
  | { type: 'confirm' } | { type: 'settle' } | { type: 'dismiss' } | { type: 'restore' } | { type: 'other-account' } | { type: 'check' }
  | { type: 'stop' } | { type: 'undo-stop' } | { type: 'remind'; days: 1 | 2 | 3 } | { type: 'calendar' } | { type: 'lend' } | { type: 'week-over' };

export const START: State = { view: 'home', billing: 'year', status: 'idle', payWith: 'card', access: 'free', stopped: false, declined: 0, remind: 2, calendar: false, shift: 0 };
export const firstCharge = (s: State): Date => addDays(FIRST_CHARGE, s.shift);
export const isMember = (s: State): boolean => s.access !== 'free';

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'open': return { ...s, view: 'ask', status: 'idle' };
    case 'decline': return { ...s, view: 'home', status: 'idle', declined: s.declined + 1 };
    case 'home': return { ...s, view: 'home', status: 'idle' };
    case 'bill': return { ...s, billing: a.billing, status: 'idle' };
    // Someone who already has a membership is never sold a second one.
    case 'buy': return s.access === 'owned' || s.access === 'trial' ? { ...s, status: 'already' } : { ...s, billing: a.billing ?? s.billing, status: 'sheet' };
    case 'pay-with': return { ...s, payWith: a.payWith };
    case 'confirm': return s.status === 'sheet' ? { ...s, status: 'working' } : s;
    case 'settle':
      if (s.status === 'restoring') return { ...s, status: 'none' };
      if (s.status !== 'working') return s;
      if (s.payWith === 'old-card') return { ...s, status: 'failed' };
      if (s.payWith === 'family') return { ...s, status: 'pending' };
      return { ...s, status: 'idle', view: 'home', access: s.billing === 'block' ? 'block' : 'trial', stopped: false };
    case 'check': return s.status === 'pending' ? { ...s, status: 'working', payWith: 'card' } : s;
    case 'dismiss': return { ...s, status: 'idle', payWith: 'card' };
    case 'restore': return { ...s, status: 'restoring' };
    case 'other-account': return { ...s, status: 'already', access: 'owned', stopped: false };
    case 'stop': return isMember(s) ? { ...s, stopped: true } : s;
    case 'undo-stop': return { ...s, stopped: false };
    case 'remind': return { ...s, remind: a.days };
    case 'calendar': return { ...s, calendar: !s.calendar };
    // The lent week ends by itself, and the page says what it was used for.
    case 'week-over': return s.access === 'week' ? { ...s, access: 'free', view: 'ask', status: 'idle', shift: 7 } : s;
    case 'lend': return { ...s, access: 'week', view: 'home', status: 'idle', stopped: false };
  }
}

/** The main moments that open from the address with `&state=`. Versions add their own names on top of these. */
export const STATES = ['home', 'ask', 'confirm', 'failed', 'pending', 'none', 'already', 'yes', 'stopped', 'no'] as const;
export function preset(name: string | null): State {
  const ask: State = { ...START, view: 'ask' };
  switch (name) {
    case 'ask': return ask;
    case 'confirm': return { ...ask, status: 'sheet' };
    case 'failed': return { ...ask, status: 'failed', payWith: 'old-card' };
    case 'pending': return { ...ask, status: 'pending', payWith: 'family' };
    case 'none': return { ...ask, status: 'none' };
    case 'already': return { ...ask, status: 'already', access: 'owned' };
    case 'yes': return { ...START, access: 'trial' };
    case 'stopped': return { ...START, access: 'trial', stopped: true };
    case 'no': return { ...START, declined: 1 };
    case 'later': return { ...START, shift: 7 };
    default: return START;
  }
}

/** Where the membership stands, in one or two plain sentences. */
export function standing(s: State): { title: string; line: string } {
  const until = shortDate(firstCharge(s));
  if (s.access === 'free') return { title: 'Not a member', line: 'Your plan, workouts and history are yours without paying.' };
  if (s.access === 'week') return { title: `Open until ${until}`, line: 'It closes by itself. There is nothing to stop and nothing to pay.' };
  if (s.access === 'block') return { title: 'Your 12-week block', line: `Paid once, ${money(PRICE.block)}. It ends by itself and does not renew.` };
  if (s.access === 'owned') return s.stopped ? { title: 'Stopped', line: 'You keep everything until March 3. Nothing more is charged.' } : { title: 'You are a member', line: 'Yearly membership, paid until March 3, 2027.' };
  if (s.stopped) return { title: 'Stopped', line: `Nothing will be charged. You keep everything members have until ${until}.` };
  return { title: `Free until ${until}`, line: `${offerLine(s.billing)}. We remind you on ${shortDate(addDays(reminderDate(s.remind), s.shift))}${s.calendar ? ', and it is in your calendar' : ''}.` };
}

export type Reply = { label: string; action: Action; main?: boolean };
export type Outcome = { title: string; line: string; busy?: boolean; alert?: boolean; replies: readonly Reply[] };
/** What to say, and what can be done, when something other than a plain yes happens. */
export function outcome(s: State): Outcome | null {
  switch (s.status) {
    case 'working': return { title: 'Checking with Apple', line: 'This takes a moment.', busy: true, replies: [] };
    case 'restoring': return { title: 'Looking for an earlier purchase', line: 'Under the Apple Account on this phone.', busy: true, replies: [] };
    case 'failed': return { title: 'The card did not go through', line: 'It ends in 0021 and expired in November. Nothing was charged and nothing in Form has changed.', alert: true,
      replies: [{ label: 'Leave it', action: { type: 'dismiss' } }, { label: 'Another card', action: { type: 'buy' }, main: true }] };
    case 'pending': return { title: 'Waiting for a yes', line: 'Someone in your family group has to approve this. Nothing is charged until they do, and Form works as before.',
      replies: [{ label: 'Take it back', action: { type: 'dismiss' } }, { label: 'Check again', action: { type: 'check' }, main: true }] };
    case 'none': return { title: 'No earlier purchase found', line: 'Nothing under the Apple Account on this phone. Nothing was charged.',
      replies: [{ label: 'Close', action: { type: 'dismiss' } }, { label: 'Other account', action: { type: 'other-account' }, main: true }] };
    case 'already': return { title: 'You are already a member', line: s.access === 'trial' ? 'Your free week is running. Nothing more is needed.' : 'We found a yearly membership, paid until March 3, 2027. Nothing was charged today.',
      replies: [{ label: 'Go on', action: { type: 'home' }, main: true }] };
    default: return null;
  }
}
