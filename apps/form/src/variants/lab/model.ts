// The one reducer behind both designs. Pure: every time comes in with the action. Viewing Workout never starts a session;
// only `start` does, and only the tap on Log records a set. Rest running out ends the rest and nothing else.
import type { ScreenId } from '../../types';
import {
  COACH_HELLO, FULL_BODY, MESSAGE_LIMIT, movement, replyFor, SNACKS,
  type CoachReply, type DayId, type MoveId, type Offer, type OfferId, type PlanItem, type SetSpec, type Workout,
} from './data';
import { HISTORY, snackEntry, workoutEntry, type Entry, type Filter, type LoggedMove, type Metric, type RangeId } from './progress';

export type Screen = ScreenId | 'history';
export const REST_SECONDS = 60;
export const REST_STEP = 15;
const SECOND = 1000;
const MINUTE = 60 * SECOND;

export type Cursor = { item: number; set: number };
export type Session = {
  title: string;
  items: PlanItem[];
  phase: 'work' | 'rest' | 'done';
  /** The set in front of you (0-based). During a rest it is what comes next, and it can be browsed back and forth. */
  at: Cursor;
  /** Recorded sets by `setId`. */
  logged: Record<string, SetSpec>;
  draft: SetSpec;
  startedAt: number;
  /** `next` is the set that follows this rest, however far ahead you look meanwhile. */
  rest: { endsAt: number; total: number; next: Cursor } | null;
  /** Clock and rest both stand still while paused. */
  pausedAt: number | null;
  /** Counts recorded sets, so a design can react once per set. `last` is the set just recorded. */
  beat: number;
  last: Cursor | null;
};
export type ChatEntry = { id: number; who: 'you' | 'coach'; text: string; offer?: Offer; /** What taking the offer did, in words. Set once it is taken. */ outcome?: string };
export type Notice = { id: number; text: string; undo: boolean };
export type State = {
  screen: Screen;
  day: DayId;
  workout: Workout;
  /** What Undo returns to after an edit. */
  before: Workout | null;
  session: Session | null;
  /** The workout just finished: while set, the design celebrates it. */
  finished: Entry | null;
  history: Entry[];
  /** The history entry shown open. */
  entry: string | null;
  cheered: string[];
  chat: ChatEntry[];
  /** The coach is about to answer `text`. */
  asking: string | null;
  range: RangeId;
  metric: Metric;
  filter: Filter;
  notice: Notice | null;
  /** The address's `state=`, so a design can open the matching sheet or row on arrival. */
  launch: string | null;
};

export type Action =
  | { type: 'go'; to: Screen }
  | { type: 'day'; day: DayId }
  | { type: 'start'; now: number }
  | { type: 'draft'; field: 'reps' | 'kg'; by: -1 | 1 }
  | { type: 'set-draft'; draft: Partial<SetSpec> }
  | { type: 'log'; now: number }
  | { type: 'browse'; by: -1 | 1 }
  /** Look at a set. During a rest this only looks; `start-here` begins it. */
  | { type: 'goto'; at: Cursor }
  | { type: 'rest-add'; seconds: number; now: number }
  /** Rest is over: the next set, wherever you were looking. */
  | { type: 'rest-end' }
  /** Begin the set you are looking at instead of the next one. */
  | { type: 'start-here' }
  | { type: 'pause'; now: number }
  | { type: 'resume'; now: number }
  | { type: 'finish'; now: number }
  | { type: 'leave' }
  | { type: 'close-finish'; to: Screen }
  | { type: 'snack'; id: string }
  | { type: 'cheer'; id: string }
  | { type: 'swap'; item: number; move: MoveId }
  | { type: 'edit-set'; item: number; set: number; patch: Partial<SetSpec> }
  | { type: 'add-set'; item: number }
  | { type: 'remove-set'; item: number }
  | { type: 'move-item'; item: number; by: -1 | 1 }
  | { type: 'remove-item'; item: number }
  | { type: 'add-item'; move: MoveId }
  | { type: 'undo-edit' }
  | { type: 'reset-workout' }
  | { type: 'ask'; text: string }
  | { type: 'answer' }
  | { type: 'offer'; id: OfferId; chat?: number; now: number }
  | { type: 'open-entry'; id: string | null }
  | { type: 'range'; range: RangeId }
  | { type: 'metric'; metric: Metric }
  | { type: 'filter'; filter: Filter }
  | { type: 'dismiss-notice' };

