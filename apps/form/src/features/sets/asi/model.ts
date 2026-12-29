// The shared state and data behind all ten takes: sample training, the rules for codes, addresses, tickets, joining and
// getting back in. Plain functions over plain values. Nothing here is sent, stored or timed, and every value is invented.
import { displayNumber, PASSWORD_MIN, toE164 } from '../../auth/authForm';

export { PASSWORD_MIN };
export type Way = 'apple' | 'google' | 'email' | 'text';
export const WAY_NAME: Record<Way, string> = { apple: 'Apple', google: 'Google', email: 'Email', text: 'Text message' };

/* ---------------- the ten ---------------- */

export type Version = { title: string; states: readonly string[] };
/** In order. The first state is where the version opens. */
export const VERSIONS: readonly Version[] = [
  { title: '1. Standard: do one set, then keep it', states: ['open', 'keep', 'today', 'later', 'cancelled', 'moved', 'return'] },
  { title: '2. Standard: one line in Settings', states: ['you', 'place', 'choose', 'on', 'stuck', 'off', 'newphone'] },
  { title: '3. Standard: one box works it out', states: ['open', 'typed', 'typo', 'code', 'wrong', 'expired', 'nocode', 'in', 'guest', 'back'] },
  { title: '4. Standard: your workout by email', states: ['done', 'sent', 'mail', 'newphone', 'old', 'in', 'lost', 'today'] },
  { title: '5. Refined: what do you still have?', states: ['open', 'have', 'route', 'try', 'found', 'empty', 'none', 'next'] },
  { title: '6. Refined: phone to phone', states: ['today', 'words', 'match', 'moving', 'done', 'late', 'noold', 'after'] },
  { title: '7. Refined: a ticket, no account', states: ['today', 'ticket', 'check', 'kept', 'return', 'wrong', 'found', 'lost'] },
  { title: '8. Clinical: practise losing your phone', states: ['ways', 'phone', 'locked', 'add', 'wrong', 'number', 'guest'] },
  { title: '9. Clinical: two sets of training meet', states: ['today', 'signin', 'compare', 'join', 'joined', 'empty', 'stopped', 'history'] },
  { title: '10. Clinical: who’s training?', states: ['door', 'warn', 'in', 'signout', 'waiting', 'guest', 'forgot', 'forget'] },
];
export const clampVersion = (raw: string | null | undefined): number => { const n = Number(raw); return Number.isInteger(n) && n >= 1 && n <= VERSIONS.length ? n : 1; };
export const openAt = (version: number, state: string | null | undefined): string => { const { states } = VERSIONS[version - 1]; return state && states.includes(state) ? state : states[0]; };

/* ---------------- sample training ---------------- */

export type Workout = { id: string; day: string; name: string; minutes: number; moves: readonly { name: string; sets: number; reps: number; weight?: string }[] };
export const PHONE_WORKOUTS: readonly Workout[] = [
  { id: 'w6', day: 'Today', name: 'Legs and back', minutes: 24, moves: [{ name: 'Squat', sets: 3, reps: 8, weight: '20 lb' }, { name: 'Bent-over row', sets: 3, reps: 10, weight: '25 lb' }, { name: 'Calf raise', sets: 2, reps: 12 }] },
  { id: 'w5', day: 'Sunday', name: 'Shoulders and arms', minutes: 21, moves: [{ name: 'Overhead press', sets: 3, reps: 8, weight: '15 lb' }, { name: 'Biceps curl', sets: 3, reps: 10, weight: '15 lb' }] },
  { id: 'w4', day: 'Friday', name: 'Legs and back', minutes: 23, moves: [{ name: 'Squat', sets: 3, reps: 8, weight: '15 lb' }, { name: 'Bent-over row', sets: 3, reps: 10, weight: '20 lb' }] },
  { id: 'w3', day: 'Wednesday', name: 'Whole body', minutes: 26, moves: [{ name: 'Reverse lunge', sets: 3, reps: 8 }, { name: 'Push-up', sets: 3, reps: 6 }] },
  { id: 'w2', day: 'Monday', name: 'Shoulders and arms', minutes: 19, moves: [{ name: 'Overhead press', sets: 2, reps: 8, weight: '10 lb' }, { name: 'Biceps curl', sets: 3, reps: 10, weight: '15 lb' }] },
  { id: 'w1', day: 'Last Saturday', name: 'First try', minutes: 12, moves: [{ name: 'Squat', sets: 2, reps: 8 }, { name: 'Calf raise', sets: 2, reps: 12 }] },
];
export const setsIn = (workouts: readonly Workout[]) => workouts.reduce((n, w) => n + w.moves.reduce((m, move) => m + move.sets, 0), 0);
export const weightsIn = (workouts: readonly Workout[]) => new Set(workouts.flatMap((w) => w.moves.filter((m) => m.weight).map((m) => m.name))).size;
export const PHONE = { workouts: PHONE_WORKOUTS.length, sets: setsIn(PHONE_WORKOUTS), weights: weightsIn(PHONE_WORKOUTS) } as const;
export const ACCOUNT = { workouts: 48, since: 'March', last: '3 December', plan: 'Three days a week' } as const;
export const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

