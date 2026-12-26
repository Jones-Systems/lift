import { useSyncExternalStore } from 'react';
import type { Action } from '../data/state';
import type { MoveId, PlannedMove, PlannedSet, Workout } from '../data/sample';
import { usualSets } from './planParts';

/** One movement being edited. `was` is its place in the saved workout, which is how a removal can be undone. */
export type Item = PlannedMove & { was: number };
type Draft = { now: Item[]; past: Item[][] };
/** Kept outside the screen, so turning to the other version does not lose an edit. */
const drafts = new Map<string, Draft>(), watchers = new Set<() => void>();
const put = (id: string, d: Draft | null) => { if (d) drafts.set(id, d); else drafts.delete(id); watchers.forEach(f => f()); };
const fresh = new Map<Workout, Draft>();
const saved = (w: Workout) => { if (!fresh.has(w)) fresh.set(w, { now: w.moves.map((m, was) => ({ ...m, was })), past: [] }); return fresh.get(w)!; };

export function useDraft(w: Workout) {
  const draft = useSyncExternalStore(f => { watchers.add(f); return () => watchers.delete(f); }, () => drafts.get(w.id), () => undefined) ?? saved(w);
  const change = (next: Item[]) => put(w.id, { now: next, past: [...draft.past, draft.now].slice(-40) });
  const at = (i: number, edit: (m: Item) => Item) => change(draft.now.map((m, k) => k === i ? edit(m) : m));
  return {
    items: draft.now, changed: draft.past.length > 0,
    sets: (i: number, sets: PlannedSet[]) => at(i, m => ({ ...m, sets })),
    swap: (i: number, move: MoveId) => at(i, m => ({ ...m, move, sets: usualSets(move, m.sets) })),
    order: (from: number, to: number) => { const next = [...draft.now]; next.splice(to, 0, ...next.splice(from, 1)); change(next); },
    remove: (i: number) => { if (draft.now.length > 1) change(draft.now.filter((_, k) => k !== i)); },
    undo: () => { if (draft.past.length) put(w.id, { now: draft.past[draft.past.length - 1], past: draft.past.slice(0, -1) }); },
    reset: () => put(w.id, null),
    /** Writes the edit to the workout, one plain action at a time. */
    save: (send: (a: Action) => void) => {
      const kept = new Set(draft.now.map(m => m.was)), workout = w.id;
      const list = w.moves.map((_, i) => i).filter(i => kept.has(i));
      for (let i = w.moves.length - 1; i >= 0; i -= 1) if (!kept.has(i)) send({ type: 'plan-remove', workout, move: i });
      draft.now.forEach((m, to) => { const from = list.indexOf(m.was); if (from !== to) { send({ type: 'plan-order', workout, from, to }); list.splice(to, 0, ...list.splice(from, 1)); } });
      draft.now.forEach((m, i) => {
        if (m.move !== w.moves[m.was].move) send({ type: 'plan-swap', workout, move: i, to: m.move });
        if (m.sets !== w.moves[m.was].sets) send({ type: 'plan-sets', workout, move: i, sets: m.sets });
      });
      put(w.id, null);
    },
  };
}
