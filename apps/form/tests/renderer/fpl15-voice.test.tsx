// Lane FPL-15: voice coaching and grounded coach views. Pure view models, each view in normal and Reduce Motion,
// the turn-based panel against a StandardVoiceConsumer double that records every intent (it must never dispose the
// consumer, must keep Stop available while a reply plays, and must not offer Try again for an unreleased
// microphone), and the grounded panel against a GroundedCoachEntry double that only confirms the review it issued.
// The last block applies the check:tokens literal rule to voice-coaching/ui and checks the colour pairs in the core
// theme and all ten numbered variants.
import React, { type ReactElement } from 'react';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import * as ts from 'typescript';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { GroundingResult, ObservationEntry, SourceObservation } from '../../../../services/api/src/grounding/index';
import type { AnswerContext, CitedStatement, GroundedAnswer, GroundedAnswerSnapshot } from '../../src/api/groundedAnswer';
import { contrastRatio } from '../../src/features/shared/contrast';
import * as motion from '../../src/features/shared/motion';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { resolveTheme, t } from '../../src/features/shared/tokens';
import type {
  GroundedCoachDraft, GroundedCoachEntry, GroundedCoachReview, GroundedCoachSnapshot,
} from '../../src/integration/groundedCoach';
import type { SpeechDraft } from '../../src/native/speech.types';
import { TextScaleOverride } from '../../src/variants/a/theme';
import type { LocalTeardownResult, StandardTurnReview, TeardownReason } from '../../src/voice-coaching/contracts';
import type { StandardVoiceConsumer, StandardVoiceSnapshot } from '../../src/voice-coaching/standard/contracts';
import {
  dictation, GROUNDED_COPY, GroundedAnswerView, GroundedCoachPanel, GroundedSourceCard, groundedAnswer, questionStep, recoveryFor,
  RING_LABEL, sourceCard, sourceHost, StandardCoachingPanel, standardVoice, StreamingTurnIndicator, TranscriptReview, transcriptGate,
  VOICE_COPY, VoiceLevelRing, VoiceRecoveryBanner, type RecoveryAction, type RingPhase,
} from '../../src/voice-coaching/ui';

afterEach(async () => { await cleanup(); });

const MOTION_MODES = [false, true] as const;

function mount(ui: ReactElement, options: { reduceMotion?: boolean } = {}) {
  return render(
    <MotionProvider reduceMotion={options.reduceMotion ?? false}>
      <TextScaleOverride fontScale={1}>{ui}</TextScaleOverride>
    </MotionProvider>,
  );
}
const quietHaptic = () => jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
const quietAnnounce = () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  announce.mockClear();
  return announce.mockImplementation(() => undefined);
};
function deferred<T = void>() {
  let resolve: (value: T) => void = () => undefined;
  let reject: (reason: unknown) => void = () => undefined;
  const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}
const hidden = { includeHiddenElements: true } as const;

/* ---------------- standard voice double ---------------- */

const RELEASED: LocalTeardownResult = { status: 'released', failedSteps: [] };

/** A consumer double that publishes what the session controller would and records every intent. */
function voiceDouble(initial: Partial<StandardVoiceSnapshot> = {}, review: StandardTurnReview | null = null) {
  let current: StandardVoiceSnapshot = { reviewAvailable: false, phase: 'idle', cleanup: 'not_started', ...initial };
  const observers = new Set<(snapshot: StandardVoiceSnapshot) => void>();
  const publish = (next: Partial<StandardVoiceSnapshot>) => {
    current = { ...current, ...next };
    observers.forEach(observer => observer(current));
  };
  const consumer = {
    start: jest.fn(async () => { publish({ phase: 'acquiring', cleanup: 'not_started', failure: undefined }); }),
    finishAndSend: jest.fn(async () => { publish({ phase: 'processing' }); }),
    stop: jest.fn(async (_reason: TeardownReason) => RELEASED),
    useManual: jest.fn(async () => RELEASED),
    dispose: jest.fn(async () => RELEASED),
    review: jest.fn(() => review),
    snapshot: () => current,
    subscribe: (observer: (snapshot: StandardVoiceSnapshot) => void) => {
      observers.add(observer);
      return { remove: () => { observers.delete(observer); } };
    },
  } satisfies StandardVoiceConsumer;
  return { consumer, publish, observers };
}

/* ---------------- grounded answer fixtures (synthetic, public-safe) ---------------- */

