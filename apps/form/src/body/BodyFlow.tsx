// Manual measurements and the optional Body Scan have separate consent and lifetimes. Manual entries stay on this
// screen. Body Scan photos stay in native memory and are never saved or uploaded; only derived proportion ranges are
// saved, and only after an explicit Save to profile.
import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import type { BodyScanStore } from '../api/bodyScans';
import { AccessibilityInfo, AppState, BackHandler, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import type { AppMode } from '../api/domain';
import { L, t } from '../features/shared/tokens';
import {
  AccountRow, ChipChoice, ChipSet, ChoiceRow, Choices, Eyebrow, Gutter, Nav, Notice, PlainAction, RowGroup, Screen, Section,
  Segmented, Sheet, StepFooter, Subtitle, Txt,
} from '../features/shared/ui';
import { useTextScale } from '../variants/a/theme';
import {
  BodyFieldError, BodyLengthField, DraftPointer, FieldCard, MeasurementRow, RatioCard, RatioGapCard, SessionOnlyPill, UndoBar,
  type FieldCardState,
} from './BodyParts';
import { FlowStep, Highlight, StepTitle, focusTitle, haptic, useFocusTitleOnChange } from './bodyMotion';
import {
  BODY_CAPABILITIES, bodyPrivacySummary, isUsable, type BodyCapability, type BodyCapabilityId, type BodyChoiceRow, type CapabilityStatus,
} from './capabilities';
import {
  BODY_COPY as C, CAPABILITY_TITLES, CHECKLIST_COPY, DRAFT_ERROR_COPY, INSTRUMENT_COPY, MEASURED_BY_COPY, UNAVAILABLE_COPY, sideLabel,
} from './copy';
import { useGuidedPhoto, type SavedScanControls } from './GuidedPhotoSession';
import { bodyScanStoreFor } from './scanStore';
import { ProportionRows, StructuralNotes, confidenceLabel } from './ScanResult';
import { savedBodyProportions } from './scan/proportions';
import type { PhotoSession } from './qualifiedCapture';
import {
  bodyStepDirection, bodyStepIndex, commitIntent, computedCount, draftErrorSummary, errorsByField, firstErrorField, isRatioGap,
  measurementLabel, ratioCards, type BodyNavIntent, type FieldKey, type RatioBar,
} from './entry';
import {
  CHECKLIST, CONSTRUCT_IDS, CONSTRUCTS, bodyReducer, computeRatios, createBodySession, formatLength, parseLength, previousRoute,
  type BodyCommand, type BodyEntry, type BodyRoute, type BodySessionState, type ClearReason, type ConstructId, type Instrument,
  type MeasuredBy, type ReportedMeasurement, type Side,
} from './session';

export type BodyFlowProps = {
  /** Authenticated Form account. Used only to isolate the session. A change clears everything. */
  accountId: string;
  /** Optional original shell binding. Omit to keep the manual flow alone. */
  photoSession?: PhotoSession;
  /** Account-wide presentation mode from Settings. Changes detail shown, never choices, limits or capabilities. */
  appMode: AppMode;
  /** Called after the session has been cleared. */
  onClose: () => void;
  /** 'choices' opens the read-only body data choices page (Settings privacy rows). Default 'overview'. */
  entry?: BodyEntry;
  /** Saved Body Scan results for this sign-in. Defaults to the Form API when a photo session is present. */
  scans?: BodyScanStore | null;
};

const NAV_NAME: Record<BodyRoute, string> = {
  overview: 'Body', purpose: 'Session', protocol: 'Setup', measure: 'Measure', results: 'Measurements', limits: 'Body', choices: 'Body',
};

const STATUS_LABEL: Record<CapabilityStatus, string> = {
  unsupported: 'Unsupported', unconfigured: 'Not set up', implemented_unverified: 'Not verified', qualified: 'Qualified',
};

const UNAVAILABLE_ROWS = ['cameraCapture', 'automaticEstimates', 'anatomicalAssessment', 'retainedMeasurements'] as const;

/** The session-only reminder shows from the protocol step on, once the explicit choice has been made. */
const PILL_ROUTES: readonly BodyRoute[] = ['protocol', 'measure', 'results'];

export function BodyFlow({ accountId, appMode, onClose, entry = 'overview', photoSession, scans }: BodyFlowProps) {
  const [state, dispatch] = useReducer(bodyReducer, undefined, () => createBodySession(accountId, entry));
  const store = useMemo(() => scans !== undefined ? scans
    : photoSession?.accountId === accountId ? bodyScanStoreFor(photoSession) : null, [scans, photoSession, accountId]);
  const { screen: photoScreen, allowed: guided, start: startPhotos, finish: finishPhotos, message: photoMessage, savedScan } =
    useGuidedPhoto(photoSession, { accountId, generation: state.generation }, store);
  const [covered, setCovered] = useState(false);
  const [clearedNotice, setClearedNotice] = useState(false);
  const latest = useRef(state);
  latest.current = state;
  // Why the route last changed, for the page transition: a Back press goes back, anything else goes forward. Set just
  // before the command that changes the route, so it is already right in the render that shows the new page.
  const intent = useRef<BodyNavIntent>('forward');
  // The ratios already shown in this session (key → value), so a card grows only when it is new or its value changed.
  // They are derived measurements: they live in this ref only, are emptied with every new session, and are never logged.
  const seen = useRef<Map<string, number>>(new Map());
  useEffect(() => { seen.current.clear(); }, [state.generation]);
  useFocusTitleOnChange(state.route, 'body-title');

  // Commands from this render carry this render's generation; a late one from an earlier session is ignored.
  const send = (command: BodyCommand) => {
    intent.current = 'forward';
    setClearedNotice(false);
    dispatch({ ...command, generation: state.generation });
  };
  const close = (reason: ClearReason) => {
    dispatch({ type: 'clear', reason, generation: latest.current.generation });
    onClose();
  };

  useEffect(() => { dispatch({ type: 'account', accountId }); }, [accountId]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      // Hide values whenever Form isn't in front; clear them once it reaches the background.
      if (next !== 'active') finishPhotos('background');
      setCovered(next !== 'active');
      if (next === 'background') {
        const held = latest.current.measurements.length > 0 || latest.current.processing !== null || latest.current.removed !== null;
        dispatch({ type: 'clear', reason: 'background', generation: latest.current.generation });
        if (held) setClearedNotice(true);
      }
    });
    return () => subscription.remove();
  }, [finishPhotos]);

  const back = () => {
    if (photoScreen) { finishPhotos('cancel'); return; }
    intent.current = 'back';
    const target = previousRoute(latest.current);
    if (target === 'close') close('cancel');
    else dispatch({ type: 'navigate', route: target, generation: latest.current.generation });
  };
  const backRef = useRef(back);
  backRef.current = back;
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { backRef.current(); return true; });
    return () => subscription.remove();
  }, []);

  const [pillOpen, setPillOpen] = useState(false);
  const showPill = state.processing === 'session_only' && PILL_ROUTES.includes(state.route);
  useEffect(() => { if (!showPill) setPillOpen(false); }, [showPill]);

  // Between an account change and its reset, render nothing from the previous account's session.
  if (state.accountId !== accountId) return <View style={s.cover} />;
  if (covered) {
    return <View testID="body-covered" style={s.cover}><Txt role="body" tone="secondary">{C.covered}</Txt></View>;
  }
  if (photoScreen) return photoScreen;

  const advanced = appMode === 'advanced';
  const previous = previousRoute(state);
  const pill = showPill ? () => setPillOpen(true) : null;
  const nav = <BodyNav previous={previous} onBack={back} onClose={() => close('cancel')} pill={pill} />;
  const notice = clearedNotice
    ? <Section tight><Notice kind="info" captureId="body-cleared" text={C.cleared} /></Section>
    : null;
  const props = { state, send, advanced, nav, notice, close, guided, pill, seen: seen.current };

  return (
    <>
      <FlowStep stepKey={state.route} direction={bodyStepDirection(intent.current)} resetKey={state.generation}>
        <Page route={state.route} {...props} startPhotos={startPhotos} photoMessage={photoMessage} savedScan={savedScan} />
      </FlowStep>
      <Sheet visible={pillOpen && showPill} title={C.pillSheetTitle} onClose={() => setPillOpen(false)}
        testID="body-session-sheet" closeTestID="body-session-close">
        <Txt role="body">{C.purpose.sessionOnlyDetail}</Txt>
      </Sheet>
    </>
  );
}

