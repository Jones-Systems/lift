// What form review keeps: films, whether someone agreed to be filmed, the one thing they are working on, and their credits.
// Plain data with no screens, so any area can read it. All amounts are samples.
import { useEffect } from 'react';
import { addDays, TODAY } from '../../core/dates';
import { nameOf } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Facts, Live } from '../../core/types';
import { REPS, type Part, type Sees, type Thing } from './judge';
import { times } from './tokens';

/** `new`: kept, not looked at. `looking`: being reviewed. `ready`: reviewed. `no`: could not be used. */
export type Film = { id: string; move: string; /** From 1. */ set: number; /** Sets planned. 0 when filmed outside a workout. */ of: number; reps: number; date: string; part: Part; sees: Sees; is: 'new' | 'looking' | 'ready' | 'no'; /** When the review was asked for. */ at?: number; /** The review was opened. */ seen?: boolean };
export type Trying = { move: string; what: Thing; /** The film it came from. */ from: string };
export type Use = { id: string; n: number; what: string; date: string };
export type Kept = {
  films: Film[]; agreed: boolean; trying: Trying | null; /** The camera was just allowed from a workout, so filming begins. */ begin?: boolean; /** The next film is this good. For links only. */ next?: Sees;
  /** Left from this month, and added ones. */ month: number; extra: number; uses: Use[]; /** Says what talking costs before it starts. */ tell: boolean; talk?: { used: number; blocks: number };
};
export const MONTHLY = 30, TALK_MINUTES = 5, RENEWS = addDays(TODAY, 14);
export const SAMPLE_MOVE = 'bodyweight-squat';
const film = (id: string, set: number, part: Part, is: Film['is'], days: number, more: Partial<Film> = {}): Film => ({ id, move: SAMPLE_MOVE, set, of: 0, reps: REPS, date: addDays(TODAY, days), part, sees: 'all', is, ...more });
export const START: Kept = {
  films: [film('f-2', 2, 2, 'new', -5), film('f-1', 1, 1, 'ready', -5, { seen: true }), film('f-3', 1, 3, 'ready', -12, { seen: true, reps: 1 })], agreed: false, trying: null, month: 12, extra: 0, tell: true,
  uses: [{ id: 'u3', n: 1, what: 'Form review, bodyweight squat', date: addDays(TODAY, -5) }, { id: 'u2', n: 3, what: '15 minutes talking with your coach', date: addDays(TODAY, -6) }, { id: 'u1', n: 14, what: 'Earlier this month', date: addDays(TODAY, -8) }],
};
export const keptOf = (f: Pick<Facts, 'areas'>): Kept => ({ ...START, ...(f.areas.form as Partial<Kept> | undefined) });
export const withKept = (f: Facts, patch: Partial<Kept>): Facts => ({ ...f, areas: { ...f.areas, form: { ...f.areas.form, ...patch } } });
export const useKept = () => useForm().mine<Kept>('form', START);
export { film as sampleFilm };

/* ---------------- credits ---------------- */

export const leftOf = (k: Pick<Kept, 'month' | 'extra'>) => k.month + k.extra;
export const credits = (n: number) => `${n} ${n === 1 ? 'credit' : 'credits'}`;
/** "about 1 hour", "40 minutes" */
export function sayTalk(n: number): string { const m = n * TALK_MINUTES, h = Math.floor(m / 60), rest = m % 60; return !h ? `${m} minutes` : `${h} ${h === 1 ? 'hour' : 'hours'}${rest ? ` ${rest} minutes` : ''}`; }
let made = 0;
/** This month's go first, then added ones. */
export function spend(k: Kept, n: number, what: string): Partial<Kept> {
  const month = Math.max(0, k.month - n), extra = Math.max(0, k.extra - (n - (k.month - month))), last = k.uses[0], same = last && last.what.startsWith('Talking') && what.startsWith('Talking') && last.date === TODAY;
  return { month, extra, uses: same ? [{ ...last, n: last.n + n }, ...k.uses.slice(1)] : [{ id: `u-${(made += 1)}`, n, what, date: TODAY }, ...k.uses] };
}
/** Sample packs. `best`: the one chosen to begin with. */
export const PACKS = [{ n: 10, price: 2.99 }, { n: 25, price: 5.99, best: true }, { n: 60, price: 11.99 }] as const;

