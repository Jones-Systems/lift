// One state for all ten Today layouts, as plain functions, so every version behaves the same and can be tested without a screen.
import { clockOf, dayName, EVENTS, GROUPS, liftOf, longDay, minutesOf, MONTH, NOW, planFor, platesFor, setsIn, SNACKS, TODAY, WEEK, type DayKind, type Entry, type Group, type MoveId } from './data';

export type StateName = 'ready' | 'going' | 'rest' | 'missed' | 'first' | 'snack' | 'done';
export const STATE_NAMES: readonly StateName[] = ['ready', 'going', 'rest', 'missed', 'first', 'snack', 'done'];
export type Phase = 'today' | 'work' | 'done' | 'snack';
export type Logged = { move: MoveId; set: number; reps: number; kg: number };
export type Sheet = null | 'review' | 'change' | 'calendar' | 'coach' | 'record' | 'snacks' | 'help';
export type Say = { who: 'coach' | 'me'; text: string };
export type State = {
  phase: Phase; sheet: Sheet; first: boolean;
  days: Record<number, DayKind>; picked: number;
  minutes: number; plan: Entry[]; /** When the workout is meant to start, in minutes from midnight. */ at: number;
  /** Where the workout is: an exercise and a set, both from 0. */ move: number; set: number; reps: number; kg: number; log: Logged[];
  rest: { ends: number; total: number } | null; startedAt: number | null; pausedAt: number | null;
  snack: { id: string; ends: number; left: number | null } | null; snacksDone: string[];
  notice: { text: string; place: Place } | null; back: State | null; chat: Say[];
};
/** Where on the screen a change happened, so its message can stand there. */
export type Place = 'plan' | 'week' | 'log' | 'snack' | 'chat' | 'time';

export type Action =
  | { type: 'sheet'; sheet: Sheet } | { type: 'pick'; date: number }
  | { type: 'minutes'; minutes: number } | { type: 'swap'; index: number } | { type: 'drop'; index: number } | { type: 'at'; at: number }
  | { type: 'move-to'; date: number } | { type: 'make-rest' } | { type: 'train-today' } | { type: 'let-go'; date: number }
  | { type: 'start'; now: number } | { type: 'goto'; move: number } | { type: 'step'; field: 'reps' | 'kg'; by: -1 | 1 } | { type: 'log'; now: number } | { type: 'unlog' } | { type: 'end-rest' } | { type: 'more-rest' }
  | { type: 'pause'; now: number } | { type: 'leave' } | { type: 'resume'; now: number } | { type: 'finish' } | { type: 'close' }
  | { type: 'snack'; id: string; now: number } | { type: 'snack-pause'; now: number } | { type: 'snack-end'; done: boolean }
  | { type: 'ask'; text: string } | { type: 'undo' };

const REST_S = 90;
const WEEKLY: Record<number, DayKind> = { 1: 'rest', 2: 'done', 3: 'rest', 4: 'rest', 5: 'done', 6: 'rest', 7: 'planned', 8: 'rest', 9: 'planned', 10: 'open', 11: 'rest' };
function calendar(): Record<number, DayKind> {
  const out: Record<number, DayKind> = { ...WEEKLY };
  for (let d = 12; d <= MONTH.days; d += 1) { const w = (d + 2) % 7; out[d] = w === 0 || w === 2 || w === 4 ? 'planned' : 'rest'; }
  return out;
}

export function initial(name: StateName = 'ready', now = 0): State {
  const plan = planFor(35);
  const base: State = {
    phase: 'today', sheet: null, first: false, days: calendar(), picked: TODAY, minutes: 35, plan, at: 10 * 60, move: 0, set: 0, reps: liftOf(plan[0].id).reps, kg: liftOf(plan[0].id).kg, log: [],
    rest: null, startedAt: null, pausedAt: null, snack: null, snacksDone: [], notice: null, back: null, chat: [],
  };
  if (name === 'first') { const days = calendar(); for (let d = 1; d < TODAY; d += 1) days[d] = 'open'; return retime({ ...base, first: true, days }, 20); }
  if (name === 'rest') return { ...base, days: { ...base.days, [TODAY]: 'rest', [TODAY + 1]: 'planned' } };
  if (name === 'missed') return { ...base, days: { ...base.days, 5: 'missed' } };
  if (name === 'going' || name === 'done') {
    let s = reduce(base, { type: 'start', now: now - (name === 'done' ? 34 : 11) * 60_000 }); const many = name === 'done' ? setsIn(plan) : 4;
    for (let i = 0; i < many; i += 1) s = { ...reduce(s, { type: 'log', now }), rest: null };
    if (name === 'done') return { ...s, back: null, notice: null };
    return { ...s, phase: 'today', back: null, notice: null, pausedAt: now };
  }
  if (name === 'snack') return reduce(base, { type: 'snack', id: 'push', now });
  return base;
}