function observation(id: string, title: string, overrides: Partial<SourceObservation> = {}): ObservationEntry {
  return {
    record: {
      id, kind: 'source_observation', topic_ids: ['RST-T1'], title, url: `https://www.example.org/${id.toLowerCase()}`,
      doi: '10.0000/synthetic.1', pmid: '00000001', published: '2024', accessed: '2026-01-01', access_level: 'abstract',
      locator: 'Abstract, results', summary: `Synthetic summary for ${title}.`, source_native_certainty: 'moderate',
      form_appraisal: 'Synthetic appraisal.', applicability: 'Adults training for strength.', rights_status: 'metadata_only',
      freshness_status: 'current', clinical_readiness: 'CL-0', provenance: 'synthetic fixture', conflicts: [], ...overrides,
    },
    source_path: 'research/synthetic.jsonl', line: 1, source_packet_sha256: 'c'.repeat(64),
  };
}
const FIRST = observation('RST-S1', 'Rest intervals and strength', { conflicts: ['RST-S2'] });
const SECOND = observation('RST-S2', 'Short rests and volume', { doi: null, pmid: null, access_level: 'full', url: 'not a url' });
const statement = (id: string, text: string, citation: ObservationEntry): CitedStatement => ({
  id, evidenceKind: 'retained_source_observation', text, citation, originalPassageVerified: false,
});
const STATEMENTS = [
  statement('statement-1', 'Longer rests were linked with more strength in this study.', FIRST),
  statement('statement-2', 'Shorter rests allowed more sets in the same time.', SECOND),
];
const CONTEXT: AnswerContext = {
  revision: 'context-1', facts: [{ id: 'fact-1', text: 'I train three days a week.', origin: 'user_provided' }], supersedesRevision: null,
};
const EVIDENCE: GroundingResult = {
  schema: 'form.observation-grounding/v1',
  source: { repository: 'synthetic/research', revision: 'a'.repeat(40), corpusRoot: 'research', corpusInputSha256: 'b'.repeat(64) },
  clinicalReadiness: 'CL-0',
  corpusStatus: {
    state: 'partial', scope: 'fenced source_observation records only', clinical_readiness: 'CL-0', limitation: 'Research observations only.',
    units_without_observations: [], source_packets_without_records: [],
  },
  coverage: { schema: 'form.research-coverage/v1', authority_effect: 'none', source_plan: 'synthetic', source_plan_revision: 'r1', units: [] },
  query: 'How long should I rest between sets?', filters: { topic: null, access: null }, limit: 5, totalMatches: 2, truncated: false,
  verbatimPassagesAvailable: false, status: 'observations', observations: [FIRST, SECOND],
};
function answer(overrides: Partial<GroundedAnswer> = {}): GroundedAnswer {
  return {
    schema: 'form.grounded-answer/v1', status: 'informative', evidence: EVIDENCE, context: CONTEXT,
    contextUse: 'acknowledged_not_applicability_assessed', introduction: 'Here is what the research we hold says.', statements: STATEMENTS,
    conflicts: [{ observationId: 'RST-S1', conflictingObservationId: 'RST-S2', referencedObservationIncluded: true, disposition: 'unresolved' }],
    options: [{ id: 'option-1', kind: 'literature_consideration', title: 'Consider longer rests on heavy sets', statementId: 'statement-1', adoption: 'not_applied' }],
    choice: { decisionOwner: 'user', automaticAdoption: false, text: 'Whether to change anything is your choice.' },
    ...overrides,
  };
}
const ready = (value: GroundedAnswer | null = answer()): GroundedAnswerSnapshot => ({ status: 'ready', code: null, answer: value });
const IDLE: GroundedAnswerSnapshot = { status: 'idle', code: null, answer: null };
const STALE: GroundedCoachSnapshot = {
  status: 'stale', code: 'review_changed', draft: null, review: null, context: null, answer: { status: 'stale', code: 'review_changed', answer: null },
};

/** A coach entry double: only the review object it issued can confirm; ask() stays pending until `finish`. */
function coachDouble(outcome: () => GroundedAnswerSnapshot = () => ready()) {
  let snapshot: GroundedCoachSnapshot = { status: 'editing', code: null, draft: null, review: null, context: null, answer: IDLE };
  let finish: (() => void) | null = null;
  const set = (next: Partial<GroundedCoachSnapshot>) => (snapshot = { ...snapshot, ...next });
  const coach = {
    getSnapshot: () => snapshot,
    edit: jest.fn((draft: GroundedCoachDraft) => set({ status: 'editing', draft, review: null, context: null, answer: IDLE })),
    review: jest.fn(() => {
      const draft = snapshot.draft;
      if (!draft || !draft.question.trim()) return set({ status: 'unavailable', code: 'invalid_question' });
      const issued: GroundedCoachReview = {
        question: draft.question, facts: draft.facts,
        confirm: () => (snapshot.review === issued
          ? set({ status: 'confirmed', context: { ...CONTEXT, facts: draft.facts.map(fact => ({ ...fact, origin: 'user_provided' as const })) } })
          : snapshot),
        // Like the real entry: the issued review (kept after confirm) cancels the whole question; any other is stale.
        cancel: () => (snapshot.review === issued ? coach.cancel() : STALE),
      };
      return set({ status: 'review', review: issued });
    }),
    ask: jest.fn(() => {
      set({ answer: { status: 'pending', code: null, answer: null } });
      return new Promise<GroundedAnswerSnapshot>((resolve) => {
        finish = () => { const next = outcome(); set({ answer: next }); resolve(next); };
      });
    }),
    selectCitation: jest.fn((id: string) => STATEMENTS.find(item => item.id === id) ?? null),
    cancel: jest.fn(() => set({ status: 'cancelled', draft: null, review: null, context: null, answer: IDLE })),
    invalidate: jest.fn(() => set({ status: 'stale', answer: { status: 'stale', code: 'context_changed', answer: null } })),
    dispose: jest.fn(() => set({ status: 'disposed', answer: { status: 'disposed', code: null, answer: null } })),
  } satisfies GroundedCoachEntry;
  return { coach, finish: () => finish?.(), invalidate: () => coach.invalidate() };
}

/* ---------------- view models ---------------- */

