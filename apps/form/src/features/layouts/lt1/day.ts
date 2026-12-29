// What Today is about right now, in the few words every layout uses.
import { dayName, liftOf, longDay, setsIn, TODAY } from './data';
import { useApp } from './kit';
import type { Sheet } from './model';

export type Mode = 'ready' | 'going' | 'rest' | 'saved';
export function useDay() {
  const { s, act } = useApp(), kind = s.days[TODAY], sets = setsIn(s.plan), open = (sheet: Sheet) => () => act({ type: 'sheet', sheet });
  const mode: Mode = s.startedAt !== null ? 'going' : kind === 'done' ? 'saved' : kind === 'rest' ? 'rest' : 'ready', missed = s.days[5] === 'missed';
  const next = [8, 9, 10, 11, 12].find((d) => s.days[d] === 'planned') ?? 12, now = liftOf(s.plan[s.move].id);
  const title = mode === 'rest' ? 'Rest day' : mode === 'saved' ? 'Workout recorded' : s.first ? 'Your first workout' : 'Full-body strength';
  const line = mode === 'going' ? `${now.name}, set ${s.set + 1} of ${s.plan[s.move].sets}` : mode === 'rest' || mode === 'saved' ? `Next: ${longDay(next)}, 35 min` : missed ? 'Monday was not recorded. The week carries on from here.' : s.first ? 'Weights are a starting guess. Change any of them as you go.' : '';
  const main = mode === 'going' ? { label: 'Continue workout', go: () => act({ type: 'resume', now: Date.now() }) } : mode === 'rest' ? { label: 'Something short', go: open('snacks') } : mode === 'saved' ? { label: 'See sets', go: open('record') } : { label: 'Start', go: open('review') };
  const side = mode === 'going' ? { label: 'End it', go: () => act(s.log.length ? { type: 'finish' } : { type: 'close' }) } : mode === 'rest' ? { label: 'Train today', go: () => act({ type: 'train-today' }) } : mode === 'saved' ? null : { label: 'Change', go: open('change') };
  return { mode, title, line, main, side, sets, next: dayName(next), logged: s.log.length, missed, open };
}
