// Suggest-a-feature form. Field checks mirror the resource rules on the trimmed text that will be sent; the audience is
// stated before sending ("Only you" until reviewed, then Form members without your name). The controller retains the
// submission: while its outcome is unconfirmed the fields lock and Retry re-sends that exact request and key.
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import type { FeatureCategory, FeatureSubmissionInput } from '../../api/featureBoard';
import { Txt } from '../../variants/a/primitives';
import { BadgeRow, ChoiceChips, KeyboardSheet, NotesField, Pill, ScopeBadge } from '../../community/ui/kit';
import { CompletionMoment } from '../shared/motionPrimitives';
import { ChoiceRow, InlineStatus, PrimaryAction, TextAnswer, ToggleRow } from '../shared/ui';
import { t } from '../shared/tokens';
import type { FeatureBoardSnapshot } from './controller';
import { boardErrorCopy, categoryCopy, DESCRIPTION_RANGE, FB, fieldProblem, TITLE_RANGE } from './copy';

export type SubmitRequestSheetProps = {
  visible: boolean;
  snapshot: FeatureBoardSnapshot;
  onSubmit: (input: FeatureSubmissionInput) => void;
  onRetry: () => Promise<void>;
  onClose: () => void;
  testID?: string;
};

export function SubmitRequestSheet({ visible, snapshot, onSubmit, onRetry, onClose, testID = 'board-submit' }: SubmitRequestSheetProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<FeatureCategory>('general');
  const [voteOnSubmit, setVoteOnSubmit] = useState(true);
  const [accepted, setAccepted] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const status = snapshot.submission.status;
  const pending = status === 'pending';
  const unknown = status === 'unknown';
  const locked = pending || unknown;
  const received = status === 'saved' && snapshot.submitted !== null;

  // A fresh, empty form each time the sheet opens after a confirmed request; an unresolved one keeps its fields.
  useEffect(() => {
    if (!visible || locked) return;
    if (status === 'saved' || status === 'idle') {
      setTitle(''); setDescription(''); setCategory('general'); setVoteOnSubmit(true); setAccepted(false); setAttempted(false);
    }
    // Only an opening resets the form; status changes while open never clear what the person typed.
  }, [visible]);

  const titleError = fieldProblem(title, TITLE_RANGE, FB.titleShort);
  const descriptionError = fieldProblem(description, DESCRIPTION_RANGE, FB.descriptionShort);
  const send = () => {
    setAttempted(true);
    if (titleError || descriptionError || !accepted || locked) return;
    onSubmit({ title: title.trim(), description: description.trim(), category, policyVersion: 'form_feature_board_v1',
      policyAccepted: true, audienceAccepted: true, voteOnSubmit });
  };

  if (received && visible) {
    return (
      <KeyboardSheet visible title={FB.submitted} onClose={onClose} testID={testID} closeTestID={`${testID}-close`}
        actions={<PrimaryAction label={FB.done} captureId={`${testID}-done`} onPress={onClose} />}>
        <CompletionMoment visible title={FB.submitted} detail={FB.submittedDetail} testID={`${testID}-receipt`} />
        <BadgeRow style={s.center}>
          <ScopeBadge scope="only_you" label="Only you for now" />
          <Pill tone="warning" icon="clock" label="Pending review" />
        </BadgeRow>
      </KeyboardSheet>
    );
  }

  return (
    <KeyboardSheet visible={visible} title={FB.formTitle} onClose={onClose} testID={testID} closeTestID={`${testID}-close`}
      actions={unknown ? null : <PrimaryAction label={FB.submit} captureId={`${testID}-send`} loading={pending} disabled={!accepted} onPress={send} />}>
      <Txt role="body" tone="secondary">{FB.formIntro}</Txt>
      <BadgeRow>
        <ScopeBadge scope="only_you" label="Only you until reviewed" />
        <ScopeBadge scope="members" label="Then Form members" />
      </BadgeRow>

      <TextAnswer label={FB.fieldTitle} placeholder={FB.fieldTitlePlaceholder} value={title} maxLength={TITLE_RANGE.max}
        testID={`${testID}-title`} errorMessage={attempted ? titleError : null}
        onChangeText={(value) => { if (!locked) setTitle(value); }} />
      <Txt role="caption" tone="secondary" style={s.count}>{FB.count([...title.trim()].length, TITLE_RANGE.max)}</Txt>

      <NotesField label={FB.fieldDescription} value={description} maxLength={DESCRIPTION_RANGE.max} editable={!locked}
        placeholder={FB.fieldDescriptionPlaceholder} testID={`${testID}-description`} errorMessage={attempted ? descriptionError : null}
        onChangeText={setDescription} />

      <Txt role="bodyStrong" accessibilityRole="header">{FB.fieldCategory}</Txt>
      <ChoiceChips testID={`${testID}-category`} accessibilityLabel={FB.fieldCategory} selected={[category]}
        items={(Object.keys(categoryCopy) as FeatureCategory[]).map((value) => ({ value, label: categoryCopy[value] }))}
        onToggle={(value) => { if (!locked) setCategory(value); }} />

      <ToggleRow label={FB.voteOnSubmit} value={voteOnSubmit} testID={`${testID}-vote`} onValueChange={(on) => { if (!locked) setVoteOnSubmit(on); }} />
      <ChoiceRow multi testID={`${testID}-consent`} title={FB.consent} selected={accepted} disabled={locked}
        onPress={() => setAccepted((value) => !value)} />

      {pending ? <InlineStatus tone="busy" message={FB.submitting} testID={`${testID}-pending`} /> : null}
      {unknown ? <InlineStatus tone="warning" message={FB.submitUnknown} testID={`${testID}-unknown`} onRetry={onRetry} /> : null}
      {status === 'failed' ? (
        <InlineStatus tone="error" message={boardErrorCopy(snapshot.submission.error, 'Your request didn’t send. Try again in a moment.')}
          testID={`${testID}-failed`} />
      ) : null}
    </KeyboardSheet>
  );
}

const s = StyleSheet.create({
  center: { justifyContent: 'center' },
  count: { alignSelf: 'flex-end', marginTop: t.space.s4 },
});