describe('voice presentation', () => {
  const snapshot = (phase: StandardVoiceSnapshot['phase'], extra: Partial<StandardVoiceSnapshot> = {}): StandardVoiceSnapshot =>
    ({ reviewAvailable: false, phase, cleanup: 'not_started', ...extra });

  test('each controller phase maps to one ring, title and primary intent; nothing claims more than the snapshot', () => {
    expect(standardVoice(snapshot('idle'))).toMatchObject({ ring: 'idle', primary: 'start', manual: true, busy: false, turn: null });
    expect(standardVoice(snapshot('acquiring'))).toMatchObject({ ring: 'connecting', primary: 'stop', busy: true });
    expect(standardVoice(snapshot('capturing'))).toMatchObject({ ring: 'listening', primary: 'done', detail: VOICE_COPY.listeningDetail });
    expect(standardVoice(snapshot('processing'))).toMatchObject({ ring: 'processing', primary: 'stop', turn: 'thinking' });
    expect(standardVoice(snapshot('playing'))).toMatchObject({ ring: 'speaking', primary: 'stop', turn: 'replying' });
    expect(standardVoice(snapshot('completed'))).toMatchObject({ ring: 'idle', primary: 'start', title: VOICE_COPY.completed });
    expect(standardVoice(snapshot('stopping'))).toMatchObject({ ring: 'paused', primary: null, manual: false, busy: true });
    expect(standardVoice(snapshot('manual'))).toMatchObject({ ring: 'off', primary: null, manual: false });
    expect(standardVoice(snapshot('disposed'))).toMatchObject({ ring: 'off', primary: null, manual: false });
    expect(standardVoice(snapshot('unavailable', { failure: 'host_unavailable' }))).toMatchObject({ ring: 'off', detail: VOICE_COPY.hostUnavailable });
    expect(standardVoice(snapshot('cleanup_incomplete', { cleanup: 'incomplete' }))).toMatchObject({
      primary: null, recovery: { tone: 'error', actions: ['manual', 'close'], text: VOICE_COPY.cleanupIncomplete },
    });
    expect(standardVoice(snapshot('unknown', { failure: 'turn_unknown' }))).toMatchObject({
      primary: 'retry', recovery: { tone: 'warning', actions: ['retry', 'manual'], text: VOICE_COPY.turnUnknown },
    });
    expect(standardVoice(snapshot('failed', { failure: 'session_changed' }))).toMatchObject({
      primary: null, recovery: { actions: ['close'], text: VOICE_COPY.sessionChanged },
    });
    expect(standardVoice(snapshot('failed', { failure: 'capture_failed' }))).toMatchObject({
      primary: 'retry', recovery: { actions: ['retry', 'manual'], text: VOICE_COPY.captureFailed },
    });
  });

  test('a teardown banner reflects what was proved: pending, unreleased, released, or unconfirmed by the server', () => {
    expect(recoveryFor('interruption', { status: 'incomplete', failedSteps: ['release'] })).toMatchObject({ tone: 'error', actions: ['manual', 'close'] });
    expect(recoveryFor('interruption', null)).toMatchObject({ tone: 'busy', text: VOICE_COPY.cleanupPending, actions: [] });
    expect(recoveryFor('user_stop', RELEASED, { status: 'acknowledged' })).toBeNull();
    expect(recoveryFor('user_stop', RELEASED, { status: 'unknown' })).toMatchObject({ tone: 'info', text: VOICE_COPY.serverUnknown, actions: [] });
    expect(recoveryFor('interruption', RELEASED)).toMatchObject({ title: 'Voice paused', actions: ['retry', 'manual'] });
    expect(recoveryFor('logout', RELEASED)).toMatchObject({ actions: ['close'], text: VOICE_COPY.sessionChanged });
    expect(recoveryFor('account_changed', RELEASED)?.actions).toEqual(['close']);
    const failed = recoveryFor('failed', RELEASED, { status: 'unknown' });
    expect(failed).toMatchObject({ tone: 'warning', title: 'Voice stopped' });
    expect(failed?.text).toBe(`${VOICE_COPY.generic} ${VOICE_COPY.serverUnknown}`);
  });

  test('dictation, transcript and question steps follow their sources', () => {
    const draft = (extra: Partial<SpeechDraft>): SpeechDraft => ({
      sessionId: 'speech-1', locale: 'en-US', text: 'bench press', state: 'recording', isFinal: false, error: null, ...extra,
    });
    expect(dictation(null)).toMatchObject({ ring: 'connecting', canFinish: false });
    expect(dictation(draft({}))).toMatchObject({ ring: 'listening', live: 'bench press', canFinish: true });
    expect(dictation(draft({ state: 'review', isFinal: true }))).toMatchObject({ ring: 'idle', title: VOICE_COPY.transcriptTitle });
    expect(dictation(draft({ error: { sessionId: 'speech-1', code: 'audio_cleanup_failed', message: 'x' } })))
      .toMatchObject({ ring: 'off', error: VOICE_COPY.cleanupIncomplete, live: '' });
    expect(transcriptGate('   ', 10)).toEqual({ enabled: false, reason: VOICE_COPY.transcriptEmpty });
    expect(transcriptGate('x'.repeat(11), 10)).toEqual({ enabled: false, reason: VOICE_COPY.transcriptTooLong(10) });
    expect(transcriptGate('ok', 10)).toEqual({ enabled: true, reason: null });
    const coach = (status: GroundedCoachSnapshot['status'], review: GroundedCoachReview | null = null): GroundedCoachSnapshot =>
      ({ status, code: null, draft: null, review, context: null, answer: IDLE });
    expect(questionStep(coach('review'))).toBe('editing');
    expect(questionStep(coach('cancelled'))).toBe('closed');
    expect(questionStep(coach('stale'))).toBe('stale');
  });

  test('source cards and answers carry only what the cited records say', () => {
    expect(sourceHost('https://www.Example.org/a?b')).toBe('example.org');
    expect(sourceHost('not a url')).toBeNull();
    expect(sourceCard(STATEMENTS[0]!, 1)).toMatchObject({
      index: 1, access: 'Abstract only', host: 'example.org', identifiers: ['DOI 10.0000/synthetic.1', 'PMID 00000001'], conflicts: 1,
      accessibilityLabel: 'Source 1: Rest intervals and strength, 2024, example.org',
    });
    expect(sourceCard(STATEMENTS[1]!, 2)).toMatchObject({ access: 'Full text', host: null, identifiers: [] });

    expect(groundedAnswer(IDLE)).toEqual({ kind: 'idle' });
    expect(groundedAnswer({ status: 'disposed', code: null, answer: null })).toEqual({ kind: 'idle' });
    expect(groundedAnswer({ status: 'pending', code: null, answer: null })).toEqual({ kind: 'pending' });
    expect(groundedAnswer({ status: 'stale', code: 'x', answer: null })).toEqual({ kind: 'stale', text: VOICE_COPY.answerStale });
    expect(groundedAnswer(ready(null))).toEqual({ kind: 'unavailable', text: VOICE_COPY.answerUnavailable });
    expect(groundedAnswer(ready(answer({ status: 'gap', introduction: '', statements: [] })))).toMatchObject({ kind: 'gap', introduction: VOICE_COPY.noResearch });
    const shown = groundedAnswer(ready());
    if (shown.kind !== 'ready') throw new Error('expected a ready answer');
    expect(shown.statements.map(item => item.index)).toEqual([1, 2]);
    expect(shown.options).toEqual(['Consider longer rests on heavy sets']);
    expect(shown.conflicts[0]?.text).toBe(`Rest intervals and strength and Short rests and volume differ. ${VOICE_COPY.conflict}`);
    const unseen = groundedAnswer(ready(answer({ conflicts: [{ observationId: 'RST-S1', conflictingObservationId: 'RST-S9', referencedObservationIncluded: false, disposition: 'unresolved' }] })));
    if (unseen.kind !== 'ready') throw new Error('expected a ready answer');
    expect(unseen.conflicts[0]?.text).toContain('another source not shown here');
  });
});

