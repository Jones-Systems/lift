// Bug report: capture → review exactly what will be sent → send → receipt. One calm step at a time (FlowStep slides,
// VoiceOver focus follows the title). The review shows the canonical payload itself, field by field, so what the member
// confirms is what leaves the phone. The flow owns the submission key: an unconfirmed send is retried as the same report.
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { BugDiagnostics, BugReport } from '../../api/bugIntake';
import { ApiError } from '../../api/transport';
import { Txt } from '../../variants/a/primitives';
import { shortDate } from '../../community/ui/copy';
import { newCommandKey, observe } from '../../community/ui/hooks';
import { BadgeRow, FactRow, IconWell, LaneCard, NotesField, Pill, QuietAction, ScopeBadge, SectionHeading } from '../../community/ui/kit';
import { FlowStep, StepTitle, useFocusTitleOnChange, type FlowDirection } from '../shared/flowStep';
import { CompletionMoment, Entrance } from '../shared/motionPrimitives';
import {
  BusyIndicator, Gutter, InlineStatus, Nav, PlainAction, PrimaryAction, Screen, Section, Subtitle, TextAnswer, Title, ToggleRow,
} from '../shared/ui';
import { t } from '../shared/tokens';
import { BR, bugReasonCopy, diagnosticRows, outcomeCopy, shortReference } from './copy';
import { collectBugDiagnostics } from './diagnostics';
import type { BugIntakeFlow, BugIntakeFlowBinding, BugIntakeFlowState, BugReportReview } from './flow';
import { bugIntakeCopy, reportStatusCopy } from './model';
import type { BugOutcomeConsumer, BugOutcomeConsumerState, BugReporterOutcomePort } from './outcome';
import { bugReportLimits } from '../../api/bugIntake';
import { useBugIntakeFlow, useBugOutcome, useFlowState } from './useBugIntakeFlow';

type Step = 'capture' | 'review' | 'receipt';
const ORDER: Readonly<Record<Step, number>> = { capture: 0, review: 1, receipt: 2 };

/** Root seam: one flow per mounted account session. Diagnostics are read from the build only when the member opts in. */
export function BugReportRoute({ resources, sessionGeneration, isCurrentSession, close, backLabel = BR.close, keyFactory = newCommandKey,
  screen = 'settings', outcomePort, diagnostics }: BugIntakeFlowBinding & {
  close: () => void;
  backLabel?: string;
  keyFactory?: () => string;
  /** Which part of the app the report was opened from; disclosed in the review when details are included. */
  screen?: BugDiagnostics['screen'];
  /** Permission-bound reporter outcome reader. Without one, the receipt shows no outcome line. */
  outcomePort?: BugReporterOutcomePort;
  /** Override for the build's technical details (tests, previews). null means none are available. */
  diagnostics?: BugDiagnostics | null;
}) {
  const binding = useMemo(() => ({ resources, sessionGeneration, isCurrentSession }), [resources, sessionGeneration]);
  const flow = useBugIntakeFlow(binding, keyFactory);
  const state = useFlowState(flow);
  const outcome = useBugOutcome(binding, outcomePort);
  const details = useMemo(() => (diagnostics === undefined ? collectBugDiagnostics(screen) : diagnostics), [diagnostics, screen]);
  if (!flow || !state) {
    return (
      <Screen testID={flow === null ? 'bug-ended' : 'bug-mounting'} nav={<Nav back={backLabel} onBack={close} />}>
        <Gutter><Title text={BR.endedTitle} /></Gutter>
        <Section>{flow === null ? <InlineStatus tone="info" message={bugIntakeCopy.sessionChanged} /> : <BusyIndicator label={BR.loading} />}</Section>
      </Screen>
    );
  }
  return <BugReportScreen flow={flow} state={state} close={close} backLabel={backLabel} diagnostics={details} outcome={outcome} />;
}

export type BugReportScreenProps = {
  flow: BugIntakeFlow;
  state: BugIntakeFlowState;
  close: () => void;
  backLabel?: string;
  diagnostics: BugDiagnostics | null;
  outcome?: { consumer: BugOutcomeConsumer | null; state: BugOutcomeConsumerState | null };
  testID?: string;
};

const messageOf = (error: unknown) =>
  error instanceof ApiError && error.code === 'bug_report_too_large' ? BR.tooLarge : BR.invalid;