/* ---------------- reading ---------------- */

export const setId = (at: Cursor): string => `${at.item}:${at.set}`;
export const setCount = (items: readonly PlanItem[]): number => items.reduce((n, it) => n + it.sets.length, 0);
/** Friendly estimate, to the nearest five minutes. */
export const minutesFor = (items: readonly PlanItem[]): number => Math.max(5, Math.round((setCount(items) * 2.5 + items.length * 1.5) / 5) * 5);
export const positions = (items: readonly PlanItem[]): Cursor[] => items.flatMap((it, item) => it.sets.map((_, set) => ({ item, set })));
export const isLogged = (session: Session, at: Cursor): boolean => setId(at) in session.logged;
export const loggedCount = (session: Session): number => Object.keys(session.logged).length;
export const itemDone = (session: Session, item: number): boolean => session.items[item].sets.every((_, set) => isLogged(session, { item, set }));
export const elapsedSeconds = (session: Session, now: number): number => Math.max(0, Math.floor(((session.pausedAt ?? now) - session.startedAt) / SECOND));
export const restLeft = (session: Session, now: number): number => (session.rest ? Math.max(0, Math.ceil((session.rest.endsAt - (session.pausedAt ?? now)) / SECOND)) : 0);
/** The first unrecorded set after `from`, wrapping to any skipped one. Null when everything is recorded. */
export function nextOpen(session: Session, from: Cursor): Cursor | null {
  const all = positions(session.items);
  const start = all.findIndex((p) => p.item === from.item && p.set === from.set);
  for (let i = 1; i <= all.length; i += 1) {
    const p = all[(start + i) % all.length];
    if (!isLogged(session, p)) return p;
  }
  return null;
}
/** Resting, and looking at another set than the one that comes next. */
export const lookingAhead = (session: Session): boolean => session.phase === 'rest' && !!session.rest && setId(session.at) !== setId(session.rest.next);
export function neighbour(session: Session, by: -1 | 1): Cursor | null {
  const all = positions(session.items);
  return all[all.findIndex((p) => p.item === session.at.item && p.set === session.at.set) + by] ?? null;
}
export const clock = (seconds: number): string => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
};
/** "Bodyweight" whenever there is no weight, never "0 kg". */
export const weightText = (move: MoveId, kg: number): string => (kg === 0 ? 'Bodyweight' : `${kg} kg${movement(move).each ? ' each' : ''}`);
export const repsText = (move: MoveId, reps: number): string => (movement(move).timed ? `${reps} seconds` : reps === 1 ? '1 rep' : `${reps} reps`);
export const setText = (move: MoveId, set: SetSpec): string => `${repsText(move, set.reps)}, ${set.kg === 0 ? 'bodyweight' : weightText(move, set.kg)}`;
/** "3 sets · 8–10 reps · 12–14 kg", the short form a plan row shows closed. */
export function itemSummary(it: PlanItem): { sets: string; reps: string; weight: string } {
  const range = (list: number[]) => { const lo = Math.min(...list); const hi = Math.max(...list); return lo === hi ? `${lo}` : `${lo}–${hi}`; };
  const m = movement(it.move);
  const kg = it.sets.map((set) => set.kg);
  return {
    sets: it.sets.length === 1 ? '1 set' : `${it.sets.length} sets`,
    reps: `${range(it.sets.map((set) => set.reps))} ${m.timed ? 'seconds' : 'reps'}`,
    weight: Math.max(...kg) === 0 ? 'Bodyweight' : `${kg.includes(0) ? `Bodyweight to ${Math.max(...kg)}` : range(kg)} kg${m.each ? ' each' : ''}`,
  };
}
/** Matching sets in a row are said once. */
export function setRuns(sets: readonly SetSpec[]): { set: SetSpec; times: number }[] {
  const out: { set: SetSpec; times: number }[] = [];
  for (const set of sets) {
    const last = out.at(-1);
    if (last && last.set.reps === set.reps && last.set.kg === set.kg) last.times += 1; else out.push({ set, times: 1 });
  }
  return out;
}
/** What was recorded, in plan order, ready for a history entry. */
export function loggedMoves(session: Session): LoggedMove[] {
  return session.items.map((it, item) => ({ move: it.move, sets: it.sets.flatMap((_, set) => session.logged[setId({ item, set })] ?? []) })).filter((m) => m.sets.length > 0);
}

