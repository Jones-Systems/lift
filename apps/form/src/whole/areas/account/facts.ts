// What this area knows about someone: how they sign in, what they pay, what the phone lets Form use, and what has been sent.
// Everything is made up. Prices, the free week and what Plus adds are samples until they are decided.
import { movementById } from '../../../movements/data/movements';
import { fits, limitIds, limits, limitWord, soreSpots, titlePlace, type LimitWord, type Spot } from '../../core/care';
import { addDays, shortDate, TODAY } from '../../core/dates';
import { countSets, doneMoves } from '../../core/facts';
import { useForm } from '../../core/store';
import type { DoneMove, Facts, Session, SetGoal } from '../../core/types';

/* ---------------- kept by this area ---------------- */

export type Way = 'apple' | 'google' | 'facebook' | 'email';
export type Pay = 'year' | 'month';
export type Plus = { kind: 'free' | 'trial' | 'on' | 'ending' | 'unpaid' | 'ended'; pay: Pay; /** The day something happens: a payment, or the end. */ date: string };
export type Ask = 'camera' | 'mic' | 'health' | 'alerts';
export type Answer = 'unasked' | 'on' | 'off';
export type Account = {
  way: Way | null; email: string; /** Another tablet is signed in too. */ tablet: boolean; plus: Plus; asks: Record<Ask, Answer>;
  offline: boolean; /** Sending was tried and did not work. */ failed: boolean;
  /** What had been sent when the connection was lost. Nothing waits while this is null. */ sent: { live: number; sessions: number } | null;
  /** A newer Form is out. `now`: this one can't send any more. */ old: 'no' | 'soon' | 'now'; /** A note to us that waits for a connection. */ note: string | null;
};
export const START: Account = {
  way: 'apple', email: 'alex@example.com', tablet: true, plus: { kind: 'free', pay: 'year', date: TODAY },
  asks: { camera: 'unasked', mic: 'unasked', health: 'unasked', alerts: 'unasked' }, offline: false, failed: false, sent: null, old: 'no', note: null,
};
export const accountOf = (f: Pick<Facts, 'areas'>): Account => ({ ...START, ...(f.areas.account as Partial<Account> | undefined) });
export const withAccount = (f: Facts, patch: Partial<Account>): Facts => ({ ...f, areas: { ...f.areas, account: { ...f.areas.account, ...patch } } });
export const useAccount = () => useForm().mine('account', START);
export const wayName: Record<Way, string> = { apple: 'Apple', google: 'Google', facebook: 'Facebook', email: 'email' };

/* ---------------- money ---------------- */

export const PRICE: Record<Pay, number> = { year: 79.99, month: 9.99 };
export const FREE_DAYS = 7;
export const FREE_QUESTIONS = 5;
export const money = (n: number) => `$${n.toFixed(2)}`;
export const priceOf = (pay: Pay) => `${money(PRICE[pay])} a ${pay}`;
export const fullDate = (iso: string) => `${shortDate(iso)}, ${iso.slice(0, 4)}`;
export const firstCharge = addDays(TODAY, FREE_DAYS);
export const remindOn = addDays(TODAY, FREE_DAYS - 2);
export const hasPlus = ({ plus }: Pick<Account, 'plus'>) => plus.kind !== 'free' && plus.kind !== 'ended';
/** One or two words for a row. */
export const sayPlus = ({ kind, date }: Plus) => ({ free: 'Free', trial: `Free week until ${shortDate(date)}`, on: 'Form Plus', ending: `Plus until ${shortDate(date)}`, unpaid: 'Payment didn’t go through', ended: 'Free. Plus has ended' })[kind];

