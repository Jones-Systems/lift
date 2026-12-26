// One local demo state for the T9 and T10 theme apps: tabs, plan edits, the workout session, history and the coach.
// Pure reducer plus a small provider. Nothing is sent anywhere or stored. Opening the Workout tab never starts a
// session: only `start` does, after the person has seen the workout's name and what is in it.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import type { ScreenId } from '../../types';
import {
  COACH_FALLBACK, COACH_FELL, COACH_FITS, COACH_HARDER, COACH_HELLO, COACH_NEXT, COACH_ROOM, COACH_SAFE, COACH_SORE, COACH_TINY, COACH_URGENT, EXERCISES, HISTORY, OPENERS, PAUSE_OPENERS, TODAY_ID, WORKOUTS,
  type Exercise, type HistoryRecord, type LoggedSet, type Opener, type PlanItem, type SetPlan, type Workout,
} from './data';

export const REST_SECONDS = 60;
export const REST_STEP = 15;
const MAX_SETS = 6;

export type Chat = { id: number; who: 'you' | 'coach'; text: string; offer?: Opener['offer'] };
export type Session = {
  workoutId: string;
  name: string;
  snack: boolean;
  minutes: number;
  items: PlanItem[];
  /** The set on screen. People can step back and forth freely; logged sets stay logged. */
  ex: number;
  set: number;
  draft: SetPlan;
  /** `${item key}:${set index}` → what was done. */
  log: Record<string, LoggedSet>;
  phase: 'active' | 'rest' | 'done';
  restEndsAt: number | null;
  restTotal: number;
  startedAt: number;
  pausedAt: number | null;
  pausedMs: number;
  /** Goes up by one with every logged set, so a screen can react exactly once. */
  beat: number;
  /** What was just logged, for the rest screen and announcements. */
  last: { ex: number; set: number } & LoggedSet | null;
};
export type Notice = { id: number; text: string; undo: boolean; /** Offers the way back to the workout under way. */ resume?: boolean };
export type State = {
  tab: ScreenId;
  /** Second-level screens inside a tab. */
  page: 'main' | 'history' | 'record';
  recordId: string | null;
  dayId: string;
  /** The workout the Workout tab is asking about. Not a session. */
  chosenId: string;
  workouts: Record<string, Workout>;
  session: Session | null;
  history: HistoryRecord[];
  /** The record created by the last finish, until its celebration is left. */
  finishedId: string | null;
  chat: Chat[];
  notice: Notice | null;
  /** The one workout the last change touched, as it was before. */
  undo: Workout | null;
  /** Today's longer version, kept while today is shortened so it can always come back. */
  fullToday: Workout | null;
  /** The plan is being edited, where the message bar sits among the rows. */
  editing: boolean;
  serial: number;
};

export type Action =
  | { type: 'tab'; to: ScreenId }
  | { type: 'page'; page: State['page']; recordId?: string }
  | { type: 'day'; id: string }
  | { type: 'choose'; workoutId: string }
  | { type: 'start'; now: number }
  | { type: 'draft'; field: 'reps' | 'kg'; delta: number }
  | { type: 'log'; now: number }
  | { type: 'goto'; ex: number; set: number }
  | { type: 'step'; delta: -1 | 1 }
  | { type: 'rest-more'; seconds: number; now: number }
  | { type: 'rest-done' }
  | { type: 'pause'; now: number }
  | { type: 'resume'; now: number }
  | { type: 'swap-now'; exerciseId: string }
  | { type: 'finish'; now: number }
  | { type: 'leave-finish'; to: 'record' | 'today' }
  | { type: 'discard' }
  | { type: 'swap'; workoutId: string; key: string; exerciseId: string }
  | { type: 'edit-set'; workoutId: string; key: string; index: number; field: 'reps' | 'kg'; delta: number }
  | { type: 'add-set'; workoutId: string; key: string }
  | { type: 'remove-set'; workoutId: string; key: string; index: number }
  | { type: 'move'; workoutId: string; key: string; delta: -1 | 1 }
  | { type: 'remove'; workoutId: string; key: string }
  | { type: 'add'; workoutId: string; exerciseId: string }
  | { type: 'shorten' }
  | { type: 'lengthen' }
  | { type: 'editing'; on: boolean }
  | { type: 'undo' }
  | { type: 'dismiss-notice' }
  | { type: 'ask'; opener: Opener }
  | { type: 'say'; text: string };

