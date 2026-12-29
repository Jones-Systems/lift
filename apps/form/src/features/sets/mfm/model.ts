// One shared story and one set of rules for all ten versions: who has a place, what an invitation does, what ends when, and
// what can be undone. Every name, date and price is invented; prices are examples and nothing here buys or sends anything.
import { createContext, useContext, useMemo, useReducer } from 'react';

/* ---------- what is still open, in one place ---------- */
/** Provisional: the buyer and up to four others. */
export const PLACES = 5;
export const PRICE = { single: 79.99, family: 149.99 } as const;
/** An unanswered invitation closes by itself after this many days, and nobody is chased. */
export const INVITE_DAYS = 14;
/** Someone who is taken off the plan keeps their place this much longer. */
export const NOTICE_DAYS = 30;

/* ---------- dates ---------- */
export const TODAY = new Date(2027, 0, 12);
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const daysBetween = (a: Date, b: Date) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86_400_000);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "January 26", with the year once it isn't this year. The spaces don't break, so a date stays on one line. */
export const day = (d: Date) => `${MONTHS[d.getMonth()]}\u00a0${d.getDate()}${d.getFullYear() === TODAY.getFullYear() ? '' : `,\u00a0${d.getFullYear()}`}`;
export const shortDay = (d: Date) => `${MONTHS[d.getMonth()].slice(0, 3)}\u00a0${d.getDate()}`;
export const monthLetter = (month: number) => MONTHS[month % 12].slice(0, 1);
/** The single membership Alex has now, and the day the one someone else pays for runs out. */
export const SINGLE_PAID = new Date(2026, 9, 3), SINGLE_ENDS = new Date(2027, 9, 3), THEIR_OWN_ENDS = new Date(2027, 2, 3);
export const RENEWS = new Date(2028, 0, 12);
/** When everyone hears again that the plan is ending: a month and a week before. */
export const REMINDERS = [addDays(RENEWS, -30), addDays(RENEWS, -7)] as const;

/* ---------- money: worked out, never typed ---------- */
export const money = (n: number) => `$${n.toFixed(2)}`;
/** What Apple gives back for the unused days of the single membership. */
export const CREDIT = Math.round(PRICE.single * 100 * daysBetween(TODAY, SINGLE_ENDS) / daysBetween(SINGLE_PAID, SINGLE_ENDS)) / 100;
/** The two ways of paying for this many people for a year. */
export const compare = (people: number) => {
  const apart = Math.round(PRICE.single * 100 * people) / 100, less = Math.round((apart - PRICE.family) * 100) / 100;
  return { apart, together: PRICE.family, less, each: Math.round(PRICE.family * 100 / Math.max(1, people)) / 100 };
};

/* ---------- people ---------- */
export type Before = 'new' | 'free' | 'pays';
export type How = 'text' | 'email' | 'code' | 'app' | 'link';
export type Status = 'waiting' | 'joined' | 'held' | 'ending' | 'expired' | 'declined' | 'gone';
export type Person = { id: string; name: string; before: Before; how: How; status: Status; sent: Date; from?: Date; until?: Date; note?: string };
export type Plan = 'single' | 'family' | 'stopping';
export type Entry = { on: Date; who: string; text: string };
type Core = { plan: Plan; people: readonly Person[]; log: readonly Entry[]; now: Date; payer: string };
export type Store = Core & { undo: { at: string; text: string; back: Core } | null };
export const YOU = 'Alex';

export const idOf = (name: string) => name.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-');
/** What the sample people had before. Form learns this only when they open the invitation, never in advance. */
const BEFORE: Record<string, Before> = { ruth: 'new', sam: 'pays', theo: 'free', nina: 'free' };
export const closes = (p: Person) => addDays(p.sent, INVITE_DAYS);
/** An open invitation keeps its place free for that person; an ignored, declined or left one gives it back. */
export const holdsPlace = (p: Person) => p.status === 'waiting' || p.status === 'joined' || p.status === 'held' || p.status === 'ending';
export const counts = (s: Core) => {
  const taken = s.people.filter((p) => p.status === 'joined' || p.status === 'held' || p.status === 'ending').length + 1, waiting = s.people.filter((p) => p.status === 'waiting').length;
  return { taken, waiting, free: Math.max(0, PLACES - taken - waiting) };
};
const NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
export const word = (n: number) => NUMBER[n] ?? String(n);
export const placesLine = (s: Core) => { const c = counts(s); return `${c.taken} of ${PLACES} places taken${c.waiting ? `, ${c.waiting} waiting for an answer` : ''}`; };
export const freeLine = (s: Core) => { const { free } = counts(s); return free === 0 ? 'No free places' : `${word(free)} free ${free === 1 ? 'place' : 'places'}`; };
/** One plain sentence on where someone stands. */
export const standing = (p: Person): string => ({
  waiting: `Asked ${day(p.sent)}. Open until ${day(closes(p))}.`, joined: p.until ? `Has a place until ${day(p.until)}.` : `Has a place since ${day(p.from ?? p.sent)}.`,
  held: `Said yes. Starts ${day(p.from ?? THEIR_OWN_ENDS)}, when their own membership ends.`, ending: `Has the place until ${day(p.until ?? p.sent)}.`,
  expired: 'No answer. The invitation closed by itself.', declined: 'Said no, thank you.', gone: 'Gave their place back.',
}[p.status]);
export const HOW: Record<How, string> = { text: 'Text message', email: 'Email', code: 'Code, in person', app: 'In Form', link: 'Link' };