/* ---------------- writing ---------------- */

const cloneItems = (items: readonly PlanItem[]): PlanItem[] => items.map((it) => ({ ...it, sets: it.sets.map((set) => ({ ...set })) }));
const cloneWorkout = (w: Workout): Workout => ({ ...w, items: cloneItems(w.items) });
const clampReps = (n: number) => Math.min(99, Math.max(1, Math.round(n)));
const clampKg = (n: number) => Math.min(200, Math.max(0, Math.round(n * 2) / 2));
/** A step a dumbbell rack can follow: 1 kg up to 10, then 2 kg. Bodyweight is one step below the lightest. */
export const kgStep = (kg: number, by: -1 | 1): number => clampKg(kg + by * (kg + (by < 0 ? -0.5 : 0) >= 10 ? 2 : 1));
export const repStep = (move: MoveId, reps: number, by: -1 | 1): number => clampReps(reps + by * (movement(move).timed ? 5 : 1));

export function startSession(workout: Workout, now: number): Session {
  const items = cloneItems(workout.items);
  return {
    title: workout.title, items, phase: 'work', at: { item: 0, set: 0 }, logged: {}, draft: { ...items[0].sets[0] },
    startedAt: now, rest: null, pausedAt: null, beat: 0, last: null,
  };
}
const draftAt = (session: Session, at: Cursor): SetSpec => ({ ...(session.logged[setId(at)] ?? session.items[at.item].sets[at.set]) });

function logSet(session: Session, now: number): Session {
  const fixing = isLogged(session, session.at);
  const logged = { ...session.logged, [setId(session.at)]: { ...session.draft } };
  const base: Session = { ...session, logged, beat: session.beat + 1, last: session.at };
  const next = nextOpen(base, session.at);
  if (!next) return { ...base, phase: 'done', rest: null };
  const moved = { ...base, at: next, draft: draftAt(base, next) };
  // Correcting an earlier set never starts another rest; a rest already running carries on.
  if (fixing) return { ...moved, phase: base.rest && base.rest.endsAt > now ? 'rest' : 'work' };
  return { ...moved, phase: 'rest', rest: { endsAt: now + REST_SECONDS * SECOND, total: REST_SECONDS, next } };
}

/** Changes the session's remaining sets, or today's plan when nothing is under way. Recorded sets never change. */
function editItems(s: State, change: (items: PlanItem[]) => PlanItem[] | null, notice: string): State {
  if (s.session) {
    const items = change(cloneItems(s.session.items));
    if (!items || items.length === 0) return s;
    const session = { ...s.session, items };
    const open = nextOpen(session, { item: 0, set: -1 });
    const at = items[session.at.item]?.sets[session.at.set] && session.phase !== 'done' ? session.at : open ?? { item: 0, set: 0 };
    // An edit can finish the workout (the rest of it was dropped) or reopen it (a set was added).
    const phase = !open ? 'done' : session.phase === 'done' ? 'work' : session.phase;
    return { ...s, session: { ...session, at, phase, rest: open && session.rest ? { ...session.rest, next: isSet(session, session.rest.next) ? session.rest.next : open } : null, draft: draftAt(session, at) }, notice: note(s, notice, false) };
  }
  const items = change(cloneItems(s.workout.items));
  if (!items || items.length === 0) return s;
  return { ...s, before: s.workout, workout: { ...s.workout, items }, notice: note(s, notice, true) };
}
const isSet = (session: Session, at: Cursor) => !!session.items[at.item]?.sets[at.set] && !isLogged(session, at);
const note = (s: State, text: string, undo: boolean): Notice => ({ id: (s.notice?.id ?? 0) + 1, text, undo });
/** Only what can really be done right now is offered: no pause or stop without a workout, no swap once a set is written down. */
function fitting(s: State, reply: CoachReply): CoachReply {
  const session = s.session;
  if (!session && reply.offer?.id === 'stop') return { text: reply.text };
  if (!session && reply.offer?.id === 'breather') return { text: 'Thank you for saying so. Resting is a good choice, and your plan will keep. If you’d still like to move, we can make today lighter.', offer: { id: 'lighter', label: 'Make today lighter' } };
  if (reply.offer?.id !== 'swap') return reply;
  const item = session ? session.at.item : 0;
  const now = movement((session ? session.items : s.workout.items)[item].move);
  const { gentler } = now;
  if (gentler && untouched(s, item)) return { text: `Let’s change it, then. We can swap the ${now.name.toLowerCase()} for a ${movement(gentler).name.toLowerCase()}, which is gentler. If a pain is sharp or new, skip it today and check with someone you trust.`, offer: { id: 'swap', label: `Swap to ${movement(gentler).name.toLowerCase()}` } };
  return { text: 'Let’s change it, then. We can make it easier from here. If a pain is sharp or new, skip it today and check with someone you trust.', offer: { id: 'lighter', label: 'Make it easier from here' } };
}
const untouched = (s: State, item: number) => !s.session || !s.session.items[item].sets.some((_, set) => isLogged(s.session as Session, { item, set }));