export function BugReportScreen({ flow, state, close, backLabel = BR.close, diagnostics, outcome, testID = 'bug' }: BugReportScreenProps) {
  const [stage, setStage] = useState<'capture' | 'review'>('capture');
  // The confirmed review stays on screen while it is sent and while an unconfirmed send awaits retry: it is the payload.
  const [reviewed, setReviewed] = useState<BugReportReview | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [showReports, setShowReports] = useState(false);

  const phase = state.phase;
  const step: Step = phase === 'submitted' ? 'receipt'
    : phase === 'submitting' || phase === 'submission_unknown' ? 'review'
      : stage === 'review' && reviewed ? 'review' : 'capture';
  const last = useRef(step);
  const direction: FlowDirection = last.current === step ? 'none' : ORDER[step] > ORDER[last.current] ? 'forward' : 'back';
  useEffect(() => { last.current = step; }, [step]);
  const titleId = `${testID}-step-title`;
  useFocusTitleOnChange(step, titleId);

  if (phase === 'unavailable') {
    return (
      <Screen testID={`${testID}-ended`} nav={<Nav back={backLabel} onBack={close} />}>
        <Gutter><Title text={BR.endedTitle} /></Gutter>
        <Section>
          <InlineStatus tone="info" testID={`${testID}-ended-status`}
            message={bugReasonCopy(state.reason) ?? bugIntakeCopy.sessionChanged} />
          {state.originalEffectUnknown ? <Txt role="meta" tone="secondary" style={s.after}>{bugIntakeCopy.unknown}</Txt> : null}
        </Section>
      </Screen>
    );
  }

  const title = state.draft.title, description = state.draft.description;
  const titleError = attempted && !title.trim() ? BR.titleMissing : null;
  const descriptionError = attempted && !description.trim() ? BR.descriptionMissing : null;

  const edit = (fields: { title?: string; description?: string }) => {
    setProblem(null);
    try { flow.edit(fields); } catch (error) { setProblem(messageOf(error)); }
  };
  const toggleDiagnostics = (next: boolean) => {
    setProblem(null);
    try { flow.setDiagnostics(next && !!diagnostics, next && diagnostics ? diagnostics : undefined); } catch (error) { setProblem(messageOf(error)); }
  };
  const review = () => {
    setAttempted(true);
    if (!title.trim() || !description.trim()) return;
    try {
      setReviewed(flow.review());
      setStage('review');
      setProblem(null);
    } catch (error) {
      setProblem(messageOf(error));
    }
  };
  const send = () => {
    if (!reviewed) return;
    observe(() => flow.submitReviewed(reviewed.reviewRevision));
  };
  const backToEdit = () => { setStage('capture'); setReviewed(null); };
  const another = () => {
    try { flow.beginNew(); } catch (error) { setProblem(messageOf(error)); return; }
    setStage('capture'); setReviewed(null); setAttempted(false); setProblem(null);
  };
  const loadReports = () => { setShowReports(true); observe(() => flow.refresh()); };

  const sending = phase === 'submitting';
  const unknown = phase === 'submission_unknown';
  const rejected = phase === 'rejected' ? bugReasonCopy(state.reason) : null;
  const footer = step === 'capture' ? (
    <PrimaryAction label={BR.reviewAction} captureId={`${testID}-review`} onPress={review} />
  ) : step === 'review' ? (
    unknown ? null : rejected ? (
      <PrimaryAction label={BR.edit} captureId={`${testID}-edit`} onPress={backToEdit} />
    ) : (
      <View style={s.footer}>
        <PrimaryAction label={BR.send} captureId={`${testID}-send`} icon="send" loading={sending} disabled={!state.canSubmitReviewed && !sending}
          onPress={send} />
        <PlainAction label={BR.edit} captureId={`${testID}-back`} chevron={null} placement="centered" disabled={sending} onPress={backToEdit} />
      </View>
    )
  ) : (
    <View style={s.footer}>
      <PrimaryAction label={BR.done} captureId={`${testID}-done`} onPress={close} />
      <PlainAction label={BR.another} captureId={`${testID}-new`} chevron={null} placement="centered" onPress={another} />
    </View>
  );

  return (
    <Screen testID={testID} nav={<Nav back={backLabel} onBack={close} />} footer={footer} scrollToTopKey={step}>
      <FlowStep stepKey={step} direction={direction} testID={`${testID}-step-${step}`}>
        {step === 'capture' ? (
          <Capture testID={testID} titleId={titleId} title={title} description={description} titleError={titleError}
            descriptionError={descriptionError} consent={state.draft.diagnosticConsent} diagnostics={diagnostics} problem={problem ?? rejected}
            onEdit={edit} onDiagnostics={toggleDiagnostics} />
        ) : step === 'review' && reviewed ? (
          <Review testID={testID} titleId={titleId} review={reviewed} sending={sending} unknown={unknown} rejected={rejected}
            canRetry={state.canRetrySubmission} onRetry={() => flow.retrySubmission()} onCheckReports={loadReports} />
        ) : state.submitted ? (
          <Receipt testID={testID} titleId={titleId} report={state.submitted} outcome={outcome} />
        ) : null}
        {step !== 'receipt' && (step === 'capture' || showReports) ? (
          <Reports testID={testID} state={state} shown={showReports} onShow={loadReports} />
        ) : null}
      </FlowStep>
    </Screen>
  );
}

