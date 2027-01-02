// What can happen to the shared facts, as plain functions. No screen changes a workout or a session in its own way.
import { movementById } from '../../movements/data/movements';
import { spotsFrom } from './care';
import { addDays, daysBetween, dayIds, monday, shortDate, TODAY } from './dates';
import type { Cue, DayId, DoneMove, Facts, FirstMove, FirstResult, Live, PlannedMove, Session, SetGoal, Workout } from './types';

export const nameOf = (id: string) => movementById[id]?.name ?? 'Movement';
/** Two weights, one in each hand. */
const each = (id: string) => /each/i.test(movementById[id]?.loadLabel ?? '');
export const perSide = (id: string) => !!movementById[id]?.perSide;
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

/* ---------------- saying a set ---------------- */

export const sayAmount = (s: SetGoal) => (s.secs !== undefined ? `${s.secs} sec` : plural(s.reps ?? 0, 'rep'));
/** Weights are kept in pounds. Whole pounds read as whole kilograms; one set in kilograms keeps its half. */
export const inKilos = (lb: number) => (Number.isInteger(lb) ? Math.round(lb / 2.205) : Math.round((lb / 2.205) * 2) / 2);
/** "25 lb", "20 lb each", or nothing for body weight. Never "0 lb". */
export const sayLoad = (s: SetGoal, id: string, units: 'lb' | 'kg' = 'lb') => (s.load === null || s.load === 0 ? '' : `${units === 'kg' ? inKilos(s.load) : s.load} ${units}${each(id) ? ' each' : ''}`);
/** "10 reps, 25 lb" */
export const saySet = (s: SetGoal, id: string, units: 'lb' | 'kg' = 'lb') => [sayAmount(s), sayLoad(s, id, units)].filter(Boolean).join(', ');
/** A whole movement in one line: "3 sets, 8 to 10 reps, 25 to 30 lb". */
export function sayMove(m: PlannedMove | DoneMove, units: 'lb' | 'kg' = 'lb'): string {
  const span = (list: number[]) => { const low = Math.min(...list), high = Math.max(...list); return low === high ? `${low}` : `${low} to ${high}`; };
  if (!m.sets.length) return 'No sets';
  const timed = m.sets[0].secs !== undefined, loads = m.sets.map((s) => s.load).filter((x): x is number => !!x);
  const weight = 'find' in m && m.find ? 'weight found in your first workout' : loads.length ? `${span(loads.map((x) => (units === 'kg' ? inKilos(x) : x)))} ${units}${each(m.id) ? ' each' : ''}` : '';
  return [plural(m.sets.length, 'set'), `${span(m.sets.map((s) => (timed ? s.secs : s.reps) ?? 0))} ${timed ? 'sec' : 'reps'}${perSide(m.id) ? ' each side' : ''}`, weight].filter(Boolean).join(', ');
}

/* ---------------- adding up ---------------- */

/** Pounds lifted in a set. A weight in each hand counts twice. */
export const lifted = (s: SetGoal, id: string) => (s.load ?? 0) * (s.reps ?? 0) * (each(id) ? 2 : 1);
export const totalLifted = (moves: readonly DoneMove[]) => moves.reduce((sum, m) => sum + m.sets.reduce((n, s) => n + lifted(s, m.id), 0), 0);
export const countSets = (moves: readonly { sets: readonly unknown[] }[]) => moves.reduce((n, m) => n + m.sets.length, 0);
/** The heaviest set, and the one with more reps when two weigh the same. Null when everything was body weight. */
export function heaviest(moves: readonly DoneMove[]): { id: string; set: SetGoal } | null {
  let best: { id: string; set: SetGoal } | null = null;
  for (const m of moves) for (const set of m.sets) if (set.load && (!best || set.load > best.set.load! || (set.load === best.set.load && (set.reps ?? 0) > (best.set.reps ?? 0)))) best = { id: m.id, set };
  return best;
}
/** The last time someone did a movement, with its real sets. */
export function lastTime(facts: Pick<Facts, 'sessions'>, id: string): { date: string; sets: SetGoal[]; session: string } | null {
  for (const s of facts.sessions) { const m = s.moves.find((x) => x.id === id); if (m?.sets.length) return { date: s.date, sets: m.sets, session: s.id }; }
  return null;
}
/** Every time someone did a movement, newest first. */
export const timesDone = (facts: Pick<Facts, 'sessions'>, id: string) => facts.sessions.flatMap((s) => s.moves.filter((m) => m.id === id).map((m) => ({ date: s.date, sets: m.sets, session: s.id })));
/** The same said out loud or in a chat: "Goblet squat, Jan 1. Set 1: 10 reps, 25 lb." */
export function sayLast(facts: Pick<Facts, 'sessions' | 'profile'>, id: string): string {
  const last = lastTime(facts, id); if (!last) return `${nameOf(id)}: nothing logged yet.`;
  return `${nameOf(id)}, ${shortDate(last.date)}.\n${last.sets.map((s, i) => `Set ${i + 1}: ${saySet(s, id, facts.profile.units)}`).join('\n')}`;
}

