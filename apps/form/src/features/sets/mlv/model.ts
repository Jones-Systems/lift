// Someone's membership over time: pure rules shared by all ten versions. Days are ISO dates; everything is invented.
// History, logged sets and safety guidance have no rule here on purpose: they are never part of a membership.

export type Stage = 'free' | 'trial' | 'member' | 'gift' | 'problem' | 'ending' | 'left';
export type Every = 'month' | 'year';
/** Things only Apple's page can do. */
export type Ask = 'start' | 'buy' | 'stop' | 'keep' | 'card' | 'restore' | 'give' | 'refund' | 'agree';
export type Notice = 'reminder' | 'paid' | 'problem' | 'ended' | 'back' | 'gift-ends' | 'account' | null;
export type Payment = { day: string; cents: number; ok: boolean };

export type Life = {
  stage: Stage; day: string; every: Every; cents: { month: number; year: number };
  /** One payment for a set time, nothing renews (version 7). */ once: boolean;
  /** Form's own trial: no card is asked for, so nothing can be charged when it ends (versions 6 and 7). */ ownTrial: boolean; /** The person has agreed a payment for after the trial. */ agreed: boolean;
  firstCharge: string | null; next: string | null; /** Everything stays on until this day. */ until: string | null;
  since: string | null; payments: Payment[]; hadProblem: boolean; giftFrom: string | null;
  /** Apple's page is open. */ apple: Ask | null; /** What Apple's page came back with. */ said: string | null;
  /** The phone is locked and the date has moved on. */ locked: boolean; notice: Notice; /** Days since the person last saw the app. */ away: number;
};

export const TRIAL_DAYS = 14;
export const REMIND_DAYS = 3;
export const GRACE_DAYS = 16;
export const START = '2026-12-29';

const DAY_MS = 86_400_000;
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const at = (day: string) => new Date(`${day}T00:00:00Z`);
export const plus = (day: string, days: number) => new Date(at(day).getTime() + days * DAY_MS).toISOString().slice(0, 10);
export const between = (from: string, to: string) => Math.round((at(to).getTime() - at(from).getTime()) / DAY_MS);
export function plusMonths(day: string, months: number): string {
  const d = at(day), last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, Math.min(d.getUTCDate(), last))).toISOString().slice(0, 10);
}
export const weekday = (day: string) => WEEKDAY[at(day).getUTCDay()];
export const monthOf = (day: string) => MONTH[at(day).getUTCMonth()];
/** "January 12". */
export const date = (day: string) => `${monthOf(day)}\u00a0${at(day).getUTCDate()}`;
/** "Tuesday, January 12". */
export const longDate = (day: string) => `${weekday(day)}, ${date(day)}`;
/** "January 12, 2027". */
export const fullDate = (day: string) => `${date(day)}, ${day.slice(0, 4)}`;
export const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
export const price = (l: Pick<Life, 'cents' | 'every'>, every: Every = l.every) => `${money(l.cents[every])} a ${every}`;

export const hasMembership = (l: Life) => l.stage !== 'free' && l.stage !== 'left';
export const reminderDay = (l: Life) => (l.firstCharge ? plus(l.firstCharge, -REMIND_DAYS) : null);
/** Day 1 is the day it starts. */
export const trialDay = (l: Life) => (l.firstCharge ? TRIAL_DAYS - between(l.day, l.firstCharge) + 1 : 0);

export const newLife = (patch: Partial<Life> = {}): Life => ({
  stage: 'free', day: START, every: 'month', cents: { month: 999, year: 7999 }, once: false, ownTrial: false, agreed: false, firstCharge: null, next: null, until: null, since: null,
  payments: [], hadProblem: false, giftFrom: null, apple: null, said: null, locked: false, notice: null, away: 0, ...patch,
});

