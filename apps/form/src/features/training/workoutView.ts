// Pure derivations for the workout screen (D3 §4.2): set chips, draft prefill, typed-entry parsing, rest status
// and the finish recap. No React and no react-native. Runtime imports come only from ./model and ./copy so a
// node test can load this file with the same transpile-and-inject loader as source-model.test.cjs.
import type { Exercise, PerformedSet, Preferences, WorkoutSession } from '../../api/domain';
import type { ChipState } from '../../variants/a/components';
import type { SetCommand } from './useWorkout';
import { TC } from './copy';
import { KG_PER_LB, formatNumber, kgFromDisplay, orderedOccurrences, plannedSets, sessionMinutes, sessionTotals, setsOf } from './model';

export type Draft = Readonly<{ reps: number; weightKg: number }>;
type Occ = WorkoutSession['occurrences'][number];
type QueuedAdd = Readonly<{
  setNumber: number; reps: number; weightKg: number;
  state: 'idle' | 'pending' | 'unknown' | 'conflict' | 'failed';
}>;

const MAX_REPS = 100;
const MAX_KG = 500;

/**
 * Text scale up to which the value tiles and the rest-bar buttons stay in the dock. This is a dock-fit
 * measurement (tiles + rest bar + primary must stay within about 45 % of the window), not the large-text layout
 * switch, which is `tokens.accessibility.largeTextScale` (2). Above it the tiles move into the scroll content and
 * the rest buttons form a 2 × 2 grid.
 */
export const DOCK_TILES_MAX_FONT_SCALE = 1.5;
/** Windows shorter than this (points) also move the tiles out of the dock. */
export const DOCK_TILES_MIN_WINDOW_HEIGHT = 700;

const isConfirmed = (set: PerformedSet) => set.status === 'confirmed';

/** Queued (not yet acknowledged) add commands for one movement, in queue order. */
export function queuedAddsFor(commands: readonly SetCommand[], occurrenceId: string): QueuedAdd[] {
  return commands.flatMap((c) => (c.payload.kind === 'add' && c.payload.set.occurrenceId === occurrenceId
    ? [{ setNumber: c.payload.set.setNumber, reps: c.payload.set.reps, weightKg: c.payload.set.weightKg, state: c.state.status }]
    : []));
}

/**
 * One chip per planned set: done × confirmed, then the queued adds (idle or pending read as `pending`, every
 * other unresolved state as `unknown`), then `current` while the session is active and planned sets remain, then
 * `not-started` up to the target. The row is as long as the target, or longer when extras exist. Only server
 * acknowledged sets are `done`.
 */
export function chipStatesFor(session: WorkoutSession, occ: Occ, commands: readonly SetCommand[]): ChipState[] {
  const confirmed = setsOf(session, occ.id).filter(isConfirmed).length;
  const queued = queuedAddsFor(commands, occ.id);
  const target = Math.max(0, occ.target.setTarget);
  const chips: ChipState[] = [
    ...Array.from({ length: confirmed }, (): ChipState => 'done'),
    ...queued.map((q): ChipState => (q.state === 'idle' || q.state === 'pending' ? 'pending' : 'unknown')),
  ];
  if (session.status === 'active' && chips.length < target) chips.push('current');
  while (chips.length < target) chips.push('not-started');
  return chips;
}

/**
 * Label for the chip row: "Set {k} of {m}" while the next set to confirm k = confirmed + 1 is within the target,
 * otherwise "All {m} sets confirmed" with the count of confirmed extras. Sets still saving never count as
 * confirmed, so `queued` does not move the label (the chips already show them as pending).
 */
export function chipLabelFor(confirmed: number, _queued: number, setTarget: number): string {
  const k = confirmed + 1;
  if (k <= setTarget) return TC.chipsOf(k, setTarget);
  return TC.chipsAll(setTarget, Math.max(0, confirmed - setTarget));
}

/** Draft prefill: the latest queued add for the movement, else its last confirmed set, else the plan target. */
export function prefillFor(session: WorkoutSession, occ: Occ, commands: readonly SetCommand[]): Draft {
  const queued = queuedAddsFor(commands, occ.id).at(-1);
  if (queued) return { reps: queued.reps, weightKg: queued.weightKg };
  const last = setsOf(session, occ.id).filter(isConfirmed).at(-1);
  if (last) return { reps: last.reps, weightKg: last.weightKg };
  return { reps: occ.target.repMax, weightKg: occ.target.targetKg };
}

/** Σ over movements of max(0, setTarget − confirmed − queued adds): planned sets nobody has logged or queued yet. */
export function remainingPlannedSets(session: WorkoutSession, commands: readonly SetCommand[]): number {
  return session.occurrences.reduce((n, occ) => n + remainingInOccurrence(session, occ, commands), 0);
}

/** Planned sets of one movement that are neither confirmed nor queued. */
export function remainingInOccurrence(session: WorkoutSession, occ: Occ, commands: readonly SetCommand[]): number {
  const confirmed = setsOf(session, occ.id).filter(isConfirmed).length;
  return Math.max(0, occ.target.setTarget - confirmed - queuedAddsFor(commands, occ.id).length);
}

/** True when any movement other than `occurrenceId` still has planned sets to log. */
export function otherMovementRemaining(session: WorkoutSession, commands: readonly SetCommand[], occurrenceId: string): boolean {
  return session.occurrences.some((occ) => occ.id !== occurrenceId && remainingInOccurrence(session, occ, commands) > 0);
}

/* ---------------- typed entry ---------------- */

