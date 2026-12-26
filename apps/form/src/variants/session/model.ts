// One state for the whole demo app, changed only through `reduce`. Pure: the time always comes in with the action.
// Opening Workout never starts anything; only `start` does, and only `log` records a set.
import type { ScreenId } from '../../types';
import {
  addDays, countSets, dayLabel, exercise, GROUP, monthName, movesWeight, PAST, plural, TODAY_DATE, TODAY_ID, TODAY_WORKOUT,
  type Entry, type MoveRecord, type PlannedMove, type SetTarget, type Workout,
} from './catalog';
import type { AreaFilter, HistoryFilter, Measure, MinutesFilter, RangeId } from './progress';

export const REST_SECONDS = 60;
export const REST_STEP = 15;
const REPS = { min: 1, max: 50, step: 1 } as const;
const KG = { min: 0, max: 100, step: 1 } as const;
const MS = 1000;

export type Spot = { move: number; set: number };
export type Logged = SetTarget & Spot & { exercise: string };
export type HelpTopic = 'unwell' | 'not-working';
export type Session = {
  status: 'active' | 'resting' | 'complete';
  spot: Spot;
  draft: SetTarget;
  logged: Logged[];
  /** Running time: `banked` plus the time since `runningFrom`, which is null while paused. */
  banked: number;
  runningFrom: number | null;
  /** Rest end while running; `restLeft` holds the remainder while paused. */
  restEndsAt: number | null;
  restLeft: number;
  restTotal: number;
  /** Counts logged sets, so a screen can play its reaction exactly once per set. */
  beat: number;
  help: HelpTopic | null;
  savedId: string | null;
};
export type Chat = { id: number; who: 'you' | 'coach'; text: string };
export type Overlay = null | { kind: 'pause' } | { kind: 'swap'; move: number } | { kind: 'add' };

export type State = {
  tab: ScreenId;
  day: string;
  plan: Workout;
  /** A copy being edited, or null. Leaving without saving keeps the plan as it was. */
  editing: Workout | null;
  openMove: number | null;
  overlay: Overlay;
  session: Session | null;
  entries: Entry[];
  groupDone: number;
  doneToday: string | null;
  history: { open: boolean; filter: HistoryFilter; entry: string | null };
  chart: { range: RangeId; measure: Measure; area: AreaFilter; minutes: MinutesFilter; picked: string | null };
  chat: Chat[];
  composer: string;
  /** A short friendly confirmation. `key` changes for every new one. */
  note: { key: number; text: string } | null;
};

export type Action =
  | { type: 'go'; to: ScreenId }
  | { type: 'day'; id: string }
  | { type: 'open-move'; move: number | null }
  | { type: 'start'; now: number }
  | { type: 'nudge'; field: 'reps' | 'kg'; by: 1 | -1 }
  | { type: 'log'; now: number }
  | { type: 'undo-log' }
  | { type: 'jump'; spot: Spot }
  | { type: 'step'; by: 1 | -1 }
  | { type: 'rest-by'; seconds: number; now: number }
  | { type: 'rest-done' }
  | { type: 'pause'; now: number }
  | { type: 'resume'; now: number }
  | { type: 'help'; topic: HelpTopic | null }
  | { type: 'lighter' }
  | { type: 'skip-move' }
  | { type: 'finish'; now: number }
  | { type: 'leave-finish'; to: 'history' | 'today' }
  | { type: 'ask-swap'; move: number }
  | { type: 'ask-add' }
  | { type: 'close-overlay'; now?: number }
  | { type: 'swap'; move: number; to: string }
  | { type: 'edit' }
  | { type: 'edit-cancel' }
  | { type: 'edit-save' }
  | { type: 'edit-set'; move: number; set: number; field: 'reps' | 'kg'; by: 1 | -1 }
  | { type: 'edit-sets'; move: number; by: 1 | -1 }
  | { type: 'edit-move'; move: number; by: 1 | -1 }
  | { type: 'edit-remove'; move: number }
  | { type: 'edit-add'; exercise: string }
  | { type: 'chart'; change: Partial<State['chart']> }
  | { type: 'history'; change: Partial<State['history']> }
  | { type: 'compose'; text: string }
  | { type: 'send'; text?: string }
  | { type: 'ask-coach'; text?: string }
  | { type: 'clear-note' };

/* ---------------- reading the state ---------------- */

