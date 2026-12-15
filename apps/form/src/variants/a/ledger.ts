// Open Mat's recorded workouts as shared-ledger entries. Kept apart from model.ts so the reducer module needs
// nothing outside this direction at runtime.
import { isoFromLabel, type LoggedWorkout } from '../../features/shared/controls/model';
import { setsOf, type HistoryRecord } from './components';
import { MOVES } from './model';

const LEDGER_YEAR = 2026;

/** Each record's confirmed sets in plan order at the plan loads, dated from its "Mon, Oct 5" label. */
export function ledgerRecords(history: readonly HistoryRecord[]): LoggedWorkout[] {
  const order = MOVES.flatMap((m) => Array.from({ length: setsOf(m, 'full') }, () => m));
  return history.flatMap((record) => {
    const date = isoFromLabel(record.day, LEDGER_YEAR);
    if (!date) return [];
    const sets = order.slice(0, record.sets).map((m) => ({ exercise: m.name, reps: m.defReps, weight: m.kg }));
    return [{ id: record.id, date, title: record.partial ? 'Full-body strength, partial' : 'Full-body strength', minutes: record.min, sets }];
  });
}
