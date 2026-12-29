// A small crew: three to six people who know each other, sharing one week. Everything here is invented sample data and
// pure state; nothing is sent or stored.
//
// Three rules shape the model. Movement is gathered by day and never totalled by person, so there is nothing to rank. A
// plan someone doesn't get to is simply gone, so nobody can see a miss. And everything the crew sees of you passes
// through `seen`, so the preview in "What they see" cannot differ from what is shown.

export type PersonId = 'you' | 'ruth' | 'walter' | 'imani' | 'elena' | 'grace' | 'tom' | 'nadia';
export const PEOPLE: Record<PersonId, string> = {
  you: 'You', ruth: 'Ruth', walter: 'Walter', imani: 'Imani', elena: 'Elena', grace: 'Grace', tom: 'Tom', nadia: 'Nadia',
};
export const DAYS = [
  { short: 'Mon', name: 'Monday', date: 11 }, { short: 'Tue', name: 'Tuesday', date: 12 }, { short: 'Wed', name: 'Wednesday', date: 13 },
  { short: 'Thu', name: 'Thursday', date: 14 }, { short: 'Fri', name: 'Friday', date: 15 }, { short: 'Sat', name: 'Saturday', date: 16 },
  { short: 'Sun', name: 'Sunday', date: 17 },
] as const;
export const TODAY = 3;
export const CREW_LIMIT = 6;

export type Entry = Readonly<{
  id: string; who: PersonId; day: number; kind: 'done' | 'plan'; what: string; minutes?: number;
  /** Words for the time, and a number only to put a day in order. */
  time: string; at: number; moves?: readonly string[]; onlyMe?: boolean;
}>;
export type MemberStatus = 'in' | 'quiet' | 'asked';
export type Member = Readonly<{ id: PersonId; status: MemberStatus }>;

export type ShareKey = 'what' | 'long' | 'time' | 'moves' | 'plans';
export type Share = Readonly<Record<ShareKey, boolean>>;
export const LEVELS: readonly { id: string; label: string; share: Share }[] = [
  { id: 'little', label: 'A little', share: { what: false, long: false, time: false, moves: false, plans: false } },
  { id: 'usual', label: 'Most', share: { what: true, long: true, time: true, moves: false, plans: true } },
  { id: 'all', label: 'Everything', share: { what: true, long: true, time: true, moves: true, plans: true } },
];

export type Route = 'invite' | 'choose' | 'week' | 'see' | 'quiet' | 'crew' | 'leave' | 'gone' | 'start';
export type Ask = 'none' | 'waiting' | 'yes' | 'no' | 'wrote';
export type Quiet = null | 'week' | 'two';
export const QUIET_BACK: Record<'week' | 'two', string> = { week: 'Monday', two: 'January 25' };

export type State = Readonly<{
  route: Route; day: number; crewName: string; members: readonly Member[]; entries: readonly Entry[];
  /** Who else cheered, and yours: the words you added, or nothing for a plain cheer. */
  cheered: Readonly<Record<string, readonly PersonId[]>>; mine: Readonly<Record<string, string>>;
  nudged: Readonly<Partial<Record<PersonId, string>>>;
  open: string | null; share: Share; hiddenFrom: readonly PersonId[]; quiet: Quiet;
  ask: Ask; askReply: string;
  /** The last change to your own week, shown where it happened. Only entries and the answer go back, so a cheer sent since stays sent. */
  undo: null | { text: string; day: number; entries: readonly Entry[]; ask: Ask };
  declined: boolean; justJoined: boolean; starting: boolean; picked: readonly PersonId[]; before: State | null;
}>;

const e = (id: string, who: PersonId, day: number, kind: Entry['kind'], what: string, time: string, at: number, minutes?: number, moves?: readonly string[]): Entry =>
  ({ id, who, day, kind, what, time, at, minutes, moves });