/* ---------------- level ring and turn indicator ---------------- */

const PHASES: RingPhase[] = ['idle', 'connecting', 'listening', 'processing', 'speaking', 'paused', 'off'];

describe.each(MOTION_MODES)('VoiceLevelRing (reduceMotion=%s)', (reduceMotion) => {
  test.each(PHASES)('phase %s is labelled and moves only when motion is allowed', async (phase) => {
    await mount(<VoiceLevelRing phase={phase} />, { reduceMotion });
    const ring = screen.getByTestId('voice-ring');
    expect(ring.props.accessibilityRole).toBe('image');
    expect(ring.props.accessibilityLabel).toBe(RING_LABEL[phase]);
    expect(screen.getByTestId('voice-ring-disc', hidden)).toBeTruthy();
    expect(screen.queryByTestId('voice-ring-static', hidden) !== null).toBe(reduceMotion);
    expect(screen.queryByTestId('voice-ring-animated', hidden) !== null).toBe(!reduceMotion);
    expect(screen.queryByTestId('voice-ring-arc', hidden) !== null).toBe(!reduceMotion && phase === 'processing');
  });

  test('a measured level and a custom label never change what the ring claims', async () => {
    const view = await mount(<VoiceLevelRing phase="listening" level={0.6} />, { reduceMotion });
    expect(screen.getByTestId('voice-ring').props.accessibilityLabel).toBe(RING_LABEL.listening);
    await view.rerender(
      <MotionProvider reduceMotion={reduceMotion}>
        <VoiceLevelRing phase="listening" level={Number.NaN} accessibilityLabel="Recording your set" testID="ring-2" />
      </MotionProvider>,
    );
    expect(screen.getByTestId('ring-2').props.accessibilityLabel).toBe('Recording your set');
  });
});

describe.each(MOTION_MODES)('StreamingTurnIndicator (reduceMotion=%s)', (reduceMotion) => {
  test('says what the coach is doing beside dots that hold still under Reduce Motion', async () => {
    const view = await mount(<StreamingTurnIndicator turn="thinking" />, { reduceMotion });
    const indicator = screen.getByTestId('voice-turn');
    expect(indicator.props.accessibilityRole).toBe('progressbar');
    expect(indicator.props.accessibilityState).toMatchObject({ busy: true });
    expect(indicator.props.accessibilityLabel).toBe(VOICE_COPY.processing);
    expect(screen.queryByTestId('voice-turn-static', hidden) !== null).toBe(reduceMotion);
    expect(screen.queryByTestId('voice-turn-animated', hidden) !== null).toBe(!reduceMotion);
    await view.rerender(<MotionProvider reduceMotion={reduceMotion}><StreamingTurnIndicator turn="replying" /></MotionProvider>);
    expect(screen.getByTestId('voice-turn').props.accessibilityLabel).toBe(VOICE_COPY.speaking);
  });
});

/* ---------------- recovery banner ---------------- */

