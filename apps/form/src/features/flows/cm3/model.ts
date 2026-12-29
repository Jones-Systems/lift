// Do it together: one workout shared by a few people, live or each in their own time. Everything the flow knows is here,
// with no imports, so the main path can be checked without drawing a screen. The other people are played by `tick`.

export type MoveId = 'back-squat' | 'bench-press' | 'bent-over-row';
export type Move = { id: MoveId; name: string; cue: string; more: readonly string[]; reps: number; weight: number };
export const MOVES: Record<MoveId, Move> = {
  'back-squat': { id: 'back-squat', name: 'Back squat', cue: 'Sit down between your feet.', more: ['Knees travel in line with your toes.', 'Keep your whole foot flat.'], reps: 8, weight: 65 },
  'bench-press': { id: 'bench-press', name: 'Bench press', cue: 'Lower the bar to your lower chest.', more: ['Shoulder blades back and down.', 'Forearms upright under the bar.'], reps: 8, weight: 55 },
  'bent-over-row': { id: 'bent-over-row', name: 'Bent-over row', cue: 'Pull the bar toward your belly.', more: ['Keep your back at the same angle.', 'Elbows close to your ribs.'], reps: 8, weight: 50 },
};
export type WorkoutId = 'full' | 'short';
export const WORKOUTS: Record<WorkoutId, { name: string; minutes: number; moves: readonly MoveId[] }> = {
  full: { name: 'Full body', minutes: 35, moves: ['back-squat', 'bench-press', 'bent-over-row'] },
  short: { name: 'Squat and row', minutes: 20, moves: ['back-squat', 'bent-over-row'] },
};

export type PersonId = 'ruth' | 'daniel' | 'priya';
/** `live` trains at the same time as you, `own` whenever it suits them. One workout can have both. */
export type Way = 'live' | 'own';
export type Status = 'asked' | 'counter' | 'coming' | 'setting-up' | 'here' | 'training' | 'waiting' | 'finished' | 'stopped' | 'later' | 'earlier';
export type Person = {
  id: PersonId; name: string; way: Way; status: Status;
  /** Sets this person does of each movement. People choose their own number. */ sets: number; /** Null when they keep their weights to themselves. */ weights: readonly number[] | null;
  /** The movement they are on, and the sets they have done of each. */ at: number; done: number[];
  /** Seconds until this person's next step, and how long a set and its rest take in this preview. */ next: number; pace: number;
  /** Someone who stopped may do the rest later. */ open: boolean;
};
const PEOPLE: Record<PersonId, { name: string; sets: number; pace: number; weights: readonly number[] | null }> = {
  ruth: { name: 'Ruth', sets: 3, pace: 11, weights: [45, 45, 40] },
  daniel: { name: 'Daniel', sets: 2, pace: 15, weights: null },
  priya: { name: 'Priya', sets: 3, pace: 12, weights: null },
};
export const nameOf = (id: PersonId): string => PEOPLE[id].name;

export type Log = { reps: number; weight: number };
export type Screen = 'home' | 'invite' | 'plan' | 'invited' | 'declined' | 'ready' | 'workout' | 'leave' | 'away' | 'finish';
export type Stage = 'set' | 'rest' | 'meet';
export type TimeId = 'now' | 'today' | 'tomorrow';
export const TIMES: Record<TimeId, string> = { now: 'Now', today: 'Today, 6:30 PM', tomorrow: 'Tomorrow, 7:00 AM' };
export const LATER_TIME: Record<TimeId, string> = { now: 'In 30 minutes', today: 'Today, 7:00 PM', tomorrow: 'Tomorrow, 7:30 AM' };
export const REST = 90, REST_BETWEEN = 120, STEP = 5;

