// One reducer for all ten arrangements. Only "Log set" records a set. A workout never starts from opening something: `open`
// shows what is in it and `begin` starts it. Every change keeps the state before it, so Undo puts back exactly that.
import { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import { dayName, FLOOR, fullName, month, PLAN, REST_SECONDS, SNACK, TODAY, type Day, type Length, type PlanMove, type Scenario } from './data';

export type Logged = { move: number; set: number; reps: number; kg: number };
export type Session = { date: number; moves: readonly PlanMove[]; length: Length; move: number; set: number; reps: number; kg: number; logged: Logged[]; /** Seconds of rest left, or null while a set is on. */ rest: number | null; seconds: number };
/** Where a change happened, so its note and Undo appear there. */
export type Place = 'day' | 'length' | 'time' | 'set' | 'body';
export type View = 'today' | 'preview' | 'workout' | 'snack' | 'finish';
export type State = {
  scenario: Scenario; days: Record<number, Day>; selected: number; view: View; session: Session | null;
  snack: { part: number; left: number; paused: boolean } | null; finished: { title: string; line: string; sets: number } | null;
  sore: string | null; tab: 'today' | 'plan' | 'coach' | 'progress'; note: { place: Place; text: string; before: State } | null;
};
export type Action =
  | { type: 'select'; date: number } | { type: 'move'; from: number; to: number } | { type: 'length'; length: Length } | { type: 'time'; time: number } | { type: 'away' } | { type: 'rest-day' } | { type: 'let-go'; date: number }
  | { type: 'sore'; part: string | null } | { type: 'open' } | { type: 'back' } | { type: 'begin' } | { type: 'resume' } | { type: 'reps'; by: number } | { type: 'kg'; by: number } | { type: 'log' } | { type: 'next' } | { type: 'go'; move: number }
  | { type: 'finish' } | { type: 'discard' } | { type: 'snack' } | { type: 'snack-next' } | { type: 'snack-pause' } | { type: 'snack-stop' } | { type: 'close-finish' } | { type: 'tick' } | { type: 'undo' } | { type: 'tab'; tab: State['tab'] };

/** The movements of a day at its length. Sore knees swap the squat and lunge out; a sore back swaps the hip hinge and row. */
export function movesOf(day: Day, sore: string | null): PlanMove[] {
  const list = (day.away ? FLOOR : PLAN).filter((m) => m.sets[day.length] > 0);
  const skip = sore === 'Knees' ? ['back-squat', 'reverse-lunge'] : sore === 'Back' ? ['romanian-deadlift', 'bent-over-row', 'back-squat'] : sore === 'Shoulders' ? ['bench-press', 'push-up'] : [];
  const kept = list.filter((m) => !skip.includes(m.id)), spare = [...PLAN, ...FLOOR].filter((m) => !skip.includes(m.id) && !kept.some((x) => x.id === m.id) && (m.kg === 0 || !day.away));
  // What is taken out is replaced by a movement that leaves that part alone, so the workout keeps its length.
  return list.map((m) => { if (!skip.includes(m.id)) return m; const s = spare.shift(); return s ? { ...s, sets: m.sets } : null; }).filter((m): m is PlanMove => !!m);
}
export const setsIn = (moves: readonly PlanMove[], length: Length) => moves.reduce((n, m) => n + m.sets[length], 0);
export const titleOf = (day: Day) => (day.away ? 'Strength without equipment' : 'Full-body strength');

const session = (s: State, date: number): Session => { const day = s.days[date], moves = movesOf(day, s.sore); return { date, moves, length: day.length, move: 0, set: 1, reps: moves[0].reps, kg: moves[0].kg, logged: [], rest: null, seconds: 0 }; };
export function start(scenario: Scenario): State {
  const s: State = { scenario, days: month(scenario), selected: TODAY, view: 'today', session: null, snack: null, finished: null, sore: null, tab: 'today', note: null };
  if (scenario === 'progress' || scenario === 'workout') { s.session = { ...session(s, TODAY), set: 2, logged: [{ move: 0, set: 1, reps: 10, kg: 40 }], seconds: 372 }; if (scenario === 'workout') s.view = 'workout'; }
  if (scenario === 'preview') s.view = 'preview';
  if (scenario === 'snack') { s.view = 'snack'; s.snack = { part: 0, left: SNACK[0].seconds, paused: false }; }
  if (scenario === 'finish') { s.view = 'finish'; s.finished = { title: 'Workout saved', line: '11 sets in 34 minutes', sets: 11 }; s.days[TODAY] = { ...s.days[TODAY], done: true }; }
  return s;
}
/** The next workout on or after a day that has not been done. */
export const nextWorkout = (s: State, from = TODAY): Day | undefined => Object.values(s.days).find((d) => d.date >= from && d.kind === 'workout' && !d.done);
export const missedDay = (s: State): Day | undefined => Object.values(s.days).find((d) => d.missed);
export const logged = (x: Session, move: number, set: number) => x.logged.find((l) => l.move === move && l.set === set);
/** Every set of the workout is logged. */
export const allDone = (x: Session) => x.logged.length >= setsIn(x.moves, x.length);

const day = (s: State, date: number, patch: Partial<Day>): Record<number, Day> => ({ ...s.days, [date]: { ...s.days[date], ...patch } });
const on = (date: number) => (date === TODAY ? 'today' : date === TODAY + 1 ? 'tomorrow' : fullName(date));
/** A set was logged, so the next one waits: the next set, or the next movement that still has sets. */
function advance(x: Session): Session {
  const free = (move: number) => { for (let set = 1; set <= x.moves[move].sets[x.length]; set += 1) if (!logged(x, move, set)) return set; return 0; };
  const order = x.moves.map((_, i) => (x.move + i) % x.moves.length), move = order.find((i) => free(i)); if (move === undefined) return { ...x, rest: null };
  return move === x.move ? { ...x, set: free(move), rest: REST_SECONDS } : { ...x, move, set: free(move), reps: x.moves[move].reps, kg: x.moves[move].kg, rest: REST_SECONDS };
}

export function reducer(s: State, a: Action): State {
  const note = (place: Place, text: string, next: Partial<State>): State => ({ ...s, ...next, note: { place, text, before: { ...s, note: null } } });
  const x = s.session, d = s.days[s.selected];
  switch (a.type) {
    case 'select': return a.date === s.selected ? s : { ...s, selected: a.date, note: null };
    case 'move': {
      const from = s.days[a.from], to = s.days[a.to]; if (a.from === a.to || from.kind !== 'workout' || from.done || to.done || a.to < TODAY) return s;
      const swap = to.kind === 'workout', days = { ...s.days, [a.from]: swap ? { ...to, date: a.from } : { ...from, kind: 'rest' as const, missed: false }, [a.to]: { ...from, date: a.to, missed: false } };
      return note('day', swap ? `Swapped with ${on(a.to)}` : `Moved to ${on(a.to)}`, { days, selected: a.to });
    }
    case 'length': return d.length === a.length ? s : note('length', `Now ${a.length} minutes`, { days: day(s, d.date, { length: a.length }) });
    case 'time': return d.time === a.time ? s : note('time', 'Time changed', { days: day(s, d.date, { time: a.time }) });
    case 'away': return note('body', d.away ? 'Back to the gym plan' : 'No equipment needed now', { days: day(s, d.date, { away: !d.away }) });
    case 'rest-day': return note('day', d.kind === 'rest' ? 'Workout added' : 'Now a rest day', { days: day(s, d.date, { kind: d.kind === 'rest' ? 'workout' : 'rest' }) });
    case 'let-go': return note('day', `${fullName(a.date)} let go`, { days: day(s, a.date, { missed: false, kind: 'rest' }) });
    case 'sore': return a.part === s.sore ? s : note('body', a.part ? `Easier on your ${a.part.toLowerCase()}` : 'Back to the usual plan', { sore: a.part });
    case 'open': return { ...s, view: 'preview', note: null, tab: 'today' };
    case 'back': return { ...s, view: 'today', note: null };
    case 'begin': return { ...s, session: session(s, s.selected), view: 'workout', note: null, tab: 'today' };
    case 'resume': return x ? { ...s, view: 'workout', selected: x.date, tab: 'today', note: null } : s;
    case 'reps': return x ? { ...s, session: { ...x, reps: Math.min(60, Math.max(1, x.reps + a.by)) } } : s;
    case 'kg': return x ? { ...s, session: { ...x, kg: Math.min(200, Math.max(0, x.kg + a.by * x.moves[x.move].step)) } } : s;
    case 'log': {
      if (!x || allDone(x) || logged(x, x.move, x.set)) return s; const m = x.moves[x.move];
      return note('set', `${m.name}, set ${x.set}: ${x.reps} reps, ${weightWord(x.kg)}`, { session: advance({ ...x, logged: [...x.logged, { move: x.move, set: x.set, reps: x.reps, kg: x.kg }] }) });
    }
    case 'next': return x ? { ...s, session: { ...x, rest: null } } : s;
    case 'go': { if (!x) return s; const m = x.moves[a.move], n = m.sets[x.length], free = Array.from({ length: n }, (_, i) => i + 1).find((set) => !logged(x, a.move, set)); return { ...s, session: { ...x, move: a.move, set: free ?? n, reps: m.reps, kg: m.kg, rest: null }, note: null }; }
    case 'finish': {
      if (!x || !x.logged.length) return x ? { ...s, session: null, view: 'today', note: null } : s; const n = x.logged.length, min = Math.max(1, Math.round(x.seconds / 60));
      return { ...s, session: null, view: 'finish', note: null, days: day(s, x.date, { done: true, kind: 'workout' }), finished: { title: 'Workout saved', line: `${n} ${n === 1 ? 'set' : 'sets'} in ${min} ${min === 1 ? 'minute' : 'minutes'}`, sets: n } };
    }
    case 'discard': return note('day', 'Workout closed', { session: null, view: 'today' });
    case 'snack': return { ...s, view: 'snack', tab: 'today', note: null, snack: { part: 0, left: SNACK[0].seconds, paused: false } };
    case 'snack-next': {
      if (!s.snack) return s; const part = s.snack.part + 1; if (part < SNACK.length) return { ...s, snack: { part, left: SNACK[part].seconds, paused: false } };
      return { ...s, snack: null, view: 'finish', days: day(s, TODAY, { snack: true }), finished: { title: 'Snack done', line: 'Three movements, about four minutes', sets: 0 } };
    }
    case 'snack-pause': return s.snack ? { ...s, snack: { ...s.snack, paused: !s.snack.paused } } : s;
    case 'snack-stop': return { ...s, snack: null, view: 'today' };
    case 'close-finish': return { ...s, view: 'today', finished: null, selected: TODAY };
    case 'tick': {
      if (s.view === 'workout' && x && !allDone(x)) return { ...s, session: { ...x, seconds: x.seconds + 1, rest: x.rest === null ? null : Math.max(0, x.rest - 1) } };
      return s.view === 'snack' && s.snack && !s.snack.paused && s.snack.left > 0 ? { ...s, snack: { ...s.snack, left: s.snack.left - 1 } } : s;
    }
    case 'undo': { if (!s.note) return s; const was = s.note.before; return { ...was, session: was.session && x ? { ...was.session, seconds: x.seconds } : was.session }; }
    case 'tab': return { ...s, tab: a.tab, note: null };
  }
}
const weightWord = (kg: number) => (kg === 0 ? 'bodyweight' : `${kg} kg`);

export type Today = {
  s: State; act: (a: Action) => void; /** The chosen day. */ day: Day; moves: PlanMove[]; sets: number; title: string; /** The state of a day in a word. */ word: (d: Day) => string;
};
export const wordOf = (d: Day) => (d.done ? 'Done' : d.missed ? 'Missed' : d.kind === 'rest' ? 'Rest' : `${d.length} min`);
export function useTodayState(scenario: Scenario): Today {
  const [s, act] = useReducer(reducer, scenario, start), running = s.view === 'workout' || s.view === 'snack';
  useEffect(() => { if (!running) return undefined; const id = setInterval(() => act({ type: 'tick' }), 1000); return () => clearInterval(id); }, [running]);
  return useMemo(() => { const day = s.days[s.selected], moves = movesOf(day, s.sore); return { s, act, day, moves, sets: setsIn(moves, day.length), title: titleOf(day), word: wordOf }; }, [s]);
}
export const TodayContext = createContext<Today | null>(null);
export const useToday = (): Today => { const t = useContext(TodayContext); if (!t) throw new Error('No Today state'); return t; };
export { dayName };