export type EntryResult = { ok: true; value: number } | { ok: false; reason: 'empty' | 'invalid' | 'range' };

/** Digits only, integer 0..100. "" is `empty`; anything that is not digits is `invalid`. */
export function parseRepsEntry(text: string): EntryResult {
  const trimmed = text.trim();
  if (trimmed === '') return { ok: false, reason: 'empty' };
  if (!/^\d+$/.test(trimmed)) return { ok: false, reason: 'invalid' };
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value > MAX_REPS) return { ok: false, reason: 'range' };
  return { ok: true, value };
}

/**
 * A load in the shown unit: digits with an optional "." or "," separator and at most two decimals ("22.5",
 * "22,5", ".5" and a trailing "5." while typing are accepted). Returns kilograms through `kgFromDisplay`;
 * anything above 500 kg is out of range.
 */
export function parseLoadEntry(text: string, unit: Preferences['loadUnit']): EntryResult {
  const trimmed = text.trim();
  if (trimmed === '') return { ok: false, reason: 'empty' };
  const match = /^(\d*)(?:[.,](\d{0,2}))?$/.exec(trimmed);
  if (!match || (match[1] === '' && !match[2])) return { ok: false, reason: 'invalid' };
  const shown = Number(`${match[1] || '0'}.${match[2] || '0'}`);
  if (!Number.isFinite(shown)) return { ok: false, reason: 'invalid' };
  const kg = kgFromDisplay(shown, unit);
  if (kg > MAX_KG) return { ok: false, reason: 'range' };
  return { ok: true, value: kg };
}

/**
 * The largest load, in the shown unit and rounded down to the 0.5 display step, that is still accepted.
 * Rounding down keeps the "Enter 0 to {max}" message from advertising a value the range check rejects.
 */
export function maxLoadDisplay(unit: Preferences['loadUnit']): string {
  return formatNumber(unit === 'kg' ? MAX_KG : Math.floor((MAX_KG / KG_PER_LB) * 2) / 2);
}

/* ---------------- rest ---------------- */

export type RestOrigin = Readonly<{ occurrenceId: string; setNumber: number }>;
export type RestSaveState = 'saving' | 'saved' | 'not-confirmed' | 'none';

/**
 * Save state of the set that started the rest. A queued command for it is `saving` (idle or pending) or
 * `not-confirmed` (unknown, conflict or failed). With no command, a confirmed set with that number is `saved`.
 * A set that was never acknowledged (a definite error dropped it) is `none`.
 */
export function restStatusFor(origin: RestOrigin | null, session: WorkoutSession, commands: readonly SetCommand[]): RestSaveState {
  if (!origin) return 'none';
  const command = commands.find((c) => c.payload.kind === 'add'
    && c.payload.set.occurrenceId === origin.occurrenceId && c.payload.set.setNumber === origin.setNumber);
  if (command) return command.state.status === 'idle' || command.state.status === 'pending' ? 'saving' : 'not-confirmed';
  const confirmed = session.sets.some((s) => s.occurrenceId === origin.occurrenceId
    && s.setNumber === origin.setNumber && s.status === 'confirmed');
  return confirmed ? 'saved' : 'none';
}

/** ceil(ms / 1000) as m:ss, or h:mm:ss from an hour up. Zero, negative and non-finite values read "0:00". */
export function formatRest(ms: number): string {
  const total = Number.isFinite(ms) && ms > 0 ? Math.ceil(ms / 1000) : 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const two = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/* ---------------- recap ---------------- */

export type WorkoutRecap = Readonly<{
  confirmedSets: number; plannedSets: number; reps: number; volumeKg: number;
  minutes: number | null; movementsWithSets: number; movementCount: number;
  topSet: Readonly<{ exerciseId: string; weightKg: number; reps: number }> | null;
}>;

/**
 * Recap numbers from a completed (or readback) session. Totals, planned sets and minutes come from ./model.
 * The top set is the confirmed loaded set with the greatest weight; ties go to more reps, then the lower set
 * number, then the earlier movement. Bodyweight sets (0 kg) never become the top set.
 */
export function recapFrom(session: WorkoutSession): WorkoutRecap {
  const totals = sessionTotals(session);
  const position = new Map(session.occurrences.map((o) => [o.id, o.position]));
  const exerciseOf = new Map(session.occurrences.map((o) => [o.id, o.exerciseId]));
  const confirmed = session.sets.filter(isConfirmed);
  const loaded = confirmed
    .filter((s) => s.weightKg > 0 && exerciseOf.has(s.occurrenceId))
    .sort((a, b) => b.weightKg - a.weightKg || b.reps - a.reps || a.setNumber - b.setNumber
      || (position.get(a.occurrenceId) ?? 0) - (position.get(b.occurrenceId) ?? 0));
  const top = loaded[0];
  const withSets = new Set(confirmed.map((s) => s.occurrenceId));
  return {
    confirmedSets: totals.confirmedSets,
    plannedSets: plannedSets(session),
    reps: totals.repetitions,
    volumeKg: totals.volumeKg,
    minutes: sessionMinutes(session),
    movementsWithSets: orderedOccurrences(session).filter((o) => withSets.has(o.id)).length,
    movementCount: session.occurrences.length,
    topSet: top ? { exerciseId: exerciseOf.get(top.occurrenceId) as string, weightKg: top.weightKg, reps: top.reps } : null,
  };
}

/** Display name for a movement, with the same fallback the workout screen uses. */
export function movementName(exercises: Record<string, Pick<Exercise, 'name'>>, exerciseId: string): string {
  return exercises[exerciseId]?.name ?? 'Movement';
}