const KEEP_SHORT: readonly number[] = [3, 2, 2];
function shorten(s: State): State {
  if (s.session) {
    const session = s.session;
    // Mid-workout: keep everything recorded and drop the movements not yet begun after the main three.
    const begun = session.items.reduce((last, it, i) => (it.sets.some((_, set) => isLogged(session, { item: i, set })) ? i + 1 : last), 0);
    return editItems(s, (items) => items.slice(0, Math.max(3, begun)), 'Shorter from here. Nice choice.');
  }
  return editItems(s, (items) => items.slice(0, 3).map((it, i) => ({ ...it, sets: it.sets.slice(0, KEEP_SHORT[i]) })), 'Today is now about 20 minutes.');
}
/** About a fifth less: less weight, or fewer repetitions where there is no weight to take off. */
function lighter(s: State): State {
  const soften = (set: SetSpec): SetSpec => (set.kg === 0 ? { ...set, reps: Math.max(1, Math.floor(set.reps * 0.8)) } : { ...set, kg: Math.max(1, clampKg(Math.floor(set.kg * 0.8))) });
  const session = s.session;
  return editItems(s, (items) => items.map((it, item) => ({
    ...it, sets: it.sets.map((set, i) => (session && isLogged(session, { item, set: i }) ? set : soften(set))),
  })), session ? 'The rest is about a fifth easier.' : 'Today is about a fifth lighter.');
}
function swapItem(s: State, item: number, move: MoveId): State {
  return editItems(s, (items) => {
    if (!items[item]) return null;
    const m = movement(move);
    items[item] = { key: `${move}-${items[item].key}`, move, sets: items[item].sets.map(() => ({ ...m.start })) };
    return items;
  }, `${movement(move).name} it is.`);
}

function finish(s: State, now: number): State {
  if (!s.session) return s;
  const moves = loggedMoves(s.session);
  if (moves.length === 0) return { ...s, session: null };
  const minutes = Math.max(1, Math.round(elapsedSeconds(s.session, now) / 60));
  const entry = workoutEntry(`n${s.history.length}`, s.session.title, 0, minutes, moves);
  return { ...s, session: null, finished: entry, history: [entry, ...s.history], entry: null };
}

/** Each offer does exactly what its label says, or nothing. */
function takeOffer(s: State, id: OfferId, now: number): State {
  const live = s.session;
  if (id === 'shorten') return shorten(s);
  if (id === 'lighter') return lighter(s);
  if (id === 'start') return reducer(s, { type: 'start', now });
  if (id === 'stop') return live ? finish({ ...s, screen: 'workout' }, now) : s;
  if (id === 'breather') {
    const on = live && reducer(s, { type: 'resume', now }).session;
    return on ? { ...s, screen: 'workout', session: { ...on, phase: 'rest', rest: { endsAt: now + 2 * MINUTE, total: 120, next: on.at } } } : s;
  }
  const item = live ? live.at.item : 0;
  const gentler = movement((live ? live.items : s.workout.items)[item].move).gentler;
  return gentler && untouched(s, item) ? swapItem(s, item, gentler) : lighter(s);
}