const retime = (s: State, minutes: number): State => aim({ ...s, minutes, plan: planFor(minutes) }, 0, 0);
/** Points the controls at a set, with the numbers it asks for. The weight last used for the movement stays. */
function aim(s: State, move: number, set: number): State {
  const l = liftOf(s.plan[move].id), used = [...s.log].reverse().find((x) => x.move === l.id);
  return { ...s, move, set, reps: l.reps, kg: used?.kg ?? l.kg };
}
export const isLogged = (s: State, move: number, set: number): Logged | undefined => s.log.find((x) => x.move === s.plan[move].id && x.set === set);
const doneOf = (s: State, move: number) => s.log.filter((x) => x.move === s.plan[move].id).length;
/** The next set not yet logged, starting with the movement you are in. */
function nextOpen(s: State): [number, number] | null {
  for (let i = 0; i < s.plan.length; i += 1) { const m = (s.move + i) % s.plan.length; for (let k = 0; k < s.plan[m].sets; k += 1) if (!isLogged(s, m, k)) return [m, k]; }
  return null;
}
export const complete = (s: State): boolean => s.plan.every((e, i) => doneOf(s, i) >= e.sets);
const keep = (s: State, next: State, place: Place, text: string): State => ({ ...next, back: { ...s, back: null, notice: null, sheet: null }, notice: { text, place } });
const quiet = (s: State): State => (s.notice || s.back ? { ...s, notice: null, back: null } : s);