function Page({ route, startPhotos, photoMessage, savedScan, ...props }: PageProps & {
  route: BodyRoute; startPhotos?: () => void; photoMessage: string | null; savedScan: SavedScanControls;
}) {
  switch (route) {
    case 'overview': return <Overview {...props} startPhotos={startPhotos} photoMessage={photoMessage} savedScan={savedScan} />;
    case 'purpose': return <Purpose {...props} />;
    case 'protocol': return <Protocol {...props} />;
    case 'measure': return <Measure {...props} />;
    case 'results': return <Results {...props} />;
    case 'choices': return <ChoicesPage {...props} />;
    case 'limits': return <Limits {...props} />;
  }
}

export type BodyPageProps = {
  state: BodySessionState;
  send: (command: BodyCommand) => void;
  advanced: boolean;
  /** Guided photos are available for this session (a qualified photo port). Absent, the manual flow alone. */
  guided?: boolean;
  nav: ReactNode;
  notice: ReactNode;
  close: (reason: ClearReason) => void;
  /** Opens the session-only sheet. Null when the reminder doesn't apply to this page. */
  pill: (() => void) | null;
  /** Ratios already shown this session. Absent (the gallery frames), every ratio card is at rest. */
  seen?: Map<string, number>;
};
type PageProps = BodyPageProps;

