import type { Entry, Profile, Session } from '../../../contract';
import { countOf, loadText } from '../model';

/** The first and last of some sets, by their order in the workout. */
export type Span = readonly [number, number];
export type Best = { title: string; detail: string; /** The sets of that exercise, by their order in the workout. */ sets: Span };

const same = (a: number, b: number) => Math.abs(a - b) < 0.01;
const heaviest = (entries: readonly Entry[]) => Math.max(...entries.map(entry => entry.kg));
const most = (entries: readonly Entry[], kg: number) => Math.max(...entries.filter(entry => same(entry.kg, kg)).map(entry => entry.reps));

/** The first exercise of this workout that beat everything saved before it: a heavier load, or more reps at the heaviest one. */
export function bestOf(session: Session, history: readonly Session[], unit: Profile['unit']): Best | undefined {
  const earlier = history.filter(item => item.id !== session.id && (item.savedAt ?? 0) < (session.savedAt ?? Infinity)).flatMap(item => item.entries);
  for (const move of session.plan.moves) {
    const of = (entries: readonly Entry[]) => entries.filter(entry => entry.moveId === move.id);
    const now = of(session.entries);
    const before = of(earlier);
    if (!now.length || !before.length) continue;
    const first = session.entries.findIndex(entry => entry.moveId === move.id);
    const sets: Span = [first, first + now.length - 1];
    const name = move.name.toLowerCase();
    const kg = heaviest(now);
    const past = heaviest(before);
    if (kg > past && !same(kg, past)) return { title: `Heaviest ${name} yet`, detail: `${loadText(kg, unit)}, up from ${loadText(past, unit)}`, sets };
    if (!same(kg, past)) continue;
    const reps = most(now, kg);
    const record = most(before, past);
    if (reps > record) return { title: `Best ${name} set yet`, detail: `${countOf(reps, 'rep')}${kg ? ` at ${loadText(kg, unit)}` : ''}, up from ${record}`, sets };
  }
  return undefined;
}