export type Plan = { from: 'you' | 'priya'; workout: WorkoutId; way: Way; time: TimeId; /** Moved half an hour on, because someone asked. */ moved: boolean; people: Person[] };
export type You = {
  sets: number; targets: Log[]; showWeights: boolean; at: number; logs: Log[][]; stage: Stage; rest: number;
  /** A finished set that is being corrected, with the numbers as they stand now. */ editing: { set: number; draft: Log } | null;
  /** The set that can still be undone. */ last: number | null;
  /** You told the others to go on to the next movement without you. */ released: boolean;
  /** You told whoever is still busy that there is no rush. */ noRush: boolean;
  ended: 'no' | 'finished' | 'early' | 'later';
};
/** One plan and how far you are in it. */
export type Kept = { plan: Plan; you: You; running: boolean; answered: 'moved' | 'own' | null };
export type State = {
  screen: Screen;
  draft: { workout: WorkoutId; people: PersonId[]; way: Way; time: TimeId; link: boolean };
  plan: Plan | null; invitation: 'open' | 'saved' | 'declined' | 'done';
  you: You; running: boolean;
  /** What was called off, so it can be put back. */ calledOff: Kept | null;
  /** Your other plan, when you have both your own and one you were asked to. */ aside: Kept | null;
  /** How the last question from someone was answered, so the answer can be taken back. */ answered: 'moved' | 'own' | null;
  said: string | null; again: boolean;
  /** The workout you finished last. */ lately: { workout: WorkoutId; sets: number; with: string[]; again: boolean } | null;
};

const freshYou = (workout: WorkoutId): You => {
  const moves = WORKOUTS[workout].moves;
  return { sets: 3, targets: moves.map((m) => ({ reps: MOVES[m].reps, weight: MOVES[m].weight })), showWeights: false, at: 0, logs: moves.map(() => []), stage: 'set', rest: 0, editing: null, last: null, released: false, noRush: false, ended: 'no' };
};
export const start: State = {
  screen: 'home', draft: { workout: 'full', people: [], way: 'live', time: 'today', link: false }, plan: null, invitation: 'open',
  you: freshYou('full'), running: false, calledOff: null, aside: null, answered: null, said: null, again: false, lately: null,
};
const person = (id: PersonId, workout: WorkoutId, way: Way, status: Status, next: number): Person =>
  ({ id, ...PEOPLE[id], way, status, at: 0, done: WORKOUTS[workout].moves.map(() => 0), next, open: false });

export type Action =
  | { type: 'go'; screen: Screen } | { type: 'workout'; id: WorkoutId } | { type: 'person'; id: PersonId } | { type: 'way'; way: Way } | { type: 'time'; time: TimeId } | { type: 'link' }
  | { type: 'ask' } | { type: 'answer'; with: 'moved' | 'own' } | { type: 'unanswer' } | { type: 'change' } | { type: 'call-off' } | { type: 'restore' } | { type: 'swap' }
  | { type: 'accept'; when: 'now' | 'later' } | { type: 'decline' } | { type: 'undecline' }
  | { type: 'sets'; sets: number } | { type: 'show-weights'; on: boolean } | { type: 'reps'; by: number; move?: number } | { type: 'weight'; by: number; move?: number }
  | { type: 'ready' } | { type: 'start' } | { type: 'log' } | { type: 'undo' } | { type: 'edit'; set: number } | { type: 'end-rest' } | { type: 'go-on' } | { type: 'release' } | { type: 'no-rush' } | { type: 'open-rest'; id: PersonId; on: boolean }
  | { type: 'stop'; how: 'early' | 'later' } | { type: 'say'; words: string | null } | { type: 'again'; on: boolean } | { type: 'done' } | { type: 'tick' };