/** The real Measure and Results pages, for the fixture-only gallery frames (BodyGallery). */
export { Measure as BodyMeasurePage, Results as BodyResultsPage };

/** Back, or Close on the first page. The session-only pill takes the trailing slot, except at large text, where it moves under the header. */
export function BodyNav({ previous, onBack, onClose, pill }: {
  previous: BodyRoute | 'close'; onBack: () => void; onClose: () => void; pill: (() => void) | null;
}) {
  const { large } = useTextScale();
  if (previous === 'close') return <Nav trailing={<PlainAction label={C.close} captureId="body-close" chevron={null} onPress={onClose} />} />;
  return <Nav back={NAV_NAME[previous]} onBack={onBack} trailing={pill && !large ? <SessionOnlyPill onPress={pill} /> : undefined} />;
}

function Header({ title, subtitle, eyebrow, step, pill }: {
  title: string; subtitle?: string; eyebrow?: string; step?: number | null; pill?: (() => void) | null;
}) {
  const { large } = useTextScale();
  return (
    <Gutter>
      {step ? <Eyebrow text={C.step(step)} /> : null}
      {eyebrow ? <Eyebrow text={eyebrow} /> : null}
      <StepTitle text={title} testID="body-title" />
      {subtitle ? <Subtitle text={subtitle} /> : null}
      {pill && large ? <SessionOnlyPill placement="header" onPress={pill} /> : null}
    </Gutter>
  );
}

function capabilityDetail(capability: BodyCapability): string {
  return capability.reason ? UNAVAILABLE_COPY[capability.reason] : '';
}

function statusValue(advanced: boolean, capability: BodyCapability): string | null {
  return advanced ? STATUS_LABEL[capability.status] : null;
}

/* ---------------- overview ---------------- */

function Overview({ send, advanced, nav, notice, close, guided, startPhotos, photoMessage, savedScan }: PageProps & {
  startPhotos?: () => void; photoMessage: string | null; savedScan: SavedScanControls;
}) {
  const manual = BODY_CAPABILITIES.manualSession;
  const unavailable = UNAVAILABLE_ROWS.filter(id => !guided || (id !== 'cameraCapture' && id !== 'automaticEstimates'));
  return (
    <Screen testID="body-overview" nav={nav} footer={
      <StepFooter label={guided ? 'Enter measurements' : C.overview.continue} testID="body-continue" disabled={!isUsable(manual)}
        onPress={() => send({ type: 'navigate', route: 'purpose' })} secondary={C.overview.notNow} onSecondary={() => close('cancel')} />
    }>
      <Header title={C.overview.title} subtitle={C.overview.subtitle} />
      {notice}
      <RowGroup heading={C.overview.availableHeading}>
        <AccountRow label={C.overview.manual} detail={C.overview.manualDetail} value={statusValue(advanced, manual)} />
        <AccountRow label={C.overview.checklist} detail={C.overview.checklistDetail} last={!guided} />
        {guided ? <AccountRow testID="body-guided-photos" label="Body Scan" onPress={startPhotos}
          detail={startPhotos ? 'Take a front and side photo to estimate your proportion ranges on this device. Photos are never saved.' : photoMessage}
          last /> : null}
      </RowGroup>
      <SavedScan controls={savedScan} />
      {photoMessage && (!guided || startPhotos)
        ? <Section tight><Notice kind="info" text={photoMessage} captureId="body-photo-status" announce /></Section> : null}
      <RowGroup heading={C.overview.unavailableHeading}>
        {unavailable.map((id, i) => {
          const capability = BODY_CAPABILITIES[id];
          return (
            <AccountRow key={id} testID={`body-unavailable-${id}`} label={CAPABILITY_TITLES[id]} detail={capabilityDetail(capability)}
              value={statusValue(advanced, capability)} last={i === unavailable.length - 1} />
          );
        })}
      </RowGroup>
      <Section tight>
        <PlainAction label={C.overview.limitsAction} captureId="body-limits" onPress={() => send({ type: 'navigate', route: 'limits' })} />
        <Txt role="meta" tone="secondary">{C.overview.scope}</Txt>
      </Section>
    </Screen>
  );
}

