// Voice and grounded-coach view models. Pure (no React, audio or network). They describe only what the session
// controllers and the grounded-answer contract establish: a phase, a cleanup receipt, an outcome. No audio level is
// invented (the native adapters expose none), a cleanup that was not proved is never shown as released, and an
// unconfirmed turn is never shown as sent or charged. Copy lives in VOICE_COPY so a design package can replace it.
import type { CitedStatement, GroundedAnswer } from '../../api/groundedAnswer';
import type { GroundedCoachSnapshot } from '../../integration/groundedCoach';
import type { SpeechDraft } from '../../native/speech.types';
import type { LocalTeardownResult, ServerStopResult, TeardownReason } from '../contracts';
import type { StandardVoiceFailure, StandardVoiceSnapshot } from '../standard/contracts';

export const VOICE_COPY = {
  idle: 'Ready when you are',
  idleDetail: 'Tap Start, speak, then tap Done.',
  connecting: 'Getting the microphone ready',
  listening: 'Listening',
  listeningDetail: 'Tap Done when you’ve finished speaking.',
  processing: 'Coach is thinking',
  speaking: 'Coach is replying',
  completed: 'Reply finished',
  stopping: 'Stopping voice',
  stoppingDetail: 'Releasing the microphone.',
  manual: 'Switched to typing',
  disposed: 'Voice coaching closed',
  unavailable: 'Voice isn’t available here',
  start: 'Start',
  done: 'Done',
  stop: 'Stop',
  tryAgain: 'Try again',
  typeInstead: 'Type instead',
  confirm: 'Use this',
  discard: 'Discard',
  transcriptTitle: 'Check what we heard',
  transcriptLabel: 'What we heard',
  replyLabel: 'Coach reply',
  transcriptLocal: 'What you said stays on this iPhone and is cleared when you leave.',
  transcriptEmpty: 'Say or type something first.',
  transcriptTooLong: (limit: number) => `Shorten this to ${limit} characters first.`,
  cleanupIncomplete: 'Form couldn’t confirm the microphone was released. Close voice coaching and open it again before speaking.',
  cleanupPending: 'Releasing the microphone…',
  serverUnknown: 'The coach service didn’t confirm it stopped. Nothing more is sent from this iPhone.',
  turnUnknown: 'We couldn’t confirm whether this turn reached the coach. Check before asking again.',
  accountingUnresolved: 'The reply didn’t finish cleanly, so it wasn’t played.',
  turnRejected: 'The coach couldn’t take this turn.',
  turnNotSent: 'This turn wasn’t sent.',
  captureFailed: 'We couldn’t record that. Try again or type instead.',
  playbackFailed: 'The reply couldn’t be played. Try again or type instead.',
  sessionChanged: 'Voice stopped because your account session changed.',
  hostUnavailable: 'Voice coaching isn’t set up on this build. You can type instead.',
  manualUnavailable: 'Typing isn’t available right now.',
  generic: 'Voice stopped. Try again or type instead.',
  sourcesTitle: 'Sources',
  researchOnly: 'Research observation · not clinical advice',
  passageUnverified: 'Summary of the source; the original passage wasn’t checked here.',
  conflict: 'Sources differ here and this isn’t resolved.',
  noResearch: 'No matching research was found for this question.',
  asking: 'Finding research',
  answerUnavailable: 'The research answer isn’t available right now. Try again.',
  answerStale: 'Your details changed, so this answer was cleared. Ask again to use the latest.',
  questionReviewTitle: 'Check your question',
  questionReviewDetail: 'Only this question and the details below are used.',
  ask: 'Ask',
  edit: 'Edit',
  openSource: 'Open source',
} as const;

/* ---------------- level ring ---------------- */

/** What the ring shows. `level` is only ever a real measured input; without one the ring marks the phase. */
export type RingPhase = 'idle' | 'connecting' | 'listening' | 'processing' | 'speaking' | 'paused' | 'off';

export const RING_LABEL: Record<RingPhase, string> = {
  idle: 'Microphone off', connecting: 'Microphone starting', listening: 'Listening', processing: 'Coach is thinking',
  speaking: 'Coach is replying', paused: 'Voice paused', off: 'Voice unavailable',
};

