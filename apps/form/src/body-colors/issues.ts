// The spots someone told Form about, each with this week's sets that help strengthen or support it.
// SAMPLE LINKS: the app doesn't say yet which movements support which spot. Not checked by a trainer or a clinician.
import { soreSpots, titlePlace, type Place } from '../whole/core/care';
import type { Facts } from '../whole/core/types';
import { TODAY, weekOf } from '../whole/core/dates';
import { dayOf } from './parts';

const supports: Partial<Record<Place, readonly string[]>> = {
  knee: ['glute-bridge', 'single-leg-bridge', 'side-leg-lift', 'hip-hinge', 'dumbbell-hinge', 'calf-raise'], hip: ['glute-bridge', 'bridge-march', 'side-leg-lift', 'dead-bug'], ankle: ['calf-raise', 'standing-march'],
  'lower-back': ['dead-bug', 'bird-dog', 'forearm-plank', 'knee-plank', 'glute-bridge'], neck: ['supported-row', 'bent-over-row', 'reverse-fly'], shoulders: ['supported-row', 'bent-over-row', 'reverse-fly'], 'upper-back': ['supported-row', 'bent-over-row', 'reverse-fly'],
};
export type Issue = { id: string; name: string; done: number; planned: number; aim: number; /** What counted, or what will. */ from: string[]; days: { date: string; done: number; plan: number }[] };
/** A spot that waits for a doctor is left out: nothing here should ask for more work on it. */
export function issuesOf(f: Facts): Issue[] {
  const week = weekOf(TODAY), asks = f.workouts.filter((w) => week.includes(w.date)).flatMap((w) => w.moves);
  return soreSpots(f).filter((x) => x.feel !== 'wait' && supports[x.place]).map((x) => {
    const good = supports[x.place]!, sets = (moves: readonly { id: string; sets: readonly unknown[] }[]) => moves.reduce((n, m) => n + (good.includes(m.id) ? m.sets.length : 0), 0), days = week.map((date) => { const d = dayOf(f, date); return { date, done: sets(d.done), plan: sets(d.plan) }; }), did = week.flatMap((d) => [...dayOf(f, d).done]).filter((m) => good.includes(m.id)), to = week.flatMap((d) => [...dayOf(f, d).plan]).filter((m) => good.includes(m.id));
    return { id: x.id, name: titlePlace(x), done: days.reduce((n, d) => n + d.done, 0), planned: days.reduce((n, d) => n + d.plan, 0), aim: sets(asks), from: [...new Set((did.length ? did : to).map((m) => m.id))].slice(0, 2), days };
  });
}