export const moveSets = (plan: Workout) => countSets(plan.moves);
export const spotKey = ({ move, set }: Spot) => `${move}:${set}`;
export const loggedAt = (session: Session | null, spot: Spot) => session?.logged.find((set) => set.move === spot.move && set.set === spot.set) ?? null;
export const allSpots = (plan: Workout): Spot[] => plan.moves.flatMap((move, index) => move.sets.map((_, set) => ({ move: index, set })));
export const elapsedSeconds = (session: Session, now: number) => Math.floor((session.banked + (session.runningFrom === null ? 0 : Math.max(0, now - session.runningFrom))) / MS);
export const restSeconds = (session: Session, now: number) => Math.max(0, session.restEndsAt === null ? session.restLeft : (session.restEndsAt - now) / MS);
export const isPaused = (session: Session | null) => session !== null && session.status !== 'complete' && session.runningFrom === null;
export const inWorkout = (state: State) => state.session !== null && state.session.status !== 'complete';
export const loggedCount = (state: State) => state.session?.logged.length ?? 0;
export const activePlan = (state: State) => state.editing ?? state.plan;
/** "Set 2 of 3" and its exercise, for Today and anywhere else the workout is mentioned. */
export function spotLabel(state: State): { exercise: string; set: string; place: string } | null {
  const session = state.session;
  if (!session) return null;
  const move = state.plan.moves[session.spot.move];
  return {
    exercise: exercise(move.exercise).name, set: `Set ${session.spot.set + 1} of ${move.sets.length}`,
    place: `Exercise ${session.spot.move + 1} of ${state.plan.moves.length}`,
  };
}
/** The finished workout: the record that was saved when the last set was logged. */
export const savedEntry = (state: State): Entry | null => state.entries.find((entry) => entry.id === state.session?.savedId) ?? null;
/** What was lifted for this exercise last time, newest record first. */
export function lastTime(state: State, exerciseId: string): { day: string; sets: SetTarget[] } | null {
  for (const entry of state.entries) {
    const move = entry.moves.find((candidate) => candidate.exercise === exerciseId);
    if (move) return { day: entry.day, sets: move.sets };
  }
  return null;
}

/** The name sent to a page that frames this preview, and used by the screens as their title for a screen reader. */
export function screenName(state: State): string {
  if (state.overlay?.kind === 'swap') return 'Swap exercise';
  if (state.overlay?.kind === 'add') return 'Add exercise';
  if (state.tab === 'plan') return state.editing ? 'Edit workout' : 'Plan';
  if (state.tab === 'progress') return state.history.open ? (state.history.entry ? 'History entry' : 'History') : 'Progress';
  if (state.tab === 'workout') {
    if (!state.session) return 'Workout ready';
    if (state.overlay?.kind === 'pause') return 'Workout paused';
    return { active: 'Workout set', resting: 'Workout rest', complete: 'Workout finished' }[state.session.status];
  }
  return state.tab === 'today' ? 'Today' : 'Coach';
}

/* ---------------- changing the state ---------------- */

const clamp = (value: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, value));
const nudged = (set: SetTarget, field: 'reps' | 'kg', by: number): SetTarget => (field === 'reps'
  ? { ...set, reps: clamp(set.reps + by * REPS.step, REPS) } : { ...set, kg: clamp(set.kg + by * KG.step, KG) });
let noteKey = 0;
const say = (state: State, text: string): State => ({ ...state, note: { key: (noteKey += 1), text } });
const draftFor = (plan: Workout, session: Session | null, spot: Spot): SetTarget => {
  const logged = loggedAt(session, spot);
  const { reps, kg } = logged ?? plan.moves[spot.move].sets[spot.set];
  return { reps, kg };
};
/** The next set still to do after `from`, wrapping round to anything skipped earlier. */
function nextOpen(plan: Workout, session: Session, from: Spot): Spot | null {
  const spots = allSpots(plan);
  const start = spots.findIndex((spot) => spotKey(spot) === spotKey(from));
  const ordered = [...spots.slice(start + 1), ...spots.slice(0, start + 1)];
  return ordered.find((spot) => !loggedAt(session, spot)) ?? null;
}
const place = (state: State, session: Session, spot: Spot): Session => ({ ...session, spot, draft: draftFor(state.plan, session, spot) });

