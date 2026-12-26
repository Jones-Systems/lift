import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import type { Domain } from '../../domain.js';
import { DomainError, revision } from '../../errors.js';
import type { AccountContext } from '../../lifecycle/types.js';
import { matchCatalog, matchesBaseline } from '../../planning/adaptive/catalog.js';
import { resolveConversation } from '../../planning/adaptive/conversation.js';
import { adaptiveDecisionSchema, adaptiveRequestSchema, type AdaptiveHold, type AdaptiveOption, type AdaptiveRequest,
  type AdaptiveSnapshot } from '../../planning/adaptive/index.js';
import { evaluateConstraints } from '../../planning/constraints/index.js';
import type { CapturePin } from '../../planning/constraints/confirmed-capture.js';
import { freeze } from '../../planning/first-plan/normalization.js';
import { strictJson } from '../../runtime-modules/configuration.js';
import { expectedRevision, resourceId, type PlanFields, type SavedPlan } from '../../schemas.js';
import { canonical, command, hash } from '../../storage.js';
import type { CanonicalAccountWriter } from '../account-modules/canonical-writer.js';
import { adultForCapture, needsSafetyReview, type prepareAdaptiveEvidence } from './evidence.js';
import type { createAdaptiveHost } from './index.js';

const uuid = z.uuid();
const positiveRevision = expectedRevision.min(1);
export const adaptiveApplyRequestSchema = z.object({
  request: adaptiveRequestSchema, decision: adaptiveDecisionSchema.refine(value => value.choice === 'select'),
}).strict();
export const adaptiveUndoRequestSchema = z.object({
  changeId: uuid, planId: resourceId, expectedRevision: positiveRevision,
}).strict();

type LegacyPlan = Extract<SavedPlan, PlanFields>;
type Clarification = Extract<AdaptiveHold, { status: 'clarify' }>;
type SafetyPause = Clarification & { readonly field: 'symptoms' };
type SafetyHold = Extract<AdaptiveHold, { status: 'interrupt' }> | SafetyPause;
type Review = { snapshot: AdaptiveSnapshot; pin: CapturePin };
type Bindings = {
  domain: Domain;
  writer: CanonicalAccountWriter;
  selectWithinWrite(actor: AccountContext, input: unknown): SafetyHold | (Review & { status: 'selected'; option: AdaptiveOption });
  reviewWithinWrite(actor: AccountContext, before: LegacyPlan, current: LegacyPlan): ReturnType<typeof prepareAdaptiveEvidence>;
};

// An empty episode (including every Undo) also asks for symptoms. Only a safety
// assessment or an unresolved report makes that clarification a command hold.
export function isSafetyPause(reply: Clarification, snapshot: AdaptiveSnapshot,
  turns: AdaptiveRequest['turns']): reply is SafetyPause {
  if (reply.field !== 'symptoms') return false;
  const preflight = snapshot.constraints?.preflight;
  return !!(preflight && needsSafetyReview(preflight)) ||
    reply.evidenceIds.some(id => id.startsWith('feedback:')) ||
    turns.some(turn => turn.facts.some(fact => fact.kind === 'symptoms' && fact.value === 'uncertain' &&
      reply.evidenceIds.includes(fact.id)));
}

// Keep the evidence and write-time selection private to the exact host that produced the public decisions.
const bindings = new WeakMap<object, Bindings>();
export function bindAdaptiveHost<T extends object>(host: T, sources: Bindings): T {
  if (bindings.has(host)) throw new DomainError(503, 'adaptive_host_already_bound');
  bindings.set(host, Object.freeze(sources));
  return host;
}

const applyOperation = 'adaptive.apply';
const undoOperation = 'adaptive.undo';
const lineage = z.object({
  changeId: uuid, planId: resourceId, fromRevision: positiveRevision, toRevision: positiveRevision,
}).strict();
const applied = lineage.extend({
  status: z.literal('applied'), previousUpdatedAt: z.iso.datetime(), proof: z.string().regex(/^[a-f0-9]{64}$/),
}).strict();
const receipt = z.discriminatedUnion('status', [applied, lineage.extend({ status: z.literal('undone') }).strict()]);
type Receipt = z.infer<typeof receipt>;
type Change = SafetyHold | (z.infer<typeof lineage> & { status: Receipt['status'] });
type Undo = z.infer<typeof adaptiveUndoRequestSchema>;

// Leave the command savepoint before returning a stop. Only committed edits can consume keys or store receipts.
class Held {
  constructor(readonly reply: SafetyHold) {}
}

function readReceipt(status: number, body: unknown): Receipt {
  const parsed = receipt.safeParse(body);
  if (status !== 200 || !parsed.success || parsed.data.toRevision !== parsed.data.fromRevision + 1)
    throw new DomainError(503, 'plan_receipt_invalid');
  return parsed.data;
}