/* ---------------- purpose: explicit session choice ---------------- */

function UnavailableChoice({ id, label, advanced, last }: { id: BodyCapabilityId; label: string; advanced: boolean; last?: boolean }) {
  const capability = BODY_CAPABILITIES[id];
  return (
    <AccountRow testID={`body-choice-${id}`} label={label} detail={capabilityDetail(capability)}
      value={advanced ? STATUS_LABEL[capability.status] : 'Not available'} last={last} />
  );
}

function Purpose({ state, send, advanced, nav, guided }: PageProps) {
  const chosen = state.processing === 'session_only';
  return (
    <Screen testID="body-purpose" nav={nav} footer={
      <StepFooter label={C.purpose.continue} testID="body-purpose-continue" disabled={!chosen}
        onPress={() => send({ type: 'navigate', route: 'protocol' })} />
    }>
      <Header step={bodyStepIndex(state.route)} title={C.purpose.title} subtitle={C.purpose.subtitle} />
      <Section>
        <Choices>
          <ChoiceRow testID="body-session-only" title={C.purpose.sessionOnly} detail={C.purpose.sessionOnlyDetail} selected={chosen}
            onPress={() => send({ type: 'choose_processing', choice: 'session_only' })} />
        </Choices>
      </Section>
      <RowGroup heading={C.purpose.unavailableHeading}>
        <UnavailableChoice id="retainedMeasurements" label={C.purpose.saveMeasurements} advanced={advanced} />
        <UnavailableChoice id={guided ? 'retainedPhotos' : 'cameraCapture'} label={C.purpose.savePhotos} advanced={advanced} last />
      </RowGroup>
      <RowGroup heading={C.purpose.separateHeading}>
        <UnavailableChoice id="externalProcessing" label={C.purpose.external} advanced={advanced} />
        <UnavailableChoice id="improvementContribution" label={C.purpose.improve} advanced={advanced} last />
      </RowGroup>
      <Section tight><Txt role="meta" tone="secondary">{C.purpose.footnote}</Txt></Section>
    </Screen>
  );
}

/* ---------------- protocol: guided front/side checklist, no capture ---------------- */

function Protocol({ state, send, nav, close, pill, guided }: PageProps) {
  return (
    <Screen testID="body-protocol" nav={nav} footer={
      <StepFooter label={C.protocol.enter} testID="body-protocol-enter" onPress={() => send({ type: 'navigate', route: 'measure' })}
        secondary={C.protocol.skip} onSecondary={() => close('cancel')} />
    }>
      <Header step={bodyStepIndex(state.route)} title={C.protocol.title} pill={pill}
        subtitle={guided ? 'This optional checklist is for your own reference. Manual entry doesn’t use the camera.' : C.protocol.subtitle} />
      <Section>
        <Segmented testID="body-view" items={[{ value: 'front', label: C.protocol.front }, { value: 'side', label: C.protocol.side }] as const}
          selected={state.view} onSelect={(view) => send({ type: 'set_view', view })} />
        <Choices multi>
          {CHECKLIST[state.view].map((id) => (
            <ChoiceRow key={id} testID={`body-check-${id}`} multi title={CHECKLIST_COPY[id]} selected={state.checked.includes(id)}
              onPress={() => send({ type: 'toggle_check', id })} />
          ))}
        </Choices>
        <Txt role="meta" tone="secondary">{guided ? 'For guided photos, return to Body.' : C.protocol.note}</Txt>
      </Section>
    </Screen>
  );
}

/* ---------------- measure: one manual entry at a time ---------------- */

/** Where VoiceOver focus goes for each field: the heading (or, for the side, the label) of the answer that needs it. */
const FIELD_FOCUS: Record<FieldKey, string> = {
  construct: 'body-field-construct', side: 'body-field-side', value: 'body-field-value', measuredBy: 'body-field-measuredBy',
};

/**
 * Posts one screen-reader announcement after the focus move that `focusTitle` schedules for the next frame, queued
 * behind what that focus reads (iOS), so the summary never talks over it or over anything else. Returns a cancel, so a
 * page that goes away (or a newer summary) within that frame never leaves a stale announcement behind.
 */
function announceAfterFocus(text: string): () => void {
  const post = () => AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: true });
  if (typeof requestAnimationFrame !== 'function') {
    post();
    return () => undefined;
  }
  const frame = requestAnimationFrame(post);
  return () => cancelAnimationFrame(frame);
}