export function reduce(s: State, a: Action): State {
  const going = s.startedAt !== null && s.phase !== 'done';
  switch (a.type) {
    case 'sheet': return { ...s, sheet: a.sheet };
    case 'pick': return a.date === s.picked ? s : { ...quiet(s), picked: a.date };
    case 'minutes': return going || a.minutes === s.minutes ? s : keep(s, retime(s, a.minutes), 'plan', `${a.minutes} min, ${setsIn(planFor(a.minutes))} sets`);
    case 'swap': { const e = s.plan[a.index], to = liftOf(e.id).swap; if (s.plan.some((x) => x.id === to) || doneOf(s, a.index)) return s; const n = { ...s, plan: s.plan.map((x, i) => (i === a.index ? { ...x, id: to } : x)) }; return keep(s, a.index === s.move ? aim(n, s.move, s.set) : n, 'plan', `${liftOf(to).name} instead of ${liftOf(e.id).name.toLowerCase()}`); }
    case 'drop': { if (s.plan.length < 2 || going) return s; const plan = s.plan.filter((_, i) => i !== a.index); return keep(s, aim({ ...s, plan, minutes: minutesOf(plan) }, 0, 0), 'plan', `${liftOf(s.plan[a.index].id).name} left out today`); }
    case 'at': { // A drag passes through many times; one Undo goes back to where the block stood before it.
      if (a.at === s.at) return s; const was = s.notice?.place === 'time' && s.back ? s.back : s; return a.at === was.at ? { ...quiet(s), at: a.at } : keep(was, { ...s, at: a.at }, 'time', `Moved to ${clockOf(a.at)}`);
    }
    case 'move-to': { if (going || a.date <= TODAY || s.days[a.date] === 'planned') return s; return keep(s, { ...s, sheet: null, days: { ...s.days, [TODAY]: 'rest', [a.date]: 'planned' }, picked: a.date }, 'week', `Moved to ${longDay(a.date)}`); }
    case 'make-rest': return going ? s : keep(s, { ...s, sheet: null, days: { ...s.days, [TODAY]: 'rest' }, picked: TODAY }, 'week', 'Today is a rest day');
    case 'train-today': return keep(s, { ...s, sheet: null, days: { ...s.days, [TODAY]: 'planned' }, picked: TODAY }, 'week', 'Workout added to today');
    case 'let-go': return keep(s, { ...s, days: { ...s.days, [a.date]: 'rest' }, picked: TODAY }, 'week', `${dayName(a.date)} is now a rest day`);
    case 'start': return { ...aim({ ...quiet(s), log: [] }, 0, 0), phase: 'work', sheet: null, startedAt: a.now, pausedAt: null, rest: null, picked: TODAY, days: { ...s.days, [TODAY]: 'planned' } };
    case 'goto': { if (a.move < 0 || a.move >= s.plan.length) return s; const open = Array.from({ length: s.plan[a.move].sets }, (_, k) => k).find((k) => !isLogged(s, a.move, k)); return { ...aim(quiet(s), a.move, open ?? s.plan[a.move].sets - 1), rest: null }; }
    case 'step': return a.field === 'reps' ? { ...s, reps: Math.min(50, Math.max(1, s.reps + a.by)) } : { ...s, kg: Math.max(liftOf(s.plan[s.move].id).bar ? 20 : 0, s.kg + a.by * liftOf(s.plan[s.move].id).step) };
    case 'log': {
      if (s.phase !== 'work' || isLogged(s, s.move, s.set)) return s;
      const n: State = { ...s, log: [...s.log, { move: s.plan[s.move].id, set: s.set, reps: s.reps, kg: s.kg }] }, next = nextOpen(n), said = `Set ${s.set + 1}: ${s.reps} × ${s.kg ? `${s.kg} kg` : 'bodyweight'}`;
      if (!next) return keep(s, { ...n, phase: 'done', rest: null }, 'log', said);
      return keep(s, { ...aim(n, next[0], next[1]), rest: { ends: a.now + REST_S * 1000, total: REST_S } }, 'log', said);
    }
    case 'unlog': case 'undo': return s.back ? { ...s.back, sheet: s.sheet === 'coach' ? 'coach' : null, chat: s.chat } : s;
    case 'end-rest': return s.rest ? { ...s, rest: null } : s;
    case 'more-rest': return s.rest ? { ...s, rest: { ends: s.rest.ends + 30_000, total: s.rest.total + 30 } } : s;
    case 'pause': return s.pausedAt !== null ? s : { ...s, pausedAt: a.now };
    case 'leave': return { ...quiet(s), phase: 'today', sheet: null, rest: null, pausedAt: s.pausedAt ?? Date.now() };
    case 'resume': { const gone = s.pausedAt === null ? 0 : a.now - s.pausedAt; return { ...quiet(s), phase: 'work', sheet: null, pausedAt: null, startedAt: (s.startedAt ?? a.now) + gone, rest: s.rest ? { ...s.rest, ends: s.rest.ends + gone } : null }; }
    case 'finish': return { ...quiet(s), phase: 'done', sheet: null, rest: null };
    case 'close': return { ...quiet(s), phase: 'today', sheet: null, startedAt: null, pausedAt: null, first: false, days: { ...s.days, [TODAY]: s.log.length ? 'done' : s.days[TODAY] }, picked: TODAY };
    case 'snack': { const k = SNACKS.find((x) => x.id === a.id); return k ? { ...quiet(s), phase: 'snack', sheet: null, snack: { id: k.id, ends: a.now + k.seconds * 1000, left: null } } : s; }
    case 'snack-pause': return s.snack ? { ...s, snack: s.snack.left === null ? { ...s.snack, left: s.snack.ends - a.now } : { ...s.snack, ends: a.now + s.snack.left, left: null } } : s;
    case 'snack-end': { if (!s.snack) return s; const k = SNACKS.find((x) => x.id === s.snack!.id)!, n: State = { ...s, phase: 'today', snack: null }; return a.done ? keep(n, { ...n, snacksDone: [...s.snacksDone, k.id] }, 'snack', `${k.name} recorded`) : n; }
    case 'ask': return answer(s, a.text);
    default: return s;
  }
}

/** The coach's offers. Each is a real change or a real answer from the plan on screen. */
export const offers = (s: State): string[] => (s.startedAt !== null && s.phase !== 'done' ? ['This feels heavy', 'Swap this one', 'What is on the bar?']
  : s.days[TODAY] === 'rest' ? ['Train today instead', 'Something short'] : s.days[5] === 'missed' ? ['I missed Monday', 'I have 20 minutes', 'Move it to tomorrow'] : ['I have 20 minutes', 'Move it to tomorrow', 'Why this order?']);