/** The one sentence that says where someone stands, for any version that wants the plain words. */
export function standing(l: Life): string {
  switch (l.stage) {
    case 'free': return 'You use Form free.';
    case 'trial': return l.once ? `Trying membership until ${longDate(l.firstCharge!)}. It ends by itself.` : `Trying membership, free until ${longDate(l.firstCharge!)}. Then ${price(l)}.`;
    case 'member': return l.next ? `Member. Next payment ${longDate(l.next)}, ${money(l.cents[l.every])}.` : `Member until ${fullDate(l.until!)}. It doesn’t renew.`;
    case 'gift': return `Member until ${fullDate(l.until!)}, a gift. Nothing to pay.`;
    case 'problem': return `The last payment didn’t go through. Everything stays on until ${longDate(l.until!)}.`;
    case 'ending': return `Membership ends ${longDate(l.until!)}. No more payments.`;
    case 'left': return 'You use Form free. Everything you logged is here.';
  }
}

const pay = (l: Life, day: string): Life => ({
  ...l, stage: 'member', day, since: l.since ?? day, firstCharge: null, until: null, payments: [...l.payments, { day, cents: l.cents[l.every], ok: true }],
  next: l.every === 'year' ? plusMonths(day, 12) : plusMonths(day, 1),
});

/** The next day on which something about the membership matters, with what the phone says that morning. */
export function later(l: Life): Life {
  const go = (day: string, patch: Partial<Life>): Life => ({ ...l, ...patch, day, away: between(l.day, day), locked: true, said: null, apple: null });
  switch (l.stage) {
    case 'free': return go(plus(l.day, 2), { notice: null });
    case 'trial': {
      const remind = reminderDay(l)!;
      if (l.day < remind) return go(remind, { notice: 'reminder' });
      const day = l.firstCharge!;
      return !l.agreed ? go(day, { stage: 'left', firstCharge: null, next: null, notice: 'ended' }) : go(day, { ...pay(l, day), notice: 'paid' });
    }
    case 'member': {
      if (!l.next) return l.day < plus(l.until!, -30) ? go(plus(l.until!, -30), { notice: 'account' }) : go(l.until!, { stage: 'left', until: null, notice: 'ended' });
      if (!l.hadProblem) return go(l.next, { stage: 'problem', hadProblem: true, until: plus(l.next, GRACE_DAYS), payments: [...l.payments, { day: l.next, cents: l.cents[l.every], ok: false }], notice: 'problem' });
      return go(l.next, { ...pay(l, l.next), notice: null });
    }
    case 'gift': return l.day < plus(l.until!, -REMIND_DAYS) ? go(plus(l.until!, -REMIND_DAYS), { notice: 'gift-ends' }) : go(l.until!, { stage: 'left', until: null, notice: 'ended' });
    case 'problem': case 'ending': return go(l.until!, { stage: 'left', until: null, next: null, firstCharge: null, notice: 'ended' });
    case 'left': return go(plus(l.day, l.notice === 'back' ? 2 : 96), { notice: l.notice === 'back' ? null : 'back' });
  }
}

export type Action =
  | { do: 'ask'; ask: Ask; every?: Every } | { do: 'apple'; yes: boolean } | { do: 'later' } | { do: 'open'; notice: boolean }
  | { do: 'every'; every: Every } | { do: 'cents'; month: number; year?: number } | { do: 'gift'; from: string; months: number } | { do: 'try' } | { do: 'heard' };