function Measure({ state, send, advanced, nav, close, pill }: PageProps) {
  const { draft, draftErrors, measurements, editing, removed } = state;
  const sided = draft.construct ? CONSTRUCTS[draft.construct].sided : false;
  const count = measurements.length;
  const fieldErrors = errorsByField(draftErrors);
  const errorCount = Object.keys(fieldErrors).length;
  const messageFor = (field: FieldKey) => (fieldErrors[field] ? DRAFT_ERROR_COPY[fieldErrors[field]!] : null);
  const ready = computedCount(computeRatios(measurements));
  const intent = commitIntent(state);

  // Once a movement is chosen the list folds to that one row and its "how to measure" detail, which keeps every answer
  // within reach of the top of the page; Change opens the list again.
  const [choosing, setChoosing] = useState(false);
  const showAll = !draft.construct || choosing;

  // The next answer to give is the active card; after a rejected commit it is the highest answer that needs attention.
  const answered = {
    construct: !!draft.construct && (!sided || !!draft.side),
    value: parseLength(draft.valueText, draft.unit).ok,
    measuredBy: !!draft.measuredBy,
  };
  const next: FieldKey | null = firstErrorField(draftErrors)
    ?? (!answered.construct ? (draft.construct ? 'side' : 'construct') : !answered.value ? 'value' : !answered.measuredBy ? 'measuredBy' : null);
  const cardState = (...fields: FieldKey[]): FieldCardState =>
    (fields.some((field) => fieldErrors[field]) ? 'error' : next && fields.includes(next) ? 'active' : 'idle');

  // A rejected commit: bring the highest answer that needs attention back into view if the page has scrolled past it,
  // send VoiceOver focus to it, and announce one summary. The field errors themselves stay quiet. Card positions and the
  // scroll offset are kept in refs, never state; the Screen can only scroll to the top, which is enough because every
  // card sits near the top of the page.
  const [scrollKey, setScrollKey] = useState(0);
  const scrollY = useRef(0);
  const tops = useRef<Partial<Record<FieldKey, number>>>({});
  const at = (...fields: FieldKey[]) => (event: LayoutChangeEvent) => {
    for (const field of fields) tops.current[field] = event.nativeEvent.layout.y;
  };
  const rejected = useRef(draftErrors);
  const cancelSummary = useRef<(() => void) | null>(null);
  useEffect(() => () => cancelSummary.current?.(), []);
  useEffect(() => {
    const before = rejected.current;
    rejected.current = draftErrors;
    if (draftErrors === before) return;
    const summary = draftErrorSummary(draftErrors);
    if (!summary) return;
    const top = tops.current[summary.field];
    if (top !== undefined && top < scrollY.current) setScrollKey((key) => key + 1);
    focusTitle(FIELD_FOCUS[summary.field]);
    cancelSummary.current?.();
    cancelSummary.current = announceAfterFocus(summary.text);
  }, [draftErrors]);

  // Say what a commit did. The list is compared by identity, so editing the draft, removing an entry or remounting the
  // page announces nothing; a replaced entry is "updated", a new one "added", and one put back by Undo "restored".
  // Values are announced, never logged. The same moment taps a light haptic and washes the entry's row. The row has
  // mounted by now, so the wash is a change of its trigger after mount, which is what the highlight plays on.
  const announced = useRef(measurements);
  const restoring = useRef<string | null>(null);
  const [flash, setFlash] = useState<{ id: string; count: number } | null>(null);
  useEffect(() => {
    const before = announced.current;
    announced.current = measurements;
    const restoredId = restoring.current;
    restoring.current = null;
    if (measurements === before) return;
    const fresh = measurements.find((m) => !before.includes(m));
    if (!fresh) return;
    const announce = fresh.id === restoredId ? C.measure.announceRestored
      : measurements.length > before.length ? C.measure.announceAdded : C.measure.announceUpdated;
    AccessibilityInfo.announceForAccessibility(announce(measurementLabel(fresh), formatLength(fresh)));
    haptic('light');
    setFlash((previous) => ({ id: fresh.id, count: (previous?.count ?? 0) + 1 }));
  }, [measurements]);

  // Removing an entry ends the edit, so the Remove button goes away; VoiceOver lands on the Undo offer instead.
  const offered = useRef(removed);
  useEffect(() => {
    const before = offered.current;
    offered.current = removed;
    if (removed && removed !== before) focusTitle('body-undo-message');
  }, [removed]);
  const undo = () => {
    restoring.current = removed?.measurement.id ?? null;
    send({ type: 'undo_remove' });
  };

  // The footer grows while it shows the Undo bar or the pointer; the page grows by as much, so nothing hides under it.
  const [footerExtra, setFooterExtra] = useState(0);

  const commitLabel = intent.kind === 'update' ? C.measure.update(intent.label)
    : intent.kind === 'replace' ? C.measure.replace(intent.label) : editing ? C.measure.save : C.measure.add;
  const removedLabel = removed ? measurementLabel(removed.measurement) : '';

  return (
    <Screen testID="body-measure" nav={nav} onScroll={(y) => { scrollY.current = y; }} scrollToTopKey={scrollKey} footer={
      <>
        <View onLayout={(event) => setFooterExtra(event.nativeEvent.layout.height)}>
          {removed ? (
            <UndoBar message={C.measure.removed(removedLabel, formatLength(removed.measurement))} actionLabel={C.measure.undoA11y(removedLabel)}
              onUndo={undo} />
          ) : null}
          <DraftPointer count={errorCount} />
        </View>
        <StepFooter label={commitLabel} testID="body-measure-commit" onPress={() => send({ type: 'commit_draft' })}
          secondary={count ? C.measure.review(count) : C.measure.skip}
          onSecondary={() => (count ? send({ type: 'navigate', route: 'results' }) : close('cancel'))} />
      </>
    }>
      <Header step={bodyStepIndex(state.route)} title={editing ? C.measure.editTitle : C.measure.title}
        subtitle={intent.kind === 'update' ? C.measure.editSubtitle(intent.label, intent.text) : C.measure.subtitle} pill={pill} />
      <FieldCard heading={C.measure.what} headingId={FIELD_FOCUS.construct} state={cardState('construct', 'side')}
        onLayout={at('construct', 'side')} testID="body-card-what">
        <Choices>
          {CONSTRUCT_IDS.filter((id) => showAll || id === draft.construct).map((id) => {
            const construct = CONSTRUCTS[id];
            const detail = [
              construct.endpoints,
              construct.sided ? C.measure.helper : null,
              advanced ? construct.protocol : null,
            ].filter(Boolean).join(' ');
            return (
              <ChoiceRow key={id} testID={`body-construct-${id}`} title={construct.label} detail={detail}
                selected={draft.construct === id} onPress={() => { setChoosing(false); send({ type: 'edit_draft', patch: { construct: id } }); }} />
            );
          })}
        </Choices>
        {showAll ? null : (
          <PlainAction label={C.measure.change} captureId="body-construct-change" chevron={null} accessibilityLabel={C.measure.changeA11y}
            expanded={false} style={s.change} onPress={() => setChoosing(true)} />
        )}
        <BodyFieldError message={messageFor('construct')} testID="body-construct-error" />
        {sided ? (
          <View style={s.subgroup}>
            <Txt role="meta" tone="secondary" captureId={FIELD_FOCUS.side}>{C.measure.side}</Txt>
            <ChipSet>
              {(['left', 'right'] as const).map((side: Side) => (
                <ChipChoice key={side} testID={`body-side-${side}`} label={sideLabel(side)} selected={draft.side === side}
                  onPress={() => send({ type: 'edit_draft', patch: { side } })} />
              ))}
            </ChipSet>
            <BodyFieldError message={messageFor('side')} testID="body-side-error" />
          </View>
        ) : null}
        {intent.kind === 'replace' ? (
          <Txt role="meta" tone="secondary" testID="body-replace-note">{C.measure.replaceNote(intent.label, intent.text)}</Txt>
        ) : null}
      </FieldCard>
      <FieldCard heading={C.measure.value} headingId={FIELD_FOCUS.value} state={cardState('value')} onLayout={at('value')}
        testID="body-card-value">
        <BodyLengthField text={draft.valueText} unit={draft.unit} error={messageFor('value')}
          onText={(valueText) => send({ type: 'edit_draft', patch: { valueText } })}
          onUnit={(unit) => send({ type: 'edit_draft', patch: { unit } })} />
      </FieldCard>
      <FieldCard heading={C.measure.measuredBy} headingId={FIELD_FOCUS.measuredBy} state={cardState('measuredBy')}
        onLayout={at('measuredBy')} testID="body-card-by">
        <ChipSet>
          {(Object.keys(MEASURED_BY_COPY) as MeasuredBy[]).map((by) => (
            <ChipChoice key={by} testID={`body-by-${by}`} label={MEASURED_BY_COPY[by]} selected={draft.measuredBy === by}
              onPress={() => send({ type: 'edit_draft', patch: { measuredBy: by } })} />
          ))}
        </ChipSet>
        <BodyFieldError message={messageFor('measuredBy')} testID="body-by-error" />
      </FieldCard>
      <FieldCard heading={C.measure.instrument} headingId="body-field-instrument" state="idle" testID="body-card-tool">
        <ChipSet>
          {(Object.keys(INSTRUMENT_COPY) as Instrument[]).map((tool) => (
            <ChipChoice key={tool} testID={`body-tool-${tool}`} label={INSTRUMENT_COPY[tool]} selected={draft.instrument === tool}
              onPress={() => send({ type: 'edit_draft', patch: { instrument: draft.instrument === tool ? null : tool } })} />
          ))}
        </ChipSet>
      </FieldCard>
      {editing ? (
        <Section tight>
          <PlainAction label={C.measure.remove} captureId="body-remove" chevron={null} tone="ink"
            onPress={() => send({ type: 'remove_measurement', id: editing })} />
        </Section>
      ) : null}
      {ready ? (
        <Section tight>
          <Txt role="meta" tone="secondary" testID="body-ratio-progress">{C.measure.ratioProgress(ready)}</Txt>
        </Section>
      ) : null}
      {count ? (
        <RowGroup heading={C.measure.added}>
          {measurements.map((m, i) => (
            <Highlight key={m.id} trigger={flash?.id === m.id ? flash.count : 0}>
              <AccountRow testID={`body-added-${m.id}`} label={measurementLabel(m)} value={formatLength(m)}
                detail={m.id === editing ? C.measure.editingRow : null}
                onPress={() => send({ type: 'edit_measurement', id: m.id })} last={i === count - 1} />
            </Highlight>
          ))}
          <Txt role="meta" tone="secondary" style={s.hint}>{C.measure.editHint}</Txt>
        </RowGroup>
      ) : null}
      <View style={{ height: footerExtra }} />
    </Screen>
  );
}