/* ---------------- the plan ---------------- */

export const workoutOn = (facts: Pick<Facts, 'workouts'>, date: string) => facts.workouts.find((w) => w.date === date);
export const todays = (facts: Pick<Facts, 'workouts'>) => workoutOn(facts, TODAY);
export const nextWorkout = (facts: Pick<Facts, 'workouts'>, after = TODAY) => [...facts.workouts].sort((a, b) => a.date.localeCompare(b.date)).find((w) => w.date > after && !w.done);
const edit = (facts: Facts, id: string, make: (w: Workout) => Workout): Facts => ({ ...facts, workouts: facts.workouts.map((w) => (w.id === id ? make(w) : w)) });

/** To another day. If that day has a workout that isn't done, the two change places. */
export function moveWorkout(facts: Facts, id: string, date: string): Facts {
  const moving = facts.workouts.find((w) => w.id === id), there = workoutOn(facts, date); if (!moving || moving.done || moving.date === date || there?.done) return facts;
  return { ...facts, workouts: facts.workouts.map((w) => (w.id === id ? { ...w, date } : w === there ? { ...w, date: moving.date } : w)) };
}
export const setTime = (facts: Facts, id: string, time?: string) => edit(facts, id, (w) => ({ ...w, time }));
let made = 0;
export const plannedFrom = (id: string): PlannedMove => {
  const start = movementById[id]?.start ?? { sets: 2, reps: 8 }, loaded = !!movementById[id] && !/body/i.test(movementById[id].loadLabel);
  return { key: `new-${(made += 1)}-${id}`, id, find: loaded || undefined, sets: Array.from({ length: start.sets }, () => (start.seconds ? { secs: start.seconds, load: null } : { reps: start.reps ?? 8, load: null })) };
};
export const addMove = (facts: Facts, workout: string, id: string) => edit(facts, workout, (w) => ({ ...w, moves: [...w.moves, carryLoad(facts, plannedFrom(id))] }));
export const removeMove = (facts: Facts, workout: string, key: string) => edit(facts, workout, (w) => ({ ...w, moves: w.moves.filter((m) => m.key !== key) }));
export const swapMove = (facts: Facts, workout: string, key: string, id: string, why?: string) => edit(facts, workout, (w) => ({ ...w, moves: w.moves.map((m) => (m.key === key ? { ...carryLoad(facts, plannedFrom(id)), key, why } : m)) }));
export const setSets = (facts: Facts, workout: string, key: string, sets: SetGoal[]) => edit(facts, workout, (w) => ({ ...w, moves: w.moves.map((m) => (m.key === key ? { ...m, sets } : m)) }));
export function shiftMove(facts: Facts, workout: string, key: string, by: -1 | 1): Facts {
  return edit(facts, workout, (w) => { const at = w.moves.findIndex((m) => m.key === key), to = at + by; if (at < 0 || to < 0 || to >= w.moves.length) return w; const moves = [...w.moves]; [moves[at], moves[to]] = [moves[to], moves[at]]; return { ...w, moves }; });
}
/** A movement someone has done before starts from the weight they used last. */
export function carryLoad(facts: Facts, m: PlannedMove): PlannedMove {
  const last = lastTime(facts, m.id); if (!last) return m;
  return { ...m, find: undefined, sets: m.sets.map((s, i) => ({ ...s, load: last.sets[Math.min(i, last.sets.length - 1)].load })) };
}
/** Twenty minutes: the first three movements, two sets each. */
export const shorten = (facts: Facts, id: string) => edit(facts, id, (w) => ({ ...w, minutes: 20, moves: w.moves.slice(0, 3).map((m) => ({ ...m, sets: m.sets.slice(0, 2) })) }));

