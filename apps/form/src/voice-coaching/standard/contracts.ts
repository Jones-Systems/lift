import type { createSharedVoice, SharedVoiceScope } from '../../integration/sharedVoice';
import type { LocalTeardownResult, StandardTurnReview, TeardownReason, VoiceFence } from '../contracts';

export type StandardVoiceHandle = Awaited<ReturnType<ReturnType<typeof createSharedVoice>['startStandard']>>
  & Readonly<{ assertCurrent(): void }>;
export type StandardVoiceHost = Readonly<{
  startStandard(scope: SharedVoiceScope, sessionId: string, signal: AbortSignal): Promise<StandardVoiceHandle>;
  /** False means `startStandard` would be refused, so spoken coaching must not be offered. */
  standardReady?(): Promise<boolean>;
}>;
export type StandardClientAccounting = 'not_reserved' | 'replay' | 'released' | 'settled' | 'not_consumed' | 'unknown' | 'unresolved' | 'delivered';
export type StandardClientOutcome =
  | Readonly<{ kind: 'succeeded'; value: Readonly<{ audio: Uint8Array; mediaType: 'audio/wav' }> }>
  | Readonly<{ kind: 'not_dispatched' | 'rejected' | 'unknown'; reason: string }>;
export type StandardClientTurnResult = Readonly<{
  outcome: StandardClientOutcome;
  accounting: StandardClientAccounting;
  review?: StandardTurnReview;
  /** Set by the wire port only for a reserved (kind, reason, accounting) triple; never present on the wire itself. */
  usage?: StandardUsageOutcome;
  /** When coaching is available again after `limit_reached`; present only when the server showed that everything was used. */
  usageResetsAtMs?: number;
  /** `limit_reached` was refused, but the server now has requests left: the limit reset in between. */
  usageAvailableNow?: true;
  /** `limit_reached` only because an earlier question that is not finished yet holds the last request. */
  usageHeld?: true;
}>;
export type StandardClientTurnPort = Readonly<{
  run(input: Readonly<{
    scope: SharedVoiceScope;
    fence: VoiceFence;
    sessionId: string;
    audioBlob: Blob;
    signal: AbortSignal;
    assertCurrent(): void;
  }>): Promise<StandardClientTurnResult>;
}>;
export type StandardVoiceConsumerOptions = Readonly<{
  scope: SharedVoiceScope;
  host?: StandardVoiceHost;
  turn?: StandardClientTurnPort;
  newSessionId(): string;
  onManual(): void;
}>;
export type StandardVoicePhase = 'idle' | 'acquiring' | 'capturing' | 'processing' | 'playing' | 'completed'
  | 'stopping' | 'unavailable' | 'failed' | 'unknown' | 'cleanup_incomplete' | 'manual' | 'disposed';
export type StandardVoiceFailure = 'host_unavailable' | 'turn_unavailable' | 'session_changed' | 'session_id_invalid'
  | 'acquisition_failed' | 'capture_failed' | 'audio_invalid' | 'turn_rejected' | 'turn_not_dispatched'
  | 'turn_unknown' | 'accounting_unresolved' | 'playback_failed' | 'cleanup_failed' | 'manual_unavailable';
/** Typed server usage outcome for a turn that never dispatched. `standardCoachingNotice` turns it into words. */
export type StandardUsageOutcome = 'limit_reached' | 'not_entitled' | 'unconfigured' | 'key_conflict' | 'unavailable'
  | 'replayed' | 'replayed_charged' | 'replayed_not_charged';
export type StandardVoiceSnapshot = Readonly<{
  reviewAvailable: boolean;
  phase: StandardVoicePhase;
  cleanup: 'not_started' | 'pending' | 'released' | 'incomplete';
  failure?: StandardVoiceFailure;
  outcome?: StandardClientOutcome['kind'];
  accounting?: StandardClientAccounting;
  usage?: StandardUsageOutcome;
  usageResetsAtMs?: number;
  usageAvailableNow?: true;
  usageHeld?: true;
}>;
export type StandardVoiceConsumer = Readonly<{
  start(): Promise<void>;
  finishAndSend(): Promise<void>;
  stop(reason: TeardownReason): Promise<LocalTeardownResult>;
  useManual(): Promise<LocalTeardownResult>;
  dispose(): Promise<LocalTeardownResult>;
  /** A delivered written reply outlives its audio: it stays until the next question, manual entry, or the end of the session. */
  review(): StandardTurnReview | null;
  snapshot(): StandardVoiceSnapshot;
  subscribe(observer: (snapshot: StandardVoiceSnapshot) => void): { remove(): void };
}>;
export type StandardCoachingComponentProps = Readonly<{
  consumer: StandardVoiceConsumer;
}>;