export const kgStep = (kg: number, delta: number) => Math.max(0, Math.min(200, Math.round((kg + delta) * 2) / 2));
export const repStep = (reps: number, delta: number) => Math.max(1, Math.min(99, reps + delta));

const totalSets = (items: readonly PlanItem[]) => items.reduce((sum, entry) => sum + entry.sets.length, 0);
export const logKey = (entry: PlanItem, set: number) => `${entry.key}:${set}`;

export function sessionCounts(session: Session) {
  return { done: Object.keys(session.log).length, total: totalSets(session.items) };
}
/** Every set in order. */
export function sessionSteps(session: Session): { ex: number; set: number; done: boolean }[] {
  return session.items.flatMap((entry, ex) => entry.sets.map((_, set) => ({ ex, set, done: logKey(entry, set) in session.log })));
}
function nextOpen(session: Session): { ex: number; set: number } | null {
  const steps = sessionSteps(session);
  const here = steps.findIndex((step) => step.ex === session.ex && step.set === session.set);
  return [...steps.slice(here + 1), ...steps.slice(0, here + 1)].find((step) => !step.done) ?? null;
}
function place(session: Session, ex: number, set: number): Session {
  const entry = session.items[ex];
  const planned = session.log[logKey(entry, set)] ?? entry.sets[set];
  return { ...session, ex, set, draft: { reps: planned.reps, kg: planned.kg } };
}
export function elapsedSeconds(session: Session, now: number): number {
  return Math.max(0, Math.floor(((session.pausedAt ?? now) - session.startedAt - session.pausedMs) / 1000));
}
export function restLeft(session: Session, now: number): number {
  if (session.phase !== 'rest' || session.restEndsAt === null) return 0;
  return Math.max(0, Math.ceil((session.restEndsAt - (session.pausedAt ?? now)) / 1000));
}

const SHORT = { minutes: 20, moves: 3, sets: 2 } as const;
export const isShort = (state: State) => state.workouts.full.minutes <= SHORT.minutes;
/** What today would really take with everything back in. */
export const longMinutes = (state: State) => reducer(state, { type: 'lengthen' }).workouts.full.minutes;
/** Whether the coach's gentler swap is already in today's workout. */
export const bridgeIn = (state: State) => state.workouts.full.items.some((entry) => entry.exerciseId === 'glute-bridge');
export const squatKey = (state: State) => state.workouts.full.items.find((entry) => entry.exerciseId === 'goblet-squat')?.key;
/** A workout with other sets in it takes a different time, so its minutes follow its sets. */
function withItems(state: State, workout: Workout, items: PlanItem[]): State {
  const first = WORKOUTS.find((entry) => entry.id === workout.id) ?? workout;
  const pace = workout.id === 'full' && state.fullToday ? SHORT.minutes / (SHORT.moves * SHORT.sets) : first.minutes / totalSets(first.items);
  return { ...state, workouts: { ...state.workouts, [workout.id]: { ...workout, items, minutes: Math.max(1, Math.round(totalSets(items) * pace)) } } };
}
function editItem(state: State, workoutId: string, key: string, change: (entry: PlanItem) => PlanItem): State {
  const workout = state.workouts[workoutId];
  if (!workout) return state;
  return withItems(state, workout, workout.items.map((entry) => (entry.key === key ? change(entry) : entry)));
}
/** A swapped move keeps its set count and reps, and starts from a gentle weight that suits it. */
function swapped(entry: PlanItem, exerciseId: string): PlanItem {
  const from = EXERCISES[entry.exerciseId];
  const to = EXERCISES[exerciseId];
  const reps = (set: SetPlan) => (to.timed === from.timed ? set.reps : to.timed ? 20 : 10);
  const kg = (set: SetPlan) => (to.load === 'none' ? 0 : set.kg || 6);
  return { ...entry, exerciseId, sets: entry.sets.map((set) => ({ reps: reps(set), kg: kg(set) })) };
}
const note = (state: State, text: string, undo: boolean, resume = false): Pick<State, 'notice' | 'serial'> => ({ notice: { id: state.serial + 1, text, undo, resume }, serial: state.serial + 1 });

