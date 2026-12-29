// One correction at a time, owned by the signed-in home so Back and tab changes keep the command and its key.
import { useEffect, useRef, useState } from 'react';
import { ApiError, commandKey } from '../../api/client';
import type { Exercise, PerformedSet, StoredWorkoutSession, WorkoutSession } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import { decodeSetReceipt } from '../../api/trainingCodec';
import { Notice, PlainAction } from '../shared/ui';
import { commandStateFrom, mergeSession, setValuesMatch, toServerError, type LegacySetChanges } from './model';

export const undoRemovalSeconds = 8;

type Change = {
  session: WorkoutSession; before: PerformedSet; values: LegacySetChanges | null; key: string; undo: boolean;
};
type State = { change: Change } & (
  | { phase: 'waiting' | 'saving' | 'failed' | 'unknown' | 'reading' | 'unread' | 'conflict' }
  | { phase: 'saved'; saved: PerformedSet }
);

export type CorrectSet = (session: WorkoutSession, set: PerformedSet, values: LegacySetChanges | null) => boolean;

export function useFinishedSet(resources: FormResources, isCurrent: () => boolean, onUnauthenticated: () => void,
  onChanged: (session: StoredWorkoutSession | WorkoutSession) => void, shownId: string | null, exercises: Record<string, Exercise>) {
  const [state, setState] = useState<State | null>(null);
  const current = useRef<State | null>(null);
  const show = (next: State | null) => { current.current = next; setState(next); };
  const live = () => isCurrent() && current.current === state;
  const blocked = !!state && state.phase !== 'saved' && state.phase !== 'conflict';

  // Never rebase a rejected change onto another device's work. A retry here repeats only the read.
  const readLatest = async (change: Change) => {
    show({ phase: 'reading', change });
    try {
      const source = await resources.sourceTraining();
      if (!isCurrent()) return;
      const latest = await source.workout(change.session.id);
      if (!isCurrent()) return;
      onChanged(latest);
      show({ phase: 'conflict', change });
    } catch (error) {
      if (!isCurrent()) return;
      if (toServerError(error).status === 401) onUnauthenticated();
      show({ phase: 'unread', change });
    }
  };

  const send = async (change: Change) => {
    const { session, before, values, key } = change;
    show({ phase: 'saving', change });
    try {
      const { set, sessionRevision } = decodeSetReceipt(values
        ? await resources.editSet(session.id, before, values, key)
        : await resources.voidSet(session.id, before, key));
      if (!isCurrent()) return;
      if ('schema' in set || set.id !== before.id || set.occurrenceId !== before.occurrenceId ||
          set.setNumber !== before.setNumber || set.revision !== before.revision + 1 || sessionRevision <= session.revision ||
          !setValuesMatch(set, values ?? { ...before, status: 'voided' })) {
        throw new ApiError(0, 'invalid_set_receipt', 'Could not confirm this set.', true);
      }
      // A receipt covers just one set. Another set may have changed too, so only advance a contiguous revision.
      const revision = sessionRevision === session.revision + 1 ? sessionRevision : session.revision;
      onChanged(mergeSession(session, { ...session, revision, sets: [set] }));
      show({ phase: 'saved', change, saved: set });
    } catch (reason) {
      if (!isCurrent()) return;
      const error = toServerError(reason);
      if (error.status === 401) onUnauthenticated();
      const result = commandStateFrom(error);
      if (result.status === 'conflict') { void readLatest(change); return; }
      show({ phase: result.status === 'unknown' ? 'unknown' : 'failed', change });
    }
  };

  // The server never restores a voided set. Allow Undo before sending that command, including across tabs.
  useEffect(() => {
    if (state?.phase !== 'waiting') return;
    const timer = setTimeout(() => { if (live()) void send(state.change); }, undoRemovalSeconds * 1000);
    return () => clearTimeout(timer);
  }, [state]);

  const correct: CorrectSet = (session, before, values) => {
    if (!live() || blocked || session.status !== 'completed' || before.status !== 'confirmed') return false;
    const change = { session, before, values, key: commandKey(), undo: false };
    if (values) void send(change);
    else show({ phase: 'waiting', change });
    return true;
  };
  function feedback() {
    if (!state) return null;
    const { change } = state, { session, before, values } = change;
    const n = before.setNumber;
    const movement = session.occurrences.find(o => o.id === before.occurrenceId);
    const name = movement && exercises[movement.exerciseId]?.name;
    const prefix = name && session.occurrences.length > 1 ? `${name} · ` : '';
    const dismiss = () => { if (live()) show(null); };
    const retry = { label: 'Try again', captureId: 'a-correction-retry', onPress: () => {
      if (live()) void (state.phase === 'unread' ? readLatest(change) : send(change));
    } };
    switch (state.phase) {
      case 'waiting': return <Notice announce kind="warning" text={`${prefix}Set ${n} will be removed in ${undoRemovalSeconds} seconds.`}
        action={{ label: 'Undo', onPress: dismiss }} />;
      case 'saving': return <Notice announce kind="info" text={values ? `${prefix}Saving set ${n}…` : `${prefix}Removing set ${n}…`} />;
      case 'reading': return <Notice announce kind="info" text="This set changed on another device. Checking the workout…" />;
      case 'unread': return <Notice announce kind="error" text="This set changed on another device. We couldn’t load the latest workout." action={retry} />;
      case 'conflict': return shownId === session.id ? <Notice announce kind="warning"
        text={`${prefix}Set ${n} changed on another device. Your change wasn’t saved. Check the latest set before editing again.`}
        action={{ label: 'Dismiss', onPress: dismiss }} /> : null;
      case 'failed':
      case 'unknown': return <>
        <Notice announce kind="error" text={state.phase === 'unknown' ? `${prefix}We couldn’t confirm the change to set ${n}. It’s safe to try again.`
          : `${prefix}We couldn’t save the change to set ${n}.`} action={retry} />
        {state.phase === 'failed' ? <PlainAction label="Cancel change" onPress={dismiss} /> : null}
      </>;
      case 'saved': {
        if (shownId !== session.id) return null;
        const undo = () => {
          if (live()) void send({ session, before: state.saved, key: commandKey(), undo: true,
            values: { reps: before.reps, weightKg: before.weightKg, status: 'confirmed' } });
        };
        return <Notice announce kind="success" text={change.undo ? `${prefix}Set ${n} restored.` : values ? `${prefix}Set ${n} updated.` : `${prefix}Set ${n} removed.`}
          action={values && !change.undo ? { label: 'Undo', onPress: undo } : { label: 'Dismiss', onPress: dismiss }} />;
      }
    }
  }
  return { correct: blocked ? undefined : correct, notice: feedback() };
}
