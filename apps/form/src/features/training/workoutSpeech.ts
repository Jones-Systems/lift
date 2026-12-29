// What an open workout says aloud, so logging works without looking at the screen.
import { useEffect, useRef } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { Exercise, PerformedSet, WorkoutSession } from '../../api/domain';
import { useScreenHidden } from '../shared/screenFocus';
import { orderedOccurrences, plural, setsOf } from './model';
import type { SetCommand } from './useWorkout';

const seen = (session: WorkoutSession) => new Map(session.sets.map((set) => [set.id, set]));
const changed = (before: PerformedSet | undefined, set: PerformedSet) =>
  !before || before.status !== set.status || before.revision !== set.revision;

/** Says each set the server saved or removed since the last render, each one that starts to wait, and each move to another movement. */
export function useWorkoutSpeech(session: WorkoutSession, commands: readonly SetCommand[], exercises: Record<string, Exercise>, occurrenceId: string | undefined) {
  // Retained workouts keep receiving saves. Advance the snapshots even while the page is hidden.
  const hidden = useScreenHidden();
  const sets = useRef(seen(session));
  const shown = useRef(occurrenceId);
  const waiting = useRef<readonly string[]>([]);
  const occurrences = orderedOccurrences(session);
  const nameOf = (id: string) => exercises[occurrences.find((o) => o.id === id)?.exerciseId ?? '']?.name ?? 'Movement';
  const from = (id: string) => (id === occurrenceId ? '' : `${nameOf(id)}: `);

  useEffect(() => {
    const before = sets.current;
    sets.current = seen(session);
    if (hidden) return;
    const lines = session.sets.flatMap((set) => {
      const old = before.get(set.id);
      if (!changed(old, set) || set.status === 'draft' || (set.status === 'voided' && !old)) return [];
      const goal = occurrences.find((o) => o.id === set.occurrenceId)?.target.setTarget;
      const done = setsOf(session, set.occurrenceId).filter((x) => x.status === 'confirmed').length;
      return [`${from(set.occurrenceId)}Set ${set.setNumber} ${
        set.status === 'voided' ? 'removed' : 'saved'}.${goal ? ` ${done} of ${plural(goal, 'set', 'sets')} done.` : ''}`];
    });
    if (lines.length) AccessibilityInfo.announceForAccessibility(lines.join(' '));
  }, [session]);

  const held = commands.filter((c) => c.state.status === 'idle');
  useEffect(() => {
    const lines = held.filter((c) => !waiting.current.includes(c.key)).flatMap(({ payload }) => {
      const set = payload.kind === 'add' ? payload.set : session.sets.find((x) => x.id === payload.setId);
      return set ? [`${from(set.occurrenceId)}${payload.kind === 'edit' ? 'Change to set' : 'Set'} ${set.setNumber} waiting to ${payload.kind === 'void' ? 'remove' : 'save'}.`] : [];
    });
    waiting.current = held.map((c) => c.key);
    if (!hidden && lines.length) AccessibilityInfo.announceForAccessibility(lines.join(' '));
  }, [held.map((c) => c.key).join()]);

  useEffect(() => {
    if (!occurrenceId || shown.current === occurrenceId) return;
    shown.current = occurrenceId;
    if (hidden) return;
    AccessibilityInfo.announceForAccessibility(
      `${nameOf(occurrenceId)}. Movement ${occurrences.findIndex((o) => o.id === occurrenceId) + 1} of ${occurrences.length}.`);
  }, [occurrenceId]);
}