function Capture({ testID, titleId, title, description, titleError, descriptionError, consent, diagnostics, problem, onEdit, onDiagnostics }: {
  testID: string; titleId: string; title: string; description: string; titleError: string | null; descriptionError: string | null;
  consent: boolean; diagnostics: BugDiagnostics | null; problem: string | null;
  onEdit: (fields: { title?: string; description?: string }) => void; onDiagnostics: (value: boolean) => void;
}) {
  return (
    <>
      <Gutter>
        <StepTitle text={BR.captureTitle} testID={titleId} />
        <Subtitle text={BR.captureIntro} />
      </Gutter>
      <Section>
        <LaneCard tone="tint" testID={`${testID}-privacy`}>
          <View style={s.row}>
            <IconWell name="shield-check" />
            <View style={s.flex}><Txt role="meta">{bugIntakeCopy.privacy}</Txt></View>
          </View>
          <BadgeRow><ScopeBadge scope="form_team" /></BadgeRow>
        </LaneCard>
      </Section>
      <Section>
        <View style={s.fields}>
          <TextAnswer label={BR.titleLabel} value={title} placeholder={BR.titlePlaceholder} maxLength={bugReportLimits.title}
            onChangeText={(value) => onEdit({ title: value })} errorMessage={titleError ?? undefined} testID={`${testID}-title`} />
          <NotesField label={BR.descriptionLabel} value={description} placeholder={BR.descriptionPlaceholder} maxLength={bugReportLimits.description}
            onChangeText={(value) => onEdit({ description: value })} errorMessage={descriptionError} testID={`${testID}-description`} />
        </View>
      </Section>
      <Section>
        <ToggleRow label={BR.diagnosticsLabel} detail={diagnostics ? BR.diagnosticsDetail : BR.diagnosticsUnavailable} value={consent}
          onValueChange={onDiagnostics} testID={`${testID}-diagnostics`} />
        {consent && diagnostics ? (
          <Entrance from="fade" testID={`${testID}-diagnostics-preview`}>
            <LaneCard style={s.after}>
              <Txt role="caption" tone="secondary">{BR.diagnosticsPreview}</Txt>
              {diagnosticRows(diagnostics).map((row, index, rows) => (
                <FactRow key={row.key} label={row.label} value={row.value} last={index === rows.length - 1} testID={`${testID}-diagnostic-${row.key}`} />
              ))}
            </LaneCard>
          </Entrance>
        ) : null}
        {problem ? <InlineStatus tone="error" message={problem} testID={`${testID}-problem`} style={s.after} /> : null}
      </Section>
    </>
  );
}

function Review({ testID, titleId, review, sending, unknown, rejected, canRetry, onRetry, onCheckReports }: {
  testID: string; titleId: string; review: BugReportReview; sending: boolean; unknown: boolean; rejected: string | null;
  canRetry: boolean; onRetry: () => Promise<void>; onCheckReports: () => void;
}) {
  const payload = review.payload;
  const rows = payload.diagnostics ? diagnosticRows(payload.diagnostics) : [];
  return (
    <>
      <Gutter>
        <StepTitle text={BR.reviewTitle} testID={titleId} />
        <Subtitle text={BR.reviewIntro} />
      </Gutter>
      <Section>
        <LaneCard testID={`${testID}-payload`}>
          <SectionHeading title={BR.sentFields} trailing={<ScopeBadge scope="form_team" />} />
          <FactRow label={BR.title} value={payload.title} icon="type" testID={`${testID}-payload-title`} />
          <FactRow label={BR.description} value={payload.description} icon="message-square-text" testID={`${testID}-payload-description`}
            last={!payload.diagnosticConsent && !rows.length} />
          {payload.diagnostics ? (
            rows.map((row, index) => (
              <FactRow key={row.key} label={row.label} value={row.value} icon={index === 0 ? 'settings-2' : undefined}
                last={index === rows.length - 1} testID={`${testID}-payload-${row.key}`} />
            ))
          ) : (
            <FactRow label={BR.technical} value={BR.notIncluded} icon="settings-2" last testID={`${testID}-payload-technical`} />
          )}
        </LaneCard>
      </Section>
      <Section>
        <View style={s.notes}>
          <Txt role="meta" tone="secondary" testID={`${testID}-review-scope`}>{BR.reviewScope}</Txt>
          <Txt role="meta" tone="secondary">{review.privacy}</Txt>
          <Txt role="meta" tone="secondary">{review.diagnosticsNotice}</Txt>
        </View>
      </Section>
      {sending ? <Section><InlineStatus tone="busy" message={BR.sending} testID={`${testID}-sending`} /></Section> : null}
      {unknown ? (
        <Section>
          {canRetry ? (
            <InlineStatus tone="warning" message={bugIntakeCopy.unknown} retryLabel="Retry this report" testID={`${testID}-unknown`} onRetry={onRetry} />
          ) : (
            <>
              <InlineStatus tone="warning" message={bugReasonCopy('idempotency_conflict') ?? bugIntakeCopy.unknown} testID={`${testID}-conflict`} />
              <QuietAction label={BR.checkReports} icon="list-checks" testID={`${testID}-check-reports`} onPress={onCheckReports} />
            </>
          )}
        </Section>
      ) : null}
      {rejected ? <Section><InlineStatus tone="error" message={rejected} testID={`${testID}-rejected`} /></Section> : null}
    </>
  );
}