function commandKey(raw: string | undefined): string {
  const key = uuid.safeParse(raw);
  if (!key.success) throw new DomainError(400, 'idempotency_key_required');
  return key.data;
}

// Plan writes invalidate feedback projections. The ledger revision tracks new user evidence separately.
function proof(review: Review, before: LegacyPlan, after: LegacyPlan, changeId: string, intentHash: string) {
  const { constraints, catalog, feedback } = review.snapshot;
  if (!constraints || !catalog) throw new DomainError(409, 'adaptive_context_changed');
  const { binding, current, baseline, ...policy } = constraints;
  return hash(canonical({ changeId, intentHash, before, after, pin: review.pin, policy,
    catalogRevision: catalog.revision, ledgerRevision: feedback?.ledgerRevision ?? null }));
}

function canRestore(snapshot: AdaptiveSnapshot, previous: LegacyPlan): boolean {
  const { constraints, catalog, plan } = snapshot;
  if (!constraints || !catalog || 'schema' in plan || !matchesBaseline(constraints.baseline, plan)) return false;
  if (plan.revision === previous.revision)
    return evaluateConstraints({ ...constraints, candidates: [constraints.baseline] }).status === 'eligible';

  // Current-plan-only reviewers must independently offer the exact prior prescription on this revision.
  const goal = constraints.purposes.required[0] ?? constraints.purposes.preferred[0];
  const { equipment, maxMinutes } = constraints.limits;
  if (!goal || !equipment || typeof maxMinutes !== 'number' || constraints.current.catalog !== catalog.revision) return false;
  const ranked = matchCatalog(catalog, constraints, { goal, minutes: maxMinutes, equipment: [...equipment],
    avoid: [], effort: 'steady', allowLighter: true, effortReason: '', current: null }, []);
  const { name, minutes, items } = previous;
  return ranked.status === 'ranked' && ranked.options.some(option => isDeepStrictEqual(option.plan, { name, minutes, items }));
}

function readEvidence<T>(read: () => T): T {
  try { return read(); }
  catch (error) {
    if (error instanceof DomainError) throw error;
    throw new DomainError(503, 'adaptive_evidence_unavailable');
  }
}