function answer(s: State, text: string): State {
  const q = text.toLowerCase(), l = liftOf(s.plan[s.move].id), going = s.startedAt !== null && s.phase !== 'done', minutes = Number(/(\d+)\s*min/.exec(q)?.[1] ?? NaN);
  const reply = (n: State, said: string): State => ({ ...n, chat: [...s.chat, { who: 'me', text }, { who: 'coach', text: said }] });
  if (going && /heavy|hard/.test(q)) { if (!l.kg) return reply(s, `${l.name} is bodyweight. Stop two reps short and log what you did.`); const down = reduce(s, { type: 'step', field: 'kg', by: -1 }); return reply({ ...down, back: { ...s, back: null, notice: null }, notice: { text: `${l.name}: ${down.kg} kg`, place: 'chat' } }, `Set to ${down.kg} kg, down from ${s.kg} kg.`); }
  if (/swap/.test(q)) { const n = reduce(s, { type: 'swap', index: s.move }); return n === s ? reply(s, `${l.name} has sets logged, so it stays for today.`) : reply(n, `${liftOf(n.plan[n.move].id).name} works the same muscles. It is in the plan now.`); }
  if (/on the bar|plates/.test(q)) { const p = platesFor(s.kg); return reply(s, l.bar ? (p.length ? `${s.kg} kg: ${p.join(' + ')} kg on each side of a 20 kg bar.` : 'The empty 20 kg bar.') : 'No bar for this one.'); }
  if (going) return reply(s, `You are on ${l.name}, set ${s.set + 1} of ${s.plan[s.move].sets}. I can lower the weight or swap the movement.`);
  if (/monday|missed/.test(q)) return reply(s, 'Nothing to make up. Today is the same workout, so the week carries on from here.');
  if (/train today/.test(q)) return reply(reduce(s, { type: 'train-today' }), `Done. ${s.minutes} min, ${setsIn(s.plan)} sets, today.`);
  if (/short|snack/.test(q)) return reply(s, 'Push-ups, lunges or calf raises. Two or three minutes, no equipment.');
  if (/tomorrow|move/.test(q)) { const n = reduce(s, { type: 'move-to', date: TODAY + 1 }); return n === s ? reply(s, 'Tomorrow already has a workout. Saturday is open.') : reply(n, 'Moved to tomorrow. Today is a rest day.'); }
  if (/order|why/.test(q)) return reply(s, 'Largest muscles first, while you are fresh. If time runs out, the last sets go first.');
  if (minutes >= 10 && minutes <= 60) { const n = reduce(s, { type: 'minutes', minutes }); return reply(n, `${setsIn(planFor(minutes))} sets in ${minutes} min. The first movements stay, the last ones go.`); }
  return reply(s, 'I can change how long it takes, the day, or a movement. Tell me the minutes you have.');
}

/* ---------------- numbers read from the state ---------------- */

/** Sets for each muscle group this week: recorded, and planned in all. */
export function weekLoad(s: State): Record<Group, { done: number; today: number; planned: number }> {
  const out = Object.fromEntries(GROUPS.map((g) => [g, { done: 0, today: 0, planned: 0 }])) as Record<Group, { done: number; today: number; planned: number }>;
  const add = (plan: readonly Entry[], f: (g: Group, sets: number) => void) => plan.forEach((e) => liftOf(e.id).groups.forEach((g) => f(g, e.sets)));
  const usual = planFor(35);
  for (const d of WEEK) { const kind = s.days[d]; if (d === TODAY) continue; if (kind === 'done') add(usual, (g, n) => { out[g].done += n; out[g].planned += n; }); if (kind === 'planned') add(usual, (g, n) => { out[g].planned += n; }); }
  if (s.days[TODAY] !== 'rest') add(s.plan, (g, n) => { out[g].planned += n; out[g].today += n; });
  s.log.forEach((x) => liftOf(x.move).groups.forEach((g) => { out[g].done += 1; out[g].today -= 1; }));
  return out;
}
export const volumeOf = (s: State): number => s.log.reduce((n, x) => n + x.reps * x.kg, 0);
export const plannedVolume = (s: State): number => s.plan.reduce((n, e) => { const l = liftOf(e.id); return n + e.sets * l.reps * l.kg; }, 0);
export const elapsedOf = (s: State, now: number): number => (s.startedAt === null ? 0 : Math.max(0, Math.floor(((s.pausedAt ?? now) - s.startedAt) / 1000)));
export const mmss = (seconds: number): string => `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.max(0, Math.floor(seconds)) % 60).padStart(2, '0')}`;
export const kgText = (kg: number): string => (kg ? `${kg} kg` : 'Bodyweight');
export const restLeft = (s: State, now: number): number => (s.rest ? Math.max(0, Math.ceil((s.rest.ends - (s.pausedAt ?? now)) / 1000)) : 0);
/** Free stretches between now and nine in the evening. */
export function gaps(): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = []; let at = NOW;
  for (const e of EVENTS) { if (e.from > at) out.push({ from: at, to: e.from }); at = Math.max(at, e.to); }
  return [...out, { from: at, to: 21 * 60 }];
}
export const fits = (at: number, minutes: number): boolean => gaps().some((g) => at >= g.from && at + minutes <= g.to);
