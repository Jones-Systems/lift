import { useLayoutEffect, useMemo } from 'react';
import { ApiError } from '../../../api/client';
import type { PerformedSet, SourceWorkoutSession, WorkoutSession } from '../../../api/domain';
import type { FormResources } from '../../../api/resources';
import type { SourceTrainingResources } from '../../../api/sourceTrainingResources';
import { decodeSetReceipt, decodeWorkoutSession } from '../../../api/trainingCodec';
import { useSourceWorkout, useWorkout } from '../../../features/training/useWorkout';
import type { LiveSession } from './presentation';

export type Queue =
  | { kind: 'legacy'; workout: ReturnType<typeof useWorkout> }
  | { kind: 'source'; workout: ReturnType<typeof useSourceWorkout> };

type QueueProps = {
  isCurrent(): boolean;
  onCompleted(session: LiveSession): void;
  onUnauthenticated(): void;
  publish(queue: Queue): void;
};

// The journey stays mounted as the active queue opens and closes. Only changes in the
// queue's state need to cross this boundary, not each new set of render closures.
function usePublish(queue: Queue, publish: QueueProps['publish']) {
  const { session, commands, complete, refresh, notice } = queue.workout;
  useLayoutEffect(() => { publish(queue); }, [publish, session, commands, complete, refresh, notice]);
}

const invalid = (): never => {
  throw new ApiError(502, 'training_response_invalid', 'The workout change could not be verified.', true);
};

// Legacy FormResources types its JSON responses without checking them. Verify the
// receipt before the existing queue can release a key or notify completion.
function checkedLegacy(base: FormResources): FormResources {
  const checked: FormResources = Object.create(base);
  const verify = (response: Awaited<ReturnType<FormResources['addSet']>>,
    expected: Pick<PerformedSet, 'occurrenceId' | 'setNumber' | 'weightKg' | 'reps' | 'status'>,
    previous?: PerformedSet) => {
    const { set, sessionRevision } = decodeSetReceipt(response);
    if ('schema' in set || set.revision !== (previous?.revision ?? 0) + 1 || (previous && set.id !== previous.id)
      || set.occurrenceId !== expected.occurrenceId || set.setNumber !== expected.setNumber
      || set.status !== expected.status || set.weightKg !== expected.weightKg || set.reps !== expected.reps) return invalid();
    return { set, sessionRevision };
  };
  checked.addSet = async (session, set, key) => {
    const result = verify(await base.addSet(session, set, key), set);
    if (result.sessionRevision <= session.revision || session.sets.some(s => s.id === result.set.id)) return invalid();
    return result;
  };
  checked.editSet = async (id, set, changes, key) =>
    verify(await base.editSet(id, set, changes, key), { ...set, ...changes }, set);
  checked.voidSet = async (id, set, key) =>
    verify(await base.voidSet(id, set, key), { ...set, status: 'voided' }, set);
  checked.workout = async id => {
    const fresh = decodeWorkoutSession(await base.workout(id));
    if (fresh.id !== id || isSource(fresh)) return invalid();
    return fresh;
  };
  checked.completeWorkout = async (session, key) => {
    const done = decodeWorkoutSession(await base.completeWorkout(session, key));
    if (isSource(done) || done.status !== 'completed' || done.id !== session.id || done.revision <= session.revision
      || done.planId !== session.planId || done.planRevision !== session.planRevision) return invalid();
    return done;
  };
  return checked;
}

export function isSource(session: LiveSession): session is SourceWorkoutSession {
  return 'schema' in session.planSnapshot;
}

// Active sets come from the queue itself. Reload history when it closes.
const onChanged = () => {};

export function LegacyQueue({ initial, resources, publish, onCompleted, onUnauthenticated }: QueueProps & {
  initial: WorkoutSession; resources: FormResources;
}) {
  const checked = useMemo(() => checkedLegacy(resources), [resources]);
  const workout = useWorkout({ resources: checked, initial, onUnauthenticated, onChanged, onCompleted });
  usePublish({ kind: 'legacy', workout }, publish);
  return null;
}

export function SourceQueue({ initial, resources, publish, isCurrent, onCompleted, onUnauthenticated }: QueueProps & {
  initial: SourceWorkoutSession; resources: SourceTrainingResources;
}) {
  const workout = useSourceWorkout({ resources, initial, isCurrent, onUnauthenticated, onChanged, onCompleted });
  usePublish({ kind: 'source', workout }, publish);
  return null;
}