const CREW_ENTRIES: readonly Entry[] = [
  e('r-mon', 'ruth', 0, 'done', 'Walk', '7:40 AM', 460, 40),
  e('i-tue', 'imani', 1, 'done', 'Mobility', '6:15 PM', 1095, 20),
  e('r-wed', 'ruth', 2, 'done', 'Lower body', '9 AM', 540, 35, ['Back squat, 65 lb', 'Romanian deadlift, 65 lb', 'Calf raise, bodyweight']),
  e('r-thu', 'ruth', 3, 'done', 'Walk', '7:30 AM', 450, 45),
  e('i-thu', 'imani', 3, 'plan', 'Upper body', '5:30 PM', 1050),
  e('r-sat', 'ruth', 5, 'plan', 'Walk', '9 AM', 540),
  e('i-sun', 'imani', 6, 'plan', 'Swim', '10 AM', 600),
];
const YOUR_ENTRIES: readonly Entry[] = [
  e('y-mon', 'you', 0, 'done', 'Lower body', '5:45 PM', 1065, 34, ['Back squat, 95 lb', 'Romanian deadlift, 75 lb', 'Calf raise, bodyweight']),
  e('y-tue', 'you', 1, 'done', 'Walk', '12:20 PM', 740, 25),
  e('y-thu', 'you', 3, 'plan', 'Upper body', '6 PM', 1080, 30, ['Bench press, 65 lb', 'Bent-over row, 50 lb', 'Overhead press, 35 lb']),
];
const FULL_CREW: readonly Member[] = [
  { id: 'ruth', status: 'in' }, { id: 'imani', status: 'in' }, { id: 'walter', status: 'in' }, { id: 'elena', status: 'quiet' },
];

const START: State = {
  route: 'week', day: TODAY, crewName: 'Morning crew', members: FULL_CREW, entries: [...CREW_ENTRIES, ...YOUR_ENTRIES],
  cheered: { 'r-thu': ['imani'], 'r-wed': ['walter', 'imani'], 'r-mon': ['walter'], 'i-tue': ['ruth'], 'y-mon': ['ruth', 'walter'], 'y-tue': ['imani'] },
  mine: {}, nudged: {}, open: null, share: LEVELS[1].share, hiddenFrom: [], quiet: null, ask: 'none', askReply: '', undo: null,
  declined: false, justJoined: false, starting: false, picked: [], before: null,
};

/** Every state the page can open on. Each one is also reached by tapping. */
export const LAUNCH = ['nudged', 'week', 'invite', 'choose', 'later', 'see', 'go-quiet', 'quiet', 'crew', 'leave', 'left', 'start'] as const;
export function launch(name: string | null | undefined): State {
  switch ((name ?? '').trim().toLowerCase()) {
    case 'invite': return { ...START, route: 'invite', cheered: { ...START.cheered, 'y-mon': [], 'y-tue': [] } };
    case 'choose': return { ...launch('invite'), route: 'choose' };
    case 'week': return START;
    case 'later': return { ...START, day: 5 };
    case 'see': return { ...START, route: 'see' };
    case 'go-quiet': return { ...START, route: 'quiet' };
    case 'quiet': return { ...START, quiet: 'week' };
    case 'crew': return { ...START, route: 'crew' };
    case 'leave': return { ...START, route: 'leave' };
    case 'left': return { ...START, route: 'gone', before: START };
    case 'start': return { ...START, route: 'start', before: null };
    default: return { ...START, ask: 'waiting' };
  }
}

export type Action =
  | { type: 'go'; route: Route } | { type: 'day'; day: number } | { type: 'open'; key: string | null }
  | { type: 'cheer'; id: string; words?: string } | { type: 'uncheer'; id: string }
  | { type: 'nudge'; who: PersonId; words?: string } | { type: 'unnudge'; who: PersonId }
  | { type: 'answer'; answer: 'yes' | 'no' | 'wrote'; words?: string }
  | { type: 'done'; id: string } | { type: 'move'; id: string } | { type: 'drop'; id: string } | { type: 'only-me'; id: string }
  | { type: 'add'; what: string; part: PartId } | { type: 'undo' }
  | { type: 'share'; key: ShareKey } | { type: 'level'; id: string } | { type: 'hide'; who: PersonId }
  | { type: 'go-quiet'; span: 'week' | 'two' } | { type: 'come-back' }
  | { type: 'ask-in'; who: PersonId } | { type: 'unask'; who: PersonId }
  | { type: 'decline' } | { type: 'reconsider' } | { type: 'join' } | { type: 'leave' } | { type: 'rejoin' }
  | { type: 'name'; name: string } | { type: 'pick'; who: PersonId };

export type PartId = 'morning' | 'midday' | 'evening';
export const PARTS: readonly { id: PartId; label: string; at: number }[] = [
  { id: 'morning', label: 'Morning', at: 540 }, { id: 'midday', label: 'Midday', at: 740 }, { id: 'evening', label: 'Evening', at: 1080 },
];
export const KINDS = ['Walk', 'Upper body', 'Lower body', 'Mobility'] as const;