function Receipt({ testID, titleId, report, outcome }: {
  testID: string; titleId: string; report: BugReport;
  outcome?: { consumer: BugOutcomeConsumer | null; state: BugOutcomeConsumerState | null };
}) {
  const consumer = outcome?.consumer ?? null;
  useEffect(() => { if (consumer) observe(() => consumer.load(report.id)); }, [consumer, report.id]);
  const current = outcome?.state && outcome.state.reportId === report.id ? outcome.state : null;
  const line = current?.outcome ? outcomeCopy(current.outcome) : null;
  return (
    <>
      <Gutter><StepTitle text={BR.receiptHeading} testID={titleId} /></Gutter>
      <Section>
        <CompletionMoment visible title={BR.receiptTitle} detail={reportStatusCopy[report.state]} testID={`${testID}-receipt`} />
      </Section>
      <Section>
        <LaneCard testID={`${testID}-receipt-card`}>
          <FactRow label={BR.reference} value={shortReference(report.id)} icon="bookmark" testID={`${testID}-receipt-reference`} />
          <FactRow label={BR.sent} value={shortDate(report.createdAt)} icon="calendar-days" />
          <FactRow label={BR.status} value={reportStatusCopy[report.state]} icon="info" last testID={`${testID}-receipt-status`} />
        </LaneCard>
        <BadgeRow style={s.after}>
          <ScopeBadge scope="form_team" />
          <Pill tone="neutral" icon="settings-2" label={report.diagnosticConsent ? 'Technical details included' : 'No technical details'} />
        </BadgeRow>
        {consumer ? (
          <View style={s.after} testID={`${testID}-outcome`}>
            {current?.phase === 'loading' ? <BusyIndicator label={BR.outcomeLoading} size="inline" />
              : <Txt role="meta" tone="secondary">{line ?? BR.outcomeNone}</Txt>}
          </View>
        ) : null}
      </Section>
    </>
  );
}

function Reports({ testID, state, shown, onShow }: { testID: string; state: BugIntakeFlowState; shown: boolean; onShow: () => void }) {
  if (!shown) {
    return (
      <Section>
        <QuietAction label={BR.showReports} icon="inbox" tone="ink" testID={`${testID}-reports-show`} onPress={onShow} />
      </Section>
    );
  }
  return (
    <Section>
      <SectionHeading title={BR.yourReports} detail={BR.yourReportsDetail} testID={`${testID}-reports`} />
      {state.reading ? <BusyIndicator label={BR.loadingReports} testID={`${testID}-reports-loading`} />
        : state.readReason ? <InlineStatus tone="error" message={BR.readUnavailable} onRetry={onShow} testID={`${testID}-reports-error`} />
          : state.reports.length === 0 ? <Txt role="meta" tone="secondary" testID={`${testID}-reports-empty`}>{BR.noReports}</Txt>
            : (
              <View style={s.reports} accessibilityRole="list">
                {state.reports.map((report, index) => (
                  <LaneCard key={report.id} index={index} testID={`${testID}-report-${report.id}`}>
                    <Txt role="bodyStrong" numberOfLines={2}>{report.title}</Txt>
                    <Txt role="meta" tone="secondary">{`${shortDate(report.createdAt)} · ${reportStatusCopy[report.state]}`}</Txt>
                  </LaneCard>
                ))}
              </View>
            )}
    </Section>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s12 },
  fields: { gap: t.space.s16 },
  after: { marginTop: t.space.s12 },
  notes: { gap: t.space.s8 },
  footer: { gap: t.space.s8 },
  reports: { gap: t.space.s12, marginTop: t.space.s12 },
});
