// One headless Form app: plan, workout, rest, pause, finish, history, coach and group, with no visual decisions.
// T7 and T8 each draw it their own way. Fictional and local: nothing is sent, stored or signed in.
import { EXERCISES, loadText, repsText, setVolume, type ExerciseId, type Snack } from './library';
import { SAMPLE_HISTORY, type Feeling, type HistoryEntry } from './history';
import type { ScreenId } from '../../types';

export type PlanSet = { reps: number; kg: number };
export type PlanItem = { key: string; exerciseId: ExerciseId; sets: PlanSet[] };
export type PlannedWorkout = {
  id: string;
  /** Days from today: 0 is today, 2 is Friday. */
  day: number;
  title: string;
  /** One friendly line on what the day is for. */
  note: string;
  items: PlanItem[];
};

export type SessionSet = PlanSet & { done: boolean };
export type SessionItem = { key: string; exerciseId: ExerciseId; sets: SessionSet[] };
/** Where the person is: item index and set index, both from 0. */
export type Spot = { item: number; set: number };
export type Session = {
  workoutId: string;
  title: string;
  items: SessionItem[];
  at: Spot;
  /** work: a set to do. rest: between sets. paused: clock stopped, help offered. finished: every set is done or the person stopped. */
  phase: 'work' | 'rest' | 'paused' | 'finished';
  /** The set just logged; rest looks back at it. */
  last: Spot | null;
  startedAt: number;
  /** Total time spent paused before now, and when the current pause began. */
  pausedMs: number;
  pausedAt: number | null;
  /** What to return to when the pause ends, and rest time still owed. */
  resumeTo: 'work' | 'rest';
  restLeftMs: number;
  restEndsAt: number;
  restTotalMs: number;
  /** Set when finished. */
  endedAt: number | null;
};

export type ChatOffer = 'shorter' | 'lighter' | 'swap' | 'resume' | 'finish' | 'open-plan';
export type ChatMessage = { id: number; from: 'coach' | 'you'; text: string; offer?: { kind: ChatOffer; label: string; done?: boolean }; /** Medical advice to stop: nothing on the page should urge the person back to the workout. */ stop?: boolean };
export type CoachReason = 'general' | 'unwell' | 'stuck';

export type Undo = Partial<Pick<State, 'plan' | 'history'>>;
export type State = {
  tab: ScreenId;
  /** Screen state asked for by the address, for a theme that opens a row or a view from it. */
  launch: string | null;
  selectedDay: number;
  plan: PlannedWorkout[];
  /** The workout the Workout tab offers to start. */
  readyId: string;
  session: Session | null;
  history: HistoryEntry[];
  /** Entry saved by the last finish, so History can open and mark it. */
  freshEntryId: string | null;
  chat: ChatMessage[];
  coachReason: CoachReason;
  /** A short, friendly confirmation. `undo` holds what to put back. */
  notice: { id: number; text: string; undo: Undo | null } | null;
};

export const PERSON = 'Alex';
export const REST_MS = 60000;
export const GROUP = {
  name: 'Morning Movers',
  /** Workouts the group set out to do together this week. */
  goal: 12,
  members: [
    { id: 'you', name: 'You', done: 1, goal: 3, line: 'Today is full-body.' },
    { id: 'kit', name: 'Kit', done: 3, goal: 3, line: 'All three done.' },
    { id: 'robin', name: 'Robin', done: 2, goal: 3, line: 'Moved this morning.' },
    { id: 'sol', name: 'Sol', done: 2, goal: 3, line: 'Tried split squats.' },
  ],
} as const;

const item = (key: string, exerciseId: ExerciseId, sets: [number, number][]): PlanItem => ({ key, exerciseId, sets: sets.map(([reps, kg]) => ({ reps, kg })) });

