// What a person has agreed to, and what has left the phone. One small set of rules that all ten takes share. Pure.
// Sample data only: nothing in this folder sends, records or stores anything.

/** Five separate things. Each goes to a different place, so each has its own question and its own answer. */
export type Kind = 'typed' | 'recording' | 'live' | 'photo' | 'video';
export type Answer = 'unasked' | 'yes' | 'no';
export type Grant = Readonly<{ answer: Answer; /** The last day a yes counts, or null when it has no end. */ until: number | null; /** The wording of the purpose this person agreed to. */ purpose: number }>;
export type Entry = Readonly<{ id: number; day: number; time: string; kind: Kind; title: string; lines: readonly string[]; use: string; /** `unsure`: the connection dropped, so it may have arrived. */ status: 'sent' | 'unsure' | 'deleted' }>;
export type State = Readonly<{ day: number; grants: Readonly<Record<Kind, Grant>>; purposes: Readonly<Record<Kind, number>>; log: readonly Entry[]; /** What Undo goes back to. Sending clears it, because a send can't be undone. */ before: State | null }>;

export const KINDS: readonly Kind[] = ['typed', 'recording', 'live', 'photo', 'video'];
const none: Grant = { answer: 'unasked', until: null, purpose: 1 };
export const initial: State = {
  day: 0, log: [], before: null,
  grants: { typed: none, recording: none, live: none, photo: none, video: none }, purposes: { typed: 1, recording: 1, live: 1, photo: 1, video: 1 },
};

/** Whether one kind of thing may leave now. Anything but a yes that still runs means it stays, and an old yes never covers a new use. */
export function mayLeave(s: State, kind: Kind, use: 'agreed' | 'new' = 'agreed'): boolean {
  const g = s.grants[kind];
  return kind !== 'video' && g.answer === 'yes' && (g.until === null || s.day <= g.until) && (use === 'agreed' || g.purpose === s.purposes[kind]);
}
export const hasEnded = (s: State, kind: Kind) => { const g = s.grants[kind]; return g.answer === 'yes' && g.until !== null && s.day > g.until; };
export const needsNewAnswer = (s: State, kind: Kind) => s.grants[kind].answer === 'yes' && s.grants[kind].purpose !== s.purposes[kind];

export type Package = Readonly<{ kind: Kind; title: string; lines: readonly string[]; use: string; status?: 'sent' | 'unsure' }>;
export type Action =
  /** Answers one kind only. A lift video has no yes. */
  | { type: 'answer'; kind: Kind; answer: 'yes' | 'no'; days?: number }
  /** `approved`: the person has just looked at this exact package and said yes to it alone. */
  | { type: 'send'; pack: Package; approved?: boolean; time?: string }
  | { type: 'delete'; id: number } | { type: 'delete-all' }
  /** Form wants to use this kind for something new. The old yes doesn't stretch to cover it. */
  | { type: 'new-purpose'; kind: Kind }
  /** Turns the new use down. What was agreed before goes on unchanged. */
  | { type: 'keep-purpose'; kind: Kind }
  | { type: 'days'; days: number } | { type: 'undo' };

export function reduce(s: State, a: Action): State {
  switch (a.type) {
    case 'answer': {
      if (a.kind === 'video' && a.answer === 'yes') return s;
      const until = a.answer === 'yes' && a.days !== undefined ? s.day + a.days : null;
      return { ...s, before: s, grants: { ...s.grants, [a.kind]: { answer: a.answer, until, purpose: s.purposes[a.kind] } } };
    }
    case 'send': {
      if (a.pack.kind === 'video' || !(a.approved || mayLeave(s, a.pack.kind))) return s;
      const id = s.log.reduce((n, e) => Math.max(n, e.id), 0) + 1;
      return { ...s, before: null, log: [{ id, day: s.day, time: a.time ?? '18:05', status: 'sent', ...a.pack }, ...s.log] };
    }
    case 'delete': return { ...s, before: s, log: s.log.map((e) => (e.id === a.id ? { ...e, status: 'deleted', lines: [] } : e)) };
    case 'delete-all': return { ...s, before: s, log: s.log.map((e) => ({ ...e, status: 'deleted', lines: [] })) };
    case 'new-purpose': return { ...s, before: null, purposes: { ...s.purposes, [a.kind]: s.purposes[a.kind] + 1 } };
    case 'keep-purpose': return { ...s, before: s, purposes: { ...s.purposes, [a.kind]: s.grants[a.kind].purpose } };
    case 'days': return { ...s, before: null, day: s.day + a.days };
    case 'undo': return s.before ?? s;
  }
}
export const run = (s: State, ...actions: Action[]) => actions.reduce(reduce, s);