/** The newest movement with a weight that is fine to show this person, as it was logged and as Plus would set it next. */
export function nextUp(f: Facts): { id: string; date: string; last: SetGoal[]; next: SetGoal[]; why: string; /** Sets that change. */ up: number[] } | null {
  for (const s of f.sessions) {
    const m = s.moves.find((x) => x.sets.every((y) => y.load && y.reps) && fits({ ...f, profile: { ...f.profile, onHold: false } }, x.id)); if (!m) continue;
    const goal = f.workouts.flatMap((w) => w.moves).find((x) => x.id === m.id)?.sets, want = (i: number) => goal?.[i]?.reps ?? m.sets[i].reps!, short = m.sets.findIndex((x, i) => x.reps! < want(i));
    if (short >= 0) return { id: m.id, date: s.date, last: m.sets, next: m.sets.map((x, i) => ({ ...x, reps: Math.max(want(i), x.reps!) })), up: m.sets.flatMap((x, i) => (x.reps! < want(i) ? [i] : [])), why: `Set ${short + 1} came up a little short, so the weight stays put and you aim for ${want(short)}.` };
    const low = Math.min(...m.sets.map((x) => x.load!)), at = m.sets.findIndex((x) => x.load === low);
    return { id: m.id, date: s.date, last: m.sets, next: m.sets.map((x, i) => (i === at ? { ...x, load: x.load! + 5 } : x)), up: [at], why: `You did every rep, so set ${at + 1} goes up a step.` };
  }
  return null;
}
/** The first of these that suits this person. Looking is fine while workouts are on hold. */
export const picks = (f: Pick<Facts, 'areas' | 'profile'>, ids: readonly string[], n: number) => ids.filter((id) => movementById[id] && fits({ ...f, profile: { ...f.profile, onHold: false } }, id)).slice(0, n);

/* ---------------- what has been sent ---------------- */

const liveSets = (f: Pick<Facts, 'live'>) => (f.live ? countSets(doneMoves(f.live)) : 0);
/** From here on, what is logged waits on the phone. */
export const loseNet = (f: Facts): Facts => { const a = accountOf(f); return withAccount(f, { offline: true, failed: false, sent: a.sent ?? { live: liveSets(f), sessions: f.sessions.length } }); };
/** Everything waiting has arrived. */
export const sendAll = (f: Facts): Facts => withAccount(f, { offline: false, failed: false, sent: null, note: null });
/** What is on this phone and nowhere else yet, newest first, every set as it was logged. */
export function waiting(f: Pick<Facts, 'areas' | 'sessions' | 'live'>): { sessions: Session[]; live: DoneMove[]; sets: number } {
  const { sent } = accountOf(f); if (!sent) return { sessions: [], live: [], sets: 0 };
  const sessions = f.sessions.slice(0, Math.max(0, f.sessions.length - sent.sessions)); let skip = sent.live;
  const live = f.live ? doneMoves(f.live).flatMap((m) => { const sets = m.sets.slice(skip); skip = Math.max(0, skip - m.sets.length); return sets.length ? [{ ...m, sets }] : []; }) : [];
  return { sessions, live, sets: countSets(sessions.flatMap((s) => s.moves)) + countSets(live) };
}

/* ---------------- a copy, and deleting ---------------- */

/** Every logged set as a line of a spreadsheet, newest first. */
export const copyLines = (f: Pick<Facts, 'sessions' | 'profile'>, name: (id: string) => string) => f.sessions.flatMap((s) => s.moves.flatMap((m) => m.sets.map((x, i) => [s.date, name(m.id), `${i + 1}`, x.secs !== undefined ? `${x.secs} sec` : `${x.reps ?? 0}`, x.load ? `${f.profile.units === 'kg' ? Math.round(x.load / 2.205) : x.load} ${f.profile.units}` : ''])));
const words: Record<LimitWord, string> = { cant: 'Can’t do it', help: 'Fine with help', rather: 'Would rather not' };
const feels: Record<Spot['feel'], string> = { sore: 'Sore', hurts: 'Hurts when used', wait: 'Waiting to be looked at', careful: 'Be careful with it' };
/** What someone said is hard or sore. These are health answers, so they are shown, copied and deleted as such. */
export function healthLines(f: Pick<Facts, 'areas' | 'profile'>): string[][] {
  const { other, avoid } = (f.areas.body ?? {}) as { other?: boolean; avoid?: string };
  return [
    ...limitIds.flatMap((id) => { const word = limitWord(f, id); return word ? [[limits[id].name, words[word]]] : []; }), ...soreSpots(f).map((x) => [titlePlace(x), feels[x.feel]]),
    ...(other ? [['Another sore spot', 'Be careful with it']] : []), ...(avoid?.trim() ? [['Told to avoid', avoid.trim()]] : []), ...(f.profile.onHold ? [['Workouts', 'On hold until you check with someone']] : []),
  ];
}
/** Nothing of someone's stays. How the screen looks is kept, so the last page can still be read. */
export const erase = (f: Facts): Facts => ({ ...f, profile: { name: '', units: f.profile.units, limits: [], helped: [], rather: [], onHold: false }, workouts: [], sessions: [], live: null, favorites: [], cues: {}, areas: { account: { way: null, email: '', tablet: false } } });