/* ---------------- results: descriptive only ---------------- */

function measurementDetail(m: ReportedMeasurement, advanced: boolean): string {
  const by = MEASURED_BY_COPY[m.provenance.measuredBy];
  if (!advanced) return `Measured by: ${by.toLowerCase()}`;
  const tool = m.provenance.instrument ? INSTRUMENT_COPY[m.provenance.instrument] : 'Instrument not given';
  return `${m.mm} mm · ${m.provenance.protocol} · ${by} · ${tool} · Reported, not verified`;
}

function Results({ state, send, advanced, nav, close, pill, seen }: PageProps) {
  const cards = ratioCards(computeRatios(state.measurements));
  // Computed ratios first (raised), then the ones still waiting for an entry (recessed), each group in ratio order.
  const computed = cards.filter((card): card is RatioBar => !isRatioGap(card));
  const gaps = cards.filter(isRatioGap);
  // A card grows the first time its ratio is shown in this session, and again if its value changes. Marking it seen
  // waits until it has been drawn, and the card keeps playing if this page renders again meanwhile.
  const grows = (card: RatioBar) => !!seen && seen.get(card.key) !== card.value;
  useEffect(() => {
    if (seen) for (const card of computed) seen.set(card.key, card.value);
  });
  // A gap card's action starts a fresh entry with that movement (and side) already chosen, then opens the form.
  const add = (construct: ConstructId, side: Side | null) => {
    send({ type: 'new_measurement' });
    send({ type: 'edit_draft', patch: { construct, side } });
    send({ type: 'navigate', route: 'measure' });
  };
  return (
    <Screen testID="body-results" nav={nav} footer={
      <StepFooter label={C.results.done} testID="body-done" onPress={() => close('done')}
        secondary={C.results.addAnother} onSecondary={() => { send({ type: 'new_measurement' }); send({ type: 'navigate', route: 'measure' }); }} />
    }>
      <Header step={bodyStepIndex(state.route)} eyebrow={C.results.eyebrow} title={C.results.title} pill={pill} />
      <RowGroup heading={C.results.measurementsHeading}>
        {state.measurements.map((m, i) => (
          <MeasurementRow key={m.id} testID={`body-result-${m.id}`} label={measurementLabel(m)} value={formatLength(m)}
            detail={measurementDetail(m, advanced)} onPress={() => send({ type: 'edit_measurement', id: m.id })}
            last={i === state.measurements.length - 1} />
        ))}
      </RowGroup>
      <RowGroup heading={C.results.ratiosHeading}>
        <View style={s.cards}>
          {computed.map((card, i) => <RatioCard key={card.key} card={card} advanced={advanced} animate={grows(card)} order={i} />)}
          {gaps.map((gap) => <RatioGapCard key={gap.key} gap={gap} onAdd={add} />)}
        </View>
      </RowGroup>
      <Section tight>
        <Txt role="meta" tone="secondary">{C.results.meaning}</Txt>
        <Notice kind="info" captureId="body-ephemeral" text={C.results.ephemeral} />
      </Section>
    </Screen>
  );
}