export function samplePlan(): PlannedWorkout[] {
  return [
    { id: 'wed', day: 0, title: 'Full-body strength', note: 'A bit of everything, nothing rushed.', items: [
      item('wed-1', 'goblet-squat', [[10, 10], [10, 12], [8, 14]]),
      item('wed-2', 'floor-press', [[10, 8], [10, 8], [8, 9]]),
      item('wed-3', 'one-arm-row', [[12, 10], [12, 10], [10, 12]]),
      item('wed-4', 'romanian-deadlift', [[10, 14]]),
      item('wed-5', 'calf-raise', [[12, 0]]),
    ] },
    { id: 'fri', day: 2, title: 'Legs and balance', note: 'Steady feet, strong hips.', items: [
      item('fri-1', 'goblet-squat', [[10, 12], [10, 12], [10, 12]]),
      item('fri-2', 'split-squat', [[8, 0], [8, 0]]),
      item('fri-3', 'glute-bridge', [[12, 0], [12, 0]]),
      item('fri-4', 'calf-raise', [[12, 0], [15, 0]]),
    ] },
    { id: 'mon', day: 5, title: 'Push and pull', note: 'Arms, back and good posture.', items: [
      item('mon-1', 'overhead-press', [[8, 6], [8, 6]]),
      item('mon-2', 'one-arm-row', [[12, 10], [12, 10], [12, 10]]),
      item('mon-3', 'wall-push-up', [[12, 0], [12, 0]]),
      item('mon-4', 'bicep-curl', [[10, 6], [10, 6]]),
    ] },
    { id: 'wed2', day: 7, title: 'Full-body strength', note: 'Old friends, a touch heavier.', items: [
      item('wed2-1', 'goblet-squat', [[10, 12], [10, 12], [8, 14]]),
      item('wed2-2', 'floor-press', [[10, 8], [10, 9], [8, 9]]),
      item('wed2-3', 'one-arm-row', [[12, 10], [12, 12], [10, 12]]),
      item('wed2-4', 'dead-bug', [[8, 0], [8, 0]]),
    ] },
  ];
}

/* ---------------- selectors ---------------- */

export const workoutSets = (items: readonly { sets: readonly unknown[] }[]) => items.reduce((sum, i) => sum + i.sets.length, 0);
/** About three minutes a set with its rest, plus a little to set up; whole minutes to the nearest five. */
export const workoutMinutes = (items: readonly { sets: readonly unknown[] }[]) => Math.max(5, Math.round((workoutSets(items) * 3 + 2) / 5) * 5);
export const plannedOn = (state: State, day: number) => state.plan.find((workout) => workout.day === day) ?? null;
export const plannedById = (state: State, id: string) => state.plan.find((workout) => workout.id === id) ?? null;
export const upcoming = (state: State) => state.plan.filter((workout) => workout.day > 0).sort((a, b) => a.day - b.day);
export const readyWorkout = (state: State) => plannedById(state, state.readyId) ?? state.plan[0];
export const doneOn = (state: State, day: number) => state.history.filter((entry) => entry.day === day);

/** `3 sets of 10, 10–14 kg` · `2 sets of 8, bodyweight`: one short line for a plan row. */
export function itemSummary(planItem: { exerciseId: ExerciseId; sets: readonly PlanSet[] }): string {
  const { sets, exerciseId } = planItem;
  const range = (values: number[]) => (Math.min(...values) === Math.max(...values) ? `${values[0]}` : `${Math.min(...values)}–${Math.max(...values)}`);
  if (!sets.length) return 'No sets yet';
  const reps = range(sets.map((s) => s.reps));
  const kgs = sets.map((s) => s.kg);
  const load = Math.max(...kgs) === 0 ? 'bodyweight' : `${range(kgs)} kg${EXERCISES[exerciseId].each ? ' each' : ''}`;
  const unit = EXERCISES[exerciseId].unit === 'seconds' ? ' seconds' : '';
  return `${sets.length} ${sets.length === 1 ? 'set' : 'sets'} of ${reps}${unit}, ${load}`;
}

export const currentItem = (session: Session) => session.items[session.at.item];
export const currentSet = (session: Session) => currentItem(session).sets[session.at.set];
export const setsDone = (session: Session) => session.items.reduce((sum, i) => sum + i.sets.filter((s) => s.done).length, 0);
export const sessionVolume = (session: Session) =>
  session.items.reduce((sum, i) => sum + i.sets.reduce((n, s) => n + (s.done ? setVolume(i.exerciseId, s) : 0), 0), 0);
export const spots = (session: Session): Spot[] => session.items.flatMap((i, n) => i.sets.map((_, s) => ({ item: n, set: s })));
const sameSpot = (a: Spot, b: Spot) => a.item === b.item && a.set === b.set;
/** The next set not yet done, looking forward from `from` and then from the beginning; null when every set is done. */
export function nextOpen(session: Session, from: Spot): Spot | null {
  const all = spots(session);
  const start = all.findIndex((spot) => sameSpot(spot, from));
  const order = [...all.slice(start + 1), ...all.slice(0, start + 1)];
  return order.find((spot) => !session.items[spot.item].sets[spot.set].done) ?? null;
}
export const canStep = (session: Session, direction: 1 | -1) => {
  const all = spots(session);
  const next = all.findIndex((spot) => sameSpot(spot, session.at)) + direction;
  return next >= 0 && next < all.length;
};
/** Milliseconds trained, not counting pauses. */
export const elapsedMs = (session: Session, now: number) =>
  Math.max(0, (session.endedAt ?? session.pausedAt ?? now) - session.startedAt - session.pausedMs);