/* ---------------- a workout under way ---------------- */

/** A short session rests 30 seconds at most, so it stays about a set a minute. */
export const SHORT_REST = 30;
const restOf = (facts: Facts, live: Live) => (live.snack ? Math.min(SHORT_REST, facts.prefs.rest) : facts.prefs.rest);
const goalNow = (live: Live): SetGoal => { const m = live.moves[live.at]; return m?.sets[Math.min(live.set, m.sets.length - 1)] ?? { reps: 8, load: null }; };
export const beginWorkout = (facts: Facts, w: Pick<Workout, 'name' | 'moves'> & { id: string | null; snack?: boolean }, now: number): Facts => {
  if (facts.live || facts.profile.onHold || !w.moves.length) return facts;
  const live: Live = { workoutId: w.id, name: w.name, snack: w.snack, moves: w.moves, at: 0, set: 0, phase: 'move', done: {}, draft: { ...w.moves[0].sets[0] }, seen: [], startedAt: now, pausedAt: null, restEnds: null, restFor: facts.prefs.rest };
  return { ...facts, live };
};
const withLive = (facts: Facts, make: (live: Live) => Live): Facts => (facts.live ? { ...facts, live: make(facts.live) } : facts);
/** Every set done, or skipped past the end. */
export const allDone = (live: Live) => live.at >= live.moves.length;
export const setsDone = (live: Live) => countSets(Object.values(live.done).map((sets) => ({ sets })));
export const setsPlanned = (live: Live) => countSets(live.moves);
const settle = (live: Live): Live => (allDone(live) ? live : { ...live, draft: { ...goalNow(live) } });
/** Saves the set in the draft, then rests, unless it was the last one. */
export const logSet = (facts: Facts, now: number): Facts => withLive(facts, (live) => {
  const m = live.moves[live.at]; if (!m || live.phase !== 'move') return live;
  const done = { ...live.done, [m.key]: [...(live.done[m.key] ?? []), { ...live.draft }] }, last = live.set + 1 >= m.sets.length;
  // Once a set is logged the movement counts as seen, however it was logged, so later sets open on the cues.
  const next = { ...live, done, seen: live.seen.includes(m.key) ? live.seen : [...live.seen, m.key], at: last ? live.at + 1 : live.at, set: last ? 0 : live.set + 1 }, kept = live.draft.load;
  if (allDone(next)) return { ...next, phase: 'move', restEnds: null };
  // The weight someone chose stays for the next set of the same movement, unless the plan asks for a different one.
  const goal = goalNow(next), planned = m.sets[live.set]?.load, draft = last || goal.load !== planned ? { ...goal } : { ...goal, load: kept };
  return { ...next, draft, phase: 'rest', restFor: restOf(facts, live), restEnds: now + restOf(facts, live) * 1000 };
});
export const endRest = (facts: Facts): Facts => withLive(facts, (live) => ({ ...live, phase: 'move', restEnds: null }));
export const moreRest = (facts: Facts, seconds: number): Facts => withLive(facts, (live) => (live.restEnds === null ? live : { ...live, restFor: live.restFor + seconds, restEnds: live.restEnds + seconds * 1000 }));
export const pause = (facts: Facts, now: number): Facts => withLive(facts, (live) => (live.pausedAt === null ? { ...live, pausedAt: now } : live));
export const resume = (facts: Facts, now: number): Facts => withLive(facts, (live) => { if (live.pausedAt === null) return live; const away = now - live.pausedAt; return { ...live, pausedAt: null, startedAt: live.startedAt + away, restEnds: live.restEnds === null ? null : live.restEnds + away }; });
export const setDraft = (facts: Facts, draft: Partial<SetGoal>): Facts => withLive(facts, (live) => ({ ...live, draft: { ...live.draft, ...draft } }));
export const markSeen = (facts: Facts, key: string): Facts => withLive(facts, (live) => (live.seen.includes(key) ? live : { ...live, seen: [...live.seen, key] }));
/** Changes one of the sets already logged. */
export const correctSet = (facts: Facts, key: string, index: number, set: SetGoal): Facts => withLive(facts, (live) => ({ ...live, done: { ...live.done, [key]: (live.done[key] ?? []).map((s, i) => (i === index ? set : s)) } }));
export const skipMove = (facts: Facts): Facts => withLive(facts, (live) => settle({ ...live, at: live.at + 1, set: 0, phase: 'move', restEnds: null }));
export const swapNow = (facts: Facts, id: string): Facts => withLive(facts, (live) => {
  const now = live.moves[live.at]; if (!now) return live;
  // Sets already done stay with the movement they were done on.
  const fresh = carryLoad(facts, plannedFrom(id)), left = Math.max(1, now.sets.length - live.set), next = { ...fresh, sets: Array.from({ length: left }, (_, i) => fresh.sets[Math.min(i, fresh.sets.length - 1)]) };
  const kept = live.set ? [{ ...now, sets: now.sets.slice(0, live.set) }] : [], moves = [...live.moves.slice(0, live.at), ...kept, next, ...live.moves.slice(live.at + 1)];
  return settle({ ...live, moves, at: live.at + kept.length, set: 0, phase: 'move', restEnds: null });
});
/** Every set still to come of this movement, a step lighter. */
export const lighterNow = (facts: Facts, step = 5): Facts => withLive(facts, (live) => {
  const ease = (s: SetGoal): SetGoal => ({ ...s, load: s.load ? Math.max(0, s.load - step) || null : s.load });
  return { ...live, draft: ease(live.draft), moves: live.moves.map((m, i) => (i === live.at ? { ...m, sets: m.sets.map((s, x) => (x >= live.set ? ease(s) : s)) } : m)) };
});
/** One set fewer of this movement. */
export const fewerNow = (facts: Facts): Facts => withLive(facts, (live) => {
  const m = live.moves[live.at]; if (!m) return live;
  if (live.set >= m.sets.length - 1) return settle({ ...live, moves: live.set ? live.moves.map((x, i) => (i === live.at ? { ...x, sets: x.sets.slice(0, live.set) } : x)) : live.moves, at: live.at + 1, set: 0, phase: 'move', restEnds: null });
  return { ...live, moves: live.moves.map((x, i) => (i === live.at ? { ...x, sets: x.sets.slice(0, -1) } : x)) };
});
export const minutesOf = (live: Live, now: number) => Math.max(1, Math.round(((live.pausedAt ?? now) - live.startedAt) / 60_000));
/** What was really logged, in order. */
export function doneMoves(live: Live): DoneMove[] {
  const out: DoneMove[] = [];
  // A movement left and picked up again later is still one movement in the log.
  for (const m of live.moves) { const sets = live.done[m.key], same = out.find((x) => x.id === m.id); if (same && sets) same.sets = [...same.sets, ...sets]; else if (sets?.length) out.push({ id: m.id, sets }); }
  return out;
}
/** Saves what was logged as a session. With nothing logged, there is nothing to save. */
export function finishWorkout(facts: Facts, now: number): Facts {
  const { live } = facts; if (!live) return facts; const moves = doneMoves(live); if (!moves.length) return { ...facts, live: null };
  const session: Session = { id: `s-new-${facts.sessions.length}`, date: TODAY, name: live.name, minutes: minutesOf(live, now), moves, snack: live.snack };
  // A weight found today is where the next workouts start.
  const found = (m: PlannedMove): PlannedMove => { const load = m.find ? moves.find((x) => x.id === m.id)?.sets.at(-1)?.load : undefined; return load ? { ...m, find: undefined, sets: m.sets.map((s) => ({ ...s, load })) } : m; };
  return { ...facts, live: null, sessions: [session, ...facts.sessions], workouts: facts.workouts.map((w) => (w.id === live.workoutId ? { ...w, done: session.id } : w.done ? w : { ...w, moves: w.moves.map(found) })) };
}
/** Saves something done away from the workout screen, such as sets told to a group. It counts as a short session. */
export const logDone = (facts: Facts, name: string, moves: DoneMove[], minutes: number): Facts => (moves.length ? { ...facts, sessions: [{ id: `s-new-${facts.sessions.length}`, date: TODAY, name, minutes, moves, snack: true }, ...facts.sessions] } : facts);
export const stopWorkout = (facts: Facts): Facts => ({ ...facts, live: null });

