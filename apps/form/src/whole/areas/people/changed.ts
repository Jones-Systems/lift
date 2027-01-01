// What a change did, as short before-and-after lines. It compares the facts themselves, so it can never say something that did not happen.
import { limitIds, limits, limitWord } from '../../core/care';
import { countSets, nameOf, plural, sayAmount, sayLoad } from '../../core/facts';
import { longDay, TODAY } from '../../core/dates';
import type { Facts, PlannedMove, Workout } from '../../core/types';

export type Change = { label: string; was?: string; now: string };
export type Changed = { title: string; rows: Change[] };
const day = (date: string) => (date === TODAY ? 'Today' : longDay(date));
/** "25 to 30 lb" */
const loads = (m: PlannedMove, units: 'lb' | 'kg') => { const all = m.sets.filter((s) => s.load); if (!all.length) return ''; const low = all.reduce((a, b) => (a.load! <= b.load! ? a : b)), high = all.reduce((a, b) => (a.load! >= b.load! ? a : b)); return low.load === high.load ? sayLoad(high, m.id, units) : `${sayLoad(low, m.id, units).split(' ')[0]} to ${sayLoad(high, m.id, units)}`; };

function liveRows(a: NonNullable<Facts['live']>, b: NonNullable<Facts['live']>, units: 'lb' | 'kg'): Changed | null {
  const x = a.moves[a.at], y = b.moves[b.at]; if (!x) return null;
  if (!y) return { title: a.name, rows: [{ label: 'Left out', now: nameOf(x.id) }, { label: 'Next', now: 'That was the last one' }] };
  const rows: Change[] = [], left = plural(y.sets.length - b.set, 'set');
  if (x.key !== y.key && !a.moves.some((m) => m.key === y.key)) return { title: 'This movement', rows: [{ label: 'Movement', was: nameOf(x.id), now: nameOf(y.id) }, { label: 'To do', now: left }] };
  if (x.key !== y.key) return { title: a.name, rows: [{ label: 'Left out', now: a.set ? `The rest of ${nameOf(x.id)}` : nameOf(x.id) }, { label: 'Next', now: nameOf(y.id) }] };
  if (a.draft.load !== b.draft.load) rows.push({ label: 'Weight', was: sayLoad(a.draft, x.id, units) || 'None', now: sayLoad(b.draft, x.id, units) || 'None' });
  if (sayAmount(a.draft) !== sayAmount(b.draft)) rows.push({ label: 'Amount', was: sayAmount(a.draft), now: sayAmount(b.draft) });
  if (x.sets.length !== y.sets.length) rows.push({ label: 'Sets', was: `${x.sets.length}`, now: `${y.sets.length}` });
  if (a.restFor !== b.restFor) rows.push({ label: 'Rest', was: `${a.restFor} sec`, now: `${b.restFor} sec` });
  return rows.length ? { title: nameOf(x.id), rows } : null;
}
function planRows(a: Workout, b: Workout, units: 'lb' | 'kg'): Change[] {
  const rows: Change[] = [], out = a.moves.filter((m) => !b.moves.some((n) => n.key === m.key && n.id === m.id)), added = b.moves.filter((m) => !a.moves.some((n) => n.key === m.key && n.id === m.id));
  if (a.date !== b.date) rows.push({ label: 'Day', was: day(a.date), now: day(b.date) });
  if (a.minutes !== b.minutes) rows.push({ label: 'Time', was: `${a.minutes}`, now: `${b.minutes} min` });
  if (a.moves.length !== b.moves.length) rows.push({ label: 'Movements', was: `${a.moves.length}`, now: `${b.moves.length}` });
  else if (countSets(a.moves) !== countSets(b.moves)) rows.push({ label: 'Sets', was: `${countSets(a.moves)}`, now: `${countSets(b.moves)}` });
  if (out.length) rows.push({ label: 'Left out', now: out.map((m) => nameOf(m.id)).join(', ') });
  if (added.length) rows.push({ label: out.length ? 'Instead' : 'Added', now: added.map((m) => nameOf(m.id)).join(', ') });
  for (const m of b.moves) { const was = a.moves.find((n) => n.key === m.key && n.id === m.id); if (was && was.sets.length === m.sets.length && loads(was, units) !== loads(m, units)) rows.push({ label: nameOf(m.id), was: loads(was, units), now: loads(m, units) }); }
  return rows;
}
export function differences(a: Facts, b: Facts): Changed | null {
  const units = a.profile.units;
  if (a.live && b.live && a.live !== b.live) return liveRows(a.live, b.live, units);
  const changed = b.workouts.map((w) => ({ w, was: a.workouts.find((x) => x.id === w.id) })).filter((x) => x.was && x.was !== x.w);
  const never = limitIds.filter((id) => limitWord(b, id) === 'cant' && limitWord(a, id) !== 'cant').map((id): Change => ({ label: 'Never offered', now: limits[id].name }));
  if (!changed.length) return never.length ? { title: 'What suits you', rows: never } : null;
  // The same swap in several workouts is one change to the plan.
  if (never.length || (changed.length > 1 && changed.every(({ w, was }) => w.date === was!.date))) { const all = (label: string) => [...new Set(changed.flatMap(({ w, was }) => planRows(was!, w, units).filter((x) => x.label === label).flatMap((x) => x.now.split(', '))))].join(', '), rows = ['Left out', 'Instead', 'Added'].map((label) => ({ label, now: all(label) })).filter((x) => x.now); return { title: 'Your plan', rows: [...never, ...rows] }; }
  const [first, ...rest] = changed, rows = planRows(first.was!, first.w, units);
  return rows.length ? { title: first.w.name, rows: [...rows, ...rest.flatMap(({ w, was }) => (was!.date !== w.date ? [{ label: w.name, was: day(was!.date), now: day(w.date) }] : []))] } : null;
}