export const EMAIL = 'rowan@example.com', NUMBER = '(415) 555-0142', NEW_NUMBER = '(415) 555-0188';

/* ---------------- what someone typed ---------------- */

const SLIPS: Record<string, string> = { 'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gnail.com': 'gmail.com', 'hotnail.com': 'hotmail.com', 'yaho.com': 'yahoo.com', 'iclod.com': 'icloud.com', 'outlok.com': 'outlook.com', 'exmaple.com': 'example.com' };
export type Contact = { kind: 'empty' | 'unsure' | 'email' | 'number'; /** How Form says it back. */ shown: string; /** A likely slip, put right. */ fix?: string };
export function readContact(raw: string): Contact {
  const text = raw.trim();
  if (!text) return { kind: 'empty', shown: '' };
  if (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(text)) {
    const [name, domain] = text.split('@'), fixed = SLIPS[domain.toLowerCase()];
    return { kind: 'email', shown: text, ...(fixed ? { fix: `${name}@${fixed}` } : {}) };
  }
  const number = toE164(text);
  return number ? { kind: 'number', shown: displayNumber(number) } : { kind: 'unsure', shown: text };
}
/** Enough to recognise an address by, and no more. */
export function mask(contact: string): string {
  if (contact.includes('@')) { const [name, domain] = contact.split('@'); return `${name.slice(0, 1)}•••@${domain}`; }
  return `the number ending ${contact.replace(/\D/g, '').slice(-2)}`;
}

/* ---------------- codes ---------------- */