/** What Apple's page changed. Saying no there never changes anything. */
function confirmed(l: Life): Life {
  switch (l.apple) {
    case 'start': case 'buy': {
      if (l.once) {
        // The first try to pay for a year fails, so the unhappy path can be seen. The year starts anyway.
        if (!l.hadProblem) return { ...l, stage: 'problem', hadProblem: true, firstCharge: null, until: plus(l.day, TRIAL_DAYS), since: l.since ?? l.day, payments: [...l.payments, { day: l.day, cents: l.cents.year, ok: false }], said: 'The payment didn’t go through.' };
        return { ...l, stage: 'member', firstCharge: null, next: null, until: plusMonths(l.day, 12), since: l.since ?? l.day, payments: [...l.payments, { day: l.day, cents: l.cents.year, ok: true }], said: 'Your year has started.' };
      }
      // Apple gives one trial per person: someone who comes back pays from the first day.
      if (l.apple === 'buy' || l.since) return { ...pay(l, l.day), said: `Membership is on. Next payment ${date(l.every === 'year' ? plusMonths(l.day, 12) : plusMonths(l.day, 1))}.` };
      const firstCharge = plus(l.day, TRIAL_DAYS);
      return { ...l, stage: 'trial', agreed: true, firstCharge, next: firstCharge, said: `Two weeks, free until ${date(firstCharge)}.` };
    }
    case 'stop': return { ...l, stage: 'ending', until: l.stage === 'problem' ? l.until : l.next ?? l.until, next: null, said: 'Stopped. No more payments.' };
    case 'keep': return l.firstCharge && l.day < l.firstCharge
      ? { ...l, stage: 'trial', next: l.firstCharge, until: null, said: 'Your trial goes on.' }
      : l.once ? { ...l, stage: 'member', said: 'Kept as it was.' }
        : { ...l, stage: 'member', next: l.until, until: null, said: 'Membership goes on as before.' };
    case 'card': return l.once
      ? { ...l, stage: 'member', next: null, until: plusMonths(l.since ?? l.day, 12), payments: [...l.payments, { day: l.day, cents: l.cents.year, ok: true }], said: 'Paid. Your year goes on.' }
      : { ...l, stage: 'member', until: null, next: plusMonths(l.payments.at(-1)?.day ?? l.day, l.every === 'year' ? 12 : 1), payments: [...l.payments, { day: l.day, cents: l.cents[l.every], ok: true }], said: 'Paid. Nothing was interrupted.' };
    case 'restore': return { ...l, said: hasMembership(l) ? 'This Apple Account’s membership is already on here.' : 'No membership was found on this Apple Account. Nothing was charged.' };
    case 'agree': return { ...l, agreed: true, said: `Agreed. ${money(l.cents[l.every])} on ${date(l.firstCharge!)}, not before.` };
    case 'refund': return { ...l, said: 'Sent. Apple answers by email.' };
    case 'give': return { ...l, said: 'Paid. The gift is ready to send.' };
    default: return l;
  }
}

export function reduce(l: Life, a: Action): Life {
  switch (a.do) {
    case 'ask': return { ...l, apple: a.ask, every: a.every ?? l.every, said: null };
    case 'apple': return a.yes ? { ...confirmed(l), apple: null } : { ...l, apple: null, said: null };
    case 'later': return later(l);
    case 'open': return { ...l, locked: false };
    // A change of plan counts from the next payment, so nothing is charged now.
    case 'every': return { ...l, every: a.every };
    case 'cents': return { ...l, cents: { month: a.month, year: a.year ?? l.cents.year } };
    case 'gift': return { ...l, stage: 'gift', giftFrom: a.from, since: l.since ?? l.day, until: plusMonths(l.day, a.months), next: null, firstCharge: null, said: null };
    case 'try': return { ...l, stage: 'trial', agreed: false, firstCharge: plus(l.day, TRIAL_DAYS), next: l.once ? null : plus(l.day, TRIAL_DAYS), said: null };
    case 'heard': return { ...l, said: null };
  }
}

/* ---------------- named moments ---------------- */

export const MOMENTS = ['free', 'limit', 'trial', 'reminder', 'membership', 'problem', 'leaving', 'left', 'back', 'gift'] as const;
export type Moment = (typeof MOMENTS)[number];
export const isMoment = (v: string): v is Moment => (MOMENTS as readonly string[]).includes(v);