function complete(state: State, session: Session, now: number): State {
  if (session.logged.length === 0) {
    return say({ ...state, session: null, overlay: null, tab: 'today' }, 'No problem. Your workout is here whenever you want it.');
  }
  const minutes = Math.max(1, Math.round(elapsedSeconds(session, now) / 60));
  const moves: MoveRecord[] = state.plan.moves
    .map((move, index) => ({
      exercise: move.exercise,
      sets: session.logged.filter((set) => set.move === index).sort((a, b) => a.set - b.set).map(({ reps, kg }) => ({ reps, kg })),
    }))
    .filter((move) => move.sets.length > 0);
  const entry: Entry = {
    id: `w-now-${state.entries.length}`, kind: 'workout', title: state.plan.title, date: TODAY_DATE, day: dayLabel(TODAY_DATE),
    month: `${monthName(TODAY_DATE)} ${TODAY_DATE.slice(0, 4)}`, minutes, moves, partial: session.logged.length < moveSets(state.plan),
  };
  return {
    ...state, tab: 'workout', overlay: null, entries: [entry, ...state.entries], groupDone: state.groupDone + (state.doneToday ? 0 : 1), doneToday: entry.id,
    session: { ...session, status: 'complete', banked: elapsedSeconds(session, now) * MS, runningFrom: null, restEndsAt: null, savedId: entry.id },
  };
}

const swapped = (move: PlannedMove, to: string): PlannedMove => ({ exercise: to, sets: move.sets.map(() => ({ ...exercise(to).start })) });
const editPlan = (state: State, change: (moves: PlannedMove[]) => PlannedMove[]): State => {
  if (!state.editing) return state;
  const moves = change(state.editing.moves);
  // Around three minutes a set, rest included, so the length stays honest while the workout changes.
  return { ...state, editing: { ...state.editing, moves, minutes: Math.max(5, Math.round((countSets(moves) * 3.2) / 5) * 5) } };
};
const replaceMove = (moves: PlannedMove[], index: number, change: (move: PlannedMove) => PlannedMove) => moves.map((move, at) => (at === index ? change(move) : move));

