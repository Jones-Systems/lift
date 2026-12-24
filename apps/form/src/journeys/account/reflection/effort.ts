import type { TrainingFeedbackIntent, TrainingFeedbackState } from '../../../features/training/useTrainingFeedback';
import type { Session } from '../../port';

export const efforts = ['Easy', 'Moderate', 'Hard'] as const;
export type Effort = (typeof efforts)[number];
const scale = efforts.join(' / ');
type Current = NonNullable<TrainingFeedbackState['current']>;
type Binding = NonNullable<Current['result']['sources'][number]['binding']>;

export const recordId = (session: Session) => 'workout-effort:' + session.id;

// The service requires an occurrence to verify a session. The rating describes the whole workout.
export function intent(session: Session, current: Current, effort: Effort, key: string): TrainingFeedbackIntent {
  return {
    key, expectedLedgerRevision: current.result.ledgerRevision,
    selection: { sessionId: session.id, occurrenceId: session.sets[0].key },
    event: {
      kind: 'record', eventId: key, recordId: recordId(session), expectedRevision: 0,
      content: {
        scope: { kind: 'session', contextId: current.analysis.contextId, sessionId: session.id, planId: session.routine.id },
        sourceRefs: [{ sourceId: key, revision: '1', locator: 'workout/effort', qualification: 'self-report' }],
        qualifications: ['Self-reported effort for the whole workout'],
        payload: { kind: 'feedback', signals: [{ dimension: 'effort', state: 'reported', value: effort, unit: null, scale }] },
      },
    },
  };
}

function matches(session: Session, scope: Binding['scope']) {
  return scope.kind === 'session' && scope.sessionId === session.id && scope.planId === session.routine.id;
}

function verified(session: Session, analysis: Current['analysis'], { witness, scope, selection }: Binding) {
  const source = witness.sessionSource;
  if (!source || !selection || !matches(session, scope) || scope.contextId !== analysis.contextId ||
      witness.contextId !== analysis.contextId || witness.profileRevision !== analysis.profileRevision ||
      witness.preferencesRevision !== analysis.preferencesRevision || witness.targetPlan !== null ||
      source.sessionStatus !== 'completed' || source.planSnapshot.planId !== session.routine.id ||
      selection.sessionId !== session.id || source.source.id !== session.id ||
      source.source.itemId !== selection.occurrenceId || source.occurrence.id !== selection.occurrenceId) return false;
  const move = session.routine.moves.find(item => item.key === selection.occurrenceId);
  const confirmed = source.sets.filter(set => set.status === 'confirmed');
  const logged = session.sets.filter(set => set.key === selection.occurrenceId);
  return move?.id === source.occurrence.exerciseId && logged.length > 0 && logged.length === confirmed.length &&
    logged.every(set => confirmed.some(item => item.id === set.id));
}

function effortFor(session: Session, content: Current['result']['records'][number]['content']) {
  if (!content || !matches(session, content.scope) || content.payload.kind !== 'feedback' ||
      content.payload.signals.length !== 1) return;
  const signal = content.payload.signals[0];
  if (signal.dimension !== 'effort' || signal.state !== 'reported' || signal.scale !== scale || signal.unit !== null) return;
  return efforts.find(value => value === signal.value);
}

export function reviewedEffort(session: Session, state: TrainingFeedbackState) {
  const { review, reviewAnalysis } = state;
  if (!review?.expectedWitness || !reviewAnalysis?.witness || review.event.kind !== 'record' ||
      review.event.recordId !== recordId(session) || review.event.eventId !== state.draft?.key) return;
  const { current, witness } = reviewAnalysis;
  if (current.contextId !== witness.contextId || current.profileRevision !== witness.profileRevision ||
      current.preferencesRevision !== witness.preferencesRevision ||
      !verified(session, current, { scope: review.event.content.scope, selection: review.selection, witness: review.expectedWitness })) return;
  return effortFor(session, review.event.content);
}

type Stored = { kind: 'saved' | 'existing'; effort: Effort } | { kind: 'unverified' };

export function storedEffort(session: Session, state: TrainingFeedbackState): Stored | undefined {
  const { current, draft, receipt } = state;
  if (!current) return;
  const id = recordId(session);
  const sent = state.status === 'succeeded' && draft && draft.event.recordId === id ? draft.event : null;
  const record = current.result.records.find(item => item.recordId === id);
  if (!record) return sent ? { kind: 'unverified' } : undefined;
  const source = current.result.sources.find(item => item.recordId === id);
  const effort = effortFor(session, record.content);
  if (record.status !== 'active' || !record.content || record.content.scope.contextId !== current.analysis.contextId ||
      source?.state !== 'current' || !source.binding || !verified(session, current.analysis, source.binding) ||
      !effort) return { kind: 'unverified' };
  if (!sent) return { kind: 'existing', effort };
  // An idempotent replay returns the original receipt alongside the latest projection.
  if (sent.kind !== 'record' || receipt?.outcome !== 'changed' || receipt.revision !== record.revision ||
      receipt.eventId !== sent.eventId || effort !== effortFor(session, sent.content) ||
      !record.content.sourceRefs.some(ref => ref.sourceId === sent.eventId)) return { kind: 'unverified' };
  return { kind: 'saved', effort };
}