/* ---------------- teardown and interruption ---------------- */

export type RecoveryTone = 'info' | 'busy' | 'warning' | 'error';
export type RecoveryAction = 'retry' | 'manual' | 'close';
export type RecoveryPresentation = { tone: RecoveryTone; title: string; text: string | null; actions: RecoveryAction[] };

const REASON_TEXT: Partial<Record<TeardownReason, string>> = {
  interruption: 'Voice paused because another app or a call used the audio.',
  background: 'Voice stopped when Form left the screen.',
  navigation: 'Voice stopped when you left this screen.',
  logout: VOICE_COPY.sessionChanged,
  account_changed: VOICE_COPY.sessionChanged,
  aborted: 'Voice was stopped.',
  failed: VOICE_COPY.generic,
};

/**
 * Banner for a stop that was not the person's own Stop. A cleanup that is still pending is busy; one that was not
 * proved released blocks Try again (the exclusive microphone stays occupied until every step succeeds).
 */
export function recoveryFor(reason: TeardownReason, local: LocalTeardownResult | null, server?: ServerStopResult | null): RecoveryPresentation | null {
  if (local?.status === 'incomplete') return { tone: 'error', title: 'Microphone not released', text: VOICE_COPY.cleanupIncomplete, actions: ['manual', 'close'] };
  if (!local) return { tone: 'busy', title: VOICE_COPY.stopping, text: VOICE_COPY.cleanupPending, actions: [] };
  if (reason === 'user_stop') return server?.status === 'unknown' ? { tone: 'info', title: VOICE_COPY.stopping, text: VOICE_COPY.serverUnknown, actions: [] } : null;
  const sessionGone = reason === 'logout' || reason === 'account_changed';
  return {
    tone: reason === 'failed' ? 'warning' : 'info',
    title: reason === 'interruption' ? 'Voice paused' : 'Voice stopped',
    text: [REASON_TEXT[reason] ?? VOICE_COPY.generic, server?.status === 'unknown' ? VOICE_COPY.serverUnknown : null].filter(Boolean).join(' '),
    actions: sessionGone ? ['close'] : ['retry', 'manual'],
  };
}

/* ---------------- standard (turn-based) voice ---------------- */

export type StandardPrimary = 'start' | 'done' | 'stop' | 'retry' | null;
export type StandardVoicePresentation = {
  ring: RingPhase; title: string; detail: string | null; primary: StandardPrimary; manual: boolean;
  /** A transition is under way (microphone starting or releasing); the ring and title say so and Stop stays available. */
  busy: boolean; recovery: RecoveryPresentation | null; turn: 'thinking' | 'replying' | null;
};

const FAILURE_TEXT: Record<StandardVoiceFailure, string> = {
  host_unavailable: VOICE_COPY.hostUnavailable, turn_unavailable: VOICE_COPY.hostUnavailable,
  session_changed: VOICE_COPY.sessionChanged, session_id_invalid: VOICE_COPY.generic,
  acquisition_failed: VOICE_COPY.captureFailed, capture_failed: VOICE_COPY.captureFailed, audio_invalid: VOICE_COPY.captureFailed,
  turn_rejected: VOICE_COPY.turnRejected, turn_not_dispatched: VOICE_COPY.turnNotSent, turn_unknown: VOICE_COPY.turnUnknown,
  accounting_unresolved: VOICE_COPY.accountingUnresolved, playback_failed: VOICE_COPY.playbackFailed,
  cleanup_failed: VOICE_COPY.cleanupIncomplete, manual_unavailable: VOICE_COPY.manualUnavailable,
};

