import { decodeSourcePerformance } from '../../api/trainingCodec';
import type { Draft, Entry, Move, Session } from '../port';

export function cursor(session: Session, focus: string | undefined, skipped: Set<string>) {
  const { moves } = session.routine;
  const counts = new Map<string, number>();
  for (const set of session.sets) counts.set(set.key, (counts.get(set.key) ?? 0) + 1);
  const start = moves.findIndex(move => move.key === focus);
  for (let offset = 0; offset < moves.length; offset++) {
    const move = moves[(Math.max(start, 0) + offset) % moves.length];
    if (!skipped.has(move.key) && (counts.get(move.key) ?? 0) < move.sets) return { move, needsSet: true };
  }
  return { move: moves[start] ?? moves[moves.length - 1], needsSet: false };
}

export function previous(history: Session[], exercise: string): Entry | null {
  for (const session of history) {
    const keys = new Set(session.routine.moves.filter(move => move.id === exercise).map(move => move.key));
    for (let i = session.sets.length - 1; i >= 0; i--) {
      if (keys.has(session.sets[i].key)) return session.sets[i];
    }
  }
  return null;
}

export function nextDraft(session: Session, move: Move) {
  let last: Entry | undefined;
  const used = new Set<number>();
  for (const set of session.sets) {
    if (set.key !== move.key) continue;
    used.add(set.number);
    if (!last || set.number > last.number) last = set;
  }
  // Sample sessions reuse empty slots. The account port allocates beyond hidden voids.
  let number = 1;
  while (used.has(number)) number++;
  const draft: Draft = {
    key: move.key, number,
    reps: last?.reps ?? move.reps, kg: last?.kg ?? move.kg,
    ...(last?.reported && { reported: last.reported }),
  };
  return { draft, number: Math.min(used.size + 1, move.sets) };
}

export function samePerformance(a: Draft, b: Entry) {
  if (a.reps !== b.reps || a.kg !== b.kg) return false;
  const x = a.reported, y = b.reported;
  if (!x || !y) return x === y;
  switch (x.state) {
    case 'knownValue': return y.state === x.state && y.value === x.value && y.unit === x.unit && y.basis === x.basis;
    case 'unknown': return y.state === x.state && y.confirmed === x.confirmed;
    case 'notApplicable': return y.state === x.state && y.reason === x.reason;
  }
}

export function valid(move: Move, draft: Draft): boolean {
  const { reps, kg, reported } = draft;
  if (draft.number > 100) return false;
  if (move.kind === 'source-practice' ? reps !== null
    : reps === null || !Number.isInteger(reps) || reps < 1 || reps > 100) return false;
  if (move.kind === 'unloaded') return kg === null || kg === 0;
  if (move.kind === 'weighted') return kg !== null && Number.isFinite(kg) && kg >= 0 && kg <= 500;
  if (kg !== null) return false;
  if (reported === undefined) return true;
  try {
    decodeSourcePerformance({ schema: 'form.source-performance/v2', load: reported,
      ...(reps === null ? { kind: 'controlled-practice' } : { kind: 'repetitions', reps }) });
    return true;
  } catch { return false; }
}
