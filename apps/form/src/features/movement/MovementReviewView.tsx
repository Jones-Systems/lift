import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ApiError } from '../../api/transport';
import { AssessmentConflict, matchesAssessment, type MovementAssessmentRecord, type MovementAssessmentStore } from '../../api/movementAssessments';
import { movementClaimApproved } from '../../pose/approvedClaims';
import { useAnnounce } from '../shared/announce';
import { useBusy, useCommandKey } from '../shared/commands';
import { t } from '../shared/tokens';
import { Notice, PlainAction, PrimaryAction, TextAnswer, Txt } from '../shared/ui';
import { sessionDate, toServerError } from '../training/model';
import { MC } from './copy';
import { useCheckIdentities } from './useSessionAssessments';
import { badgeText, confirmedRepCount, type MovementReview } from './review';

type SaveState = 'idle' | 'saving' | 'saved' | 'conflict' | 'unknown' | 'failed' | 'unsupported';
type DeleteState = 'idle' | 'confirm' | 'deleting' | 'deleted' | 'failed';

export function MovementReviewView({ review, exerciseLabel, titleInHeader, store, onSaved, onConflict, onDeleted, onRetake }: {
  review: MovementReview;
  exerciseLabel?: string;
  titleInHeader?: boolean;
  store: MovementAssessmentStore | null;
  onSaved?: (record: MovementAssessmentRecord) => void;
  onConflict?: () => void;
  onDeleted?: (id: string) => void;
  onRetake?: () => void;
}) {
  const [save, setSave] = useState<SaveState>('idle');
  const [receipt, setReceipt] = useState<MovementAssessmentRecord | null>(null);
  const [remove, setRemove] = useState<DeleteState>('idle');
  const [draft, setDraft] = useState('');
  const [confirmed, setConfirmed] = useState<number | null>(null);
  const [edited, setEdited] = useState(false);
  const saveKey = useCommandKey();
  const deleteKey = useCommandKey();
  const { busy, run } = useBusy();
  const saved = receipt ?? review.savedRecord;
  const identities = useCheckIdentities(store);
  const conflict = save === 'conflict' || (saved && identities && !matchesAssessment(identities, saved));
  useEffect(() => { if (conflict) setRemove('idle'); }, [conflict]);
  useEffect(() => {
    setSave('idle'); setReceipt(null); setRemove('idle'); setDraft(''); setConfirmed(null); setEdited(false);
    saveKey.settle(); deleteKey.settle();
  }, [review, saveKey.settle, deleteKey.settle]);
  useAnnounce(remove === 'confirm' ? MC.deleteConfirm : remove === 'deleting' ? MC.deleting : save === 'saving' ? MC.saving : null);

  const editable = !saved && !review.sample;
  const locked = busy || save === 'unknown' || !!conflict;
  const estimate = editable && !locked && !edited && confirmed === null && movementClaimApproved('editableRepCount')
    ? review.estimatedRepCount : null;
  const invalidDraft = editable && draft.length > 0 && confirmedRepCount(draft) === null;
  const count = saved?.schemaVersion === 2 ? saved.confirmedRepCount : editable ? confirmed : null;
  const listCount = review.source === 'analysis' && review.canListReps && !review.sample && !edited
    && confirmed === review.estimatedRepCount ? confirmed : null;
  const blocked = !store ? MC.saveUnavailable
    : !movementClaimApproved('unscoredSave') || !review.saveInput ? MC.saveUnsupported : null;

  const doSave = () => run(async () => {
    if (!store || !review.saveInput || review.sample || blocked || conflict || invalidDraft || saved) return;
    const input = { ...review.saveInput, confirmedRepCount: count };
    const key = saveKey.keyFor(input);
    const wasUnknown = save === 'unknown';
    setSave('saving');
    setRemove('idle');
    try {
      const record = await store.saveMovementAssessment(input, key);
      saveKey.settle();
      setReceipt(record);
      setSave('saved');
      onSaved?.(record);
    } catch (error) {
      if (error instanceof AssessmentConflict) {
        setSave('conflict');
        onConflict?.();
        return;
      }
      if (wasUnknown || toServerError(error).effectUnknown) { setSave('unknown'); return; }
      setSave(error instanceof ApiError && error.code === 'unscored_review_unavailable' ? 'unsupported' : 'failed');
    }
  });
  const doDelete = () => run(async () => {
    if (!store || !saved || !matchesAssessment(store.identities.snapshot(), saved)) return;
    const key = deleteKey.keyFor({ delete: saved.id });
    setRemove('deleting');
    try {
      await store.deleteMovementAssessment(saved.id, key, saved);
      deleteKey.settle();
      setReceipt(null);
      setSave('idle');
      setRemove('deleted');
      onDeleted?.(saved.id);
    } catch {
      setRemove('failed');
    }
  });

  return (
    <View style={s.root} testID="movement-review">
      <View style={s.block}>
        {!titleInHeader ? <Txt role="sectionTitle" accessibilityRole="header" testID="movement-review-title">{exerciseLabel ?? review.exerciseLabel}</Txt> : null}
        <Txt role="meta" tone="secondary">{review.source === 'saved' ? badgeText() : MC.unscored}</Txt>
        <Txt role="meta" tone="secondary">{sessionDate(saved?.createdAt ?? review.createdAt)}</Txt>
        {review.sample ? <Txt role="meta" tone="secondary" testID="movement-badge-sample">{MC.sampleNote}</Txt> : null}
      </View>

      <View style={s.block}>
        {review.source !== 'saved' && !review.sample ? <Txt role="body" testID="movement-review-summary">{MC.reviewReps}</Txt> : null}
        {review.visibility && movementClaimApproved('visibilityLimits') ? (
          <Txt role="meta" tone="secondary" testID="movement-visibility">{review.visibility}</Txt>
        ) : null}
        {estimate !== null ? <Txt role="body" testID="movement-estimated-reps">{MC.estimatedReps(estimate)}</Txt> : null}
        {count !== null ? <Txt role="body" testID="movement-confirmed-reps">{MC.confirmedReps(count)}</Txt> : null}
        {editable && !locked ? <>
          <TextAnswer label={estimate === null && count === null ? MC.countPrompt : 'Reps'}
            value={draft} keyboardType="number-pad" maxLength={16} testID="movement-rep-count"
            errorMessage={invalidDraft ? MC.wholeReps : null}
            onChangeText={text => { setDraft(text); setEdited(true); setConfirmed(confirmedRepCount(text)); }} />
          {estimate !== null ? <PlainAction label={MC.confirmReps} captureId="movement-confirm-reps" chevron={null}
            onPress={() => { setConfirmed(estimate); setDraft(String(estimate)); }} /> : null}
        </> : editable && estimate === null && count === null ? <Txt role="body">{MC.countPrompt}</Txt> : null}
        {listCount !== null ? <View style={s.block} testID="movement-rep-list">
          {Array.from({ length: listCount }, (_, index) => <Txt key={index} role="body">{`Rep ${index + 1}`}</Txt>)}
        </View> : null}
        {movementClaimApproved('heelUnavailable') && (review.exercise === 'squat' || review.exercise === 'hack_squat')
          ? <Txt role="meta" tone="secondary">{MC.heelUnavailable}</Txt> : null}
        {movementClaimApproved('timingUnavailable') ? <Txt role="meta" tone="secondary">{MC.timingUnavailable}</Txt> : null}
      </View>

      <View style={s.actions}>
        {conflict ? <Notice kind="warning" text={MC.checkConflict} announce /> : save === 'saved' ? (
          <Notice kind="success" text={MC.saved} captureId="movement-saved" announce />
        ) : saved || review.sample ? null : blocked ? (
          <Txt role="meta" tone="secondary" testID="movement-save-blocked">{blocked}</Txt>
        ) : (
          <>
            <Txt role="meta" tone="secondary" testID="movement-save-prompt">{MC.savePrompt}</Txt>
            <PrimaryAction label={save === 'saving' ? MC.saving : MC.save} captureId="movement-save" loading={save === 'saving'}
              disabled={busy || invalidDraft} onPress={() => void doSave()} />
          </>
        )}
        {save === 'unknown' ? <Notice kind="warning" text={MC.saveUnknown} captureId="movement-save-unknown" announce /> : null}
        {save === 'failed' ? <Notice kind="error" text={MC.saveFailed} captureId="movement-save-failed" announce /> : null}
        {save === 'unsupported' ? <>
          <Notice kind="info" text={MC.saveUnsupported} captureId="movement-save-unsupported" announce />
          <Txt role="meta" tone="secondary">You can still log your workout.</Txt>
        </> : null}
        {onRetake && !busy && save !== 'unknown' ? <PlainAction label={MC.retake} captureId="movement-retake" chevron={null} onPress={onRetake} /> : null}
        {saved && store && !conflict ? (
          remove === 'confirm' || remove === 'deleting' ? (
            <View style={s.block} testID="movement-delete-confirm">
              <Txt role="body">{MC.deleteConfirm}</Txt>
              <PrimaryAction label={MC.deleteConfirmAction} captureId="movement-delete-confirm-action" loading={remove === 'deleting'}
                onPress={() => void doDelete()} />
              <PlainAction label={MC.keep} chevron={null} placement="centered" onPress={() => setRemove('idle')} />
            </View>
          ) : (
            <PlainAction label={MC.delete} captureId="movement-delete" tone="ink" chevron={null} onPress={() => setRemove('confirm')} />
          )
        ) : null}
        {remove === 'deleted' ? <Notice kind="success" text={MC.deleted} captureId="movement-deleted" announce /> : null}
        {remove === 'failed' ? <Notice kind="error" text={MC.deleteFailed} captureId="movement-delete-failed" announce /> : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { gap: t.space.s24 },
  block: { gap: t.space.s8 },
  actions: { gap: t.space.s12 },
});