/* ---------------- dates ---------------- */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** Day 0 is Tuesday 29 December 2026. */
const at = (day: number) => new Date(Date.UTC(2026, 11, 29 + day));
export const dateOf = (day: number) => `${at(day).getUTCDate()} ${MONTHS[at(day).getUTCMonth()]}`;
export const shortDate = (day: number) => `${at(day).getUTCDate()} ${MONTHS[at(day).getUTCMonth()].slice(0, 3)}`;
export const weekday = (day: number) => WEEK[at(day).getUTCDay()];
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/* ---------------- who receives what ---------------- */

/** Names wait for the owner: Form's server can pass different things to different companies, so each gets its own marked placeholder. */
export const RECEIVER: Record<Kind, string | null> = {
  typed: 'our AI provider for answers', recording: 'our AI provider for speech', live: 'our AI provider for live talk', photo: 'our AI provider for photos', video: null,
};
export const TO_CONFIRM = '(name to be confirmed)';
export const USE: Record<Kind, string> = {
  typed: 'to write an answer about your own training', recording: 'to turn your voice into words', live: 'to talk with you while you train', photo: 'to answer one question about that photo', video: '',
};

/* ---------------- sample words ---------------- */

export const ASK = 'I slept badly. Should I still squat heavy today?';
export const ASK_WARM = 'How should I warm up for squats?';
export type Line = Readonly<{ id: string; text: string }>;
/** What Form would add to that question so an answer can use this person's own training. */
export const ADDED: readonly Line[] = [
  { id: 'today', text: 'Today’s plan: back squat, 3 sets of 6 at 60 kg' },
  { id: 'last', text: 'Your last three squat days, with weights and reps' },
  { id: 'note', text: 'Your note from Sunday: “new job, short on sleep”' },
  { id: 'age', text: 'Your age range: 55 to 64' },
];
export const GUIDE = {
  [ASK]: 'After a poor night, keep the movement and make the day smaller. Do two sets instead of three, or take a little weight off. If you feel dizzy or unwell, stop and see someone.',
  [ASK_WARM]: 'Do two lighter sets first. Start with the empty bar for eight slow reps, then do five at about half of today’s weight. Begin when the bottom position feels steady.',
} as Record<string, string>;
export const AI = {
  [ASK]: 'Squat today, with less on the bar. Last week you did three sets of six at 57.5 kg with reps to spare, so go for two sets of six at 55 kg. Keep 60 kg for Friday if you sleep better.',
  [ASK_WARM]: 'For 60 kg today: eight with the empty bar, five at 30 kg, then three at 45 kg. On your last squat day you went straight from the bar to 50 kg.',
} as Record<string, string>;
export const NO_GUIDE = 'The written guide has nothing on that yet.';
export const guideFor = (q: string) => GUIDE[q] ?? null;
export const aiFor = (q: string) => AI[q] ?? 'This is a design sample, so it has no real answer to your own words. In the app, the answer would appear here.';

export const PHOTO_ASK = 'Do my shoulders look level?';
export const PHOTO_ANSWER = 'In this photo your right shoulder sits a little lower than your left. One photo can’t say why, and the way you stood changes it. Take the next one from the same spot and compare. If a shoulder hurts, see someone.';

/** Works the same for everyone, whatever they answer. */
export const SAME = ['Workouts', 'Logging', 'History', 'Your plan and its changes', 'The written guide'] as const;
export const DELETE_NOTE = 'This removes it from Form. How long our provider keeps its copy is still to be confirmed.';