export function createAdaptiveChanges(domain: Domain, writer: CanonicalAccountWriter,
  adaptive: ReturnType<typeof createAdaptiveHost>, afterPlanWriteWithinWrite: (actor: AccountContext, plan: SavedPlan) => void) {
  const { db } = domain;
  const sources = bindings.get(adaptive);
  if (!sources || sources.domain !== domain || sources.writer !== writer)
    throw new DomainError(503, 'canonical_writer_unproved');
  if (typeof afterPlanWriteWithinWrite !== 'function') throw new DomainError(503, 'plan_invalidation_binding_required');
  const { selectWithinWrite, reviewWithinWrite } = sources;
  const guard = (actor: AccountContext) => {
    writer.lifecycleStoreOptions.assertRootWriter(db);
    writer.assertWithinWrite(actor);
  };

  function write(actor: AccountContext, current: LegacyPlan, fields: PlanFields, pin: CapturePin): LegacyPlan {
    const assertEligible = () => {
      guard(actor);
      if (!adultForCapture(writer, actor, pin)) throw new DomainError(403, 'adaptive_adult_eligibility_unavailable');
    };
    assertEligible();
    if (db.prepare('SELECT 1 FROM plan_revisions WHERE account_id=? AND plan_id=? AND revision>? LIMIT 1')
      .get(actor.accountId, current.id, current.revision)) throw new DomainError(409, 'adaptive_plan_changed');
    const { name, minutes, items } = fields;
    const saved = domain.mutatePlanWithinWrite(actor.accountId, current.id,
      { name, minutes, items, expectedRevision: current.revision }, plan => {
        guard(actor);
        return afterPlanWriteWithinWrite(actor, plan);
      });
    assertEligible();
    if ('schema' in saved || saved.archived || saved.revision !== current.revision + 1 ||
        !isDeepStrictEqual(saved, domain.plan(actor.accountId, current.id)) ||
        !isDeepStrictEqual(domain.planRevision(actor.accountId, current.id, saved.revision),
          { id: current.id, revision: saved.revision, archived: false, name, minutes, items }))
      throw new DomainError(409, 'adaptive_plan_changed');
    return saved;
  }

  function restore(actor: AccountContext, input: Undo): Receipt | SafetyHold {
    const { planId, changeId, expectedRevision } = input;
    const original = db.prepare('SELECT intent_hash,status,result FROM command_receipts WHERE account_id=? AND operation=? AND key=?')
      .get(actor.accountId, applyOperation, changeId) as { intent_hash: string; status: number; result: string } | undefined;
    if (!original) throw new DomainError(404, 'adaptive_change_not_found');
    let body: unknown;
    try { body = strictJson(original.result); }
    catch { throw new DomainError(503, 'plan_receipt_invalid'); }
    const accepted = readReceipt(original.status, body);
    if (accepted.status !== 'applied' || accepted.changeId !== changeId || accepted.planId !== planId ||
        accepted.toRevision !== expectedRevision) throw new DomainError(409, 'plan_changed_since_apply');
    const current = freeze(domain.plan(actor.accountId, planId));
    revision(current.revision, expectedRevision);
    const previous = domain.planRevision(actor.accountId, planId, accepted.fromRevision);
    const { createdAt, updatedAt, ...actual } = current;
    if ('schema' in current || 'schema' in previous || current.archived || previous.archived ||
        !isDeepStrictEqual(actual, domain.planRevision(actor.accountId, planId, expectedRevision)))
      throw new DomainError(409, 'plan_changed_since_apply');
    const before = freeze({ ...previous, createdAt, updatedAt: accepted.previousUpdatedAt });
    const review = readEvidence(() => reviewWithinWrite(actor, before, current));
    // Undo carries no new user turns. Screen the trusted assessment and feedback before comparing the old proof.
    const screen = resolveConversation({ planId, expectedRevision: review.snapshot.plan.revision, turns: [] }, review.snapshot);
    if (screen.status === 'interrupt' || (screen.status === 'clarify' && isSafetyPause(screen, review.snapshot, []))) return screen;
    if ((screen.status !== 'ready' && (screen.status !== 'clarify' || screen.field !== 'symptoms')) ||
        'gap' in review || proof(review, before, current, changeId, original.intent_hash) !== accepted.proof)
      throw new DomainError(409, 'adaptive_context_changed');
    if (!readEvidence(() => canRestore(review.snapshot, before)))
      throw new DomainError(409, 'adaptive_restoration_unavailable');
    const restored = write(actor, current, before, review.pin);
    return { status: 'undone', planId, changeId, fromRevision: expectedRevision, toRevision: restored.revision };
  }

  function execute(actor: AccountContext, operation: string, key: string, input: unknown, target: Undo,
    effect: (intentHash: string) => Receipt | SafetyHold): Change {
    const intent = { accountId: actor.accountId, operation, key, input };
    return writer.lifecycle.withActiveWrite(actor, () => {
      guard(actor);
      let result: ReturnType<typeof command>;
      try {
        result = command(db, actor.accountId, operation, key, intent, () => guard(actor), () => {
          if (db.prepare("SELECT 1 FROM workout_sessions WHERE account_id=? AND status='active' LIMIT 1").get(actor.accountId))
            throw new DomainError(409, 'workout_in_progress');
          const body = effect(hash(canonical(intent)));
          if (body.status === 'interrupt' || body.status === 'clarify') throw new Held(body);
          return { status: 200, body };
        });
      } catch (error) {
        if (!(error instanceof Held)) throw error;
        guard(actor);
        return error.reply;
      }
      const { status, planId, changeId, fromRevision, toRevision } = readReceipt(result.status, result.body);
      if (status !== (operation === applyOperation ? 'applied' : 'undone') || planId !== target.planId ||
          changeId !== target.changeId || fromRevision !== target.expectedRevision)
        throw new DomainError(503, 'plan_receipt_invalid');
      guard(actor);
      return Object.freeze({ status, planId, fromRevision, toRevision, changeId });
    });
  }
  return Object.freeze({
    apply(context: AccountContext, input: unknown, key: string | undefined): Change {
      const actor = Object.freeze({ ...context });
      const changeId = commandKey(key);
      const parsed = adaptiveApplyRequestSchema.safeParse(input);
      if (!parsed.success) throw new DomainError(422, 'invalid_request');
      const selection = freeze(parsed.data);
      const { planId, expectedRevision } = selection.request;
      return execute(actor, applyOperation, changeId, selection, { planId, expectedRevision, changeId }, intentHash => {
        const review = readEvidence(() => selectWithinWrite(actor, selection));
        if (review.status !== 'selected') return review;
        const before = review.snapshot.plan;
        if ('schema' in before || before.id !== planId || before.revision !== expectedRevision || before.archived)
          throw new DomainError(409, 'adaptive_plan_changed');
        const after = write(actor, before, review.option.plan, review.pin);
        return { status: 'applied', planId, changeId, fromRevision: expectedRevision, toRevision: after.revision,
          previousUpdatedAt: before.updatedAt, proof: proof(review, before, after, changeId, intentHash) };
      });
    },
    undo(context: AccountContext, input: unknown, key: string | undefined): Change {
      const actor = Object.freeze({ ...context });
      const id = commandKey(key);
      const parsed = adaptiveUndoRequestSchema.safeParse(input);
      if (!parsed.success) throw new DomainError(422, 'invalid_request');
      const target = freeze(parsed.data);
      return execute(actor, undoOperation, id, target, target, () => restore(actor, target));
    },
  });
}
