// Grounded coach panel for one GroundedCoachEntry: write a question, check exactly what will be used (the question
// and the listed details), then ask. Only the review the entry issued can be confirmed; Edit cancels that review.
// The answer and its sources come from the entry's snapshot, re-read after every intent, so a changed session or
// details clear the answer instead of leaving stale text on screen. A source opens only through selectCitation.
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import type { GroundedCoachEntry, GroundedCoachSnapshot } from '../../integration/groundedCoach';
import { Icon } from '../../features/shared/icons';
import { InlineStatus } from '../../features/shared/inline';
import { LightSurface } from '../../features/shared/light';
import { Entrance } from '../../features/shared/motionPrimitives';
import { L, t } from '../../features/shared/tokens';
import { Txt } from '../../features/shared/ui';
import { useEssentialOutline, useInputType } from '../../variants/a/theme';
import { PillAction } from './controls';
import { GroundedAnswerView } from './GroundedAnswerView';
import { groundedAnswer, questionStep, VOICE_COPY } from './presentation';

export const GROUNDED_COPY = {
  questionLabel: 'Your question',
  questionEmpty: 'Type a question first.',
  review: 'Check question',
  detailsTitle: 'Details used',
  noDetails: 'No personal details are added to this question.',
  unavailable: 'Research answers aren’t available right now.',
  another: 'Ask another question',
} as const;

export function GroundedCoachPanel({ coach, facts = [], initialQuestion = '', onOpenSource, testID = 'voice-grounded' }: {
  coach: GroundedCoachEntry;
  /** Details the person chose to include; shown in review exactly as they will be sent. */
  facts?: readonly Readonly<{ id: string; text: string }>[];
  initialQuestion?: string;
  onOpenSource?: (url: string) => void;
  testID?: string;
}) {
  const [snapshot, setSnapshot] = useState<GroundedCoachSnapshot>(() => coach.getSnapshot());
  const [question, setQuestion] = useState(initialQuestion);
  const [openSource, setOpenSource] = useState<string | null>(null);
  const outline = useEssentialOutline();
  const inputType = useInputType('body');
  const step = questionStep(snapshot);
  const refresh = () => setSnapshot(coach.getSnapshot());

  const startReview = () => {
    setOpenSource(null);
    coach.edit({ question, facts: facts.map(fact => ({ id: fact.id, text: fact.text })) });
    setSnapshot(coach.review());
  };
  const ask = () => {
    const issued = snapshot.review;
    if (!issued) return undefined;
    const confirmed = issued.confirm();
    setSnapshot(confirmed);
    if (confirmed.status !== 'confirmed') return undefined;
    const pending = coach.ask();
    refresh();
    return pending.then(refresh, refresh);
  };
  const retry = () => {
    if (snapshot.status === 'stale' || !snapshot.context) { startReview(); return undefined; }
    const pending = coach.ask();
    refresh();
    return pending.then(refresh, refresh);
  };
  const edit = () => {
    setSnapshot(snapshot.review ? snapshot.review.cancel() : coach.cancel());
    setOpenSource(null);
  };
  const select = (statementId: string | null) => {
    if (statementId === null) { setOpenSource(null); return; }
    setOpenSource(coach.selectCitation(statementId) ? statementId : null);
  };

  if (step === 'unavailable' && !snapshot.context && !snapshot.draft) {
    return <View testID={testID}><InlineStatus tone="info" message={GROUNDED_COPY.unavailable} testID={`${testID}-unavailable`} /></View>;
  }
  const editing = step === 'editing' || step === 'closed' || (step === 'unavailable' && !snapshot.context);
  return (
    <View testID={testID} style={s.panel}>
      {editing ? (
        <Entrance from="fade" testID={`${testID}-compose`}>
          <View style={s.compose}>
            <Txt role="caption" tone="secondary">{GROUNDED_COPY.questionLabel}</Txt>
            <TextInput testID={`${testID}-question`} value={question} onChangeText={setQuestion} multiline
              accessibilityLabel={GROUNDED_COPY.questionLabel} selectionColor={t.color.action}
              {...inputType.scaling} style={[inputType.style, s.input, outline]} />
            {step === 'unavailable' ? <InlineStatus tone="error" message={VOICE_COPY.answerUnavailable} testID={`${testID}-invalid`} /> : null}
            <PillAction label={GROUNDED_COPY.review} icon="search" kind="primary" haptic="light"
              reason={question.trim() ? null : GROUNDED_COPY.questionEmpty} onPress={startReview} testID={`${testID}-review`} />
          </View>
        </Entrance>
      ) : null}
      {step === 'review' && snapshot.review ? (
        <Entrance from="up" testID={`${testID}-check`}>
          <LightSurface level="e2" style={s.card}>
            <Txt role="sectionTitle" accessibilityRole="header">{VOICE_COPY.questionReviewTitle}</Txt>
            <Txt role="body" testID={`${testID}-check-question`}>{snapshot.review.question}</Txt>
            <Txt role="caption" tone="secondary">{GROUNDED_COPY.detailsTitle}</Txt>
            {snapshot.review.facts.length ? snapshot.review.facts.map(fact => (
              <View key={fact.id} style={s.fact}>
                <Icon name="check" size="inline" color={t.color.success} />
                <Txt role="meta" style={s.flex}>{fact.text}</Txt>
              </View>
            )) : <Txt role="meta" tone="secondary">{GROUNDED_COPY.noDetails}</Txt>}
            <Txt role="meta" tone="secondary">{VOICE_COPY.questionReviewDetail}</Txt>
            <PillAction label={VOICE_COPY.ask} icon="send" kind="primary" haptic="medium" onPress={() => { void ask(); }} testID={`${testID}-ask`} />
            <PillAction label={VOICE_COPY.edit} icon="pencil" kind="plain" haptic="selection" onPress={edit} testID={`${testID}-edit`} />
          </LightSurface>
        </Entrance>
      ) : null}
      {step === 'confirmed' || step === 'stale' || (step === 'unavailable' && snapshot.context) ? (
        <View style={s.answer}>
          {snapshot.context ? <Txt role="bodyStrong" testID={`${testID}-asked`}>{snapshot.review?.question ?? question}</Txt> : null}
          <GroundedAnswerView answer={groundedAnswer(snapshot.answer)} openSource={openSource} onSelectSource={select}
            onOpenSource={onOpenSource} onRetry={retry} testID={`${testID}-answer`} />
          {snapshot.answer.status !== 'pending' ? (
            <PillAction label={GROUNDED_COPY.another} icon="pencil" kind="plain" haptic="selection" onPress={edit} testID={`${testID}-another`} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  panel: { gap: t.space.s16 },
  compose: { gap: t.space.s8 },
  input: {
    minHeight: L.composer.minHeight, borderRadius: t.radius.field, borderWidth: t.stroke.control, borderColor: t.color.controlBorder,
    backgroundColor: t.color.surface, paddingHorizontal: L.composer.paddingX, paddingVertical: L.field.padding, color: t.color.ink,
    textAlignVertical: 'top',
  },
  card: { gap: t.space.s12 },
  fact: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s8 },
  flex: { flex: 1 },
  answer: { gap: t.space.s12 },
});