export function reducer(s: State, a: Action): State {
  const live = s.session;
  switch (a.type) {
    case 'go': return s.screen === a.to && !s.entry ? s : { ...s, screen: a.to, entry: null, notice: null, launch: null };
    case 'day': return s.day === a.day ? s : { ...s, day: a.day };
    case 'start': return { ...s, screen: 'workout', session: live ?? startSession(s.workout, a.now), finished: null, notice: null };
    case 'draft': {
      if (!live) return s;
      const move = live.items[live.at.item].move;
      const draft = a.field === 'reps' ? { ...live.draft, reps: repStep(move, live.draft.reps, a.by) } : { ...live.draft, kg: kgStep(live.draft.kg, a.by) };
      return { ...s, session: { ...live, draft } };
    }
    case 'set-draft': {
      if (!live) return s;
      return { ...s, session: { ...live, draft: { reps: clampReps(a.draft.reps ?? live.draft.reps), kg: clampKg(a.draft.kg ?? live.draft.kg) } } };
    }
    case 'log': return live && live.phase !== 'done' && live.pausedAt === null && (live.phase === 'work') ? { ...s, session: logSet(live, a.now) } : s;
    case 'browse': {
      const at = live && live.phase !== 'done' ? neighbour(live, a.by) : null;
      return live && at ? { ...s, session: { ...live, at, draft: draftAt(live, at) } } : s;
    }
    case 'goto': return live?.items[a.at.item]?.sets[a.at.set] ? { ...s, session: { ...live, phase: live.phase === 'rest' ? 'rest' : 'work', at: a.at, draft: draftAt(live, a.at) } } : s;
    case 'rest-add': {
      if (!live?.rest) return s;
      const from = live.pausedAt ?? a.now;
      const endsAt = Math.max(from, live.rest.endsAt + a.seconds * SECOND);
      return { ...s, session: { ...live, rest: { ...live.rest, endsAt, total: Math.max(live.rest.total + a.seconds, Math.ceil((endsAt - from) / SECOND), 1) } } };
    }
    case 'rest-end': {
      if (!live?.rest) return s;
      const at = live.phase === 'rest' ? live.rest.next : live.at;
      return { ...s, session: { ...live, phase: 'work', rest: null, at, draft: live.phase === 'rest' ? draftAt(live, at) : live.draft } };
    }
    // Changing a recorded set borrows a moment of the rest and goes back to it; beginning a new one ends it.
    case 'start-here': return live?.phase === 'rest' ? { ...s, session: { ...live, phase: 'work', rest: isLogged(live, live.at) ? live.rest : null } } : s;
    case 'pause': return live && live.pausedAt === null ? { ...s, session: { ...live, pausedAt: a.now } } : s;
    case 'resume': {
      if (!live || live.pausedAt === null) return s;
      const gap = a.now - live.pausedAt;
      return { ...s, session: { ...live, pausedAt: null, startedAt: live.startedAt + gap, rest: live.rest && { ...live.rest, endsAt: live.rest.endsAt + gap } } };
    }
    case 'finish': return finish(s, a.now);
    case 'leave': return { ...s, session: null, screen: 'today' };
    case 'close-finish': return { ...s, finished: null, screen: a.to, entry: a.to === 'history' ? s.finished?.id ?? null : null };
    case 'snack': {
      const snack = SNACKS.find((x) => x.id === a.id);
      if (!snack) return s;
      return { ...s, history: [snackEntry(`k${s.history.length}`, `${movement(snack.move).name}s`, 0, snack.minutes), ...s.history], notice: note(s, `${snack.minutes} minutes added to today.`, false) };
    }
    case 'cheer': return s.cheered.includes(a.id) ? s : { ...s, cheered: [...s.cheered, a.id] };
    case 'swap': return untouched(s, a.item) ? swapItem(s, a.item, a.move) : s;
    case 'edit-set': return editItems(s, (items) => {
      const set = items[a.item]?.sets[a.set];
      if (!set) return null;
      items[a.item].sets[a.set] = { reps: clampReps(a.patch.reps ?? set.reps), kg: clampKg(a.patch.kg ?? set.kg) };
      return items;
    }, 'Set updated.');
    case 'add-set': return editItems(s, (items) => { const it = items[a.item]; if (!it || it.sets.length >= 6) return null; it.sets.push({ ...it.sets[it.sets.length - 1] }); return items; }, 'One more set added.');
    case 'remove-set': return editItems(s, (items) => { const it = items[a.item]; if (!it || it.sets.length <= 1 || (live && isLogged(live, { item: a.item, set: it.sets.length - 1 }))) return null; it.sets.pop(); return items; }, 'One set removed.');
    case 'move-item': return live ? s : editItems(s, (items) => { const to = a.item + a.by; if (!items[a.item] || !items[to]) return null; [items[a.item], items[to]] = [items[to], items[a.item]]; return items; }, 'Order changed.');
    case 'remove-item': return live ? s : editItems(s, (items) => (items.length > 1 ? items.filter((_, i) => i !== a.item) : null), `${movement(s.workout.items[a.item]?.move ?? 'squat').name} removed.`);
    case 'add-item': return live ? s : editItems(s, (items) => [...items, { key: `${a.move}-${items.length}-${s.history.length}`, move: a.move, sets: [{ ...movement(a.move).start }, { ...movement(a.move).start }] }], `${movement(a.move).name} added.`);
    case 'undo-edit': return s.before && !live ? { ...s, workout: s.before, before: null, notice: note(s, 'Changed back.', false) } : s;
    case 'reset-workout': return live ? s : { ...s, before: s.workout, workout: cloneWorkout(FULL_BODY), notice: note(s, 'Back to the original workout.', true) };
    case 'ask': {
      const text = a.text.trim();
      if (!text || text.length > MESSAGE_LIMIT || s.asking) return s;
      return { ...s, asking: text, chat: [...s.chat, { id: s.chat.length, who: 'you', text }] };
    }
    case 'answer': {
      if (!s.asking) return s;
      const reply = fitting(s, replyFor(s.asking));
      return { ...s, asking: null, chat: [...s.chat, { id: s.chat.length, who: 'coach', text: reply.text, offer: reply.offer }] };
    }
    case 'offer': {
      const next = takeOffer(s, a.id, a.now);
      // The conversation says what happened, so no separate note is needed.
      const outcome = next.notice && next.notice !== s.notice ? `${next.notice.text}${next.notice.undo ? ' You can undo it in Plan.' : ''}` : 'Done.';
      return { ...next, notice: null, chat: next.chat.map((c) => (c.id === a.chat ? { ...c, outcome } : c)) };
    }
    case 'open-entry': return { ...s, screen: 'history', entry: a.id };
    case 'range': return { ...s, range: a.range };
    case 'metric': return { ...s, metric: a.metric };
    case 'filter': return { ...s, filter: a.filter };
    case 'dismiss-notice': return s.notice ? { ...s, notice: null } : s;
    default: return s;
  }
}