export function reduce(state: State, action: Action): State {
  const session = state.session;
  switch (action.type) {
    case 'go':
      return {
        ...state, tab: action.to, note: null,
        overlay: action.to === 'workout' && isPaused(session) ? { kind: 'pause' } : null,
        history: { ...state.history, open: false, entry: null },
        // A finished workout is put away once the person leaves it.
        session: session?.status === 'complete' && action.to !== 'workout' ? null : session,
      };
    case 'day':
      return { ...state, day: action.id, openMove: null };
    case 'open-move':
      return { ...state, openMove: action.move };
    case 'start': {
      if (inWorkout(state) || state.plan.moves.length === 0) return { ...state, tab: 'workout' };
      const spot = { move: 0, set: 0 };
      return {
        ...state, tab: 'workout', overlay: null, editing: null, note: null,
        session: {
          status: 'active', spot, draft: draftFor(state.plan, null, spot), logged: [], banked: 0, runningFrom: action.now,
          restEndsAt: null, restLeft: 0, restTotal: REST_SECONDS, beat: 0, help: null, savedId: null,
        },
      };
    }
    case 'nudge':
      return session ? { ...state, session: { ...session, draft: nudged(session.draft, action.field, action.by) } } : state;
    case 'log': {
      if (!session || session.status !== 'active' || session.runningFrom === null) return state;
      const again = loggedAt(session, session.spot) !== null;
      const set: Logged = { ...session.spot, ...session.draft, exercise: state.plan.moves[session.spot.move].exercise };
      const logged = [...session.logged.filter((item) => spotKey(item) !== spotKey(set)), set];
      const next = { ...session, logged, beat: session.beat + 1 };
      const to = nextOpen(state.plan, next, session.spot);
      if (!to) return complete({ ...state, session: next }, next, action.now);
      if (again) return say({ ...state, session: place(state, next, to) }, 'Updated.');
      return {
        ...state, note: null,
        session: { ...place(state, next, to), status: 'resting', restEndsAt: action.now + REST_SECONDS * MS, restLeft: REST_SECONDS, restTotal: REST_SECONDS },
      };
    }
    case 'undo-log': {
      const last = session?.logged[session.logged.length - 1];
      if (!session || !last || session.status === 'complete') return state;
      const undone = { ...session, logged: session.logged.slice(0, -1), status: 'active' as const, restEndsAt: null };
      return { ...state, session: { ...undone, spot: { move: last.move, set: last.set }, draft: { reps: last.reps, kg: last.kg } } };
    }
    case 'jump':
      if (!session || session.status === 'complete' || !state.plan.moves[action.spot.move]?.sets[action.spot.set]) return state;
      return { ...state, session: { ...place(state, session, action.spot), status: 'active', restEndsAt: null } };
    case 'step': {
      if (!session || session.status === 'complete') return state;
      const spots = allSpots(state.plan);
      const spot = spots[spots.findIndex((item) => spotKey(item) === spotKey(session.spot)) + action.by];
      return spot ? reduce(state, { type: 'jump', spot }) : state;
    }
    case 'rest-by': {
      if (!session || session.status !== 'resting' || session.restEndsAt === null) return state;
      const restEndsAt = session.restEndsAt + action.seconds * MS;
      if (restEndsAt <= action.now) return reduce(state, { type: 'rest-done' });
      return { ...state, session: { ...session, restEndsAt, restTotal: Math.max(session.restTotal, (restEndsAt - action.now) / MS) } };
    }
    case 'rest-done':
      return session?.status === 'resting' ? { ...state, session: { ...session, status: 'active', restEndsAt: null } } : state;
    case 'pause': {
      if (!session || session.status === 'complete' || session.runningFrom === null) return state;
      return {
        ...state, overlay: { kind: 'pause' },
        session: { ...session, banked: session.banked + action.now - session.runningFrom, runningFrom: null, restLeft: restSeconds(session, action.now), restEndsAt: null, help: null },
      };
    }
    case 'resume': {
      if (!session || session.status === 'complete' || session.runningFrom !== null) return { ...state, overlay: null };
      const restEndsAt = session.status === 'resting' ? action.now + session.restLeft * MS : null;
      return { ...state, tab: 'workout', overlay: null, session: { ...session, runningFrom: action.now, restEndsAt, help: null } };
    }
    case 'help':
      return session ? { ...state, session: { ...session, help: action.topic } } : state;
    case 'lighter': {
      if (!session) return state;
      const { move } = session.spot;
      const easier = (set: SetTarget): SetTarget => (set.kg > 0 ? { ...set, kg: Math.max(1, Math.round(set.kg * 0.8)) } : { ...set, reps: Math.max(1, Math.round(set.reps * 0.7)) });
      const moves = replaceMove(state.plan.moves, move, (item) => ({ ...item, sets: item.sets.map((set, index) => (loggedAt(session, { move, set: index }) ? set : easier(set))) }));
      const plan = { ...state.plan, moves };
      return say({ ...state, plan, session: { ...session, draft: draftFor(plan, session, session.spot) } }, 'Made the rest of this exercise lighter.');
    }
    case 'skip-move': {
      if (!session) return state;
      const { move } = session.spot;
      const later = allSpots(state.plan).find((spot) => spot.move !== move && !loggedAt(session, spot));
      if (!later) return say(state, 'This is the last one. You can finish here any time.');
      return say({ ...state, session: { ...place(state, session, later), status: 'active', restEndsAt: null } }, `Skipped for now. Next is ${exercise(state.plan.moves[later.move].exercise).name.toLowerCase()}.`);
    }
    case 'finish':
      return session && session.status !== 'complete' ? complete(state, session, action.now) : state;
    case 'leave-finish':
      return action.to === 'today'
        ? { ...state, tab: 'today', session: null }
        : { ...state, tab: 'progress', session: null, history: { open: true, filter: 'all', entry: session?.savedId ?? null } };
    case 'ask-swap':
      return { ...state, overlay: { kind: 'swap', move: action.move } };
    case 'ask-add':
      return { ...state, overlay: { kind: 'add' } };
    case 'close-overlay':
      if (state.overlay?.kind === 'pause') return action.now === undefined ? state : reduce(state, { type: 'resume', now: action.now });
      return { ...state, overlay: isPaused(session) && state.tab === 'workout' ? { kind: 'pause' } : null };
    case 'swap': {
      const target = state.editing ?? state.plan;
      if (!target.moves[action.move]) return state;
      const text = `${exercise(action.to).name} is in.`;
      if (state.editing) return say({ ...editPlan(state, (moves) => replaceMove(moves, action.move, (move) => swapped(move, action.to))), overlay: null }, text);
      const plan = { ...state.plan, moves: replaceMove(state.plan.moves, action.move, (move) => swapped(move, action.to)) };
      if (!session || session.status === 'complete') return say({ ...state, plan, overlay: null }, text);
      // Sets already logged with the old exercise belong to it, so they leave with it and the new one starts fresh.
      const kept = { ...session, logged: session.logged.filter((set) => set.move !== action.move) };
      const spot = { move: action.move, set: 0 };
      return say({ ...state, plan, overlay: isPaused(session) ? { kind: 'pause' } : null, session: { ...kept, help: null, spot, draft: draftFor(plan, kept, spot), status: 'active', restEndsAt: null } }, text);
    }
    case 'edit':
      if (inWorkout(state)) return say(state, 'Finish or pause your workout first, then edit it here.');
      return { ...state, tab: 'plan', day: TODAY_ID, editing: state.plan, openMove: null };
    case 'edit-cancel':
      return { ...state, editing: null, overlay: null, openMove: null };
    case 'edit-save':
      return state.editing ? say({ ...state, plan: state.editing, editing: null, overlay: null, openMove: null }, 'Your workout is updated.') : state;
    case 'edit-set':
      return editPlan(state, (moves) => replaceMove(moves, action.move, (move) => ({ ...move, sets: move.sets.map((set, index) => (index === action.set ? nudged(set, action.field, action.by) : set)) })));
    case 'edit-sets':
      return editPlan(state, (moves) => replaceMove(moves, action.move, (move) => {
        if (action.by === 1) return move.sets.length >= 6 ? move : { ...move, sets: [...move.sets, { ...move.sets[move.sets.length - 1] }] };
        return move.sets.length <= 1 ? move : { ...move, sets: move.sets.slice(0, -1) };
      }));
    case 'edit-move':
      return editPlan(state, (moves) => {
        const to = action.move + action.by;
        if (to < 0 || to >= moves.length) return moves;
        const next = [...moves];
        [next[action.move], next[to]] = [next[to], next[action.move]];
        return next;
      });
    case 'edit-remove':
      if ((state.editing?.moves.length ?? 0) <= 1) return say(state, 'Keep at least one exercise.');
      return { ...editPlan(state, (moves) => moves.filter((_, index) => index !== action.move)), openMove: null };
    case 'edit-add':
      return { ...editPlan(state, (moves) => [...moves, { exercise: action.exercise, sets: [{ ...exercise(action.exercise).start }, { ...exercise(action.exercise).start }] }]), overlay: null };
    case 'chart':
      return { ...state, chart: { ...state.chart, picked: null, ...action.change } };
    case 'history':
      return { ...state, history: { ...state.history, ...action.change } };
    case 'compose':
      return { ...state, composer: action.text };
    case 'send': {
      const text = (action.text ?? state.composer).trim();
      if (!text) return state;
      const id = state.chat.length;
      return { ...state, composer: action.text === undefined ? '' : state.composer, chat: [...state.chat, { id, who: 'you', text }, { id: id + 1, who: 'coach', text: coachReply(text) }] };
    }
    case 'ask-coach': {
      const next: State = { ...state, tab: 'coach', overlay: null, note: null };
      return action.text ? reduce(next, { type: 'send', text: action.text }) : next;
    }
    case 'clear-note':
      return state.note ? { ...state, note: null } : state;
    default:
      return state;
  }
}