describe.each(MOTION_MODES)('VoiceRecoveryBanner (reduceMotion=%s)', (reduceMotion) => {
  test('an unreleased microphone offers Type instead and Close but never Try again, and is announced', async () => {
    const announce = quietAnnounce();
    const recovery = recoveryFor('interruption', { status: 'incomplete', failedSteps: ['release'] });
    if (!recovery) throw new Error('expected a recovery');
    const onAction = jest.fn<(action: RecoveryAction) => void>();
    await mount(<VoiceRecoveryBanner recovery={recovery} onAction={onAction} />, { reduceMotion });
    expect(screen.queryByTestId('voice-recovery-retry')).toBeNull();
    expect(screen.getByTestId('voice-recovery-manual')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-recovery-close'));
    expect(onAction).toHaveBeenCalledWith('close');
    expect(announce).toHaveBeenCalledWith(`Microphone not released. ${VOICE_COPY.cleanupIncomplete}`);
  });

  test('a pending release is busy without actions; a running action blocks the others until it settles', async () => {
    const pendingRelease = recoveryFor('background', null);
    if (!pendingRelease) throw new Error('expected a recovery');
    const announce = quietAnnounce();
    const view = await mount(<VoiceRecoveryBanner recovery={pendingRelease} onAction={() => undefined} />, { reduceMotion });
    expect(screen.getByTestId('voice-recovery-busy', hidden)).toBeTruthy();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(announce).not.toHaveBeenCalled();

    const retryable = recoveryFor('interruption', RELEASED);
    if (!retryable) throw new Error('expected a recovery');
    const pending = deferred();
    const onAction = jest.fn(() => pending.promise);
    await view.rerender(
      <MotionProvider reduceMotion={reduceMotion}><VoiceRecoveryBanner recovery={retryable} onAction={onAction} /></MotionProvider>,
    );
    await fireEvent.press(screen.getByTestId('voice-recovery-retry'));
    expect(screen.getByTestId('voice-recovery-retry').props.accessibilityState).toMatchObject({ busy: true });
    expect(screen.getByTestId('voice-recovery-manual').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByTestId('voice-recovery-manual'));
    expect(onAction).toHaveBeenCalledTimes(1);
    await act(async () => { pending.reject(new Error('busy')); await pending.promise.catch(() => undefined); });
    expect(screen.getByTestId('voice-recovery-retry').props.accessibilityState).toMatchObject({ busy: false });
  });
});

/* ---------------- transcript review ---------------- */

describe.each(MOTION_MODES)('TranscriptReview (reduceMotion=%s)', (reduceMotion) => {
  test('confirms the edited text only when it is usable, with the reason in place otherwise', async () => {
    quietHaptic();
    const onConfirm = jest.fn<(text: string) => void>();
    const onRetry = jest.fn();
    const onDiscard = jest.fn();
    await mount(<TranscriptReview mode="confirm" text="three sets of eight" limit={20} onConfirm={onConfirm} onRetry={onRetry} onDiscard={onDiscard} />,
      { reduceMotion });
    await fireEvent.changeText(screen.getByTestId('voice-transcript-input'), 'three sets of ten');
    await fireEvent.press(screen.getByTestId('voice-transcript-confirm'));
    expect(onConfirm).toHaveBeenCalledWith('three sets of ten');

    await fireEvent.changeText(screen.getByTestId('voice-transcript-input'), '  ');
    expect(screen.getByTestId('voice-transcript-confirm-reason', hidden).props.children).toBe(VOICE_COPY.transcriptEmpty);
    expect(screen.getByTestId('voice-transcript-confirm').props.accessibilityHint).toBe(VOICE_COPY.transcriptEmpty);
    await fireEvent.press(screen.getByTestId('voice-transcript-confirm'));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    await fireEvent.changeText(screen.getByTestId('voice-transcript-input'), 'x'.repeat(21));
    expect(screen.getByTestId('voice-transcript-count').props.children).toBe('21/20');
    expect(screen.getByTestId('voice-transcript-confirm-reason', hidden).props.children).toBe(VOICE_COPY.transcriptTooLong(20));

    await fireEvent.press(screen.getByTestId('voice-transcript-retry'));
    await fireEvent.press(screen.getByTestId('voice-transcript-discard'));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onDiscard).toHaveBeenCalledTimes(1);
  });

  test('while busy nothing can be changed or sent', async () => {
    const onConfirm = jest.fn();
    const onDiscard = jest.fn();
    await mount(<TranscriptReview mode="confirm" text="done" busy onConfirm={onConfirm} onDiscard={onDiscard} />, { reduceMotion });
    expect(screen.getByTestId('voice-transcript-input').props.editable).toBe(false);
    expect(screen.getByTestId('voice-transcript-confirm').props.accessibilityState).toMatchObject({ busy: true, disabled: true });
    await fireEvent.press(screen.getByTestId('voice-transcript-discard'));
    expect(onDiscard).not.toHaveBeenCalled();
    expect(screen.queryByTestId('voice-transcript-retry')).toBeNull();
  });

  test('read-only shows what was heard and the reply without actions', async () => {
    await mount(<TranscriptReview mode="readOnly" text="How was my set?" reply="Steady pace." />, { reduceMotion });
    expect(screen.getByTestId('voice-transcript-heard').props.children).toBe('How was my set?');
    expect(screen.getByText('Steady pace.')).toBeTruthy();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});

/* ---------------- grounded answer ---------------- */

describe.each(MOTION_MODES)('Grounded source and answer views (reduceMotion=%s)', (reduceMotion) => {
  test('a source card expands to its details and limits, and opens only on request', async () => {
    quietHaptic();
    const source = sourceCard(STATEMENTS[0]!, 1);
    const onToggle = jest.fn();
    const onOpen = jest.fn<(url: string) => void>();
    const view = await mount(<GroundedSourceCard source={source} expanded={false} onToggle={onToggle} onOpenSource={onOpen} />, { reduceMotion });
    expect(screen.getByTestId('voice-source-1-toggle').props.accessibilityState).toMatchObject({ expanded: false });
    expect(screen.queryByTestId('voice-source-1-details')).toBeNull();
    await fireEvent.press(screen.getByTestId('voice-source-1-toggle'));
    expect(onToggle).toHaveBeenCalledTimes(1);
    await view.rerender(
      <MotionProvider reduceMotion={reduceMotion}><GroundedSourceCard source={source} expanded onToggle={onToggle} onOpenSource={onOpen} /></MotionProvider>,
    );
    expect(screen.getByTestId('voice-source-1-toggle').props.accessibilityState).toMatchObject({ expanded: true });
    expect(screen.getByText('DOI 10.0000/synthetic.1 · PMID 00000001')).toBeTruthy();
    expect(screen.getByText(VOICE_COPY.researchOnly)).toBeTruthy();
    expect(screen.getByText(VOICE_COPY.passageUnverified)).toBeTruthy();
    expect(screen.getByText(VOICE_COPY.conflict)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-source-1-open'));
    expect(onOpen).toHaveBeenCalledWith(source.url);
  });

  test('a ready answer numbers its statements, states differences and the choice, and opens a source from its number', async () => {
    quietHaptic();
    const onSelect = jest.fn<(id: string | null) => void>();
    const shown = groundedAnswer(ready());
    const view = await mount(<GroundedAnswerView answer={shown} openSource={null} onSelectSource={onSelect} />, { reduceMotion });
    expect(screen.getByTestId('voice-answer-statement-1')).toBeTruthy();
    expect(screen.getByTestId('voice-answer-statement-2')).toBeTruthy();
    expect(screen.getByTestId('voice-answer-conflicts')).toBeTruthy();
    expect(screen.getByText('Consider longer rests on heavy sets')).toBeTruthy();
    expect(screen.getByTestId('voice-answer-choice').props.children).toBe('Whether to change anything is your choice.');
    await fireEvent.press(screen.getByTestId('voice-answer-cite-2'));
    expect(onSelect).toHaveBeenCalledWith('statement-2');
    await view.rerender(
      <MotionProvider reduceMotion={reduceMotion}><GroundedAnswerView answer={shown} openSource="statement-2" onSelectSource={onSelect} /></MotionProvider>,
    );
    expect(screen.getByTestId('voice-answer-cite-2').props.accessibilityState).toMatchObject({ expanded: true });
    expect(screen.getByTestId('voice-answer-source-2-details')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-answer-cite-2'));
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  test('pending, failed, stale and gap answers never show earlier text', async () => {
    const onRetry = jest.fn(() => Promise.resolve());
    const show = (snapshot: GroundedAnswerSnapshot) => (
      <MotionProvider reduceMotion={reduceMotion}>
        <GroundedAnswerView answer={groundedAnswer(snapshot)} openSource={null} onSelectSource={() => undefined} onRetry={onRetry} />
      </MotionProvider>
    );
    const view = await render(show({ status: 'pending', code: null, answer: null }));
    expect(screen.getByTestId('voice-answer-pending').props.accessibilityLabel).toBe(VOICE_COPY.asking);
    await view.rerender(show({ status: 'unavailable', code: 'offline', answer: null }));
    expect(screen.getByText(VOICE_COPY.answerUnavailable)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-answer-unavailable-retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
    await view.rerender(show({ status: 'stale', code: 'context_changed', answer: null }));
    expect(screen.getByText(VOICE_COPY.answerStale)).toBeTruthy();
    await view.rerender(show(ready(answer({ status: 'gap', introduction: '', statements: [] }))));
    expect(screen.getByTestId('voice-answer-gap')).toBeTruthy();
    expect(screen.getByText(VOICE_COPY.noResearch)).toBeTruthy();
    expect(screen.queryByTestId('voice-answer-statement-1')).toBeNull();
    await view.rerender(show(IDLE));
    expect(screen.queryByTestId('voice-answer')).toBeNull();
  });
});

/* ---------------- turn-based panel ---------------- */

describe.each(MOTION_MODES)('StandardCoachingPanel (reduceMotion=%s)', (reduceMotion) => {
  test('start, finish and the reply follow the consumer snapshot; Stop stays available while a reply plays', async () => {
    quietHaptic();
    const { consumer, publish } = voiceDouble();
    await mount(<StandardCoachingPanel consumer={consumer} />, { reduceMotion });
    expect(screen.getByTestId('voice-standard-title').props.children).toBe(VOICE_COPY.idle);
    expect(screen.getByTestId('voice-standard-ring').props.accessibilityLabel).toBe(RING_LABEL.idle);
    expect(screen.queryByTestId(reduceMotion ? 'voice-standard-ring-static' : 'voice-standard-ring-animated', hidden)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-standard-start'));
    expect(consumer.start).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('voice-standard-title').props.children).toBe(VOICE_COPY.connecting);
    expect(screen.getByTestId('voice-standard-stop')).toBeTruthy();

    await act(async () => { publish({ phase: 'capturing' }); });
    await fireEvent.press(screen.getByTestId('voice-standard-done'));
    expect(consumer.finishAndSend).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('voice-standard-turn').props.accessibilityLabel).toBe(VOICE_COPY.processing);

    await act(async () => { publish({ phase: 'playing' }); });
    expect(screen.getByTestId('voice-standard-turn').props.accessibilityLabel).toBe(VOICE_COPY.speaking);
    const stop = screen.getByTestId('voice-standard-stop');
    expect(stop.props.accessibilityState).toMatchObject({ busy: false });
    expect(stop.props.accessibilityState?.disabled).not.toBe(true);

    const release = deferred<LocalTeardownResult>();
    consumer.stop.mockImplementationOnce(() => release.promise);
    await fireEvent.press(stop);
    expect(consumer.stop).toHaveBeenCalledWith('user_stop');
    expect(screen.getByTestId('voice-standard-stop').props.accessibilityState).toMatchObject({ busy: true });
    expect(screen.getByTestId('voice-standard-manual').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByTestId('voice-standard-stop'));
    expect(consumer.stop).toHaveBeenCalledTimes(1);
    await act(async () => { release.resolve(RELEASED); publish({ phase: 'completed', reviewAvailable: true }); await release.promise; });
    expect(screen.getByTestId('voice-standard-start')).toBeTruthy();
    expect(screen.getByTestId('voice-standard-manual').props.accessibilityState?.disabled).not.toBe(true);
  });

  test('a finished turn shows what was heard and the reply, read-only', async () => {
    const { consumer } = voiceDouble({ phase: 'completed', reviewAvailable: true }, { transcript: 'Was that too heavy?', reply: 'Keep the same load next time.' });
    await mount(<StandardCoachingPanel consumer={consumer} />, { reduceMotion });
    expect(screen.getByTestId('voice-standard-review-heard').props.children).toBe('Was that too heavy?');
    expect(screen.getByTestId('voice-standard-review-reply').props.children).toBe('Keep the same load next time.');
  });

  test('an unreleased microphone offers no Try again and no primary action; Close leaves', async () => {
    quietAnnounce();
    const onClose = jest.fn();
    const { consumer } = voiceDouble({ phase: 'cleanup_incomplete', cleanup: 'incomplete', failure: 'cleanup_failed' });
    await mount(<StandardCoachingPanel consumer={consumer} onClose={onClose} />, { reduceMotion });
    expect(screen.queryByTestId('voice-standard-recovery-retry')).toBeNull();
    expect(screen.queryByTestId('voice-standard-start')).toBeNull();
    expect(screen.queryByTestId('voice-standard-retry')).toBeNull();
    expect(screen.queryByTestId('voice-standard-manual')).toBeNull();
    await fireEvent.press(screen.getByTestId('voice-standard-recovery-manual'));
    expect(consumer.useManual).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('voice-standard-recovery-close'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(consumer.start).not.toHaveBeenCalled();
  });

  test('an unconfirmed turn is never replayed on its own; Try again starts a new turn only when pressed', async () => {
    quietAnnounce();
    const { consumer } = voiceDouble({ phase: 'unknown', failure: 'turn_unknown' });
    await mount(<StandardCoachingPanel consumer={consumer} />, { reduceMotion });
    expect(consumer.start).not.toHaveBeenCalled();
    expect(screen.getByText(VOICE_COPY.turnUnknown)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-standard-recovery-retry'));
    expect(consumer.start).toHaveBeenCalledTimes(1);
  });

  test('a refused intent leaves the published snapshot as the truth, and unmount never disposes the consumer', async () => {
    const { consumer, observers } = voiceDouble();
    consumer.start.mockImplementationOnce(async () => { throw new Error('voice_busy'); });
    const view = await mount(<StandardCoachingPanel consumer={consumer} />, { reduceMotion });
    expect(observers.size).toBe(1);
    await fireEvent.press(screen.getByTestId('voice-standard-start'));
    await waitFor(() => expect(screen.getByTestId('voice-standard-title').props.children).toBe(VOICE_COPY.idle));
    await view.unmount();
    expect(observers.size).toBe(0);
    expect(consumer.dispose).not.toHaveBeenCalled();
    expect(consumer.stop).not.toHaveBeenCalled();
  });
});

/* ---------------- grounded coach panel ---------------- */

describe.each(MOTION_MODES)('GroundedCoachPanel (reduceMotion=%s)', (reduceMotion) => {
  test('write, check exactly what is used, ask, then read the cited answer', async () => {
    quietHaptic();
    const { coach, finish } = coachDouble();
    const onOpen = jest.fn<(url: string) => void>();
    await mount(<GroundedCoachPanel coach={coach} facts={[{ id: 'fact-1', text: 'I train three days a week.' }]} onOpenSource={onOpen} />,
      { reduceMotion });
    expect(screen.getByTestId('voice-grounded-review-reason', hidden).props.children).toBe(GROUNDED_COPY.questionEmpty);
    await fireEvent.press(screen.getByTestId('voice-grounded-review'));
    expect(coach.edit).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('voice-grounded-question'), 'How long should I rest between sets?');
    await fireEvent.press(screen.getByTestId('voice-grounded-review'));
    expect(coach.edit).toHaveBeenCalledWith({ question: 'How long should I rest between sets?', facts: [{ id: 'fact-1', text: 'I train three days a week.' }] });
    expect(screen.getByTestId('voice-grounded-check-question').props.children).toBe('How long should I rest between sets?');
    expect(screen.getByText('I train three days a week.')).toBeTruthy();
    expect(screen.queryByTestId('voice-grounded-compose')).toBeNull();

    await fireEvent.press(screen.getByTestId('voice-grounded-ask'));
    expect(coach.ask).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('voice-grounded-answer-pending')).toBeTruthy();
    expect(screen.queryByTestId('voice-grounded-another')).toBeNull();
    await act(async () => { finish(); });
    await waitFor(() => expect(screen.getByTestId('voice-grounded-answer')).toBeTruthy());
    expect(screen.getByTestId('voice-grounded-asked').props.children).toBe('How long should I rest between sets?');

    await fireEvent.press(screen.getByTestId('voice-grounded-answer-cite-1'));
    expect(coach.selectCitation).toHaveBeenCalledWith('statement-1');
    await fireEvent.press(screen.getByTestId('voice-grounded-answer-source-1-open'));
    expect(onOpen).toHaveBeenCalledWith('https://www.example.org/rst-s1');

    await fireEvent.press(screen.getByTestId('voice-grounded-another'));
    expect(coach.cancel).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('voice-grounded-compose')).toBeTruthy();
  });

  test('Edit cancels the issued review, and a citation the entry refuses never opens', async () => {
    quietHaptic();
    const { coach, finish } = coachDouble();
    await mount(<GroundedCoachPanel coach={coach} initialQuestion="Is soreness a problem?" />, { reduceMotion });
    await fireEvent.press(screen.getByTestId('voice-grounded-review'));
    expect(screen.getByText(GROUNDED_COPY.noDetails)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-grounded-edit'));
    expect(screen.getByTestId('voice-grounded-compose')).toBeTruthy();
    expect(coach.ask).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('voice-grounded-review'));
    await fireEvent.press(screen.getByTestId('voice-grounded-ask'));
    await act(async () => { finish(); });
    await waitFor(() => expect(screen.getByTestId('voice-grounded-answer')).toBeTruthy());
    coach.selectCitation.mockImplementationOnce(() => null);
    await fireEvent.press(screen.getByTestId('voice-grounded-answer-cite-1'));
    expect(screen.queryByTestId('voice-grounded-answer-source-1-details')).toBeNull();
  });

  test('a failed answer offers Try again, which asks again with the confirmed context', async () => {
    quietHaptic();
    let fail = true;
    const { coach, finish } = coachDouble(() => (fail ? { status: 'unavailable', code: 'offline', answer: null } : ready()));
    await mount(<GroundedCoachPanel coach={coach} initialQuestion="Should I deload?" />, { reduceMotion });
    await fireEvent.press(screen.getByTestId('voice-grounded-review'));
    await fireEvent.press(screen.getByTestId('voice-grounded-ask'));
    await act(async () => { finish(); });
    await waitFor(() => expect(screen.getByTestId('voice-grounded-answer-unavailable')).toBeTruthy());
    fail = false;
    await fireEvent.press(screen.getByTestId('voice-grounded-answer-unavailable-retry'));
    expect(coach.ask).toHaveBeenCalledTimes(2);
    await act(async () => { finish(); });
    await waitFor(() => expect(screen.getByTestId('voice-grounded-answer')).toBeTruthy());
  });

  test('an entry that is unavailable from the start says so without a composer', async () => {
    const { coach } = coachDouble();
    coach.dispose();
    const unavailable: GroundedCoachSnapshot = { ...coach.getSnapshot(), status: 'unavailable', draft: null, context: null };
    const entry: GroundedCoachEntry = { ...coach, getSnapshot: () => unavailable };
    await mount(<GroundedCoachPanel coach={entry} />, { reduceMotion });
    expect(screen.getByText(GROUNDED_COPY.unavailable)).toBeTruthy();
    expect(screen.queryByTestId('voice-grounded-question')).toBeNull();
  });
});

/* ---------------- token discipline ---------------- */

const VISUAL_KEY = /^(?:color|backgroundColor|border.*Color|fontFamily|fontSize|lineHeight|letterSpacing|padding.*|margin.*|gap|rowGap|columnGap|width|height|minWidth|minHeight|maxWidth|maxHeight|top|right|bottom|left|border.*Width|border.*Radius|shadowRadius|shadowColor|shadowOpacity|opacity|elevation)$/;
const COLOUR_LITERAL = /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i;

/** The check:tokens rule (scripts/check-token-styles.cjs), applied to a lane directory outside src/variants. */
function visualLiterals(dir: string): string[] {
  const files = readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isFile() && /\.tsx?$/.test(entry.name));
  const issues: string[] = [];
  for (const { name } of files) {
    const file = join(dir, name);
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    const inspect = (node: ts.Node) => {
      if (ts.isPropertyAssignment(node)) {
        const key = node.name.getText(source).replace(/^['"]|['"]$/g, '');
        const value = node.initializer;
        const literal = ts.isNumericLiteral(value) || ts.isStringLiteral(value)
          || (ts.isPrefixUnaryExpression(value) && ts.isNumericLiteral(value.operand));
        if (VISUAL_KEY.test(key) && literal) {
          const text = value.getText(source).replace(/^['"]|['"]$/g, '');
          const intrinsic = text === '0' || text === '100%' || text === 'auto' || (key === 'opacity' && text === '1');
          if (!intrinsic) issues.push(`${relative(dir, file)}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1} ${key}`);
        }
      }
      if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && COLOUR_LITERAL.test(node.text)) {
        issues.push(`${relative(dir, file)}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1} colour literal`);
      }
      ts.forEachChild(node, inspect);
    };
    inspect(source);
  }
  return issues;
}

describe('voice token discipline', () => {
  test('voice-coaching/ui styles use tokens only', () => {
    const dir = join(__dirname, '../../src/voice-coaching/ui');
    expect(readdirSync(dir).filter(name => name.endsWith('.tsx')).length).toBeGreaterThanOrEqual(9);
    expect(visualLiterals(dir)).toEqual([]);
  });

  const THEMES = [undefined, '01', '02', '03', '04', '05', '06', '07', '08', '09', '10'];
  test.each(THEMES)('the colours these views pair meet contrast in theme %s', (id) => {
    const { t: theme, variant } = resolveTheme(id);
    const c = theme.color;
    const action = variant?.color.actionText ?? c.action;
    const text: [string, string, string][] = [
      ['on action (primary, listening disc)', c.onAction, c.action],
      ['action on surface (plain action, speaking icon)', action, c.surface],
      ['ink on selection (badges, banners)', c.ink, c.selection],
      ['secondary on disabled (off ring, unavailable action)', c.secondary, c.disabledSurface],
      ['secondary on surface', c.secondary, c.surface],
      ['surface on ink (selected citation)', c.surface, c.ink],
      ['warning on its surface', c.warning, c.warningSurface],
      ['error on its surface', c.error, c.errorSurface],
    ];
    const graphics: [string, string, string][] = [
      ['idle disc edge', c.controlBorder, c.surface],
      ['turn dots', action, c.canvas],
      ['ring arc', action, c.canvas],
    ];
    const failing = [
      ...text.filter(([, fg, bg]) => contrastRatio(fg, bg, c.canvas) < t.accessibility.minimumTextContrast),
      ...graphics.filter(([, fg, bg]) => contrastRatio(fg, bg, c.canvas) < t.accessibility.minimumControlContrast),
    ].map(([label, fg, bg]) => `${label}: ${contrastRatio(fg, bg, c.canvas).toFixed(2)}`);
    expect(failing).toEqual([]);
  });
});
