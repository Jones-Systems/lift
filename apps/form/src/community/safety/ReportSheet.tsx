// A calm report sheet for one group check-in. It says up front where the report goes (Form's safety team, never the
// group), asks for a category and a short note, then sends two retained commands: a safety reference for the post and
// the report itself. If either outcome is unconfirmed the fields lock and Retry re-sends that same command; a confirmed
// reference is never requested twice.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CommunitySafetyController } from '../../api/community';
import { Txt } from '../../variants/a/primitives';
import { ChoiceRow, Choices, InlineStatus, PrimaryAction } from '../../features/shared/ui';
import { CompletionMoment } from '../../features/shared/motionPrimitives';
import { t } from '../../features/shared/tokens';
import { CC, communityErrorCopy, isUncertain, reportCategoryCopy } from '../ui/copy';
import { useSnapshot } from '../ui/hooks';
import { KeyboardSheet, NotesField, ScopeBadge } from '../ui/kit';

type Category = keyof typeof reportCategoryCopy;
export type ReportTarget = Readonly<{ groupId: string; postId: string; label: string }>;
const NOTE_MAX = 1000;

export function ReportSheet({ safety, target, onClose, newKey, testID = 'community-report' }: {
  safety: CommunitySafetyController;
  /** null hides the sheet. */
  target: ReportTarget | null;
  onClose: () => void;
  newKey: () => string;
  testID?: string;
}) {
  const snap = useSnapshot(safety);
  const [category, setCategory] = useState<Category | null>(null);
  const [note, setNote] = useState('');
  const [touched, setTouched] = useState(false);
  // Keys and the confirmed reference belong to this one report; a new target starts fresh.
  const retained = useRef<{ reference: string | null; report: string | null; referenceId: string | null }>({ reference: null, report: null, referenceId: null });
  const [sentKey, setSentKey] = useState<string | null>(null);
  const targetId = target ? `${target.groupId}:${target.postId}` : null;
  useEffect(() => {
    retained.current = { reference: null, report: null, referenceId: null };
    setCategory(null); setNote(''); setTouched(false); setSentKey(null);
  }, [targetId]);

  const command = snap.command;
  const ours = !!command.key && (command.key === retained.current.reference || command.key === retained.current.report);
  const pending = ours && command.status === 'pending';
  const uncertain = ours && command.status === 'error' && (command.intent?.state === 'unknown' || isUncertain(command.error));
  const rejected = ours && command.status === 'error' && !uncertain;
  const sent = !!sentKey && command.key === sentKey && command.status === 'confirmed';
  const locked = pending || uncertain || sent;
  const noteError = touched && !note.trim() ? CC.reportNoteRequired : null;

  const sendReport = async (referenceId: string) => {
    if (!category) return;
    const key = retained.current.report ?? newKey();
    retained.current.report = key;
    await safety.report({ category, text: note.trim(), safetyReference: referenceId }, key);
    setSentKey(key);
  };

  const send = async () => {
    setTouched(true);
    if (!target || !category || !note.trim() || locked) return;
    try {
      let referenceId = retained.current.referenceId;
      if (!referenceId) {
        const key = retained.current.reference ?? newKey();
        retained.current.reference = key;
        referenceId = (await safety.createSafetyReference(target.groupId, { kind: 'post', resourceId: target.postId }, key)).id;
        retained.current.referenceId = referenceId;
      }
      await sendReport(referenceId);
    } catch {
      // The controller published the outcome. A definite rejection frees its key: the next attempt is a new command.
      const latest = safety.getSnapshot().command;
      if (latest.status === 'error' && !(latest.intent?.state === 'unknown' || isUncertain(latest.error))) {
        if (latest.key === retained.current.report) retained.current.report = null;
        if (latest.key === retained.current.reference) retained.current.reference = null;
      }
    }
  };

  /** Re-sends the exact retained command; a reference confirmed by the retry continues to the report. */
  const retry = async () => {
    const key = command.key;
    if (!key) return;
    await safety.retry(key);
    const result = safety.getSnapshot().command.result;
    if (result?.kind === 'reference') {
      retained.current.referenceId = result.value.id;
      await sendReport(result.value.id);
    } else if (result?.kind === 'report') {
      setSentKey(key);
    }
  };

  return (
    <KeyboardSheet visible={!!target} title={sent ? CC.reportSent : CC.reportTitle} onClose={onClose} testID={testID} closeTestID={`${testID}-close`}
      actions={sent
        ? <PrimaryAction label={CC.reportDone} captureId={`${testID}-done`} onPress={onClose} />
        : uncertain ? null
        : <PrimaryAction label={CC.reportSend} captureId={`${testID}-send`} loading={pending} disabled={!category} onPress={() => { void send(); }} />}>
      {sent ? (
        <CompletionMoment visible title={CC.reportSent} detail={CC.reportSentDetail} testID={`${testID}-receipt`} />
      ) : (
        <>
          <Txt role="body">{CC.reportIntro}</Txt>
          <View style={s.where}>
            <ScopeBadge scope="form_team" testID={`${testID}-scope`} />
            <Txt role="meta" tone="secondary">{CC.reportWhere}</Txt>
          </View>
          <Choices>
            {(Object.keys(reportCategoryCopy) as Category[]).map((value) => (
              <ChoiceRow key={value} testID={`${testID}-${value}`} title={reportCategoryCopy[value].label} detail={reportCategoryCopy[value].detail}
                selected={category === value} disabled={locked} onPress={() => setCategory(value)} />
            ))}
          </Choices>
          <NotesField label={CC.reportNote} placeholder={CC.reportNotePlaceholder} value={note} maxLength={NOTE_MAX} editable={!locked}
            testID={`${testID}-note`} errorMessage={noteError} onChangeText={setNote} />
          {uncertain ? (
            <InlineStatus tone="warning" message={CC.unknownReport} testID={`${testID}-unknown`} onRetry={retry} />
          ) : rejected ? (
            <InlineStatus tone="error" message={communityErrorCopy(command.error)} testID={`${testID}-error`} />
          ) : null}
        </>
      )}
    </KeyboardSheet>
  );
}

const s = StyleSheet.create({
  where: { gap: t.space.s8 },
});
