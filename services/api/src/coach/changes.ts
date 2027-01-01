import { randomUUID } from 'node:crypto';
import { isRetainedCustomItem } from '../custom-exercises/resolution.js';
import type { Domain } from '../domain.js';
import { DomainError, notFound, revision } from '../errors.js';
import type { CanonicalAccountWriter } from '../integration/account-modules/canonical-writer.js';
import type { AccountContext } from '../lifecycle/types.js';
import { planFields, type PlanFields, type SavedPlan } from '../schemas.js';
import { canonical, command } from '../storage.js';
import { catalog, type CoachExercise, type ListExercises } from './context.js';
import { coachEditReceipt, type CoachEditRequest, type CoachEditResult, type CoachOperation, type EditablePlan } from './contracts.js';
import { findChange, findProposal, saveChange } from './storage.js';

export type CoachBindings = Readonly<{
  domain: Domain; writer: CanonicalAccountWriter;
  afterPlanWriteWithinWrite: (actor: AccountContext, plan: SavedPlan) => void;
  listExercises?: ListExercises; clock?: () => number;
}>;

/** The preview and write path share one transformation. The domain permanently binds item IDs to exercises. */
export function previewEdit(plan: EditablePlan, operations: CoachOperation[], exercises: readonly CoachExercise[]): PlanFields {
  const byExercise = new Map(exercises.map(exercise => [exercise.id, exercise]));
  function requireExercise(exerciseId: string, retainedItemId?: string) {
    const exercise = byExercise.get(exerciseId);
    if (!exercise || (exercise.retired && (!retainedItemId || !isRetainedCustomItem(plan.items, retainedItemId, exerciseId))))
      notFound();
  }
  let minutes = plan.minutes, items = [...plan.items];
  for (const op of operations) {
    if (op.kind === 'update_minutes') {
      minutes = op.minutes;
    } else if (op.kind === 'reorder_items') {
      const byId = new Map(items.map(item => [item.id, item]));
      if (op.itemIds.length !== items.length || new Set(op.itemIds).size !== items.length || op.itemIds.some(id => !byId.has(id)))
        throw new DomainError(422, 'invalid_item_order');
      items = op.itemIds.map(id => byId.get(id)!);
    } else if (op.kind === 'add_item') {
      const position = op.position ?? items.length;
      if (position > items.length) throw new DomainError(422, 'invalid_item_position');
      if (items.some(item => item.id === op.item.id)) throw new DomainError(409, 'item_already_in_plan');
      requireExercise(op.item.exerciseId);
      items.splice(position, 0, op.item);
    } else {
      const index = items.findIndex(item => item.id === op.itemId), item = items[index];
      if (!item) throw new DomainError(404, 'plan_item_not_found');
      if (op.kind === 'remove_item') items.splice(index, 1);
      else if (op.kind === 'swap_exercise') {
        if (item.exerciseId === op.exerciseId) throw new DomainError(422, 'coach_edit_noop');
        if (items.some(other => other.id === op.newItemId)) throw new DomainError(409, 'item_identity_conflict');
        requireExercise(op.exerciseId);
        items[index] = { ...item, id: op.newItemId ?? randomUUID(), exerciseId: op.exerciseId, targetKg: 0 };
      } else {
        items[index] = { ...item, setTarget: op.setTarget ?? item.setTarget, repMin: op.repMin ?? item.repMin,
          repMax: op.repMax ?? item.repMax, targetKg: op.targetKg ?? item.targetKg };
      }
    }
  }
  const result = planFields.safeParse({ name: plan.name, minutes, items });
  if (!result.success) throw new DomainError(422, 'invalid_plan_items');
  for (const item of items) requireExercise(item.exerciseId, item.id);
  if (minutes === plan.minutes && canonical(items) === canonical(plan.items)) throw new DomainError(422, 'coach_edit_noop');
  return result.data;
}