/** Charges for live coaching as it goes: one credit at the start of every five minutes. */
export function chargeTalk(f: Facts, used: number): Facts {
  const k = keptOf(f), was = k.talk && k.talk.used <= used ? k.talk.blocks : 0, blocks = Math.floor(used / (TALK_MINUTES * 60)) + 1; if (blocks <= was) return f;
  return withKept(f, { ...spend(k, blocks - was, 'Talking with your coach'), talk: { used, blocks } });
}

/* ---------------- films ---------------- */

export const sayFilm = (x: Film) => `${nameOf(x.move)}, set ${x.set}`;
/** The film of a set done today in the workout that is open or just finished. */
export const filmOf = (k: Kept, move: string, set: number, date = TODAY) => k.films.find((x) => x.move === move && x.set === set && x.date === date && x.of > 0);
export const filmsOn = (k: Kept, date: string, moves: readonly string[]) => k.films.filter((x) => x.date === date && x.of > 0 && moves.includes(x.move)).sort((a, b) => a.set - b.set);
/** The set before this one, when it was reviewed too. */
export const before = (k: Kept, x: Film) => k.films.filter((y) => y.move === x.move && y.is === 'ready' && y.sees !== 'none' && y.id !== x.id && (y.date < x.date || (y.date === x.date && y.set < x.set))).sort((a, b) => b.date.localeCompare(a.date) || b.set - a.set)[0];
/** Keeps what was just filmed. Nothing is looked at, and no credit is used, until someone asks. */
export function addFilm(k: Kept, move: string, set: number, of: number): { film: Film; patch: Partial<Kept> } {
  const sees = k.next ?? 'all', x: Film = { id: `f-new-${Date.now()}-${(made += 1)}`, move, set, of, reps: REPS, date: TODAY, part: set % 2 ? 1 : 2, sees, is: 'new' };
  return { film: x, patch: { films: [x, ...k.films.filter((y) => !(y.move === move && y.set === set && y.date === TODAY && y.of === of && of > 0))], next: undefined } };
}
/** The set just logged, as the workout names it. */
export const justDone = (live: Live): { move: string; set: number; of: number } | null => {
  const at = live.set ? live.at : live.at - 1, m = live.moves[at], n = m ? live.done[m.key]?.length ?? 0 : 0; return m && n ? { move: m.id, set: n, of: m.sets.length } : null;
};
export const change = (k: Kept, id: string, patch: Partial<Film>): Partial<Kept> => ({ films: k.films.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
/** Finishes every review whose time has come. A film that could not be judged in full costs nothing. */
export function settle(f: Facts, now: number): Facts {
  const k = keptOf(f), due = k.films.filter((x) => x.is === 'looking' && now - (x.at ?? 0) >= times.look); if (!due.length) return f;
  let next = k; for (const x of due) { next = { ...next, ...change(next, x.id, { is: x.sees === 'none' ? 'no' : 'ready' }) }; if (x.sees === 'all') next = { ...next, ...spend(next, 1, `Form review, ${nameOf(x.move).toLowerCase()}`) }; }
  return withKept(f, next);
}
/** Anywhere a film shows, its review finishes by itself. */
export function useLooking() {
  const { s, set } = useForm(), due = Math.min(...keptOf(s).films.filter((x) => x.is === 'looking').map((x) => (x.at ?? 0) + times.look));
  useEffect(() => { if (!Number.isFinite(due)) return undefined; const timer = setTimeout(() => set((f) => settle(f, Date.now())), Math.max(0, due - Date.now()) + 20); return () => clearTimeout(timer); }, [due, set]);
}
/** Asks for a review, or opens the way to add credits when there are none. */
export function useAsk() {
  const { s, set, go } = useForm();
  return (id: string): boolean => { if (!leftOf(keptOf(s))) { go('add-credits', { why: 'review' }); return false; } set((f) => withKept(f, change(keptOf(f), id, { is: 'looking', at: Date.now() }))); return true; };
}