/** The life of someone who tapped their way to this moment. Built from the same actions a person takes. */
export function lifeAt(moment: Moment, base: Life = newLife()): Life {
  const run = (l: Life, ...actions: Action[]) => actions.reduce(reduce, l), open: Action = { do: 'open', notice: true }, on: Action = { do: 'later' };
  const settled = (l: Life): Life => ({ ...l, said: null });
  if (moment === 'free' || moment === 'limit') return base;
  if (moment === 'gift') return base;
  const trial = base.ownTrial ? run(base, { do: 'try' }) : run(base, { do: 'ask', ask: 'start' }, { do: 'apple', yes: true });
  if (moment === 'trial') return settled(trial);
  const reminder = run(trial, on, open);
  if (moment === 'reminder') return settled(reminder);
  if (base.once) {
    const problem = run(reminder, { do: 'ask', ask: 'buy' }, { do: 'apple', yes: true });
    if (moment === 'problem') return settled(problem);
    const member = run(problem, { do: 'ask', ask: 'card' }, { do: 'apple', yes: true });
    if (moment === 'membership') return settled(member);
    const account = run(member, on, open);
    if (moment === 'leaving') return settled(account);
    const left = run(account, on, open);
    return settled(moment === 'left' ? left : run(left, on, open));
  }
  const member = run(base.ownTrial ? run(reminder, { do: 'ask', ask: 'agree' }, { do: 'apple', yes: true }) : reminder, on, open);
  if (moment === 'membership' || moment === 'leaving') return settled(member);
  const problem = run(member, on, open);
  if (moment === 'problem') return settled(problem);
  const left = run(member, { do: 'ask', ask: 'stop' }, { do: 'apple', yes: true }, on, open);
  return settled(moment === 'left' ? left : run(left, on, open));
}

/* ---------------- the sample person's training ---------------- */

export type MoveId = 'back-squat' | 'romanian-deadlift' | 'bent-over-row' | 'calf-raise' | 'reverse-lunge' | 'push-up';
export type Move = { id: MoveId; name: string; sets: number; reps: number; load: string; lb: number; cue: string };
export const MOVES: Record<MoveId, Move> = {
  'back-squat': { id: 'back-squat', name: 'Back squat', sets: 3, reps: 8, load: '95 lb', lb: 95, cue: 'Sit down between your heels.' },
  'romanian-deadlift': { id: 'romanian-deadlift', name: 'Romanian deadlift', sets: 3, reps: 10, load: '85 lb', lb: 85, cue: 'Push your hips back, keep the bar close.' },
  'bent-over-row': { id: 'bent-over-row', name: 'Bent-over row', sets: 3, reps: 10, load: '55 lb', lb: 55, cue: 'Pull to your belly, pause, lower slowly.' },
  'calf-raise': { id: 'calf-raise', name: 'Calf raise', sets: 3, reps: 12, load: '15 lb each hand', lb: 15, cue: 'Rise slowly, stop at the top.' },
  'reverse-lunge': { id: 'reverse-lunge', name: 'Reverse lunge', sets: 3, reps: 8, load: '10 lb each hand', lb: 10, cue: 'Step back softly, front foot flat.' },
  'push-up': { id: 'push-up', name: 'Push-up', sets: 3, reps: 10, load: 'Bodyweight', lb: 0, cue: 'One straight line from head to heel.' },
};
export const TODAY: readonly MoveId[] = ['back-squat', 'romanian-deadlift', 'bent-over-row', 'calf-raise'];
export const setsOf = (m: Move) => `${m.sets} sets of ${m.reps}, ${m.load.toLowerCase()}`;

/** Words that mean someone may be hurt. The answer to these is the same for everyone and never waits. */
export const soundsHurt = (text: string) => /\b(pain|hurt|hurts|hurting|dizzy|chest|faint|numb|tingl\w*|swollen|sharp|injur\w*)\b/i.test(text);
export const SEE_SOMEONE = 'Stop that movement for today. If it is sharp, new, or still there tomorrow, see a doctor or physical therapist before you train it again. For chest pain, trouble breathing or fainting, call emergency services now.';