export const restMsLeft = (session: Session, now: number) =>
  (session.phase === 'paused' ? session.restLeftMs : Math.max(0, session.restEndsAt - now));
export function clock(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
/** Elapsed clocks round down, countdowns (`clock`) round up. */
export const elapsedClock = (ms: number) => clock(Math.floor(ms / 1000) * 1000);

/** Things worth a glance while resting, in order; people can flick through them. */
export function restNotes(session: Session): { id: string; title: string; text: string }[] {
  const next = currentItem(session);
  const target = currentSet(session);
  const exercise = EXERCISES[next.exerciseId];
  const last = session.last ? session.items[session.last.item] : null;
  const lastSet = session.last && last ? last.sets[session.last.set] : null;
  return [
    { id: 'next', title: `Next: ${exercise.name}`, text: `Set ${session.at.set + 1} of ${next.sets.length}. ${repsText(next.exerciseId, target.reps)}, ${loadText(next.exerciseId, target.kg)}.` },
    { id: 'cue', title: 'Think about', text: exercise.cue },
    ...(last && lastSet ? [{ id: 'last', title: 'You just did', text: `${repsText(last.exerciseId, lastSet.reps)} of ${EXERCISES[last.exerciseId].short.toLowerCase()}, ${loadText(last.exerciseId, lastSet.kg)}. Nice work.` }] : []),
    { id: 'body', title: 'While you rest', text: 'Shake out your hands, roll your shoulders and have a sip of water.' },
    { id: 'why', title: 'Why this one', text: exercise.why },
  ];
}

/* ---------------- coach ---------------- */

export const OPENERS: Record<CoachReason, readonly string[]> = {
  general: ['I only have 20 minutes', 'Why these movements?', 'My knees feel stiff today', 'How heavy should I go?'],
  unwell: ['I feel dizzy', 'I’m just very tired', 'Something hurts', 'Make what’s left lighter'],
  stuck: ['This is too hard', 'I don’t like this exercise', 'I can’t get the movement right', 'I’m short on time'],
};
const GREETING: Record<CoachReason, string> = {
  general: 'Hi Alex. Ask me anything about today, or tap a question to start.',
  unwell: 'Thanks for telling me. Your workout is paused and safe. What’s going on?',
  stuck: 'No problem at all. We can change things so they suit you. What isn’t working?',
};

type Reply = { text: string; offer?: { kind: ChatOffer; label: string }; stop?: boolean };
/** Canned, local answers. Health answers always say stop and get help; they never suggest pushing on. */
export function coachReply(text: string, state: State): Reply {
  const said = text.toLowerCase();
  const live = !!state.session && state.session.phase !== 'finished';
  const has = (...words: string[]) => words.some((word) => said.includes(word));
  if (has('dizz', 'faint', 'chest', 'breath', 'numb')) {
    return {
      stop: true,
      text: 'Please stop and sit down for a moment. If it doesn’t pass soon, or you have chest pain or trouble breathing, call for medical help now. Your workout can wait.',
      ...(live ? { offer: { kind: 'finish', label: state.session && setsDone(state.session) > 0 ? 'Save and stop here' : 'Stop for today' } } : null),
    };
  }
  if (has('hurt', 'pain', 'sore', 'injur')) {
    return {
      text: 'Stop that movement for today. Sharp or lasting pain is worth a call to your doctor or physio. If the rest of you feels fine, we can try a different movement.',
      offer: live ? { kind: 'swap', label: 'Swap this exercise' } : { kind: 'open-plan', label: 'Look at my plan' },
    };
  }
  if (has('20 min', 'short on time', 'quick', 'busy', 'less time')) {
    return { text: 'Let’s keep the three that do the most: squat, press and row, two sets each. That’s about 20 minutes.', offer: { kind: 'shorter', label: 'Make it 20 minutes' } };
  }
  if (has('how heavy', 'which weight', 'what weight', 'how much weight')) {
    return { text: 'Pick a weight where the last two reps take some effort but still look tidy. If you could easily do five more, go up a little next time. If your form slips, come down one.' };
  }
  if (has('tired', 'lighter', 'too hard', 'heavy', 'stiff', 'slept', 'easier')) {
    return { text: 'A lighter day still counts. I can take about a fifth off every weight you haven’t lifted yet. If a joint feels stiff, make the movement smaller too.', offer: { kind: 'lighter', label: 'Make it lighter' } };
  }
  if (has('don’t like', "don't like", 'swap', 'another exercise', 'different')) {
    return { text: 'Then let’s do something you do like. There’s nearly always another way to work the same muscles.', offer: live ? { kind: 'swap', label: 'Swap this exercise' } : { kind: 'open-plan', label: 'Look at my plan' } };
  }
  if (has('movement right', 'how do i', 'technique', 'form')) {
    const exercise = live && state.session ? EXERCISES[currentItem(state.session).exerciseId] : EXERCISES['goblet-squat'];
    return { text: `For the ${exercise.name.toLowerCase()}: ${exercise.steps.join(' ')} Go slowly, and use less weight while you learn it.`, ...(live ? { offer: { kind: 'resume', label: 'Try it again' } } : null) };
  }
  if (has('why')) {
    return { text: 'Today has a squat, a push, a pull and a hinge. Together they cover standing up, pushing, carrying and lifting things off the floor.' };
  }
  return { text: 'This is a demo coach with a few sample answers, so I may miss the point. I can make today shorter or lighter, swap an exercise, or explain a movement.' };
}

/** True after the coach has said to stop, until the talk moves on to something else. */
export const toldToStop = (state: State) => [...state.chat].reverse().find((m) => m.from === 'coach')?.stop === true;

/* ---------------- launch states ---------------- */

export function newSession(workout: PlannedWorkout, now: number): Session {
  return {
    workoutId: workout.id, title: workout.title,
    items: workout.items.filter((i) => i.sets.length > 0).map((i) => ({ key: i.key, exerciseId: i.exerciseId, sets: i.sets.map((s) => ({ ...s, done: false })) })),
    at: { item: 0, set: 0 }, phase: 'work', last: null, startedAt: now, pausedMs: 0, pausedAt: null, resumeTo: 'work',
    restLeftMs: 0, restEndsAt: 0, restTotalMs: REST_MS, endedAt: null,
  };
}

/** A session part-way through: the first `count` sets done, about two and a half minutes each. */
function sessionAfter(workout: PlannedWorkout, count: number, now: number): Session {
  const session = newSession(workout, now - Math.round(count * 150000 + 20000));
  let left = count;
  let last: Spot | null = null;
  const items = session.items.map((i, n) => ({ ...i, sets: i.sets.map((s, m) => { if (left <= 0) return s; left -= 1; last = { item: n, set: m }; return { ...s, done: true }; }) }));
  const next = { ...session, items, last };
  return { ...next, at: (last ? nextOpen(next, last) : null) ?? last ?? next.at };
}

/**
 * `&state=` values. workout: ready (default), active, resting, paused, finished. today: active. plan: open, edit.
 * progress: history. coach: unwell, stuck. Anything else is the screen's normal opening state.
 */
export function launchState(tab: ScreenId, fixture: string | undefined, now: number): State {
  const plan = samplePlan();
  const state: State = {
    tab, launch: fixture ?? null, selectedDay: 0, plan, readyId: 'wed', session: null, history: [...SAMPLE_HISTORY], freshEntryId: null,
    chat: [{ id: 0, from: 'coach', text: GREETING.general }], coachReason: 'general', notice: null,
  };
  if (tab === 'workout' || tab === 'today') {
    if (fixture === 'active') state.session = sessionAfter(plan[0], 4, now);
    if (fixture === 'resting') state.session = { ...sessionAfter(plan[0], 4, now), phase: 'rest', restEndsAt: now + 48000 };
    if (fixture === 'paused') state.session = { ...sessionAfter(plan[0], 4, now), phase: 'paused', pausedAt: now };
    if (fixture === 'finished' || fixture === 'finish-review') state.session = { ...sessionAfter(plan[0], 11, now), phase: 'finished', endedAt: now };
  }
  if (tab === 'coach' && (fixture === 'unwell' || fixture === 'stuck')) {
    state.session = { ...sessionAfter(plan[0], 4, now), phase: 'paused', pausedAt: now };
    state.coachReason = fixture;
    state.chat = [{ id: 0, from: 'coach', text: GREETING[fixture] }];
  }
  return state;
}

/* ---------------- actions ---------------- */

export type Action =
  | { type: 'tab'; to: ScreenId }
  | { type: 'select-day'; day: number }
  /** Opens a view inside the current tab, such as `history` on Progress; null goes back to its first view. */
  | { type: 'view'; launch: string | null }
  /** Shows a workout on the Workout tab, ready to start. Never starts it. */
  | { type: 'ready'; id: string }
  | { type: 'start'; now: number }
  | { type: 'nudge'; field: 'reps' | 'kg'; direction: 1 | -1 }
  | { type: 'log-set'; now: number }
  /** Marks a logged set as not done and goes back to it. */
  | { type: 'undo-set'; at: Spot }
  | { type: 'go-to'; at: Spot }
  /** One set back or forward, from work or rest. Never logs or clears anything. */
  | { type: 'step'; direction: 1 | -1 }
  | { type: 'end-rest' }
  | { type: 'more-rest'; ms: number; now: number }
  | { type: 'pause'; now: number }
  | { type: 'resume'; now: number }
  | { type: 'swap-now'; exerciseId: ExerciseId }
  /** Ends early or confirms the end. With nothing logged it simply closes the workout. */
  | { type: 'finish'; now: number }
  /** Back into a workout that was ended by mistake. If every set was logged, the last one is open again. */
  | { type: 'reopen'; now: number }
  /** Leaves the celebration: saves the entry and opens History, or Today. */
  | { type: 'save'; to: 'history' | 'today'; feeling?: Feeling }
  | { type: 'plan-swap'; workoutId: string; key: string; exerciseId: ExerciseId }
  | { type: 'plan-set'; workoutId: string; key: string; index: number; field: 'reps' | 'kg'; direction: 1 | -1 }
  | { type: 'plan-add-set'; workoutId: string; key: string }
  | { type: 'plan-remove-set'; workoutId: string; key: string }
  | { type: 'plan-move'; workoutId: string; key: string; direction: 1 | -1 }
  | { type: 'plan-remove'; workoutId: string; key: string }
  | { type: 'plan-add'; workoutId: string; exerciseId: ExerciseId }
  | { type: 'undo' }
  | { type: 'dismiss-notice' }
  | { type: 'snack'; snack: Snack }
  /** Opens the coach about something. From a workout it pauses first. */
  | { type: 'ask'; reason: CoachReason; now: number }
  | { type: 'say'; text: string; now: number }
  | { type: 'take-offer'; id: number; now: number };

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
export const nudgeSet = <S extends PlanSet>(set: S, field: 'reps' | 'kg', direction: 1 | -1, unit: 'reps' | 'seconds' = 'reps'): S =>
  (field === 'reps' ? { ...set, reps: clamp(set.reps + direction * (unit === 'seconds' ? 5 : 1), 1, 300) } : { ...set, kg: clamp(Math.round((set.kg + direction * 0.5) * 2) / 2, 0, 200) });

let noticeId = 0;
const note = (text: string, undo: Undo | null = null) => ({ id: (noticeId += 1), text, undo });

const patchWorkout = (state: State, id: string, patch: (items: PlanItem[]) => PlanItem[]): PlannedWorkout[] =>
  state.plan.map((workout) => (workout.id === id ? { ...workout, items: patch(workout.items) } : workout));
/** A key no other movement on the page has, even after some were removed. */
function freshKey(items: readonly PlanItem[], base: string): string {
  let n = items.length;
  while (items.some((i) => i.key === `${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}
const patchItem = (state: State, id: string, key: string, patch: (planItem: PlanItem) => PlanItem) =>
  patchWorkout(state, id, (items) => items.map((i) => (i.key === key ? patch(i) : i)));
const patchSession = (state: State, patch: Partial<Session>): State => (state.session ? { ...state, session: { ...state.session, ...patch } } : state);
const lighter = <S extends PlanSet>(set: S): S => ({ ...set, kg: set.kg > 0 ? Math.max(1, Math.round(set.kg * 0.8 * 2) / 2) : 0 });
const swapped = (exerciseId: ExerciseId, count: number) => Array.from({ length: count }, () => ({ reps: EXERCISES[exerciseId].reps, kg: EXERCISES[exerciseId].kg }));
const SHORT: readonly ExerciseId[] = ['goblet-squat', 'floor-press', 'one-arm-row'];

function resumed(session: Session, now: number): Session {
  if (session.phase !== 'paused' || session.pausedAt === null) return session;
  return { ...session, phase: session.resumeTo, pausedAt: null, pausedMs: session.pausedMs + now - session.pausedAt, restEndsAt: now + session.restLeftMs };
}

/** Pure transition; returns the same object for a no-op. */
export function reducer(state: State, action: Action): State {
  const session = state.session;
  switch (action.type) {
    case 'tab':
      return state.tab === action.to ? state : { ...state, tab: action.to, launch: null };
    case 'view':
      return state.launch === action.launch ? state : { ...state, launch: action.launch };
    case 'select-day':
      return state.selectedDay === action.day ? state : { ...state, selectedDay: action.day };
    case 'ready':
      return plannedById(state, action.id) ? { ...state, readyId: action.id, tab: 'workout', launch: null } : state;
    case 'start': {
      const workout = readyWorkout(state);
      if ((session && session.phase !== 'finished') || !workout.items.some((i) => i.sets.length)) return state;
      return { ...state, tab: 'workout', launch: null, notice: null, session: newSession(workout, action.now) };
    }
    case 'nudge': {
      if (!session || session.phase === 'finished') return state;
      const unit = EXERCISES[currentItem(session).exerciseId].unit;
      return patchSession(state, { items: session.items.map((i, n) => (n !== session.at.item ? i : { ...i, sets: i.sets.map((s, m) => (m === session.at.set ? nudgeSet(s, action.field, action.direction, unit) : s)) })) });
    }
    case 'log-set': {
      if (!session || session.phase !== 'work') return state;
      const { at } = session;
      const items = session.items.map((i, n) => (n !== at.item ? i : { ...i, sets: i.sets.map((s, m) => (m === at.set ? { ...s, done: true } : s)) }));
      const logged = { ...session, items, last: at };
      const next = nextOpen(logged, at);
      if (!next) return { ...state, session: { ...logged, phase: 'finished', endedAt: action.now } };
      return { ...state, session: { ...logged, at: next, phase: 'rest', restTotalMs: REST_MS, restEndsAt: action.now + REST_MS } };
    }
    case 'undo-set': {
      if (!session || session.phase === 'finished') return state;
      const { at } = action;
      return patchSession(state, {
        at, phase: 'work', last: null,
        items: session.items.map((i, n) => (n !== at.item ? i : { ...i, sets: i.sets.map((s, m) => (m === at.set ? { ...s, done: false } : s)) })),
      });
    }
    case 'go-to':
      return !session || session.phase === 'finished' ? state : patchSession(state, { at: action.at, phase: 'work' });
    case 'step': {
      if (!session || session.phase === 'finished' || !canStep(session, action.direction)) return state;
      const all = spots(session);
      return patchSession(state, { at: all[all.findIndex((spot) => sameSpot(spot, session.at)) + action.direction], phase: 'work' });
    }
    case 'end-rest':
      return session?.phase === 'rest' ? patchSession(state, { phase: 'work' }) : state;
    case 'more-rest': {
      if (session?.phase !== 'rest') return state;
      const left = Math.max(0, session.restEndsAt - action.now) + action.ms;
      return patchSession(state, { restEndsAt: action.now + left, restTotalMs: Math.max(session.restTotalMs, left) });
    }
    case 'pause':
      if (!session || session.phase === 'paused' || session.phase === 'finished') return state;
      return patchSession(state, { phase: 'paused', pausedAt: action.now, resumeTo: session.phase, restLeftMs: Math.max(0, session.restEndsAt - action.now) });
    case 'resume':
      return session?.phase === 'paused' ? { ...state, tab: 'workout', session: resumed(session, action.now) } : state;
    case 'swap-now': {
      if (!session || session.phase === 'finished') return state;
      const from = currentItem(session);
      const open = from.sets.filter((s) => !s.done).length;
      const fresh: SessionItem = { key: `${from.key}-${action.exerciseId}`, exerciseId: action.exerciseId, sets: swapped(action.exerciseId, Math.max(1, open)).map((s) => ({ ...s, done: false })) };
      const kept = from.sets.filter((s) => s.done);
      const at = session.at.item;
      // Sets already logged stay logged under the exercise they were done with.
      const items = [...session.items.slice(0, at), ...(kept.length ? [{ ...from, sets: kept }] : []), fresh, ...session.items.slice(at + 1)];
      return { ...state, tab: 'workout', notice: note(`Swapped to ${EXERCISES[action.exerciseId].name.toLowerCase()}.`), session: { ...session, items, at: { item: at + (kept.length ? 1 : 0), set: 0 }, phase: session.phase === 'paused' ? 'paused' : 'work', resumeTo: 'work' } };
    }
    case 'finish': {
      if (!session || session.phase === 'finished') return state;
      if (setsDone(session) === 0) return { ...state, session: null, tab: 'today', notice: note('Workout closed. Nothing was saved, and that’s fine.') };
      return { ...state, tab: 'workout', session: { ...session, phase: 'finished', endedAt: session.pausedAt ?? action.now, pausedAt: null } };
    }
    case 'reopen': {
      if (session?.phase !== 'finished' || session.endedAt === null) return state;
      const open = nextOpen(session, session.last ?? session.at);
      const at = open ?? session.last ?? session.at;
      const items = open ? session.items : session.items.map((i, n) => (n !== at.item ? i : { ...i, sets: i.sets.map((s, m) => (m === at.set ? { ...s, done: false } : s)) }));
      return { ...state, tab: 'workout', session: { ...session, items, at, phase: 'work', last: null, endedAt: null, pausedAt: null, pausedMs: session.pausedMs + action.now - session.endedAt } };
    }
    case 'save': {
      if (session?.phase !== 'finished' || session.endedAt === null) return state;
      const id = `new-${state.history.length}`;
      const entry: HistoryEntry = {
        id, day: 0, kind: 'workout', title: session.title, minutes: Math.max(1, Math.round(elapsedMs(session, session.endedAt) / 60000)), feeling: action.feeling,
        items: session.items.map((i) => ({ exerciseId: i.exerciseId, sets: i.sets.filter((s) => s.done).map(({ reps, kg }) => ({ reps, kg })) })).filter((i) => i.sets.length > 0),
      };
      return {
        ...state, session: null, history: [entry, ...state.history], freshEntryId: id, tab: action.to === 'history' ? 'progress' : 'today',
        launch: action.to === 'history' ? 'history' : null, readyId: upcoming(state)[0]?.id ?? state.readyId, notice: null,
      };
    }
    case 'plan-swap': {
      const name = EXERCISES[action.exerciseId].name.toLowerCase();
      const plan = patchItem(state, action.workoutId, action.key, (i) => ({ ...i, exerciseId: action.exerciseId, sets: swapped(action.exerciseId, Math.max(1, i.sets.length)) }));
      return { ...state, plan, notice: note(`Swapped to ${name}.`, { plan: state.plan }) };
    }
    case 'plan-set':
      return { ...state, plan: patchItem(state, action.workoutId, action.key, (i) => ({ ...i, sets: i.sets.map((s, n) => (n === action.index ? nudgeSet(s, action.field, action.direction, EXERCISES[i.exerciseId].unit) : s)) })) };
    case 'plan-add-set':
      return { ...state, plan: patchItem(state, action.workoutId, action.key, (i) => (i.sets.length >= 6 ? i : { ...i, sets: [...i.sets, { ...(i.sets[i.sets.length - 1] ?? EXERCISES[i.exerciseId]) }].map(({ reps, kg }) => ({ reps, kg })) })) };
    case 'plan-remove-set':
      return { ...state, plan: patchItem(state, action.workoutId, action.key, (i) => (i.sets.length <= 1 ? i : { ...i, sets: i.sets.slice(0, -1) })) };
    case 'plan-move':
      return { ...state, plan: patchWorkout(state, action.workoutId, (items) => {
        const from = items.findIndex((i) => i.key === action.key);
        const to = from + action.direction;
        if (from < 0 || to < 0 || to >= items.length) return items;
        const next = [...items];
        [next[from], next[to]] = [next[to], next[from]];
        return next;
      }) };
    case 'plan-remove': {
      const workout = plannedById(state, action.workoutId);
      const gone = workout?.items.find((i) => i.key === action.key);
      if (!workout || !gone || workout.items.length <= 1) return state;
      return { ...state, plan: patchWorkout(state, action.workoutId, (items) => items.filter((i) => i.key !== action.key)), notice: note(`${EXERCISES[gone.exerciseId].name} removed.`, { plan: state.plan }) };
    }
    case 'plan-add': {
      const { exerciseId } = action;
      return { ...state, plan: patchWorkout(state, action.workoutId, (items) => [...items, { key: freshKey(items, `${action.workoutId}-${exerciseId}`), exerciseId, sets: swapped(exerciseId, 2) }]), notice: note(`Added ${EXERCISES[exerciseId].name.toLowerCase()}.`, { plan: state.plan }) };
    }
    case 'undo':
      return state.notice?.undo ? { ...state, ...state.notice.undo, notice: null } : state;
    case 'dismiss-notice':
      return state.notice ? { ...state, notice: null } : state;
    case 'snack': {
      const { snack } = action;
      const entry: HistoryEntry = { id: `snack-${state.history.length}`, day: 0, kind: 'snack', title: snack.name, minutes: snack.minutes, items: [{ exerciseId: snack.exerciseId, sets: [{ reps: EXERCISES[snack.exerciseId].reps, kg: 0 }] }] };
      return { ...state, history: [entry, ...state.history], notice: note(`${snack.minutes} minutes added. Every bit counts.`, { history: state.history }) };
    }
    case 'ask': {
      const paused = session && session.phase !== 'finished' ? reducer(state, { type: 'pause', now: action.now }) : state;
      return { ...paused, tab: 'coach', launch: null, coachReason: action.reason, chat: [...state.chat.filter((m) => m.id !== 0 || state.chat.length > 1), { id: state.chat.length + 1, from: 'coach', text: GREETING[action.reason] }] };
    }
    case 'say': {
      const text = action.text.trim().slice(0, 280);
      if (!text) return state;
      const id = state.chat.reduce((max, m) => Math.max(max, m.id), 0) + 1;
      const reply = coachReply(text, state);
      const next: State = { ...state, chat: [...state.chat, { id, from: 'you', text }, { id: id + 1, from: 'coach', ...reply }] };
      // Someone told to stop has stopped: the clock should not keep running behind the advice.
      return reply.stop ? reducer(next, { type: 'pause', now: action.now }) : next;
    }
    case 'take-offer': {
      const message = state.chat.find((m) => m.id === action.id);
      if (!message?.offer || message.offer.done) return state;
      const { kind } = message.offer;
      const chat = state.chat.map((m) => (m.id === action.id && m.offer ? { ...m, offer: { ...m.offer, done: true } } : m));
      const live = session && session.phase !== 'finished' ? session : null;
      if (kind === 'finish') return reducer({ ...state, chat }, { type: 'finish', now: action.now });
      if (kind === 'resume') return reducer({ ...state, chat }, { type: 'resume', now: action.now });
      if (kind === 'open-plan') return { ...state, chat, tab: 'plan', launch: null };
      if (kind === 'swap') return { ...state, chat, tab: 'workout', launch: 'swap' };
      if (live) {
        const items = kind === 'lighter'
          ? live.items.map((i) => ({ ...i, sets: i.sets.map((s) => (s.done ? s : lighter(s))) }))
          : live.items.map((i) => (SHORT.includes(i.exerciseId) ? { ...i, sets: i.sets.filter((s, n) => s.done || n < 2) } : { ...i, sets: i.sets.filter((s) => s.done) })).filter((i) => i.sets.length);
        const draft = { ...live, items, at: { item: 0, set: 0 } };
        const at = draft.items[0].sets[0].done ? nextOpen(draft, draft.at) : draft.at;
        // A shorter workout can already be complete: then it finishes instead of pointing at nothing.
        if (!at) return reducer({ ...state, chat }, { type: 'finish', now: action.now });
        const back = resumed({ ...draft, at }, action.now);
        return { ...state, chat, tab: 'workout', session: { ...back, phase: 'work' }, notice: note(kind === 'lighter' ? 'What’s left is about a fifth lighter.' : 'Done. Just the essentials now.') };
      }
      const today = plannedOn(state, 0);
      if (!today) return { ...state, chat };
      const items = kind === 'lighter'
        ? today.items.map((i) => ({ ...i, sets: i.sets.map(lighter) }))
        : today.items.filter((i) => SHORT.includes(i.exerciseId)).map((i) => ({ ...i, sets: i.sets.slice(0, 2) }));
      return { ...state, chat, plan: state.plan.map((w) => (w.id === today.id && items.length ? { ...w, items } : w)), notice: note(kind === 'lighter' ? 'Today is about a fifth lighter.' : 'Today is about 20 minutes now.', { plan: state.plan }) };
    }
    default:
      return state;
  }
}

/** The screen name sent to a page that frames this app. */
export function screenName(state: State): string {
  if (state.tab === 'progress') return state.launch === 'history' ? 'history' : 'progress';
  if (state.tab !== 'workout') return state.tab;
  const phase = state.session?.phase;
  return phase === undefined ? 'workout-ready' : phase === 'work' ? 'workout' : phase === 'rest' ? 'rest' : phase === 'paused' ? 'paused' : 'finish';
}