export function newSession(workout: Workout, now: number): Session {
  const first = workout.items[0].sets[0];
  return {
    workoutId: workout.id, name: workout.name, snack: !!workout.snack, minutes: workout.minutes,
    items: workout.items.map((entry) => ({ ...entry, sets: entry.sets.map((set) => ({ ...set })) })),
    ex: 0, set: 0, draft: { ...first }, log: {}, phase: 'active', restEndsAt: null, restTotal: REST_SECONDS,
    startedAt: now, pausedAt: null, pausedMs: 0, beat: 0, last: null,
  };
}

/** Whole words only, most serious first, so "will" is never read as "ill" and an ordinary question never gets a warning. */
const HEARD: readonly [RegExp, Pick<Opener, 'reply' | 'offer'>][] = [
  [/\b(can[’']?t|cannot|can not|hard to|trouble|struggling to|difficulty|hurts to) (breath(e|ing)?|catch(ing)? my breath)\b|\bshort(ness)? of breath\b|\bbreathless\b/i, COACH_URGENT],
  [/\bheart\b.{0,20}\b(racing|pounding|fluttering|skipping|too fast)\b|\bpalpitations\b|\bnumb(ness)?\b|\b(passed|blacked) out\b|\bstroke\b/i, COACH_URGENT],
  [/\bchest\b.{0,24}\b(pains?|painful|tight|tightness|hurts?|hurting|pressure|heavy)\b|\b(pains?|tight|tightness|hurts?|pressure)\b.{0,24}\bchest\b/i, COACH_URGENT],
  [/\b(fell|fallen)\b(?! (asleep|behind|off))|\bhad a (bad )?fall\b/i, COACH_FELL],
  [/\bchest\b.{0,24}\b(sore|aches?|aching)\b|\b(feel(ing)?|felt|so|very|suddenly) weak\b|\bweakness\b/i, PAUSE_OPENERS[0]],
  [/\b(dizzy|dizziness|faint(ed)?|light[- ]?headed|shaky|unwell|ill|sick|nausea|nauseous|out of breath|not feeling (well|good|right))\b/i, PAUSE_OPENERS[0]],
  [/\bknees?\b/i, OPENERS[1]],
  [/\b(pain|painful|sore|hurts?|hurting|aches?|aching|stiff|injur(y|ed))\b/i, COACH_SORE],
  [/\b(tired|energy|exhausted|sleepy)\b/i, OPENERS[3]],
  [/\b(too easy|harder|heavier|more weight|challenge)\b/i, COACH_HARDER],
  [/\b(short on time|(no|not much|less|little) time|busy|quick|quicker|shorter)\b/i, OPENERS[0]],
  [/\b(swap|change|too hard|not working|isn[’']t working)\b/i, PAUSE_OPENERS[1]],
  [/\b(tomorrow|friday|sunday|next|week|plan)\b/i, COACH_NEXT],
  [/\bwhy\b/i, OPENERS[2]],
];
const SPOKEN: Record<string, number> = { two: 2, three: 3, five: 5, ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40 };
/** How long the person says they have, when they say so. */
function minutesSaid(text: string): number | null {
  const said = /\b(\d+|two|three|five|ten|fifteen|twenty|thirty|forty)[ -]?min(ute)?s?\b(?! ago)/i.exec(text)?.[1].toLowerCase();
  return said ? SPOKEN[said] ?? Number(said) : null;
}
export function listen(text: string): Pick<Opener, 'reply' | 'offer'> | null {
  const heard = HEARD.findIndex(([words]) => words.test(text));
  // Anything about how the person feels comes before the clock.
  const feeling = heard >= 0 && heard < HEARD.findIndex(([, answer]) => answer === COACH_HARDER);
  const minutes = feeling ? null : minutesSaid(text);
  if (minutes !== null) return minutes < SHORT.minutes ? COACH_TINY : minutes < WORKOUTS[0].minutes ? OPENERS[0] : COACH_ROOM;
  return heard >= 0 ? HEARD[heard][1] : null;
}
/** The reply as it is true right now. */
function answer(state: State, match: Pick<Opener, 'reply' | 'offer'>): Pick<Chat, 'text' | 'offer'> {
  if (match.offer === 'short' && isShort(state)) return { text: COACH_FITS, offer: match.offer };
  return { text: match.reply + (match === PAUSE_OPENERS[0] && state.session ? COACH_SAFE : ''), offer: match.offer };
}
/** A later edit is kept for good, so an older Undo steps aside instead of wiping it. */
const settled = (state: State): State => (state.undo ? { ...state, undo: null, notice: state.notice?.undo ? null : state.notice } : state);

export function reducer(state: State, action: Action): State {
  const session = state.session;
  switch (action.type) {
    case 'tab':
      return { ...state, tab: action.to, page: 'main', recordId: null, finishedId: action.to === 'workout' ? state.finishedId : null,
        notice: state.notice?.resume ? null : state.notice };
    case 'page':
      return { ...state, tab: 'progress', page: action.page, recordId: action.recordId ?? null };
    case 'day':
      return { ...state, dayId: action.id };
    case 'choose':
      // One workout at a time: the one under way keeps its place, and the person is told why.
      if (session && session.workoutId !== action.workoutId) return { ...state, ...note(state, 'Finish the workout under way first.', false, true) };
      return { ...state, tab: 'workout', page: 'main', chosenId: action.workoutId, finishedId: null };
    case 'start': {
      const workout = state.workouts[state.chosenId];
      return session || !workout?.items.length ? state : { ...state, tab: 'workout', page: 'main', finishedId: null, notice: null, session: newSession(workout, action.now) };
    }
    case 'draft': {
      if (!session) return state;
      const { reps, kg } = session.draft;
      const draft = action.field === 'reps' ? { reps: repStep(reps, action.delta), kg } : { reps, kg: kgStep(kg, action.delta) };
      return { ...state, session: { ...session, draft } };
    }
    case 'log': {
      if (!session || session.phase === 'done') return state;
      const entry = session.items[session.ex];
      const again = logKey(entry, session.set) in session.log;
      const logged: Session = {
        ...session, log: { ...session.log, [logKey(entry, session.set)]: { ...session.draft } },
        beat: session.beat + 1, last: { ex: session.ex, set: session.set, ...session.draft },
      };
      const next = nextOpen(logged);
      if (!next) return { ...state, session: { ...logged, phase: 'done', restEndsAt: null } };
      // Correcting an earlier set goes straight on to the next open one; there is nothing new to rest from.
      if (again) return { ...state, session: { ...place(logged, next.ex, next.set), phase: 'active', restEndsAt: null } };
      return { ...state, session: { ...place(logged, next.ex, next.set), phase: 'rest', restTotal: REST_SECONDS, restEndsAt: action.now + REST_SECONDS * 1000 } };
    }
    case 'goto':
      return session ? { ...state, session: { ...place(session, action.ex, action.set), phase: 'active', restEndsAt: null } } : state;
    case 'step': {
      if (!session) return state;
      const steps = sessionSteps(session);
      const here = steps.findIndex((step) => step.ex === session.ex && step.set === session.set);
      const to = steps[here + action.delta];
      return to ? { ...state, session: { ...place(session, to.ex, to.set), phase: 'active', restEndsAt: null } } : state;
    }
    case 'rest-more': {
      if (!session || session.phase !== 'rest' || session.restEndsAt === null) return state;
      const left = Math.max(0, session.restEndsAt - action.now);
      const next = Math.max(0, Math.min(300_000, left + action.seconds * 1000));
      return { ...state, session: { ...session, restEndsAt: action.now + next, restTotal: Math.max(session.restTotal, Math.ceil(next / 1000)) } };
    }
    case 'rest-done':
      return session?.phase === 'rest' ? { ...state, session: { ...session, phase: 'active', restEndsAt: null } } : state;
    case 'pause':
      return session && session.pausedAt === null ? { ...state, session: { ...session, pausedAt: action.now } } : state;
    case 'resume': {
      if (!session || session.pausedAt === null) return state;
      const away = action.now - session.pausedAt;
      return { ...state, session: { ...session, pausedAt: null, pausedMs: session.pausedMs + away, restEndsAt: session.restEndsAt === null ? null : session.restEndsAt + away } };
    }
    case 'swap-now': {
      if (!session) return state;
      const entry = session.items[session.ex];
      const kept = entry.sets.flatMap((_, set) => session.log[logKey(entry, set)] ?? []);
      const left = entry.sets.filter((_, set) => !(logKey(entry, set) in session.log));
      const fresh = swapped({ ...entry, key: `${entry.key}s${state.serial + 1}`, sets: left.length ? left : entry.sets.slice(-1) }, action.exerciseId);
      // Sets already done stay where they were; the new move takes over the sets still to come.
      const before = kept.length ? [{ ...entry, sets: kept }] : [];
      const items = [...session.items.slice(0, session.ex), ...before, fresh, ...session.items.slice(session.ex + 1)];
      const log = { ...Object.fromEntries(Object.entries(session.log).filter(([key]) => !key.startsWith(`${entry.key}:`))), ...Object.fromEntries(kept.map((set, index) => [logKey(entry, index), set])) };
      return { ...state, serial: state.serial + 1, session: { ...place({ ...session, items, log }, session.ex + before.length, 0), phase: 'active', restEndsAt: null } };
    }
    case 'finish': {
      if (!session) return state;
      const items = session.items.map((entry) => ({
        exerciseId: entry.exerciseId, sets: entry.sets.flatMap((_, set) => session.log[logKey(entry, set)] ?? []),
      })).filter((entry) => entry.sets.length > 0);
      if (!items.length) return state;
      const id = `h-${TODAY_ID}-${state.serial + 1}`;
      // A demo workout takes seconds; the record keeps the planned minutes, scaled by how much of it was done.
      const { done, total } = sessionCounts(session);
      const minutes = Math.max(1, Math.floor(elapsedSeconds(session, action.now) / 60), Math.round((session.minutes * done) / total));
      const record: HistoryRecord = { id, date: TODAY_ID, title: session.name, minutes, snack: session.snack, items };
      return { ...state, tab: 'workout', page: 'main', session: null, finishedId: id, history: [record, ...state.history], serial: state.serial + 1 };
    }
    case 'leave-finish':
      return action.to === 'record'
        ? { ...state, tab: 'progress', page: 'record', recordId: state.finishedId, finishedId: null }
        : { ...state, tab: 'today', page: 'main', finishedId: null };
    case 'discard':
      return { ...state, session: null, tab: 'today', page: 'main' };
    case 'swap': {
      const next = editItem(state, action.workoutId, action.key, (entry) => swapped(entry, action.exerciseId));
      return { ...next, undo: state.workouts[action.workoutId], ...note(state, `${EXERCISES[action.exerciseId].name} swapped in.`, true) };
    }
    case 'edit-set':
      return editItem(settled(state), action.workoutId, action.key, (entry) => ({ ...entry, sets: entry.sets.map((set, index) => (index !== action.index ? set
        : action.field === 'reps' ? { ...set, reps: repStep(set.reps, action.delta) } : { ...set, kg: kgStep(set.kg, action.delta) })) }));
    case 'add-set':
      return editItem(settled(state), action.workoutId, action.key, (entry) => (entry.sets.length >= MAX_SETS ? entry : { ...entry, sets: [...entry.sets, { ...entry.sets[entry.sets.length - 1] }] }));
    case 'remove-set':
      return editItem(settled(state), action.workoutId, action.key, (entry) => (entry.sets.length <= 1 ? entry : { ...entry, sets: entry.sets.filter((_, index) => index !== action.index) }));
    case 'move': {
      const workout = state.workouts[action.workoutId];
      const from = workout.items.findIndex((entry) => entry.key === action.key);
      const to = from + action.delta;
      if (from < 0 || to < 0 || to >= workout.items.length) return state;
      const items = [...workout.items];
      [items[from], items[to]] = [items[to], items[from]];
      return { ...settled(state), workouts: { ...state.workouts, [workout.id]: { ...workout, items } } };
    }
    case 'remove': {
      const workout = state.workouts[action.workoutId];
      const gone = workout.items.find((entry) => entry.key === action.key);
      if (!gone || workout.items.length <= 1) return state;
      return { ...withItems(state, workout, workout.items.filter((entry) => entry !== gone)), undo: workout, ...note(state, `${EXERCISES[gone.exerciseId].name} removed.`, true) };
    }
    case 'add': {
      const workout = state.workouts[action.workoutId];
      const exercise = EXERCISES[action.exerciseId];
      const set = { reps: exercise.timed ? 20 : 10, kg: exercise.load === 'none' ? 0 : 6 };
      const added = { key: `n${state.serial + 1}`, exerciseId: exercise.id, sets: [set, { ...set }] };
      return { ...withItems(state, workout, [...workout.items, added]), undo: workout, ...note(state, `${exercise.name} added.`, true) };
    }
    case 'shorten': {
      const workout = state.workouts.full;
      if (isShort(state)) return state;
      const long = state.fullToday ?? workout;
      const next = withItems({ ...state, fullToday: long }, workout, workout.items.slice(0, SHORT.moves).map((entry) => ({ ...entry, sets: entry.sets.slice(0, SHORT.sets) })));
      return { ...next, undo: workout, ...note(state, `Today is now ${next.workouts.full.minutes} minutes.`, true) };
    }
    case 'lengthen': {
      const long = state.fullToday;
      if (!long) return state;
      // Swaps and weights changed while it was short stay; the sets and moves left out come back.
      const now = state.workouts.full.items;
      const items = long.items.map((entry) => {
        const kept = now.find((other) => other.key === entry.key);
        if (!kept) return entry;
        const rest = entry.sets.slice(kept.sets.length);
        return { ...kept, sets: [...kept.sets, ...(kept.exerciseId === entry.exerciseId ? rest : rest.map(() => ({ ...kept.sets[kept.sets.length - 1] })))] };
      });
      const added = now.filter((entry) => !long.items.some((other) => other.key === entry.key));
      const back = withItems({ ...state, fullToday: null }, long, [...items, ...added]);
      return { ...back, undo: null, ...note(state, `Today is back to ${back.workouts.full.minutes} minutes.`, false) };
    }
    case 'editing':
      return { ...state, editing: action.on };
    case 'undo':
      return state.undo ? { ...state, workouts: { ...state.workouts, [state.undo.id]: state.undo }, undo: null,
        fullToday: state.undo === state.fullToday ? null : state.fullToday, ...note(state, 'Put back the way it was.', false) } : state;
    case 'dismiss-notice':
      return { ...state, notice: null };
    case 'ask':
      return { ...state, serial: state.serial + 2, chat: [...state.chat, { id: state.serial + 1, who: 'you', text: action.opener.label },
        { id: state.serial + 2, who: 'coach', ...answer(state, action.opener) }] };
    case 'say': {
      const text = action.text.trim();
      if (!text) return state;
      const match = [...OPENERS, ...PAUSE_OPENERS].find((opener) => opener.label.toLowerCase() === text.toLowerCase()) ?? listen(text);
      return { ...state, serial: state.serial + 2, chat: [...state.chat, { id: state.serial + 1, who: 'you', text },
        { id: state.serial + 2, who: 'coach', ...answer(state, match ?? { reply: COACH_FALLBACK }) }] };
    }
    default:
      return state;
  }
}

/** `?state=` names that open a screen part-way through, for previews. */
export const PREVIEW_STATES = ['active', 'rest', 'pause', 'last', 'finish', 'history', 'record', 'during'] as const;

export function launch(tab: ScreenId, preview?: string): State {
  const base: State = {
    tab, page: 'main', recordId: null, dayId: TODAY_ID, chosenId: 'full', workouts: Object.fromEntries(WORKOUTS.map((workout) => [workout.id, workout])),
    session: null, history: [...HISTORY], finishedId: null, chat: [{ id: 0, who: 'coach', text: COACH_HELLO }], notice: null, undo: null, fullToday: null, editing: false, serial: 0,
  };
  const now = Date.now();
  const logSome = (state: State, count: number) => {
    let next = reducer(state, { type: 'start', now: now - 9 * 60_000 });
    for (let done = 0; done < count; done += 1) next = reducer(next, { type: 'log', now });
    return next;
  };
  if (preview === 'history') return { ...base, tab: 'progress', page: 'history' };
  if (preview === 'record') return { ...base, tab: 'progress', page: 'record', recordId: base.history[1].id };
  if (preview === 'during') return { ...reducer(logSome(base, 5), { type: 'rest-done' }), tab };
  if (tab === 'workout' && preview === 'active') return reducer(logSome(base, 1), { type: 'rest-done' });
  if (tab === 'workout' && preview === 'rest') return logSome(base, 4);
  if (tab === 'workout' && preview === 'pause') return reducer(reducer(logSome(base, 4), { type: 'rest-done' }), { type: 'pause', now });
  if (tab === 'workout' && preview === 'last') return reducer(logSome(base, 12), { type: 'rest-done' });
  if (tab === 'workout' && preview === 'finish') return reducer(logSome(base, 13), { type: 'finish', now });
  return base;
}

/* ---------------- provider ---------------- */

type Demo = { state: State; act: (action: Action) => void };
const DemoContext = createContext<Demo | null>(null);

/** The name a page inside a preview frame reports; second-level screens and workout phases get their own. */
export function screenName(state: State): string {
  if (state.tab === 'progress' && state.page !== 'main') return state.page === 'history' ? 'history' : 'history-detail';
  if (state.tab === 'workout') {
    if (state.finishedId) return 'finish';
    if (!state.session) return 'workout-ready';
    if (state.session.pausedAt !== null) return 'pause';
    return state.session.phase === 'rest' ? 'rest' : state.session.phase === 'done' ? 'finish-review' : 'workout';
  }
  return state.tab;
}
/** Tells the page around a preview frame which screen is showing. Only a fixed screen name is sent. */
function report(screen: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || window.parent === window) return;
  const message = { type: 'form-preview:screen', screen };
  window.parent.postMessage(message, '*');
  // The Theme Studio nests one frame deeper, so the outermost page hears it too.
  if (window.top && window.top !== window.parent) window.top.postMessage(message, '*');
}

export function DemoProvider({ tab, preview, onScreenChange, children }: {
  tab: ScreenId; preview?: string; onScreenChange?: (screen: string) => void; children: ReactNode;
}) {
  const [state, dispatch] = useReducer(reducer, undefined, () => launch(tab, preview));
  const name = screenName(state);
  useEffect(() => { report(name); }, [name]);
  const shown = useRef(state.tab);
  useEffect(() => {
    if (shown.current === state.tab) return;
    shown.current = state.tab;
    onScreenChange?.(state.tab);
  }, [state.tab, onScreenChange]);
  const act = useCallback((action: Action) => {
    dispatch(action);
    if (Platform.OS === 'web') return;
    if (action.type === 'log') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    else if (action.type === 'finish') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (action.type === 'draft' || action.type === 'day' || action.type === 'edit-set') void Haptics.selectionAsync();
  }, []);
  const value = useMemo(() => ({ state, act }), [state, act]);
  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo(): Demo {
  const demo = useContext(DemoContext);
  if (!demo) throw new Error('useDemo needs a DemoProvider');
  return demo;
}

/** The current time, refreshed every `everyMs` while `running`. */
export function useNow(running: boolean, everyMs = 250): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(timer);
  }, [running, everyMs]);
  return now;
}

/* ---------------- words ---------------- */

export const mmss = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
export const kgText = (exercise: Exercise, kg: number) => (kg === 0 ? 'bodyweight' : `${kg} kg${exercise.load === 'each' ? ' each' : ''}`);
export const repsText = (exercise: Exercise, reps: number) => (exercise.timed ? `${reps} seconds` : plural(reps, 'rep'));
export const setText = (exercise: Exercise, set: SetPlan) => `${repsText(exercise, set.reps)}, ${kgText(exercise, set.kg)}`;
/** "3 sets, 8–10 reps" for a closed plan row. */
export function itemText(entry: PlanItem): string {
  const exercise = EXERCISES[entry.exerciseId];
  const span = (values: number[]) => { const low = Math.min(...values); const high = Math.max(...values); return low === high ? `${low}` : `${low}–${high}`; };
  const kg = entry.sets.map((set) => set.kg);
  const weight = Math.max(...kg) === 0 ? 'bodyweight' : `${span(kg)} kg${exercise.load === 'each' ? ' each' : ''}`;
  return `${plural(entry.sets.length, 'set')} · ${span(entry.sets.map((set) => set.reps))} ${exercise.timed ? 'seconds' : 'reps'} · ${weight}`;
}
export const workoutSets = (workout: Pick<Workout, 'items'>) => totalSets(workout.items);
export const announce = (text: string) => AccessibilityInfo.announceForAccessibility(text);