/* ---------------- cues ---------------- */

export const originalCues = (id: string): Cue[] => (movementById[id]?.cues ?? []).map((text) => ({ text }));
export const cuesFor = (facts: Pick<Facts, 'cues'>, id: string): Cue[] => facts.cues[id] ?? originalCues(id);
export const setCues = (facts: Facts, id: string, cues: Cue[] | null): Facts => { const next = { ...facts.cues }; if (cues) next[id] = cues; else delete next[id]; return { ...facts, cues: next }; };

/* ---------------- first launch ---------------- */

/** Which of `count` workouts a day gets. The next training day gets the first one, and every day keeps its own from week to week. */
export function turnOf(days: readonly DayId[], day: DayId, count: number): number {
  const from = monday(TODAY), ahead = (d: DayId) => (dayIds.indexOf(d) - daysBetween(from, TODAY) + 7) % 7, order = [...days].sort((x, y) => ahead(x) - ahead(y));
  return Math.max(0, order.indexOf(day)) % count;
}
/** A list from first launch as planned movements. Weights stay open. */
export const movesFrom = (key: string, list: readonly FirstMove[]): PlannedMove[] => list.filter((m) => movementById[m.id]).map((m) => ({
  key: `${key}-${m.id}`, id: m.id, why: m.why, find: !/body/i.test(movementById[m.id].loadLabel) || undefined,
  sets: Array.from({ length: m.sets }, (_, i) => { const amount = m.amounts?.[i] ?? m.amount; return m.unit === 'seconds' ? { secs: amount, load: null } : { reps: amount, load: null }; }),
}));
/** Turns an onboarding answer into the shared person and two weeks of plan. Weights stay open until the first workout. */
export function fromFirst(facts: Facts, r: FirstResult): Facts {
  const days = r.days.length ? r.days : (['wed', 'fri'] as const), first = monday(TODAY), turns: NonNullable<FirstResult['turns']> = r.turns?.length ? r.turns : [{ planName: r.planName, minutes: r.minutes, moves: r.moves }];
  const dates = [0, 7].flatMap((week) => days.map((d) => addDays(first, week + dayIds.indexOf(d)))).filter((d) => daysBetween(TODAY, d) >= 0).sort();
  // A day keeps its place from one week to the next. With nothing safe to do yet, there is no workout rather than an empty one.
  const turnOn = (date: string) => turns[turnOf(days, dayIds[daysBetween(first, date) % 7], turns.length)];
  const workouts = dates.map((date, i): Workout => { const turn = turnOn(date); return { id: `first-${i}`, name: turn.planName, date, minutes: turn.minutes, ...(turn.time ? { time: turn.time } : null), moves: movesFrom(`first-${i}`, turn.moves) }; }).filter((w) => w.moves.length);
  // A day that has its own plan for the other places keeps it under its workout.
  const own = Object.fromEntries(dates.flatMap((date, i) => { const list = turnOn(date).places; return list ? [[`first-${i}`, list]] : []; }));
  const areas: Facts['areas'] = { body: { sore: spotsFrom(r.sore ?? [], r.onHold || !!r.check), other: !!r.sore?.includes('other'), avoid: r.avoid ?? '' }, ...(r.remind === undefined ? null : { snacks: { workout: true, workoutAt: r.remind } }), ...(r.places || Object.keys(own).length ? { first: { place: r.place, places: r.places, own } } : null) };
  for (const [name, more] of Object.entries(r.areas ?? {})) areas[name] = { ...areas[name], ...more };
  return { ...facts, profile: { name: r.name, units: r.units, limits: r.limits ?? [], helped: r.helped ?? [], rather: r.rather ?? [], leaveOut: r.leaveOut, onHold: r.onHold }, areas, prefs: { ...facts.prefs, palette: r.palette ?? facts.prefs.palette, text: r.textSize ?? facts.prefs.text, calm: r.calm ?? facts.prefs.calm, rest: r.rest ?? facts.prefs.rest }, workouts, sessions: [], live: null, favorites: [], cues: {} };
}