const without = <T,>(record: Readonly<Record<string, T>>, key: string) => Object.fromEntries(Object.entries(record).filter(([k]) => k !== key));
const toggle = <T,>(list: readonly T[], item: T): readonly T[] => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
/** Changes your own entries and keeps the way back. */
const changed = (s: State, text: string, entries: readonly Entry[], more: Partial<State> = {}): State =>
  ({ ...s, entries, open: null, ...more, undo: { text, day: more.day ?? s.day, entries: s.entries, ask: s.ask } });

export const CHEER_WORDS = { done: ['Good going', 'Lovely to see', 'You got out there'], plan: ['Enjoy it later', 'Thinking of you at the start', 'Tell me how it goes'] } as const;
export const NUDGE_WORDS = ['How’s your week?', 'Fancy a walk this weekend?', 'Just saying hello'] as const;

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'go': return { ...s, route: a.route, open: null, justJoined: false, undo: null };
    case 'day': return { ...s, day: a.day, open: null, undo: null, justJoined: false };
    case 'open': return { ...s, open: a.key, justJoined: false };
    case 'cheer': {
      const entry = s.entries.find((x) => x.id === a.id);
      return entry ? { ...s, mine: { ...s.mine, [a.id]: a.words?.trim() ?? '' }, open: a.words ? null : s.open } : s;
    }
    case 'uncheer': return { ...s, mine: without(s.mine, a.id) };
    case 'nudge': return { ...s, nudged: { ...s.nudged, [a.who]: a.words?.trim() || NUDGE_WORDS[0] }, open: a.words ? null : s.open };
    case 'unnudge': return { ...s, nudged: without(s.nudged as Record<string, string>, a.who) };
    case 'answer': {
      // Changing a yes takes the walk back off Saturday too.
      if (a.answer !== 'yes') return { ...s, ask: a.answer, askReply: a.words?.trim() ?? '', entries: s.entries.filter((x) => x.id !== 'y-sat'), open: null, undo: null };
      const walk: Entry = { id: 'y-sat', who: 'you', day: 5, kind: 'plan', what: 'Walk', time: '9 AM', at: 541 };
      return { ...s, ask: 'yes', open: null, entries: [...s.entries.filter((x) => x.id !== 'y-sat'), walk], undo: null };
    }
    case 'done': return changed(s, 'Marked as done', s.entries.map((x) => (x.id === a.id ? { ...x, kind: 'done' as const, time: 'Just now', onlyMe: s.quiet ? true : x.onlyMe } : x)));
    case 'move': {
      const entry = s.entries.find((x) => x.id === a.id);
      if (!entry || entry.day >= 6) return s;
      return changed(s, `${entry.what} moved to ${DAYS[entry.day + 1].name}`, s.entries.map((x) => (x.id === a.id ? { ...x, day: x.day + 1 } : x)));
    }
    case 'drop': {
      const entry = s.entries.find((x) => x.id === a.id);
      return entry ? changed(s, `${entry.what} taken off ${DAYS[entry.day].name}`, s.entries.filter((x) => x.id !== a.id)) : s;
    }
    case 'only-me': {
      const now = !s.entries.find((x) => x.id === a.id)?.onlyMe;
      return changed(s, now ? 'Hidden from the crew' : 'Shown to the crew', s.entries.map((x) => (x.id === a.id ? { ...x, onlyMe: now } : x)));
    }
    case 'add': {
      const part = PARTS.find((p) => p.id === a.part) ?? PARTS[0], past = s.day < TODAY;
      const entry: Entry = { id: `y-${s.day}-${s.entries.length}`, who: 'you', day: s.day, kind: past ? 'done' : 'plan', what: a.what, time: part.label, at: part.at, onlyMe: s.quiet && past ? true : undefined };
      return changed(s, past ? `${a.what} added` : `${a.what} planned`, [...s.entries, entry]);
    }
    case 'undo': return s.undo ? { ...s, entries: s.undo.entries, ask: s.undo.ask, undo: null, open: null } : s;
    case 'share': {
      const share = { ...s.share, [a.key]: !s.share[a.key] };
      // Exercises say what you did, so showing them shows that too, and hiding what you did hides them.
      if (a.key === 'moves' && share.moves) share.what = true;
      if (a.key === 'what' && !share.what) share.moves = false;
      return { ...s, share };
    }
    case 'level': return { ...s, share: LEVELS.find((l) => l.id === a.id)?.share ?? s.share };
    case 'hide': return { ...s, hiddenFrom: toggle(s.hiddenFrom, a.who) };
    case 'go-quiet': return { ...s, quiet: a.span, route: 'week', day: TODAY, open: null, undo: null };
    case 'come-back': return { ...s, quiet: null, open: null };
    case 'ask-in': return s.members.length + 1 >= CREW_LIMIT ? s : { ...s, members: [...s.members, { id: a.who, status: 'asked' }], open: null };
    case 'unask': return { ...s, members: s.members.filter((m) => m.id !== a.who) };
    case 'decline': return { ...s, declined: true };
    case 'reconsider': return { ...s, declined: false };
    case 'join': {
      const joined = { ...s, route: 'week' as const, day: TODAY, open: null, justJoined: true, starting: false, quiet: null, before: null, undo: null };
      if (!s.starting) return joined;
      return {
        ...joined, members: s.picked.map((id) => ({ id, status: 'asked' as const })), crewName: s.crewName.trim() || 'Our crew', hiddenFrom: [],
        entries: s.entries.filter((x) => x.who === 'you'), cheered: {}, mine: {}, nudged: {}, ask: 'none',
      };
    }
    case 'leave': return { ...START, route: 'gone', share: s.share, before: s };
    case 'rejoin': return s.before ? { ...s.before, route: 'week', open: null } : s;
    case 'name': return { ...s, crewName: a.name, starting: true };
    case 'pick': return { ...s, picked: s.picked.length >= CREW_LIMIT - 1 && !s.picked.includes(a.who) ? s.picked : toggle(s.picked, a.who), starting: true };
  }
}

