// What an open workout says aloud, so logging works without looking at the screen.
import { useEffect, useRef } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { Exercise, PerformedSet, WorkoutSession } from '../../api/domain';
import { orderedOccurrences, setsOf } from './model';

const seen = (session: WorkoutSession) => new Map(session.sets.map((set) => [set.id, set]));
const changed = (before: PerformedSet | undefined, set: PerformedSet) =>
  !before || before.status !== set.status || before.revision !== set.revision;

/** Says each set the server saved or removed since the last render, and each move to another movement. */
export function useWorkoutSpeech(session: WorkoutSession, exercises: Record<string, Exercise>, occurrenceId: string | undefined) {
  const sets = useRef(seen(session));
  const shown = useRef(occurrenceId);
  const occurrences = orderedOccurrences(session);
  const nameOf = (id: string) => exercises[occurrences.find((o) => o.id === id)?.exerciseId ?? '']?.name ?? 'Movement';

  useEffect(() => {
    const before = sets.current;
    sets.current = seen(session);
    const lines = session.sets.flatMap((set) => {
      const old = before.get(set.id);
      if (!changed(old, set) || set.status === 'draft' || (set.status === 'voided' && !old)) return [];
      const goal = occurrences.find((o) => o.id === set.occurrenceId)?.target.setTarget;
      const done = setsOf(session, set.occurrenceId).filter((x) => x.status === 'confirmed').length;
      return [`${set.occurrenceId === occurrenceId ? '' : `${nameOf(set.occurrenceId)}: `}Set ${set.setNumber} ${
        set.status === 'voided' ? 'removed' : 'saved'}.${goal ? ` ${done} of ${goal} sets done.` : ''}`];
    });
    if (lines.length) AccessibilityInfo.announceForAccessibility(lines.join(' '));
  }, [session]);

  useEffect(() => {
    if (!occurrenceId || shown.current === occurrenceId) return;
    shown.current = occurrenceId;
    AccessibilityInfo.announceForAccessibility(
      `${nameOf(occurrenceId)}. Movement ${occurrences.findIndex((o) => o.id === occurrenceId) + 1} of ${occurrences.length}.`);
  }, [occurrenceId]);
}