export function standardVoice(snapshot: StandardVoiceSnapshot): StandardVoicePresentation {
  const base = { detail: null, manual: true, busy: false, recovery: null, turn: null } as const;
  const failure = snapshot.failure ? FAILURE_TEXT[snapshot.failure] : null;
  switch (snapshot.phase) {
    case 'idle': return { ...base, ring: 'idle', title: VOICE_COPY.idle, detail: VOICE_COPY.idleDetail, primary: 'start' };
    case 'acquiring': return { ...base, ring: 'connecting', title: VOICE_COPY.connecting, primary: 'stop', busy: true };
    case 'capturing': return { ...base, ring: 'listening', title: VOICE_COPY.listening, detail: VOICE_COPY.listeningDetail, primary: 'done' };
    case 'processing': return { ...base, ring: 'processing', title: VOICE_COPY.processing, primary: 'stop', turn: 'thinking' };
    case 'playing': return { ...base, ring: 'speaking', title: VOICE_COPY.speaking, primary: 'stop', turn: 'replying' };
    case 'completed': return { ...base, ring: 'idle', title: VOICE_COPY.completed, primary: 'start' };
    case 'stopping': return { ...base, ring: 'paused', title: VOICE_COPY.stopping, detail: VOICE_COPY.stoppingDetail, primary: null, manual: false, busy: true };
    case 'manual': return { ...base, ring: 'off', title: VOICE_COPY.manual, primary: null, manual: false };
    case 'disposed': return { ...base, ring: 'off', title: VOICE_COPY.disposed, primary: null, manual: false };
    case 'unavailable': return { ...base, ring: 'off', title: VOICE_COPY.unavailable, detail: failure, primary: null };
    case 'cleanup_incomplete':
      return { ...base, ring: 'off', title: 'Microphone not released', primary: null,
        recovery: { tone: 'error', title: 'Microphone not released', text: VOICE_COPY.cleanupIncomplete, actions: ['manual', 'close'] } };
    case 'unknown':
      return { ...base, ring: 'paused', title: 'Not confirmed', primary: 'retry',
        recovery: { tone: 'warning', title: 'Not confirmed', text: failure ?? VOICE_COPY.turnUnknown, actions: ['retry', 'manual'] } };
    case 'failed':
      return { ...base, ring: 'paused', title: 'Voice stopped', primary: snapshot.failure === 'session_changed' ? null : 'retry',
        recovery: { tone: 'warning', title: 'Voice stopped', text: failure ?? VOICE_COPY.generic,
          actions: snapshot.failure === 'session_changed' ? ['close'] : ['retry', 'manual'] } };
  }
}

/* ---------------- on-device dictation (Activity voice logging) ---------------- */

export type DictationPresentation = { ring: RingPhase; title: string; live: string; canFinish: boolean; error: string | null };

export function dictation(draft: SpeechDraft | null): DictationPresentation {
  if (!draft) return { ring: 'connecting', title: VOICE_COPY.connecting, live: '', canFinish: false, error: null };
  if (draft.error) {
    const text = draft.error.code === 'audio_cleanup_failed' ? VOICE_COPY.cleanupIncomplete : VOICE_COPY.captureFailed;
    return { ring: 'off', title: 'Voice stopped', live: '', canFinish: false, error: text };
  }
  switch (draft.state) {
    case 'starting': return { ring: 'connecting', title: VOICE_COPY.connecting, live: draft.text, canFinish: false, error: null };
    case 'recording': return { ring: 'listening', title: VOICE_COPY.listening, live: draft.text, canFinish: true, error: null };
    case 'stopping': return { ring: 'processing', title: 'Finishing', live: draft.text, canFinish: false, error: null };
    case 'review': return { ring: 'idle', title: VOICE_COPY.transcriptTitle, live: draft.text, canFinish: false, error: null };
    case 'discarded': return { ring: 'off', title: 'Voice stopped', live: '', canFinish: false, error: null };
  }
}

/* ---------------- transcript review ---------------- */

export type TranscriptGate = { enabled: true; reason: null } | { enabled: false; reason: string };

export function transcriptGate(text: string, limit: number): TranscriptGate {
  if (!text.trim()) return { enabled: false, reason: VOICE_COPY.transcriptEmpty };
  if (text.length > limit) return { enabled: false, reason: VOICE_COPY.transcriptTooLong(limit) };
  return { enabled: true, reason: null };
}

/* ---------------- grounded answer sources ---------------- */

const ACCESS_WORD: Record<string, string> = {
  abstract: 'Abstract only', partial: 'Partial text', full: 'Full text', official: 'Official source', unknown: 'Access not recorded',
};