/* ---------------- choices: read-only status for Settings ---------------- */

function ChoicesPage({ advanced, nav }: PageProps) {
  const summary = bodyPrivacySummary();
  const rows: readonly (readonly [BodyCapabilityId, BodyChoiceRow])[] = summary.status === 'ready'
    ? [['retainedPhotos', summary.photos], ['retainedMeasurements', summary.derived], ['improvementContribution', summary.improvement]]
    : [];
  return (
    <Screen testID="body-choices" nav={nav}>
      <Header title={C.choices.title} subtitle={C.choices.subtitle} />
      <RowGroup>
        {rows.map(([id, row], i) => {
          const capability = BODY_CAPABILITIES[id];
          return (
            <AccountRow key={id} testID={`body-privacy-${id}`} label={row.label} detail={capabilityDetail(capability)}
              value={advanced ? `${row.value} · ${STATUS_LABEL[capability.status]}` : row.value} last={i === rows.length - 1} />
          );
        })}
      </RowGroup>
      <RowGroup>
        <AccountRow label={C.choices.session} detail={C.choices.sessionDetail} last />
      </RowGroup>
      <Section tight><Txt role="meta" tone="secondary">{C.choices.footnote}</Txt></Section>
    </Screen>
  );
}

/* ---------------- limits ---------------- */