export const movesOf = (s: State): readonly MoveId[] => WORKOUTS[s.plan?.workout ?? 'full'].moves;
export const moveNow = (s: State): Move => MOVES[movesOf(s)[s.you.at]];
export const moveNext = (s: State): Move | null => { const id = movesOf(s)[s.you.at + 1]; return id ? MOVES[id] : null; };
export const isLast = (s: State): boolean => s.you.at === movesOf(s).length - 1;
export const setsDone = (s: State): number => s.you.logs.reduce((n, l) => n + l.length, 0);
export const setsAll = (s: State): number => s.you.sets * movesOf(s).length;
export const doneBy = (p: Person): number => p.done.reduce((n, d) => n + d, 0);
export const allBy = (p: Person): number => p.done.length * p.sets;
/** People who are training right now and have not finished the movement you are on. */
export const stillBusy = (s: State): Person[] => (s.plan?.people ?? []).filter((p) => p.way === 'live' && (p.status === 'setting-up' || p.status === 'here' || p.status === 'training') && p.at <= s.you.at);
/** Whether everyone who trains with you now stands at the end of this movement too. */
export const gathered = (s: State): boolean => {
  const live = (s.plan?.people ?? []).filter((p) => p.way === 'live' && p.status !== 'stopped');
  return live.length > 0 && live.every((p) => p.at === s.you.at && (p.status === 'waiting' || p.status === 'finished'));
};
/** People who finished the movement you are on and stand waiting for you. */
export const waitingForYou = (s: State): Person[] => (s.plan?.people ?? []).filter((p) => p.status === 'waiting' && p.at === s.you.at);
export const finishedTogether = (s: State): boolean => {
  const live = (s.plan?.people ?? []).filter((p) => p.way === 'live' && p.status !== 'stopped');
  return live.length > 0 && live.every((p) => p.status === 'finished');
};
/** Which movement the reps and weight belong to: the next one once this one is done, none after the last. */
export const targetMove = (s: State): number | null => (s.you.stage !== 'meet' ? s.you.at : isLast(s) ? null : s.you.at + 1);
/** The numbers the reps and weight controls show. */
export const numbers = (s: State): Log | null => { if (s.you.editing) return s.you.editing.draft; const at = targetMove(s); return at === null ? null : s.you.targets[at]; };
export const when = (p: Plan): string => (p.way === 'own' ? (p.from === 'priya' ? 'Any time before Friday' : 'Any time before Sunday') : p.moved ? LATER_TIME[p.time] : TIMES[p.time]);
export const list = (names: readonly string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
export const weightWords = (w: number): string => (w === 0 ? 'Bodyweight' : `${w}\u00a0lb`);
export const clock = (n: number): string => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;

const people = (s: State, change: (p: Person) => Person): State => (s.plan ? { ...s, plan: { ...s.plan, people: s.plan.people.map(change) } } : s);
const you = (s: State, patch: Partial<You>): State => ({ ...s, you: { ...s.you, ...patch } });
const kept = (s: State): Kept | null => (s.plan ? { plan: s.plan, you: s.you, running: s.running, answered: s.answered } : null);
const take = (s: State, k: Kept | null): State => (k ? { ...s, ...k } : { ...s, plan: null, running: false, answered: null });
/** A new plan never throws away one that came from somebody else. */
const besides = (s: State, from: Plan['from']): Kept | null => (s.plan && s.plan.from !== from ? kept(s) : s.aside);
const adjust = (s: State, key: keyof Log, by: number, move?: number): State => {
  const fix = (l: Log): Log => ({ ...l, [key]: key === 'reps' ? Math.min(30, Math.max(1, l.reps + by)) : Math.min(500, Math.max(0, l.weight + by)) });
  if (move === undefined && s.you.editing) return you(s, { editing: { ...s.you.editing, draft: fix(s.you.editing.draft) } });
  const at = move ?? targetMove(s); if (at === null) return s;
  return you(s, { targets: s.you.targets.map((l, i) => (i === at ? fix(l) : l)) });
};

/** One second for everyone else. Someone who finishes a movement waits there until you go on, or until you say not to. */
function step(s: State, p: Person): Person {
  if (p.way === 'own') return p.status === 'asked' ? (p.next > 1 ? { ...p, next: p.next - 1 } : { ...p, status: 'later' }) : p;
  const free = s.you.ended !== 'no' || s.screen === 'away' ? Infinity : s.you.at + (s.you.released ? 1 : 0), last = p.done.length - 1, wait = p.next > 1;
  switch (p.status) {
    case 'asked': return wait ? { ...p, next: p.next - 1 } : { ...p, status: p.id === 'daniel' && s.plan!.time !== 'now' ? 'counter' : 'coming' };
    case 'setting-up': return wait ? { ...p, next: p.next - 1 } : { ...p, status: 'here' };
    case 'here': return s.running ? { ...p, status: 'training', next: p.pace } : p;
    case 'waiting': return free > p.at ? { ...p, status: 'training', at: p.at + 1, next: p.pace } : p;
    case 'training': {
      // In this preview Daniel has to stop part way through the second movement.
      if (p.id === 'daniel' && p.at === 1 && p.done[1] === 1 && p.next <= p.pace - 5) return { ...p, status: 'stopped' };
      if (wait) return { ...p, next: p.next - 1 };
      const done = p.done.map((d, i) => (i === p.at ? d + 1 : d));
      return { ...p, done, next: p.pace, status: done[p.at] < p.sets ? 'training' : p.at === last ? 'finished' : 'waiting' };
    }
    default: return p;
  }
}

export function reduce(s: State, a: Action): State {
  switch (a.type) {
    case 'go': return { ...s, screen: a.screen, calledOff: a.screen === 'home' ? s.calledOff : null };
    case 'workout': return { ...s, draft: { ...s.draft, workout: a.id } };
    case 'person': return { ...s, draft: { ...s.draft, people: s.draft.people.includes(a.id) ? s.draft.people.filter((x) => x !== a.id) : [...s.draft.people, a.id] } };
    case 'way': return { ...s, draft: { ...s.draft, way: a.way } };
    case 'time': return { ...s, draft: { ...s.draft, time: a.time } };
    case 'link': return { ...s, draft: { ...s.draft, link: !s.draft.link } };
    case 'ask': {
      const d = s.draft; if (!d.people.length && !d.link) return s;
      return { ...s, screen: 'plan', aside: besides(s, 'you'), calledOff: null, answered: null, said: null, again: false, running: false, you: freshYou(d.workout),
        plan: { from: 'you', workout: d.workout, way: d.way, time: d.time, moved: false, people: d.people.map((id, i) => person(id, d.workout, d.way, 'asked', 2 + i * 2)) } };
    }
    case 'answer': return { ...people(a.with === 'moved' ? { ...s, plan: { ...s.plan!, moved: true } } : s, (p) => (p.status !== 'counter' ? p : a.with === 'moved' ? { ...p, status: 'coming' } : { ...p, status: 'later', way: 'own' })), answered: a.with };
    case 'unanswer': return { ...people({ ...s, plan: { ...s.plan!, moved: false } }, (p) => (p.id === 'daniel' ? { ...p, status: 'counter', way: 'live' } : p)), answered: null };
    case 'change': return { ...s, screen: 'invite' };
    case 'call-off': return { ...take(s, s.aside), screen: 'home', aside: null, calledOff: kept(s) };
    case 'restore': return !s.calledOff ? s : { ...take(s, s.calledOff), aside: kept(s), calledOff: null };
    case 'swap': return !s.aside ? s : { ...take(s, s.aside), aside: kept(s), screen: 'plan', said: null, again: false };
    case 'accept': {
      const priya: Person = { ...person('priya', 'full', 'own', 'earlier', 0), done: WORKOUTS.full.moves.map(() => PEOPLE.priya.sets) };
      return { ...s, aside: besides(s, 'priya'), invitation: 'saved', screen: a.when === 'now' ? 'ready' : 'plan', answered: null, said: null, again: false, running: false, calledOff: null, you: freshYou('full'),
        plan: { from: 'priya', workout: 'full', way: 'own', time: 'now', moved: false, people: [priya] } };
    }
    case 'decline': return { ...s, invitation: 'declined', screen: 'declined', said: null };
    case 'undecline': return { ...s, invitation: 'open', screen: 'invited', said: null };
    case 'sets': return you(s, { sets: a.sets });
    case 'show-weights': return you(s, { showWeights: a.on });
    case 'reps': return adjust(s, 'reps', a.by, a.move);
    case 'weight': return adjust(s, 'weight', a.by * STEP, a.move);
    // The others who said yes start to arrive. Someone whose question was never answered does it in their own time.
    case 'ready': return { ...people(s, (p) => (p.status === 'counter' ? { ...p, way: 'own', status: 'later' } : p.way === 'live' && (p.status === 'coming' || p.status === 'asked') ? { ...p, status: 'setting-up', next: p.id === 'ruth' ? 1 : 6 } : p)), screen: 'ready' };
    case 'start': return { ...s, screen: 'workout', running: true, you: { ...s.you, ended: 'no' } };
    case 'log': {
      const { at, logs, editing, sets, stage } = s.you, now = numbers(s); if (!now) return s;
      if (editing) return you(s, { logs: logs.map((l, i) => (i === at ? l.map((x, k) => (k === editing.set ? editing.draft : x)) : l)), editing: null });
      if (stage === 'meet' || logs[at].length >= sets) return s;
      const next = logs.map((l, i) => (i === at ? [...l, now] : l)), full = next[at].length >= sets;
      return you(s, { logs: next, last: next[at].length - 1, stage: full ? 'meet' : 'rest', rest: full ? REST_BETWEEN : REST });
    }
    case 'undo': return s.you.last === null ? s : you(s, { logs: s.you.logs.map((l, i) => (i === s.you.at ? l.slice(0, -1) : l)), last: null, editing: null, stage: 'set', rest: 0 });
    case 'edit': { const log = s.you.logs[s.you.at][a.set]; return !log ? s : you(s, { editing: s.you.editing?.set === a.set ? null : { set: a.set, draft: log } }); }
    case 'end-rest': return you(s, { stage: s.you.stage === 'rest' ? 'set' : s.you.stage, rest: 0 });
    case 'go-on': return s.you.stage !== 'meet' ? s : isLast(s) ? { ...you(s, { ended: 'finished', editing: null }), screen: 'finish' } : you(s, { at: s.you.at + 1, stage: 'set', rest: 0, last: null, editing: null, released: false, noRush: false });
    case 'release': return you(s, { released: true });
    case 'no-rush': return you(s, { noRush: true });
    case 'open-rest': return people(s, (p) => (p.id === a.id ? { ...p, open: a.on } : p));
    case 'stop': return { ...you(s, { ended: a.how, editing: null, last: null, ...(s.you.stage === 'rest' ? { stage: 'set', rest: 0 } : {}) }), screen: a.how === 'later' ? 'plan' : 'finish' };
    case 'say': return { ...s, said: a.words };
    case 'again': return { ...s, again: a.on };
    case 'done': return { ...take(s, s.aside), aside: null, lately: s.plan && setsDone(s) ? { workout: s.plan.workout, sets: setsDone(s), with: s.plan.people.map((p) => p.name), again: s.again } : s.lately, screen: 'home', said: null, again: false, invitation: s.plan?.from === 'priya' ? 'done' : s.invitation, draft: start.draft };
    case 'tick': {
      const rest = s.running && s.you.ended === 'no' && s.you.rest > 0 ? s.you.rest - 1 : s.you.rest;
      const next = people(s, (p) => step(s, p)), stage = s.you.stage === 'rest' && rest === 0 ? 'set' : s.you.stage;
      return rest === s.you.rest && stage === s.you.stage ? next : you(next, { rest, stage });
    }
  }
}

/** What someone is doing, in a few words. Used while you rest, wait or step away; never during your set. */
export function doing(s: State, p: Person): string {
  const names = movesOf(s).map((m) => MOVES[m].name.toLowerCase()), load = p.weights ? `, ${weightWords(p.weights[p.at])}` : '';
  switch (p.status) {
    case 'asked': return 'Asked, no answer yet';
    case 'counter': return `Can't make ${TIMES[s.plan!.time].split(', ').pop()}. ${LATER_TIME[s.plan!.time].split(', ').pop()} works.`;
    case 'coming': return 'Coming';
    case 'setting-up': return 'Setting up';
    case 'here': return 'Here and ready';
    case 'training': return p.at === s.you.at || s.you.ended !== 'no' ? `On set ${p.done[p.at] + 1} of ${p.sets}${s.you.ended !== 'no' ? ` of ${names[p.at]}` : load}` : `On ${names[p.at]}, set ${p.done[p.at] + 1}`;
    case 'waiting': return p.at > s.you.at ? `Done with ${names[p.at]}` : 'Done, and resting until you go on';
    case 'finished': return 'Finished';
    case 'stopped': return `Had to stop, after ${doneBy(p)} sets`;
    case 'later': return 'Will do it in their own time';
    case 'earlier': return 'Did it yesterday';
  }
}

/** What Priya left for whoever does the workout next, by movement. */
export const PRIYA_NOTES: Record<MoveId, string> = {
  'back-squat': 'First set felt stiff. It got easier.', 'bench-press': 'I took longer rests here.', 'bent-over-row': 'I went lighter for the last set.',
};

/** Every main state by name, reached the way a person would reach it. */
export const STATES = ['start', 'invite', 'asked', 'change-time', 'ready', 'set', 'rest', 'meet', 'together', 'stopped', 'leave', 'away', 'later', 'finish-wait', 'finish', 'invited', 'own-time', 'own-finish'] as const;
export type StateName = (typeof STATES)[number];
const play = (s: State, ...steps: (Action | number)[]): State => steps.reduce<State>((x, a) => { if (typeof a !== 'number') return reduce(x, a); for (let i = 0; i < a; i += 1) x = reduce(x, { type: 'tick' }); return x; }, s);
export function stateAt(name: string | null | undefined): State {
  const go = (screen: Screen): Action => ({ type: 'go', screen }), log: Action = { type: 'log' }, on: Action = { type: 'go-on' };
  const asked = play(start, go('invite'), { type: 'person', id: 'ruth' }, { type: 'person', id: 'daniel' }, { type: 'ask' });
  const ready = play(asked, 6, { type: 'answer', with: 'moved' }, { type: 'ready' }), set = play(ready, 6, { type: 'start' }, 3);
  const meet = play(set, 4, log, 6, log, 6, log), second = play(meet, 14, on);
  const last = play(second, 10, log, 10, log, 24, log, 4, on, 6, log, 12, log);
  const own = play(start, { type: 'accept', when: 'now' }, { type: 'start' });
  switch (name) {
    case 'invite': return play(start, go('invite'));
    case 'asked': return asked;
    case 'change-time': return play(asked, 6);
    case 'ready': return ready;
    case 'set': return set;
    case 'rest': return play(set, 10, log, 2);
    case 'meet': return meet;
    case 'together': return play(meet, 16);
    case 'stopped': return play(second, 10, log, 12, { type: 'end-rest' }, log, 2);
    case 'leave': return play(set, 10, log, go('leave'));
    case 'away': return play(set, 10, log, go('away'));
    case 'later': return play(set, 10, log, { type: 'stop', how: 'later' });
    case 'finish-wait': return play(last, log);
    case 'finish': return play(last, log, 24, on);
    case 'invited': return play(start, go('invited'));
    case 'own-time': return play(own, log);
    case 'own-finish': return play(own, log, log, log, on, log, log, log, on, log, log, log, on);
    default: return start;
  }
}
