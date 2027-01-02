import type { CoachingRequestScope, ProviderOutcome } from './contracts.js';
import { DomainError } from '../errors.js';
import { personWarning } from '../coach/person-warning.js';
import { mostUrgent } from '../coach/rules.js';
import { readWarning } from './spoken-warning.js';
import type { AccountContext } from '../lifecycle/types.js';
import { replayReason, standardUsageRefusal } from './usage-refusal.js';
import type {
  StandardAudioInput, StandardOutcome, StandardProvider, StandardProviderMetadata, StandardSpeech, StandardTextInput,
} from './standard/index.js';
import type {
  TrustedUsageControls, UsageIntent, UsageLimitsPort, UsageReservationHandle, UsageSettlement,
} from '../usage-limits/types.js';

export const standardTurnStages = Object.freeze(['transcribe', 'complete', 'synthesize'] as const);
export type StandardTurnStage = typeof standardTurnStages[number];
export type StandardTurnStageEvidence = Readonly<{
  stage: StandardTurnStage;
  permit: 'not_requested' | 'granted' | 'uncertain';
  outcome: ProviderOutcome<never>['kind'];
  metadata?: StandardProviderMetadata;
}>;
export type StandardTurnEvidence = Readonly<{
  completed: boolean;
  stages: readonly StandardTurnStageEvidence[];
}>;
export type StandardTurnObservation = Readonly<{
  actor: AccountContext;
  reservationId: string;
  operation: string;
  intentHash: string;
  subjectId: string;
  evidence: StandardTurnEvidence;
}>;
export type StandardTurnObserver = (observation: StandardTurnObservation) => void | Promise<void>;
export type StandardTurnResolution =
  | Readonly<{ kind: 'settle'; settlement: UsageSettlement }>
  | Readonly<{ kind: 'not_consumed'; evidenceId: string }>
  | Readonly<{ kind: 'unknown' }>;

/** Server-owned policy: amounts and metering evidence are configured, never inferred from provider text. */
export type StandardTurnPolicy = Readonly<{
  intent: UsageIntent;
  resolve(evidence: StandardTurnEvidence): StandardTurnResolution;
  /**
   * When set, the turn is charged only for an answer that was handed over, in the order written at the top of
   * `usage-limits/ledger.ts`: the result carries a `delivery` that its caller must finish. Every turn that delivers no
   * written reply is closed without a charge. The charge is always the amount reserved. A fixed safety reply that cannot
   * be charged is handed over anyway, for free and without a `delivery`. Without this policy, `resolve` settles before
   * the result is returned, and
   * uncertain provider effects stay held as `unknown` for reconciliation.
   */
  delivery?: Readonly<{ deliveredEvidenceId: string; undeliveredEvidenceId: string }>;
}>;
export type StandardTurnAccounting = 'not_reserved' | 'replay' | 'released' | 'settled'
  | 'not_consumed' | 'unknown' | 'unresolved' | 'delivered';
/**
 * Hands over an answer that is ready but not charged yet. The caller owns it from then on, including on cancellation.
 * `assertCurrent` throws unless the person may still have the answer and the turn still holds its unit; check it right
 * before sending. Call `delivered` once all of it was sent, or once the person's side ended it after sending began. If
 * nothing was sent, or this server failed, stop sending and call `abandoned`. Only the first of the two counts, and
 * neither throws: a write that fails leaves the turn to the ledger's recovery, which never charges.
 */