function Limits({ nav }: PageProps) {
  return (
    <Screen testID="body-limits-page" nav={nav}>
      <Header title={C.limits.title} subtitle={C.limits.subtitle} />
      <RowGroup>
        {C.limits.items.map((item, i) => (
          <AccountRow key={item.title} label={item.title} detail={item.detail} last={i === C.limits.items.length - 1} />
        ))}
      </RowGroup>
    </Screen>
  );
}

/* ---------------- saved Body Scan: derived ranges only, explicit delete ---------------- */

function SavedScan({ controls }: { controls: SavedScanControls }) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [failed, setFailed] = useState(false);
  const { saved, remove } = controls;
  if (saved.status === 'error') {
    return <Section tight><Notice kind="info" captureId="body-saved-scan-error" text="Your saved Body Scan couldn’t be loaded. Try again later." /></Section>;
  }
  if (saved.status !== 'ready' || !saved.scan) return null;
  const proportions = savedBodyProportions(saved.scan);
  const erase = () => {
    if (!remove || deleting) return;
    setDeleting(true); setFailed(false);
    void remove().then(ok => { setDeleting(false); setConfirming(false); setFailed(!ok); });
  };
  return (
    <>
      <ProportionRows ranges={saved.scan.ranges} confidence={saved.scan.confidence} />
      <Section tight>
        <Txt role="meta" tone="secondary" testID="body-saved-scan">{`Saved Body Scan from ${saved.scan.createdAt.slice(0, 10)} · ${confidenceLabel(saved.scan.confidence)} confidence. Derived numbers only; no photos are kept.`}</Txt>
      </Section>
      <StructuralNotes notes={proportions.structuralNotes} />
      <Section tight>
        {failed ? <Notice kind="error" announce captureId="body-saved-scan-delete-failed" text="Form couldn’t confirm the delete. Try again." /> : null}
        {confirming ? (
          <>
            <PlainAction captureId="body-saved-scan-delete-confirm" label={deleting ? 'Deleting…' : 'Delete permanently'} chevron={null}
              tone="ink" disabled={deleting} onPress={erase} />
            <PlainAction captureId="body-saved-scan-keep" label="Keep saved scan" chevron={null} disabled={deleting}
              onPress={() => setConfirming(false)} />
          </>
        ) : remove ? (
          <PlainAction captureId="body-saved-scan-delete" label="Delete saved scan" chevron={null} onPress={() => setConfirming(true)} />
        ) : null}
      </Section>
    </>
  );
}

const s = StyleSheet.create({
  cards: { gap: t.space.s12 },
  change: { alignSelf: 'flex-start' },
  subgroup: { gap: t.space.s8 },
  hint: { marginTop: t.space.s8 },
  cover: {
    flex: 1, backgroundColor: t.color.canvas, alignItems: 'center', justifyContent: 'center', paddingHorizontal: L.frame.gutter,
  },
});