/* ---------- words every version must get right ---------- */
export const PRIVATE_BUYER = 'You see names and which places are taken. You never see anyone’s training, body, pain or food notes, or whether they use Form.';
export const PRIVATE_GUEST = `${YOU} sees your name and that you have the place. Never your training, body, pain or food notes, or whether you use Form.`;
export const EACH_GETS = ['A plan that changes after each workout', 'Coach, whenever they ask', 'Every movement in 3D, with cues', 'Their own private account'] as const;
export const YOU_GET = ['A plan that changes after each workout', 'Coach, whenever you ask', 'Every movement in 3D, with cues', 'Your own private account'] as const;
export const WHO_FOR = 'For adults you choose. They don’t have to live with you.';
export const THEY_KEEP = 'Their account, plan and whole history stay theirs, and Form’s free version keeps working.';
export const YOU_KEEP = 'Your account, plan and whole history stay yours, and Form’s free version keeps working.';

/* ---------- what can happen ---------- */
export type Action =
  | { type: 'family' } | { type: 'invite'; name: string; how: How; note?: string; until?: Date; silent?: boolean } | { type: 'again'; id: string } | { type: 'withdraw'; id: string }
  | { type: 'join'; id: string; later?: boolean } | { type: 'decline'; id: string } | { type: 'weeks' } | { type: 'remove'; id: string } | { type: 'until'; id: string; until?: Date }
  | { type: 'restore'; id: string } | { type: 'leave'; id: string } | { type: 'clear'; id: string } | { type: 'stop' } | { type: 'keep' } | { type: 'handover'; id: string } | { type: 'undo' } | { type: 'settled' };

const patch = (s: Core, id: string, change: Partial<Person>) => s.people.map((p) => (p.id === id ? { ...p, ...change } : p));
export function reducer(s: Store, a: Action): Store {
  const core: Core = { plan: s.plan, people: s.people, log: s.log, now: s.now, payer: s.payer };
  const person = 'id' in a ? s.people.find((p) => p.id === a.id) : undefined, name = person?.name ?? '';
  const next = (change: Partial<Core>, log?: [string, string], undo?: [string, string]): Store => ({
    ...core, ...change, log: log ? [{ on: s.now, who: log[0], text: log[1] }, ...s.log] : s.log, undo: undo ? { at: undo[0], text: undo[1], back: core } : null,
  });
  switch (a.type) {
    case 'family': return s.plan === 'family' ? s : next({ plan: 'family' }, [YOU, 'started the family plan.']);
    case 'invite': {
      const clean = a.name.trim(), id = idOf(clean), known = s.people.find((p) => p.id === id);
      if (!clean || id === idOf(YOU) || (known && holdsPlace(known)) || counts(s).free === 0) return s;
      const made: Person = { id, name: clean, before: BEFORE[id] ?? 'new', how: a.how, status: 'waiting', sent: s.now, note: a.note, until: a.until };
      return next({ people: [...s.people.filter((p) => p.id !== id), made] }, [YOU, `invited ${clean}.`], a.silent ? undefined : [id, `${clean} is invited.`]);
    }
    case 'again': return person && !holdsPlace(person) && counts(s).free > 0 ? next({ people: patch(s, a.id, { status: 'waiting', sent: s.now }) }, [YOU, `invited ${name} again.`], [a.id, `${name} is invited again.`]) : s;
    case 'withdraw': return person ? next({ people: s.people.filter((p) => p.id !== a.id) }, [YOU, `took back the invitation to ${name}.`], [a.id, `Invitation to ${name} taken back.`]) : s;
    case 'join': return person && person.status === 'waiting' ? next({ people: patch(s, a.id, a.later ? { status: 'held', from: THEIR_OWN_ENDS } : { status: 'joined', from: s.now }) }, [name, a.later ? `said yes, from ${day(THEIR_OWN_ENDS)}.` : 'took a place.']) : s;
    case 'decline': return person ? next({ people: patch(s, a.id, { status: 'declined' }) }, [name, 'said no, thank you.']) : s;
    case 'weeks': return next({ now: addDays(s.now, INVITE_DAYS), people: s.people.map((p) => (p.status === 'waiting' ? { ...p, status: 'expired' as const } : p)) });
    case 'remove': return person ? next({ people: patch(s, a.id, { status: 'ending', until: addDays(s.now, NOTICE_DAYS) }) }, [YOU, `ended ${name}’s place from ${day(addDays(s.now, NOTICE_DAYS))}.`], [a.id, `${name} has been told. If you undo, we tell them that too.`]) : s;
    case 'until': return person ? next({ people: patch(s, a.id, { until: a.until }) }, undefined, [a.id, a.until ? `${name}’s place now ends ${day(a.until)}.` : `${name}’s place now runs with the plan.`]) : s;
    case 'restore': return person ? next({ people: patch(s, a.id, { status: 'joined', until: undefined }) }, [YOU, `kept ${name}’s place.`]) : s;
    case 'leave': return person ? next({ people: patch(s, a.id, { status: 'gone', until: undefined }) }, [name, 'gave their place back.']) : s;
    case 'clear': return next({ people: s.people.filter((p) => p.id !== a.id) });
    case 'stop': return next({ plan: 'stopping' }, [YOU, `stopped the plan. It runs until ${day(RENEWS)}.`], ['plan', 'If you undo, we tell everyone it goes on.']);
    case 'keep': return next({ plan: 'family' }, [YOU, 'kept the plan going.']);
    case 'handover': return person ? next({ plan: 'family', payer: name }, [name, `pays for the plan from ${day(RENEWS)}.`]) : s;
    case 'undo': return s.undo ? { ...s.undo.back, undo: null } : s;
    case 'settled': return s.undo ? { ...s, undo: null } : s;
  }
}