export type StandardTurnDelivery = Readonly<{ assertCurrent(): void; delivered(): void; abandoned(): void }>;
/** Ephemeral successful-stage text for the current original scope; never cached for replay. */
export type StandardTurnReview = Readonly<{ transcript: string; reply?: string }>;
/** `screenOnly` text is checked for warning signs. Any other reply to it is discarded. */
export type StandardCompletionInput = StandardTextInput & Readonly<{ screenOnly?: true }>;
/** Preparation supplies authorized context; provider dispatch still requires the completion permit. */
export type StandardCompletionPreparation = (
  scope: CoachingRequestScope, input: Readonly<{ transcript: string }>,
) => Promise<StandardCompletionInput>;
export type StandardTurnResult = Readonly<{
  outcome: ProviderOutcome<StandardSpeech>;
  /** `delivered` comes with a `delivery`: the charge is written after the answer is sent, so the answer cannot confirm it. */
  accounting: StandardTurnAccounting;
  review?: StandardTurnReview;
  delivery?: StandardTurnDelivery;
}>;
export type StandardTurnController = Readonly<{
  run(scope: CoachingRequestScope, input: StandardAudioInput): Promise<StandardTurnResult>;
}>;

// Spaces, line breaks and invisible characters alone are not an answer. Some invisible ones count as letters or
// symbols: Hangul fillers are ignorable, and the blank Braille cell and the null notehead are listed here.
const invisible = /[\p{Default_Ignorable_Code_Point}\u{2800}\u{1D159}]/gu;
const visible = (text: string): boolean => /[\p{L}\p{N}\p{P}\p{S}]/u.test(text.replace(invisible, ''));

function snapshotMetadata(stage: StandardTurnStage, metadata?: StandardProviderMetadata): StandardProviderMetadata | undefined {
  if (!metadata || metadata.operation !== stage) return undefined;
  const telemetry = metadata.telemetry;
  return Object.freeze({
    schemaVersion: metadata.schemaVersion,
    providerId: metadata.providerId,
    operation: metadata.operation,
    requestedModelId: metadata.requestedModelId,
    ...(metadata.reportedModelId !== undefined ? { reportedModelId: metadata.reportedModelId } : {}),
    ...(metadata.requestId !== undefined ? { requestId: metadata.requestId } : {}),
    ...(metadata.responseId !== undefined ? { responseId: metadata.responseId } : {}),
    telemetry: Object.freeze({
      status: telemetry.status,
      ...(telemetry.promptTokens !== undefined ? { promptTokens: telemetry.promptTokens } : {}),
      ...(telemetry.completionTokens !== undefined ? { completionTokens: telemetry.completionTokens } : {}),
      ...(telemetry.cachedPromptTokens !== undefined ? { cachedPromptTokens: telemetry.cachedPromptTokens } : {}),
      ...(telemetry.totalTokens !== undefined ? { totalTokens: telemetry.totalTokens } : {}),
      invalidFields: Object.freeze([...telemetry.invalidFields]),
    }),
  });
}

