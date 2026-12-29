// What the chosen day says and offers, in one place, so all ten arrangements give the same answer and only lay it out
// differently. `listed` is true where the movements are already in view, so the button may ask to start.
import { clockTime, dayName, fullName, SNACK, TODAY } from './data';
import { missedDay, nextWorkout, setsIn, titleOf, useToday } from './state';

export type Do = { id: string; label: string; run: () => void };
export type Lead = { kind: 'open' | 'done' | 'missed' | 'rest' | 'workout' | 'later' | 'past'; title: string; line: string; main: Do | null; others: Do[] };
const lower = (date: number) => (date === TODAY || date === TODAY + 1 ? dayName(date).toLowerCase() : fullName(date));

export function useLead(listed = false): Lead {
  const { s, act, day, sets } = useToday(), x = s.session, d = day.date, today = s.days[TODAY], next = nextWorkout(s, d + (day.kind === 'rest' ? 0 : 1)), missed = missedDay(s);
  const snack: Do = { id: 'snack', label: '4-minute snack', run: () => act({ type: 'snack' }) };
  const back: Do = { id: 'today', label: 'Back to today', run: () => act({ type: 'select', date: TODAY }) };
  const nextLine = next ? `Next workout ${lower(next.date)} at ${clockTime(next.time)}` : 'Nothing else is planned this month';
  if (x && x.date === d) { const m = x.moves[x.move]; return { kind: 'open', title: 'Your workout is open', line: `${m.name}, set ${x.set} of ${m.sets[x.length]}. ${x.logged.length} of ${setsIn(x.moves, x.length)} sets logged.`, main: { id: 'resume', label: 'Carry on', run: () => act({ type: 'resume' }) }, others: [{ id: 'discard', label: 'Close it', run: () => act({ type: 'discard' }) }] }; }
  if (day.done) return { kind: 'done', title: d === TODAY ? 'Done for today' : 'Workout done', line: d === TODAY ? nextLine : '11 sets, 35 minutes', main: d === TODAY ? null : back, others: d === TODAY ? [snack] : [] };
  if (day.missed || (d === TODAY && missed && day.kind === 'rest')) { const from = missed?.date ?? d; return {
    kind: 'missed', title: `${fullName(from)}’s workout is still here`, line: 'Do it today, or let it go. The rest of the week stays as it is.', main: { id: 'missed-today', label: 'Do it today', run: () => act({ type: 'move', from, to: TODAY }) },
    others: [{ id: 'let-go', label: 'Let it go', run: () => act({ type: 'let-go', date: from }) }, ...(d === TODAY ? [snack] : [])] }; }
  if (day.kind === 'rest') {
    if (d < TODAY) return { kind: 'past', title: 'Rest day', line: 'Nothing was planned', main: back, others: [] };
    const bring: Do[] = d === TODAY && next ? [{ id: 'bring', label: `Bring ${lower(next.date)}’s workout here`, run: () => act({ type: 'move', from: next.date, to: TODAY }) }] : [];
    return { kind: 'rest', title: 'Rest day', line: nextLine, main: d === TODAY ? snack : { id: 'add', label: 'Add a workout', run: () => act({ type: 'rest-day' }) }, others: bring };
  }
  const first = s.scenario === 'first' && d === TODAY, line = `${day.length} minutes, ${sets} sets, ${clockTime(day.time)}`;
  if (d > TODAY) return { kind: 'later', title: titleOf(day), line, main: today.done || x ? null : { id: 'do-today', label: today.kind === 'workout' ? 'Swap with today' : 'Do it today', run: () => act({ type: 'move', from: d, to: TODAY }) }, others: [{ id: 'rest', label: 'Make it a rest day', run: () => act({ type: 'rest-day' }) }] };
  return { kind: 'workout', title: first ? 'Your first workout' : titleOf(day), line: first ? `${day.length} minutes, ${sets} sets. Nothing recorded yet, so start light.` : line,
    main: listed ? { id: 'begin', label: 'Start workout', run: () => act({ type: 'begin' }) } : { id: 'open', label: 'See the workout', run: () => act({ type: 'open' }) },
    others: [{ id: 'tomorrow', label: 'Move to tomorrow', run: () => act({ type: 'move', from: TODAY, to: TODAY + 1 }) }, { id: 'rest', label: 'Rest today', run: () => act({ type: 'rest-day' }) }] };
}
/** Movements in one sentence. */
export const list = (moves: readonly { name: string }[]) => moves.map((m, i) => (i && m.name !== 'Romanian deadlift' ? m.name.toLowerCase() : m.name)).join(', ');
export const SNACK_WORDS = SNACK.map((p, i) => (i ? p.name.toLowerCase() : p.name)).join(', ');