const CODES = ['482913', '730264', '195587', '604128'] as const, MOST_TRIES = 5;
export type Sent = { to: string; round: number; /** Older than ten minutes. */ stale: boolean; tries: number };
export type Checked = 'ok' | 'wrong' | 'old' | 'stop';
export const send = (to: string, before?: Sent | null): Sent => ({ to, round: before ? before.round + 1 : 0, stale: false, tries: 0 });
export const codeOf = (sent: Sent, back = 0): string => CODES[(sent.round - back + CODES.length) % CODES.length];
export const grouped = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`;
export function check(sent: Sent, typed: string): Checked {
  const code = typed.replace(/\D/g, '');
  if (sent.tries + 1 >= MOST_TRIES && code !== codeOf(sent)) return 'stop';
  if (sent.round > 0 && Array.from({ length: Math.min(sent.round, CODES.length - 1) }, (_, i) => codeOf(sent, i + 1)).includes(code)) return 'old';
  if (code !== codeOf(sent)) return 'wrong';
  return sent.stale ? 'old' : 'ok';
}
/** The same words whether or not there is an account: which address has one is never said before a code is entered. */
export const CHECKED: Record<Exclude<Checked, 'ok'>, string> = {
  wrong: 'That isn’t the code we sent. Check the newest message.',
  old: 'That code has run out. Send a new one and use the newest message.',
  stop: 'That’s five tries, so this code no longer works. Send a new one.',
};

/* ---------------- getting back in ---------------- */

export type Have = 'phone' | 'apple' | 'google' | 'email' | 'number';
export const HAVE: Record<Have, { ask: string; say: string }> = {
  phone: { ask: 'My old phone', say: 'your old phone' }, apple: { ask: 'My Apple account', say: 'your Apple account' }, google: { ask: 'My Google account', say: 'your Google account' },
  email: { ask: 'My email', say: 'your email' }, number: { ask: 'The same mobile number', say: 'the same number' },
};
const ORDER: readonly Have[] = ['phone', 'apple', 'google', 'email', 'number'];
/** The shortest way back first, then the others in the order worth trying. */
export const routes = (have: readonly Have[]): Have[] => ORDER.filter((x) => have.includes(x));
export const listed = (words: readonly string[]): string => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

export type Loss = 'phone' | 'number' | 'password' | 'inbox';
export type Key = 'this-phone' | 'apple' | 'google' | 'email' | 'text';
type Lost = readonly Loss[];
/** Each way in: whether it still works when these things have gone wrong, and what to say about it. */
export const KEYS: Record<Key, { name: string; works: (lost: Lost) => boolean; note: (lost: Lost) => string }> = {
  'this-phone': { name: 'This phone', works: (l) => !l.includes('phone'), note: (l) => (l.includes('phone') ? 'Gone with the phone' : 'Still signed in here') },
  apple: { name: 'Apple', works: () => true, note: () => 'Works from any phone' },
  google: { name: 'Google', works: () => true, note: () => 'Works from any phone' },
  email: {
    name: 'Email', works: (l) => !(l.includes('inbox') && l.includes('password')),
    note: (l) => (l.includes('password') ? (l.includes('inbox') ? 'No password, and nowhere to send a code' : 'An emailed code sets a new password') : l.includes('inbox') ? 'Your password still works' : 'Your password, or an emailed code'),
  },
  text: { name: 'Texted code', works: (l) => !l.includes('number'), note: (l) => (l.includes('number') ? 'Goes to the old number' : l.includes('phone') ? 'Once your number is on the new phone' : `To the number ending ${NUMBER.slice(-2)}`) },
};
export const LOSSES: readonly { id: Loss; name: string; say: string }[] = [
  { id: 'phone', name: 'Phone', say: 'What if I lose this phone' }, { id: 'number', name: 'Number', say: 'What if my number changes' }, { id: 'password', name: 'Password', say: 'What if I forget my password' }, { id: 'inbox', name: 'Inbox', say: 'What if I can’t open my email' },
];
/** Which ways still work when these things have gone wrong at once. */
export const stillWork = (keys: readonly Key[], lost: Lost): Key[] => keys.filter((k) => KEYS[k].works(lost));
/** The way that would help most if it were added, given what is already there. */
export function bestToAdd(keys: readonly Key[], lost: Lost): Key | null {
  const open = (['apple', 'email', 'text', 'google'] as const).filter((k) => !keys.includes(k));
  return open.find((k) => KEYS[k].works(lost)) ?? null;
}

/* ---------------- a ticket ---------------- */

const luhn = (digits: string) => [...digits].reverse().reduce((sum, d, i) => { const n = Number(d) * (i % 2 ? 2 : 1); return sum + (n > 9 ? n - 9 : n); }, 0) % 10;
export type Ticket = { word: string; digits: string };
/** Seven digits and one that checks the rest, so a slip is caught before anything is looked up. */
export const makeTicket = (word: string, seven: string): Ticket => ({ word, digits: `${seven}${(10 - luhn(`${seven}0`)) % 10}` });
export const TICKET = makeTicket('HAZEL', '4417208'), NEXT_TICKET = makeTicket('LINDEN', '9035166');
export const ticketText = ({ word, digits }: Ticket) => `${word} ${digits.slice(0, 4)} ${digits.slice(4)}`;
/** Reads a ticket however it was typed: spaces, dashes, small letters, O for 0 and l for 1 are all fine. */
export function readTicket(raw: string): { ticket: Ticket | null; state: 'short' | 'slip' | 'ok' } {
  const text = raw.trim().toUpperCase().replace(/[\s·.-]+/g, ' '), at = text.search(/ |\d/), word = at < 0 ? text : text.slice(0, at);
  const digits = (at < 0 ? '' : text.slice(at)).replace(/[OQ]/g, '0').replace(/[IL|]/g, '1').replace(/\D/g, '');
  if (!/^[A-Z]{3,}$/.test(word) || digits.length < 8) return { ticket: null, state: 'short' };
  return digits.length === 8 && luhn(digits) === 0 ? { ticket: { word, digits }, state: 'ok' } : { ticket: null, state: 'slip' };
}

/* ---------------- phone to phone ---------------- */

const WORDS = [['maple', 'harbor', 'nine'], ['copper', 'window', 'lake'], ['garden', 'silver', 'coat']] as const;
export const wordsFor = (round: number): readonly string[] => WORDS[round % WORDS.length];

/* ---------------- two sets of training ---------------- */

export type Side = 'phone' | 'account';
export type Clash = { id: string; what: string; phone: string; account: string; phoneWhen: string; accountWhen: string; /** The one Form suggests. */ pick: Side; why: string };
export const CLASHES: readonly Clash[] = [
  { id: 'squat', what: 'Squat weight', phone: '20 lb', account: '45 lb', phoneWhen: 'Today', accountWhen: '3 December', pick: 'phone', why: 'It’s the weight you used most recently.' },
  { id: 'plan', what: 'Your plan', phone: 'Whole body', account: ACCOUNT.plan, phoneWhen: 'Started last week', accountWhen: 'Since March', pick: 'account', why: 'You followed it for longer.' },
];
/** One workout was logged in both places, so it is counted once. */
export const SAME_IN_BOTH = 1;
export const together = (phone: number, account: number) => phone + account - SAME_IN_BOTH;

/* ---------------- people on one phone ---------------- */

export type Person = { id: string; name: string; way: Way | null; last: string };
export const PEOPLE: readonly Person[] = [
  { id: 'rowan', name: 'Rowan', way: 'apple', last: 'Here on Sunday' },
  { id: 'lee', name: 'Lee', way: 'email', last: 'Here yesterday' },
];