export function createStandardTurnController(options: Readonly<{
  provider: StandardProvider;
  usage: UsageLimitsPort;
  /** `assertDeliverable` is needed only by a policy with `delivery`. */
  trusted: Pick<TrustedUsageControls, 'settle' | 'release' | 'markUnknown' | 'reconcile'>
    & Partial<Pick<TrustedUsageControls, 'assertDeliverable'>>;
  policy?: StandardTurnPolicy;
  prepareCompletion?: StandardCompletionPreparation;
  observeStages?: StandardTurnObserver;
  /** Checked before accounting, so an answer the response cannot carry is dropped and not charged. */
  canDeliver?(result: StandardTurnResult): boolean;
  /** How long a warning found in the transcript waits for the model, which can only make it more urgent. */
  warningWaitMs?: number;
}>): StandardTurnController {
  const provider = Object.freeze({ ...options.provider });
  const usage = Object.freeze({ ...options.usage });
  const trusted = Object.freeze({ ...options.trusted });
  const supplied = options.policy;
  const intent: UsageIntent | undefined = supplied && Object.freeze({
    operation: supplied.intent.operation,
    idempotencyKey: supplied.intent.idempotencyKey,
    intentHash: supplied.intent.intentHash,
    subjectId: supplied.intent.subjectId,
    charges: Object.freeze(supplied.intent.charges.map(charge => Object.freeze({ ...charge }))),
    dispatchStages: Object.freeze([...supplied.intent.dispatchStages]),
  });
  const resolve = supplied?.resolve;
  const deliveryPolicy = supplied?.delivery && Object.freeze({ ...supplied.delivery });
  const prepareCompletion = options.prepareCompletion;
  const observeStages = options.observeStages;
  const canDeliver = options.canDeliver;
  const warningWaitMs = options.warningWaitMs ?? 4000;
  const configured = intent !== undefined && typeof resolve === 'function' && typeof prepareCompletion === 'function'
    && intent.dispatchStages.length === standardTurnStages.length
    && standardTurnStages.every((stage, index) => intent.dispatchStages[index] === stage)
    && (!deliveryPolicy || typeof trusted.assertDeliverable === 'function');

  function current(scope: CoachingRequestScope): void {
    scope.signal.throwIfAborted();
    scope.assertCurrent();
    scope.signal.throwIfAborted();
  }
  /**
   * Stops waiting one tick after the turn is cancelled, so a result already arriving keeps its metering evidence.
   * Work that ends later is ignored and can never reach accounting.
   */
  function untilCancelled<T>(scope: CoachingRequestScope, work: Promise<T>): Promise<T> {
    if (!deliveryPolicy) return work;
    return new Promise<T>((resolveWork, rejectWork) => {
      let grace: NodeJS.Immediate | undefined;
      const cancelled = () => { grace = setImmediate(() => rejectWork(new Error('scope_not_current'))); };
      const finished = () => { scope.signal.removeEventListener('abort', cancelled); if (grace) clearImmediate(grace); };
      if (scope.signal.aborted) cancelled(); else scope.signal.addEventListener('abort', cancelled, { once: true });
      work.then(value => { finished(); resolveWork(value); }, error => { finished(); rejectWork(error); });
    });
  }

  return Object.freeze({
    async run(scope: CoachingRequestScope, input: StandardAudioInput): Promise<StandardTurnResult> {
      try { current(scope); } catch {
        return { outcome: { kind: 'not_dispatched', reason: 'scope_not_current' }, accounting: 'not_reserved' };
      }
      if (!provider.enabled || !configured || !intent || !resolve) {
        return { outcome: { kind: 'not_dispatched', reason: 'standard_turn_disabled' }, accounting: 'not_reserved' };
      }
      let reservation;
      try { reservation = usage.reserve(scope.actor, intent); } catch (error) {
        if (!deliveryPolicy) return { outcome: { kind: 'not_dispatched', reason: 'usage_reservation_unavailable' }, accounting: 'unresolved' };
        const refusal = standardUsageRefusal(error);
        return { outcome: { kind: 'not_dispatched', reason: refusal.reason }, accounting: refusal.accounting };
      }
      if (reservation.kind === 'replay') {
        return { outcome: { kind: 'not_dispatched', reason: deliveryPolicy ? replayReason(reservation.state) : 'usage_replay_no_dispatch' }, accounting: 'replay' };
      }
      const handle = reservation.handle;
      const observationIdentity = Object.freeze({
        actor: Object.freeze({
          accountId: handle.actor.accountId,
          authUserId: handle.actor.authUserId,
          sessionId: handle.actor.sessionId,
          epoch: handle.actor.epoch,
        }),
        reservationId: handle.reservationId,
        operation: handle.operation,
        intentHash: handle.intentHash,
        subjectId: handle.subjectId,
      });
      const stages: StandardTurnStageEvidence[] = standardTurnStages.map(stage => ({
        stage, permit: 'not_requested', outcome: 'not_dispatched',
      }));
      let permitAttempted = false, denied = false;

      function refusedPermit(error: unknown): ProviderOutcome<never> {
        // A person who may no longer use coaching gets no answer at all, which is not the same as speech failing.
        if (deliveryPolicy && error instanceof DomainError && error.status === 403) denied = true;
        return { kind: 'not_dispatched', reason: denied ? 'usage_not_entitled' : 'usage_permit_unavailable' };
      }

      async function dispatch<T>(stage: StandardTurnStage, call: () => Promise<StandardOutcome<T>>): Promise<ProviderOutcome<T>> {
        const index = standardTurnStages.indexOf(stage);
        try { current(scope); } catch { return { kind: 'not_dispatched', reason: 'scope_not_current' }; }
        permitAttempted = true;
        stages[index] = { stage, permit: 'uncertain', outcome: 'not_dispatched' };
        try {
          const permit = usage.markDispatching(handle, stage);
          if (permit.reservationId !== handle.reservationId || permit.stage !== stage) {
            return { kind: 'not_dispatched', reason: 'usage_permit_mismatch' };
          }
        } catch (error) {
          return refusedPermit(error);
        }
        stages[index] = { stage, permit: 'granted', outcome: 'not_dispatched' };
        try { current(scope); } catch { return { kind: 'not_dispatched', reason: 'scope_not_current' }; }
        let outcome: StandardOutcome<T>;
        try { outcome = await untilCancelled(scope, call()); } catch { outcome = { kind: 'unknown', reason: 'provider_outcome_unknown' }; }
        const metadata = snapshotMetadata(stage, outcome.metadata);
        stages[index] = { stage, permit: 'granted', outcome: outcome.kind, ...(metadata ? { metadata } : {}) };
        try { current(scope); } catch { return { kind: 'unknown', reason: 'scope_not_current' }; }
        if (outcome.kind === 'succeeded') return { kind: 'succeeded', value: outcome.value };
        return { kind: outcome.kind, reason: `standard_${stage}_${outcome.kind}` };
      }

      // Permits are ordered, so speech needs the completion permit even though no completion is sent.
      function skipCompletion(): ProviderOutcome<never> | null {
        const index = standardTurnStages.indexOf('complete');
        try { current(scope); } catch { return { kind: 'not_dispatched', reason: 'scope_not_current' }; }
        stages[index] = { stage: 'complete', permit: 'uncertain', outcome: 'not_dispatched' };
        try {
          const permit = usage.markDispatching(handle, 'complete');
          if (permit.reservationId !== handle.reservationId || permit.stage !== 'complete')
            return { kind: 'not_dispatched', reason: 'usage_permit_mismatch' };
        } catch (error) { return refusedPermit(error); }
        stages[index] = { stage: 'complete', permit: 'granted', outcome: 'not_dispatched' };
        return null;
      }

      async function prepare(transcript: string, inTime: <T>(work: Promise<T>) => Promise<T>): Promise<ProviderOutcome<StandardCompletionInput>> {
        try { current(scope); } catch { return { kind: 'not_dispatched', reason: 'scope_not_current' }; }
        let result: ProviderOutcome<StandardCompletionInput>;
        try {
          const prepared = await untilCancelled(scope, inTime(prepareCompletion!(scope, Object.freeze({ transcript }))));
          const text = prepared?.text;
          result = typeof text === 'string' && text.trim().length > 0
            ? { kind: 'succeeded', value: Object.freeze({ text, ...(prepared.screenOnly ? { screenOnly: true as const } : {}) }) }
            : { kind: 'not_dispatched', reason: 'completion_preparation_invalid' };
        } catch { result = { kind: 'not_dispatched', reason: 'completion_preparation_failed' }; }
        try { current(scope); } catch { return { kind: 'not_dispatched', reason: 'scope_not_current' }; }
        return result;
      }

      const transcript = await dispatch('transcribe', () => provider.transcribe(scope, input));
      let outcome: ProviderOutcome<StandardSpeech>;
      let review: StandardTurnReview | undefined;
      let stop: string | null = null;
      if (transcript.kind !== 'succeeded') {
        outcome = transcript;
      } else {
        review = Object.freeze({ transcript: transcript.value });
        // Found before the model is asked, so nothing the model does can remove it.
        const fixed = personWarning(transcript.value);
        let waiting: ReturnType<typeof setTimeout> | undefined;
        const late = fixed && new Promise<never>((_, reject) => {
          waiting = setTimeout(() => reject(new Error('warning_cannot_wait')), warningWaitMs);
        });
        late?.catch(() => {});
        const inTime = <T>(work: Promise<T>): Promise<T> => late ? Promise.race([work, late]) : work;
        const prepared = await prepare(transcript.value, inTime);
        const reply = prepared.kind === 'succeeded'
          ? await dispatch('complete', async () => {
            const result = await inTime(provider.complete(scope, Object.freeze({ text: prepared.value.text })));
            return deliveryPolicy && result.kind === 'succeeded' && !visible(result.value)
              ? { kind: 'unknown', reason: 'blank_reply', ...(result.metadata ? { metadata: result.metadata } : {}) } : result;
          }) : prepared;
        clearTimeout(waiting);
        // The model may name a more urgent sign. The words always come from the app's own rules.
        const named = reply.kind === 'succeeded' ? readWarning(reply.value) : null;
        const screened = prepared.kind === 'succeeded' && prepared.value.screenOnly;
        const warning = mostUrgent([fixed, named?.stop ?? null])?.spoken ?? null;
        stop = warning;
        if (warning) {
          // Kept in the review even if speech or accounting then fails.
          review = Object.freeze({ transcript: transcript.value, reply: warning });
          const permitted = prepared.kind === 'succeeded' ? null : skipCompletion();
          outcome = permitted ?? await dispatch('synthesize', () => provider.synthesize(scope, { text: warning }));
        } else if (reply.kind !== 'succeeded') {
          outcome = reply;
        } else if (screened || !named?.coaching) {
          outcome = { kind: 'not_dispatched', reason: 'completion_preparation_failed' };
        } else {
          review = Object.freeze({ transcript: transcript.value, reply: reply.value });
          outcome = await dispatch('synthesize', () => provider.synthesize(scope, { text: reply.value }));
        }
      }
      const evidence: StandardTurnEvidence = Object.freeze({
        completed: outcome.kind === 'succeeded',
        stages: Object.freeze(stages.map(stage => Object.freeze({ ...stage }))),
      });
      const observation: StandardTurnObservation = Object.freeze({ ...observationIdentity, evidence });
      // Best effort only: no awaiting, retry, settlement authority, or durable-delivery claim.
      try { void Promise.resolve(observeStages?.(observation)).catch(() => {}); } catch {}

      function deliverable(): boolean {
        const fits = () => {
          try { return canDeliver?.({ outcome, accounting: 'delivered', ...(review ? { review } : {}) }) !== false; }
          catch { return false; }
        };
        try { current(scope); } catch { return false; }
        if (denied) review = undefined;
        // Without its audio the written reply may still fit.
        if (!fits() && outcome.kind === 'succeeded') outcome = { kind: 'unknown', reason: 'standard_speech_undeliverable' };
        if (!fits()) { outcome = { kind: 'unknown', reason: 'standard_reply_undeliverable' }; review = undefined; }
        return review?.reply !== undefined;
      }
      function closeUndelivered(evidenceId: string): StandardTurnAccounting {
        // A refused first permit leaves the reservation undispatched, which the ledger closes by release only.
        if (!stages.some(stage => stage.permit === 'granted')) {
          try { trusted.release(handle); return 'released'; } catch { /* The permit may have committed. */ }
        }
        try { trusted.reconcile(handle, { outcome: 'not_consumed', evidenceId }); return 'not_consumed'; }
        catch { return 'unresolved'; }
      }
      if (deliveryPolicy) {
        const { deliveredEvidenceId, undeliveredEvidenceId } = deliveryPolicy;
        const withhold = (reason: string): StandardTurnResult =>
          ({ outcome: { kind: 'unknown', reason }, accounting: closeUndelivered(undeliveredEvidenceId) });
        if (!deliverable()) {
          const accounting = closeUndelivered(undeliveredEvidenceId);
          try { current(scope); } catch { return { outcome: { kind: 'unknown', reason: 'scope_not_current' }, accounting }; }
          return { outcome, accounting, ...(review ? { review } : {}) };
        }
        // Without a charge there is no coaching. A fixed safety reply is still handed over, for free.
        const uncharged = (): StandardTurnResult => stop
          ? { outcome, accounting: closeUndelivered(undeliveredEvidenceId), ...(review ? { review } : {}) } : withhold('usage_accounting_unresolved');
        // Exactly what was reserved. `resolve` only decides whether this answer is charged, never how much.
        const settlement: UsageSettlement = { charges: intent.charges };
        try {
          if (stop && stages.some(stage => stage.permit === 'uncertain')) return uncharged();
          if (resolve(evidence).kind !== 'settle') return uncharged();
          // A chargeable answer must be recorded before it can leave.
          trusted.markUnknown(handle);
        } catch (error) {
          if (error instanceof DomainError && error.status === 403) return withhold('usage_not_entitled');
          return uncharged();
        }
        let chargeable = true;
        const assertCurrent = () => {
          current(scope);
          try { trusted.assertDeliverable!(handle); } catch (error) {
            // A ledger fault must not stop a safety reply. Losing the right to coaching still does.
            if (!stop || (error instanceof DomainError && error.status === 403)) throw error;
            // A later check may succeed, but the safety reply is already free.
            chargeable = false;
          }
          current(scope);
        };
        try { assertCurrent(); } catch (error) {
          return withhold(error instanceof DomainError && error.code === 'usage_capability_denied' ? 'usage_not_entitled' : 'scope_not_current');
        }
        if (!chargeable) return uncharged();
        let open = true;
        const finish = (effect: () => unknown): void => {
          if (!open) return;
          open = false;
          try { effect(); } catch { /* The ledger's recovery closes it without a charge. */ }
        };
        return { outcome, accounting: 'delivered', ...(review ? { review } : {}), delivery: Object.freeze({ assertCurrent,
          delivered: () => finish(() => chargeable
            ? trusted.reconcile(handle, { outcome: 'settled', evidenceId: deliveredEvidenceId, settlement })
            : closeUndelivered(undeliveredEvidenceId)),
          abandoned: () => finish(() => closeUndelivered(undeliveredEvidenceId)) }) };
      }
      function markUnknown(original: UsageReservationHandle): StandardTurnAccounting {
        try { trusted.markUnknown(original); return 'unknown'; } catch { return 'unresolved'; }
      }
      function account(): StandardTurnAccounting {
        if (!permitAttempted) {
          try { trusted.release(handle); return 'released'; } catch { return 'unresolved'; }
        }
        if (stages.some(stage => stage.permit === 'uncertain' || stage.outcome === 'unknown')) return markUnknown(handle);
        let decision: StandardTurnResolution;
        try { decision = resolve!(evidence); } catch { return markUnknown(handle); }
        if (decision.kind === 'unknown') return markUnknown(handle);
        if (decision.kind === 'not_consumed' && stages.some(stage => stage.outcome === 'succeeded')) return markUnknown(handle);
        // A failed accounting write may have committed. Do not retry or replace its unknown effect.
        try {
          if (decision.kind === 'settle') {
            trusted.settle(handle, decision.settlement);
            return 'settled';
          }
          trusted.reconcile(handle, { outcome: 'not_consumed', evidenceId: decision.evidenceId });
          return 'not_consumed';
        } catch { return 'unresolved'; }
      }
      // Trusted accounting retains this original capability even when foreground admission has expired.
      const accounting = account();
      try { current(scope); } catch {
        outcome = { kind: 'unknown', reason: 'scope_not_current' };
        review = undefined;
      }
      // Unclear accounting must not silence a safety reply. Nothing else is spoken without settled accounting.
      if (outcome.kind === 'succeeded' && accounting !== 'settled' && !stop) {
        outcome = { kind: 'unknown', reason: accounting === 'unresolved' ? 'usage_accounting_unresolved' : 'usage_accounting_unknown' };
      }
      return { outcome, accounting, ...(review ? { review } : {}) };
    },
  });
}