/* ---------------- coach ---------------- */

export const COACH_NOTE = 'Sample replies, on this device.';
export const COACH_HELLO = 'Hi Alex. Ask me anything about today, or pick one of these.';
export const OPENERS: readonly string[] = ['I only have 20 minutes', 'Something hurts a little', 'Why these exercises?', 'What can I do sitting down?'];
/** Shown instead of the usual openers when the person arrives from a workout in progress. */
export const WORKOUT_OPENERS: readonly string[] = ['This feels too heavy', 'Something hurts a little', 'Can I swap this one?', 'How long should I rest?'];

export function coachReply(text: string): string {
  const said = text.toLowerCase();
  if (/hurt|pain|sore|dizz|unwell|sick/.test(said)) return 'Thank you for telling me. Please stop anything that hurts. Try a lighter weight, a smaller movement, or call it a day. If it feels sharp or new, or you have chest pain or feel faint, stop and get medical help.';
  if (/20 min|short|time/.test(said)) return 'Then keep the first three exercises and do two sets of each. That is about 20 minutes and still works your whole body.';
  if (/heavy|hard|difficult/.test(said)) return 'Drop a few kilos and keep the movement smooth. The last two reps should feel like work, but never like a fight.';
  if (/swap|instead|change/.test(said)) return 'Of course. Open the exercise and tap Swap. I have picked ones that do the same job, gentlest first.';
  if (/rest/.test(said)) return 'About a minute is good for these. Take longer whenever you like. Start again when your breathing feels easy.';
  if (/sit|seat|chair/.test(said)) return 'Lots. Try rows and curls from a sturdy chair, or use standing up and sitting down as your squat.';
  if (/why/.test(said)) return 'A squat, a push and a pull cover the big muscles you use every day. The last two look after your back and ankles.';
  return 'Good question. In this demo I only know a few answers, so try one of the suggestions too.';
}