/* ---------- where a preview opens ---------- */
export const STATES = ['start', 'move', 'invite', 'home', 'full', 'expired', 'invited', 'paying', 'member', 'remove', 'stop', 'told'] as const;
export type StateName = (typeof STATES)[number];
export const isState = (v: unknown): v is StateName => typeof v === 'string' && (STATES as readonly string[]).includes(v);

const LATER = new Date(2027, 1, 8);
const sample = (name: string, status: Status, sent: Date, more: Partial<Person> = {}): Person => ({ id: idOf(name), name, before: BEFORE[idOf(name)] ?? 'new', how: 'text', status, sent, from: status === 'joined' ? addDays(sent, 1) : undefined, ...more });
const base: Core = { plan: 'single', people: [], log: [], now: TODAY, payer: YOU };
const JAN = (d: number) => new Date(2027, 0, d);
const story: readonly Entry[] = [{ on: new Date(2027, 1, 2), who: YOU, text: 'invited Ruth.' }, { on: JAN(14), who: 'Sam', text: 'took a place.' }, { on: JAN(13), who: YOU, text: 'invited Sam.' }, { on: JAN(12), who: YOU, text: 'started the family plan.' }];
const running: Core = { plan: 'family', now: LATER, log: story, payer: YOU, people: [sample('Sam', 'joined', JAN(13)), sample('Ruth', 'waiting', new Date(2027, 1, 2))] };
const fresh: Core = { ...base, plan: 'family', log: [{ on: TODAY, who: YOU, text: 'started the family plan.' }] };

export function preset(state: StateName): Store {
  const core: Core = ({
    start: base, move: base, invite: fresh, home: running,
    full: { ...running, people: [sample('Sam', 'joined', JAN(13)), sample('Ruth', 'joined', JAN(20)), sample('Theo', 'joined', JAN(21)), sample('Nina', 'joined', JAN(25))] },
    expired: { ...running, now: addDays(LATER, 12), people: [sample('Sam', 'joined', JAN(13)), sample('Ruth', 'expired', new Date(2027, 1, 2)), sample('Nina', 'declined', new Date(2027, 1, 10))] },
    invited: { ...fresh, people: [sample('Ruth', 'waiting', TODAY)] }, paying: { ...fresh, people: [sample('Sam', 'waiting', TODAY)] },
    member: running, remove: running, stop: running,
    told: { ...running, plan: 'stopping' as const, log: [{ on: LATER, who: YOU, text: `stopped the plan. It runs until ${day(RENEWS)}.` }, ...story] },
  } satisfies Record<StateName, Core>)[state];
  return { ...core, undo: null };
}

/* ---------- sharing it ---------- */
export type Family = { s: Store; act: (a: Action) => void };
export const FamilyContext = createContext<Family | null>(null);
export function useFamilyStore(state: StateName): Family { const [s, act] = useReducer(reducer, state, preset); return useMemo(() => ({ s, act }), [s]); }
export function useFamily(): Family { const f = useContext(FamilyContext); if (!f) throw new Error('Family store is missing'); return f; }
export const find = (s: Core, id: string) => s.people.find((p) => p.id === id);