export function createCoachChanges(bindings: CoachBindings) {
  const { domain, writer, afterPlanWriteWithinWrite, clock = Date.now } = bindings, db = domain.db;
  if (typeof afterPlanWriteWithinWrite !== 'function') throw new DomainError(503, 'plan_invalidation_binding_required');
  function execute(actor: AccountContext, planId: string, key: string | undefined, input: CoachEditRequest | { expectedRevision: number; changeId: string }): CoachEditResult {
    const { accountId } = actor;
    return writer.lifecycle.withActiveWrite(actor, () => {
      const authorize = () => writer.assertWithinWrite(actor);
      const action = 'operations' in input ? 'apply' : 'undo';
      const operation = action === 'apply' ? 'plan.coach_edit' : 'plan.coach_undo';
      const result = command(db, accountId, operation, key, { planId, ...input }, authorize, () => {
        const current = domain.plan(accountId, planId);
        let changeId: string, proposalId: string | null, summary: string, next: PlanFields;
        if ('operations' in input) {
          revision(current.revision, input.expectedRevision);
          if ('schema' in current) throw new DomainError(409, 'source_plan_legacy_edit_denied');
          if (current.archived) throw new DomainError(409, 'plan_archived');
          proposalId = input.proposalId ?? null;
          const proposal = proposalId ? findProposal(db, accountId, planId, proposalId) : null;
          if (proposal && (proposal.expectedPlanRevision !== current.revision || canonical(proposal.operations) !== canonical(input.operations)))
            throw new DomainError(409, 'coach_proposal_mismatch');
          next = previewEdit(current, input.operations, catalog(domain, accountId, bindings.listExercises));
          changeId = randomUUID();
          summary = input.reason ?? proposal?.summary ?? `Updated ${current.name}.`;
        } else {
          changeId = input.changeId;
          const change = findChange(db, accountId, planId, changeId);
          if (change.undoneAt || current.revision !== change.toRevision) throw new DomainError(409, 'plan_changed_since_coach_edit');
          revision(current.revision, input.expectedRevision);
          const before = domain.planRevision(accountId, planId, change.fromRevision);
          if ('schema' in before || before.archived) throw new DomainError(409, 'plan_changed_since_coach_edit');
          next = { name: before.name, minutes: before.minutes, items: before.items };
          proposalId = change.proposalId;
          summary = `Restored ${before.name} from revision ${before.revision}.`;
        }
        // Check inside the command, so a retry can still recover an already committed receipt.
        if (db.prepare("SELECT 1 FROM workout_sessions WHERE account_id=? AND plan_id=? AND status='active' LIMIT 1").get(accountId, planId))
          throw new DomainError(409, 'workout_in_progress', 'Finish this workout before changing its plan.');
        const planSnapshot = domain.mutatePlanWithinWrite(accountId, planId, { expectedRevision: current.revision, ...next }, saved => {
          authorize();
          return afterPlanWriteWithinWrite(actor, saved);
        });
        authorize();
        const lineage = { changeId, planId, fromRevision: current.revision, toRevision: planSnapshot.revision };
        saveChange(db, accountId, { ...lineage, proposalId, summary, createdAt: new Date(clock()).toISOString(), undoneAt: null }, action);
        // The existing receipt export knows planSnapshot. Keep conversational text out of command receipts.
        return { status: 200, body: { ...lineage, planSnapshot } };
      });
      const receipt = coachEditReceipt.safeParse(result.body);
      if (!receipt.success || receipt.data.planId !== planId || receipt.data.fromRevision !== input.expectedRevision ||
        ('changeId' in input && input.changeId !== receipt.data.changeId)) throw new DomainError(503, 'plan_receipt_invalid');
      const { planSnapshot, ...lineage } = receipt.data;
      return { ...lineage, plan: planSnapshot };
    });
  }
  return {
    apply: (actor: AccountContext, planId: string, key: string | undefined, input: CoachEditRequest) =>
      execute(actor, planId, key, input),
    undo: (actor: AccountContext, planId: string, key: string | undefined, changeId: string, expectedRevision: number) =>
      execute(actor, planId, key, { changeId, expectedRevision }),
  };
}