/* ---------------- first state ---------------- */

export function initialState(): State {
  return {
    tab: 'today', day: TODAY_ID, plan: TODAY_WORKOUT, editing: null, openMove: null, overlay: null, session: null, entries: [...PAST],
    groupDone: GROUP.done, doneToday: null, history: { open: false, filter: 'all', entry: null },
    chart: { range: 'month', measure: 'weight', area: 'all', minutes: 'all', picked: null }, chat: [], composer: '', note: null,
  };
}

/** Named starting points for `&state=`, so any screen can be opened directly. Unknown names open the screen as usual. */
export const LAUNCH_STATES = ['during', 'open', 'edit', 'swap', 'active', 'rest', 'paused', 'help', 'finished', 'minutes', 'history', 'entry', 'ask'] as const;
export function launchState(tab: ScreenId, name: string | undefined, now: number): State {
  let state = reduce(initialState(), { type: 'go', to: tab });
  const run = (...actions: Action[]) => { for (const action of actions) state = reduce(state, action); };
  /** A workout already under way: `count` sets logged, `minutes` on the timer. */
  const underway = (count: number, minutes = 12) => {
    run({ type: 'start', now: now - minutes * 60 * MS });
    for (let index = 0; index < count; index += 1) run({ type: 'log', now }, { type: 'rest-done' });
  };
  if (name === 'during') { underway(4); state = { ...state, tab }; }
  if (name === 'open') run({ type: 'open-move', move: 0 });
  if (name === 'edit') run({ type: 'edit' }, { type: 'open-move', move: 0 });
  if (name === 'swap') run({ type: 'ask-swap', move: 0 });
  if (name === 'active') underway(1);
  if (name === 'rest') { underway(3); run({ type: 'log', now }); }
  if (name === 'paused') { underway(4); run({ type: 'pause', now }); }
  if (name === 'help') { underway(4); run({ type: 'pause', now }, { type: 'help', topic: 'unwell' }); }
  if (name === 'finished') { underway(moveSets(state.plan) - 1, 34); run({ type: 'log', now }); }
  if (name === 'minutes') run({ type: 'chart', change: { measure: 'minutes' } });
  if (name === 'history') run({ type: 'history', change: { open: true } });
  if (name === 'entry') run({ type: 'history', change: { open: true, entry: state.entries[0].id } });
  if (name === 'ask') run({ type: 'send', text: OPENERS[0] });
  return state;
}

/** Everything the finish screen celebrates. */
export function finishFacts(state: State) {
  const entry = savedEntry(state);
  if (!entry) return null;
  const earlier = state.entries.filter((item) => item.kind === 'workout' && item.id !== entry.id);
  const kg = movesWeight(entry.moves);
  const best = Math.max(0, ...earlier.filter((item) => item.title === entry.title).map((item) => movesWeight(item.moves)));
  const week = earlier.filter((item) => item.date >= addDays(TODAY_DATE, -2)).length + 1;
  return {
    entry, kg, minutes: entry.minutes, sets: countSets(entry.moves), exercises: entry.moves.length, best: kg > best && best > 0,
    line: entry.partial ? 'Every set you did counts.' : kg > best ? 'Your most weight yet for this workout.' : 'You showed up and it shows.',
    week: `${plural(week, 'workout')} this week`,
  };
}
