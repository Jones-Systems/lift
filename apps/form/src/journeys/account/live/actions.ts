import type { SourcePerformedSet } from '../../../api/domain';
import { captureSourceSetChanges, type SourceSetChanges } from '../../../api/sourceTrainingResources';
import { TC, trainingErrorCopy } from '../../../features/training/copy';
import { nextSetNumber } from '../../../features/training/model';
import type { Draft, JourneyPort, Problem } from '../../port';
import type { Queue } from './queue';

function sourceChanges(draft: Draft, previous?: SourcePerformedSet): SourceSetChanges {
  const performance = draft.reps === null ? { kind: 'controlled-practice' as const }
    : { kind: 'repetitions' as const, reps: draft.reps };
  const saved = previous?.performance;
  const load = draft.reported === undefined && saved?.schema === 'form.source-performance/v2'
    ? saved.load : draft.reported;
  // An omitted load is unspecified. Only an explicit report can assert confirmed unknown.
  if (load === undefined) {
    return { schema: 'form.source-performed-set/v1', status: 'confirmed',
      performance: { schema: 'form.source-performance/v1', ...performance, load: { kind: 'unspecified', basis: 'unknown' } } };
  }
  return captureSourceSetChanges({ schema: 'form.source-performed-set/v2', status: 'confirmed',
    performance: { schema: 'form.source-performance/v2', ...performance, load } });
}

function prepareSave(queue: Queue, draft: Draft): (() => void) | undefined {
  const session = queue.workout.session;
  const occurrence = session.occurrences.find(o => o.id === draft.key);
  if (!occurrence || !Number.isSafeInteger(draft.number) || draft.number < 1) return;
  const target = occurrence.target;
  const practice = 'native' in target && target.native.rep_range === undefined;
  if (practice ? draft.reps !== null : draft.reps === null || !Number.isInteger(draft.reps)
    || draft.reps < 1 || draft.reps > 100) return;
  const existing = session.sets.find(set => set.status === 'confirmed' && set.occurrenceId === draft.key
    && set.setNumber === draft.number);
  if (draft.id !== existing?.id) return;
  // Only confirmed rows are visible to the presentation. Draft and voided slots remain reserved.
  const setNumber = draft.id === undefined ? nextSetNumber(session, occurrence.id, []) : draft.number;
  if (setNumber > 100 || draft.number > setNumber) return;
  const identity = { occurrenceId: occurrence.id, setNumber };
  if (queue.kind === 'source') {
    if (draft.kg !== null) return;
    const workout = queue.workout;
    const previous = workout.session.sets.find(set => set.id === draft.id);
    const changes = sourceChanges(draft, previous);
    return previous ? () => workout.editSet(previous, changes) : () => workout.logSet({ ...identity, ...changes });
  }
  if (draft.reported !== undefined || draft.reps === null || draft.kg === null
    || !Number.isFinite(draft.kg) || draft.kg < 0 || draft.kg > 500) return;
  const workout = queue.workout;
  const previous = workout.session.sets.find(set => set.id === draft.id);
  const changes = { status: 'confirmed' as const, reps: draft.reps, weightKg: draft.kg };
  return previous ? () => workout.editSet(previous, changes) : () => workout.logSet({ ...identity, ...changes });
}

function prepareRemoval(queue: Queue, id: string) {
  if (queue.kind === 'source') {
    const set = queue.workout.session.sets.find(row => row.id === id && row.status === 'confirmed');
    if (set) return () => queue.workout.voidSet(set);
  } else {
    const set = queue.workout.session.sets.find(row => row.id === id && row.status === 'confirmed');
    if (set) return () => queue.workout.voidSet(set);
  }
}

type Controls = Pick<JourneyPort, 'save' | 'remove' | 'finish' | 'leave' | 'locked' | 'busy' | 'problem' | 'refresh'>;

export function controls(queue: Queue, canRecord: () => boolean, take: () => boolean, leave: () => void, invalid: () => void): Controls {
  const w = queue.workout, head = w.commands[0], finish = w.complete?.state;
  const busy = w.refresh.state === 'refreshing' || finish?.status === 'pending'
    || head?.state.status === 'pending' || head?.state.status === 'idle';
  const locked = busy || !!head || finish?.status === 'unknown';
  const retry = (fn: () => void) => () => { if (!busy && take()) fn(); };
  const refresh = retry(() => void w.reconcile());
  let problem: Problem | undefined;
  if (!busy && head && 'error' in head.state) {
    problem = { message: w.notice?.text ?? trainingErrorCopy(head.state.error, true),
      label: TC.tryAgain, retry: retry(() => w.retryCommand(head.key)) };
  } else if (!busy && finish && 'error' in finish) {
    problem = { message: finish.status === 'unknown' ? 'Form couldn’t confirm the finish. Retry to check this workout.'
      : trainingErrorCopy(finish.error, true), label: 'Retry finish', retry: retry(() => void w.finish()),
      ...(finish.status === 'unknown' ? {} : { dismiss: retry(w.resetFinish) }) };
  } else if (w.refresh.error) {
    problem = { message: trainingErrorCopy(w.refresh.error, false), label: 'Reload workout', retry: refresh };
  } else if (w.notice) {
    problem = { message: w.notice.text, dismiss: retry(w.dismissNotice) };
  }
  const change = (prepare: () => (() => void) | undefined) => {
    if (locked || !canRecord()) return;
    let send;
    try { send = prepare(); } catch { invalid(); return; }
    if (!send) { invalid(); return; }
    if (take()) { w.resetFinish(); send(); }
  };
  return {
    busy, locked, problem, refresh,
    save: draft => change(() => prepareSave(queue, draft)),
    remove: id => change(() => prepareRemoval(queue, id)),
    finish: () => { if (!locked && canRecord() && take()) void w.finish(); },
    leave: () => { if (!locked && take()) leave(); },
  };
}
