// The running workout's own clock, shared by the page and the seat (separate components with no common state):
// time spent, a pause, the rest between sets and a peek at another exercise. What was lifted lives in the app;
// this only keeps time. One workout runs at a time, so one small store is enough.
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { AppState, Block, SetItem } from '../model';

export type Rest = Readonly<{
  /** The set this rest follows, so stepping back knows what to undo. */
  after: string;
  startedAt: number;
  endsAt: number;
  totalMs: number;
}>;
export type Run = Readonly<{
  /** When this workout's clock would have read 0:00. */
  zero: number;
  /** Set while paused or finished: every clock reads as it did then. */
  heldAt: number | null;
  rest: Rest | null;
  /** An exercise being looked at that is not the current one. */
  viewing: string | null;
  lastLogged: string | null;
}>;

/** The sample workout is already 18:24 in. */
const SAMPLE_ELAPSED = 18 * 60 + 24;
const fresh = (elapsedSeconds: number): Run => ({ zero: Date.now() - elapsedSeconds * 1000, heldAt: null, rest: null, viewing: null, lastLogged: null });

let run: Run = fresh(SAMPLE_ELAPSED);
let known: readonly Block[] = [];
const listeners = new Set<() => void>();
const set = (next: Run) => { run = next; listeners.forEach((listener) => listener()); };
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const read = () => run;

export const useRun = () => useSyncExternalStore(subscribe, read, read);

/** Each set as this page first showed it, so a card the coach has changed can say what it was. */
type Plan = Pick<SetItem, 'move' | 'reps' | 'kg'>;
let first = new Map<string, Plan>();
export const firstSeen = (item: SetItem): Plan => first.get(item.id) ?? item;
/** A value someone has set themselves is theirs, not a change to point out. */
export const settle = (item: SetItem) => { first.set(item.id, item); };
const alike = (a: Plan, b: Plan) => a.move === b.move && a.reps === b.reps && a.kg === b.kg;

/** Coming back to the same workout keeps its time; a different one starts its own clock. */
export function openRun(app: AppState) {
  const { blocks, status } = app.workout;
  const same = blocks.some((block) => known.includes(block));
  const before = new Map(known.flatMap((block) => block.sets).map((item) => [item.id, item]));
  if (!same || status === 'ready') first = new Map();
  // What someone edited on another page is the new plan, not a change to point out here.
  blocks.flatMap((block) => block.sets).forEach((item) => {
    const was = before.get(item.id);
    if (!first.has(item.id) || !was || !alike(was, item)) first.set(item.id, item);
  });
  known = blocks;
  if (!same) set(fresh(status === 'active' ? SAMPLE_ELAPSED : 0));
}
export const rememberRun = (app: AppState) => { known = app.workout.blocks; };

export const startRun = () => set(fresh(0));
export const elapsedMs = (now: number) => Math.max(0, (run.heldAt ?? now) - run.zero);
/** Whole minutes spent on this workout so far: the finish page and the history both say this number. */
export const workedMinutes = () => Math.max(1, Math.round(elapsedMs(Date.now()) / 60000));
/** Time left in the rest, in ms, as it stands now or at the pause. */
export const restLeft = (rest: Rest, heldAt: number | null, now: number) => Math.max(0, rest.endsAt - (heldAt ?? now));

export function hold() { if (run.heldAt === null) set({ ...run, heldAt: Date.now() }); }
export function carryOn() {
  if (run.heldAt === null) return;
  const away = Date.now() - run.heldAt;
  const rest = run.rest ? { ...run.rest, startedAt: run.rest.startedAt + away, endsAt: run.rest.endsAt + away } : null;
  set({ ...run, zero: run.zero + away, heldAt: null, rest });
}

export function startRest(after: string, seconds: number) {
  const now = Date.now();
  set({ ...run, viewing: null, lastLogged: after, rest: { after, startedAt: now, endsAt: now + seconds * 1000, totalMs: seconds * 1000 } });
}
export const logged = (id: string) => set({ ...run, viewing: null, lastLogged: id, rest: null });
export function changeRest(seconds: number) {
  if (!run.rest) return;
  const from = Math.max(run.rest.endsAt, run.heldAt ?? Date.now());
  const endsAt = Math.max(run.heldAt ?? Date.now(), from + seconds * 1000);
  const totalMs = Math.max(run.rest.totalMs + seconds * 1000, endsAt - (run.heldAt ?? Date.now()));
  set({ ...run, rest: { ...run.rest, endsAt, totalMs } });
}
/** The set logged just before the rest that is running now. */
export const restingAfter = () => run.rest?.after ?? null;
export const endRest = () => { if (run.rest) set({ ...run, rest: null }); };
export const look = (blockId: string | null) => { if (run.viewing !== blockId) set({ ...run, viewing: blockId }); };

/** The time now, refreshed every `everyMs` while running. */
export function useNow(everyMs: number, running: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!running) return undefined;
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs, running]);
  return now;
}