/** The state each address opens. `state=` values: workout active|resting|paused|last|finish, progress history|entry|empty. */
export function initialState(screen: ScreenId, launch: string | undefined, now: number): State {
  const s: State = {
    screen, day: 'wed', workout: cloneWorkout(FULL_BODY), before: null, session: null, finished: null, history: [...HISTORY], entry: null,
    cheered: [], chat: [{ id: 0, who: 'coach', text: COACH_HELLO }], asking: null, range: 'week', metric: 'kg', filter: 'All', notice: null, launch: launch ?? null,
  };
  if (screen === 'progress' && (launch === 'history' || launch === 'entry')) return { ...s, screen: 'history', entry: launch === 'entry' ? s.history.find((e) => e.kind === 'workout')?.id ?? null : null };
  if (screen === 'progress' && launch === 'empty') return { ...s, history: [] };
  if ((screen !== 'workout' && screen !== 'today') || !launch) return s;
  const log = (count: number, startedAgo: number): State => {
    let session = startSession(s.workout, now - startedAgo * MINUTE);
    for (let i = 0; i < count; i += 1) session = logSet(session, now);
    return { ...s, session };
  };
  const work = (state: State): State => reducer(state, { type: 'rest-end' });
  if (launch === 'active') return work(log(screen === 'today' ? 4 : 1, screen === 'today' ? 14 : 3));
  if (screen !== 'workout') return s;
  if (launch === 'resting') return log(4, 14);
  if (launch === 'paused') return reducer(work(log(4, 14)), { type: 'pause', now });
  if (launch === 'last') return work(log(10, 32));
  if (launch === 'finish') return finish(log(11, 34), now);
  return s;
}