export type SourceCardPresentation = {
  statementId: string; index: number; title: string; summary: string; published: string; access: string;
  locator: string; host: string | null; url: string; identifiers: string[]; appraisal: string; applicability: string;
  conflicts: number; accessibilityLabel: string;
};

/** Host of a source URL for display, or null when it cannot be parsed (the card then shows no link host). */
export function sourceHost(url: string): string | null {
  const match = /^https?:\/\/([^/?#]+)/i.exec(url);
  return match ? match[1]!.replace(/^www\./i, '').toLowerCase() : null;
}

export function sourceCard(statement: CitedStatement, index: number): SourceCardPresentation {
  const record = statement.citation.record;
  const identifiers = [record.doi ? `DOI ${record.doi}` : null, record.pmid ? `PMID ${record.pmid}` : null].filter((value): value is string => !!value);
  const host = sourceHost(record.url);
  return {
    statementId: statement.id, index, title: record.title, summary: record.summary, published: record.published,
    access: ACCESS_WORD[record.access_level] ?? ACCESS_WORD.unknown!, locator: record.locator, host, url: record.url, identifiers,
    appraisal: record.form_appraisal, applicability: record.applicability, conflicts: record.conflicts.length,
    accessibilityLabel: `Source ${index}: ${record.title}, ${record.published}${host ? `, ${host}` : ''}`,
  };
}

export type AnswerPresentation =
  | { kind: 'idle' }
  | { kind: 'pending' }
  | { kind: 'unavailable' | 'stale'; text: string }
  | { kind: 'gap'; introduction: string; choice: string }
  | { kind: 'ready'; introduction: string; statements: { id: string; text: string; index: number }[];
      sources: SourceCardPresentation[]; conflicts: { id: string; text: string }[]; choice: string; options: string[] };

export function groundedAnswer(snapshot: GroundedCoachSnapshot['answer']): AnswerPresentation {
  switch (snapshot.status) {
    case 'idle':
    case 'disposed': return { kind: 'idle' };
    case 'pending': return { kind: 'pending' };
    case 'unavailable': return { kind: 'unavailable', text: VOICE_COPY.answerUnavailable };
    case 'stale': return { kind: 'stale', text: VOICE_COPY.answerStale };
    case 'ready': return snapshot.answer ? readyAnswer(snapshot.answer) : { kind: 'unavailable', text: VOICE_COPY.answerUnavailable };
  }
}

function readyAnswer(answer: GroundedAnswer): AnswerPresentation {
  if (answer.status === 'gap' || !answer.statements.length) return { kind: 'gap', introduction: answer.introduction || VOICE_COPY.noResearch, choice: answer.choice.text };
  const statements = answer.statements.map((statement, index) => ({ id: statement.id, text: statement.text, index: index + 1 }));
  const sources = answer.statements.map((statement, index) => sourceCard(statement, index + 1));
  const titleOf = new Map(answer.statements.map(statement => [statement.citation.record.id, statement.citation.record.title]));
  const conflicts = answer.conflicts.map(conflict => ({
    id: `${conflict.observationId}:${conflict.conflictingObservationId}`,
    text: `${titleOf.get(conflict.observationId) ?? conflict.observationId} and ${conflict.referencedObservationIncluded
      ? titleOf.get(conflict.conflictingObservationId) ?? conflict.conflictingObservationId : 'another source not shown here'} differ. ${VOICE_COPY.conflict}`,
  }));
  return { kind: 'ready', introduction: answer.introduction, statements, sources, conflicts, choice: answer.choice.text,
    options: answer.options.map(option => option.title) };
}

/** The coach's question-review step: only an issued review can be confirmed; everything else is editing or closed. */
export type QuestionStep = 'editing' | 'review' | 'confirmed' | 'closed' | 'unavailable' | 'stale';
export function questionStep(snapshot: GroundedCoachSnapshot): QuestionStep {
  switch (snapshot.status) {
    case 'editing': return 'editing';
    case 'review': return snapshot.review ? 'review' : 'editing';
    case 'confirmed': return 'confirmed';
    case 'cancelled':
    case 'disposed': return 'closed';
    case 'unavailable': return 'unavailable';
    case 'stale': return 'stale';
  }
}