/* ---------------- what is shown ---------------- */

export function names(ids: readonly PersonId[]): string {
  const list = ids.map((id) => PEOPLE[id]);
  return list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}
export const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
/** “Planning a walk”, “Planning upper body”. */
export const aWalk = (what: string) => `${what === 'Walk' || what === 'Swim' ? 'a ' : ''}${lowerFirst(what)}`;
const planned = (what: string) => `Planning ${aWalk(what)}`;
export const fact = (entry: Entry) => (entry.kind === 'plan' ? planned(entry.what) : `${entry.what}${entry.minutes ? `, ${entry.minutes} minutes` : ''}`);

export type Seen = Readonly<{ line: string; time: string | null; moves: readonly string[] }>;
/** What the crew sees of one of your entries, or null when they see nothing. */
export function seen(entry: Entry, share: Share): Seen | null {
  if (entry.onlyMe || (entry.kind === 'plan' && !share.plans)) return null;
  const long = share.long && entry.kind === 'done' && entry.minutes ? entry.minutes : null;
  const line = entry.kind === 'plan'
    ? (share.what ? planned(entry.what) : 'Planning to move')
    : share.what ? `${entry.what}${long ? `, ${long} minutes` : ''}` : `Moved${long ? ` for ${long} minutes` : ''}`;
  return { line, time: share.time ? entry.time : null, moves: share.moves && share.what && entry.kind === 'done' ? entry.moves ?? [] : [] };
}
export const seenWords = (view: Seen) => (view.time ? `${view.line}, ${view.time.charAt(0) >= '0' && view.time.charAt(0) <= '9' ? view.time : lowerFirst(view.time)}` : view.line);

/** One day of the crew, in the order it happens. Never in order of how much. */
export const dayEntries = (s: State, day: number) => s.entries.filter((x) => x.day === day && x.who !== 'you').sort((x, y) => x.at - y.at);
export const yourEntries = (s: State, day: number) => s.entries.filter((x) => x.day === day && x.who === 'you').sort((x, y) => x.at - y.at);
export const activeIds = (s: State) => s.members.filter((m) => m.status !== 'asked').map((m) => m.id);
/** The people your week is shown to. */
export const audience = (s: State) => s.members.map((m) => m.id).filter((id) => !s.hiddenFrom.includes(id));
export const levelOf = (share: Share) => LEVELS.find((l) => (Object.keys(share) as ShareKey[]).every((k) => l.share[k] === share[k]))?.id ?? null;
export function cheerLine(s: State, id: string): string | null {
  const others = s.cheered[id] ?? [], mine = s.mine[id] !== undefined;
  if (!others.length && !mine) return null;
  return `${names(mine ? ['you', ...others] : others)} cheered`;
}
export const SCREEN_NAMES: Record<Route, string> = {
  invite: 'Invitation', choose: 'Choose what they see', week: 'This week', see: 'What they see', quiet: 'Go quiet', crew: 'The crew', leave: 'Leave', gone: 'Left the crew', start: 'Start a crew',
};
