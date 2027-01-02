import { z } from 'zod';
import type { Domain } from '../domain.js';
import { DomainError, revision } from '../errors.js';
import type { CanonicalAccountWriter } from '../integration/account-modules/canonical-writer.js';
import type { AccountContext } from '../lifecycle/types.js';
import type { PlanItem, SavedPlan } from '../schemas.js';
import { canonical, command, type CommandResult } from '../storage.js';
import type { ItemMove, ItemMoveUndo } from '../schedule/schemas.js';

/**
 * Every-week exercise moves: reorder inside one plan, move or swap between two plans.
 *
 * Follows the plan revision port: one immediate transaction, the shared plan write path with its
 * synchronous invalidation callback, an idempotency receipt carrying exact revision lineage, and an
 * undo that appends revisions only while every touched plan is still at the revision the move made.
 * Saved workouts keep their own plan snapshot, so a session in progress is never changed.
 * "Just today" changes never reach this module; they travel as the session's item list.
 */
export const itemMoveOperation = 'plan.item_move';
export const itemMoveUndoOperation = 'plan.item_move_undo';
const lineage = z.object({
  moveId: z.string().min(1), kind: z.enum(['move', 'swap']), undoOf: z.string().nullable(),
  revisions: z.array(z.object({ planId: z.string().min(1), fromRevision: z.number().int().positive(), toRevision: z.number().int().positive() }).strict()).min(1).max(2),
  plans: z.array(z.unknown()),
}).strict();
type Lineage = z.infer<typeof lineage>;
type LegacyPlan = Extract<SavedPlan, { minutes: number }>;

function readLineage(value: unknown): Lineage {
  const result = lineage.safeParse(value);
  if (!result.success) throw new DomainError(503, 'plan_receipt_invalid');
  return result.data;
}

export function createPlanItemMoves(domain: Domain, writer: CanonicalAccountWriter, binding: Readonly<{
  afterPlanWriteWithinWrite(actor: AccountContext, plan: SavedPlan): void;
}>) {
  if (typeof binding?.afterPlanWriteWithinWrite !== 'function') throw new DomainError(503, 'plan_invalidation_binding_required');
  const db = domain.db;
  const legacy = (context: AccountContext, planId: string): LegacyPlan => {
    writer.assertWithinWrite(context);
    const plan = domain.plan(context.accountId, planId);
    if ('schema' in plan) throw new DomainError(409, 'source_plan_legacy_edit_denied');
    if (plan.archived) throw new DomainError(409, 'plan_archived');
    return plan;
  };
  const expected = (planIds: readonly string[], revisions: Readonly<Record<string, number>>) => {
    const keys = Object.keys(revisions).sort(), wanted = [...new Set(planIds)].sort();
    if (canonical(keys) !== canonical(wanted)) throw new DomainError(422, 'plan_revisions_mismatch');
  };
  const writePlans = (context: AccountContext, changes: readonly { plan: LegacyPlan; items: PlanItem[] }[]) => {
    // Check every plan before the first write; the transaction still rolls back any later failure.
    for (const { items } of changes) {
      if (!items.length) throw new DomainError(422, 'plan_requires_item');
      if (items.length > 50) throw new DomainError(422, 'plan_item_limit');
    }
    return changes.map(({ plan, items }) => {
      const next = domain.mutatePlanWithinWrite(context.accountId, plan.id, { expectedRevision: plan.revision, items }, saved => {
        writer.assertWithinWrite(context);
        binding.afterPlanWriteWithinWrite(context, saved);
        writer.assertWithinWrite(context);
      });
      return { saved: next, revision: { planId: plan.id, fromRevision: plan.revision, toRevision: next.revision } };
    });
  };
  const at = (plan: LegacyPlan, itemId: string): number => {
    const index = plan.items.findIndex(item => item.id === itemId);
    if (index < 0) throw new DomainError(404, 'plan_item_not_found');
    return index;
  };

  function plan(context: AccountContext, input: ItemMove): { plan: LegacyPlan; items: PlanItem[] }[] {
    if (input.kind === 'swap') {
      const { first, second } = input;
      if (first.planId === second.planId && first.itemId === second.itemId) throw new DomainError(422, 'item_move_noop');
      expected([first.planId, second.planId], input.expectedRevisions);
      const a = legacy(context, first.planId), b = first.planId === second.planId ? a : legacy(context, second.planId);
      for (const p of [a, b]) revision(p.revision, input.expectedRevisions[p.id]!);
      const ai = at(a, first.itemId), bi = at(b, second.itemId);
      if (a === b) {
        const items = [...a.items]; [items[ai], items[bi]] = [items[bi]!, items[ai]!];
        return [{ plan: a, items }];
      }
      if (b.items.some((item, i) => i !== bi && item.id === first.itemId) || a.items.some((item, i) => i !== ai && item.id === second.itemId))
        throw new DomainError(409, 'item_already_in_plan');
      const itemsA = [...a.items], itemsB = [...b.items];
      itemsA[ai] = b.items[bi]!; itemsB[bi] = a.items[ai]!;
      return [{ plan: a, items: itemsA }, { plan: b, items: itemsB }];
    }
    expected([input.fromPlanId, input.toPlanId], input.expectedRevisions);
    const from = legacy(context, input.fromPlanId), to = input.fromPlanId === input.toPlanId ? from : legacy(context, input.toPlanId);
    for (const p of [from, to]) revision(p.revision, input.expectedRevisions[p.id]!);
    const index = at(from, input.itemId), moved = from.items[index]!;
    const remaining = from.items.filter((_, i) => i !== index);
    if (from === to) {
      if (input.position > remaining.length) throw new DomainError(422, 'invalid_item_position');
      const items = [...remaining.slice(0, input.position), moved, ...remaining.slice(input.position)];
      if (canonical(items) === canonical(from.items)) throw new DomainError(422, 'item_move_noop');
      return [{ plan: from, items }];
    }
    if (to.items.some(item => item.id === moved.id)) throw new DomainError(409, 'item_already_in_plan');
    if (input.position > to.items.length) throw new DomainError(422, 'invalid_item_position');
    if (!remaining.length) throw new DomainError(422, 'plan_requires_item');
    return [{ plan: from, items: remaining },
      { plan: to, items: [...to.items.slice(0, input.position), moved, ...to.items.slice(input.position)] }];
  }

  /** Call inside the canonical writer's active write; the receipt key is the move id used for undo. */
  function move(context: AccountContext, key: string | undefined, input: ItemMove): CommandResult {
    writer.assertWithinWrite(context);
    const intent = structuredClone(input);
    return command(db, context.accountId, itemMoveOperation, key, intent, () => { writer.assertWithinWrite(context); }, () => {
      const written = writePlans(context, plan(context, intent));
      const body: Lineage = { moveId: key!, kind: intent.kind ?? 'move', undoOf: null,
        revisions: written.map(entry => entry.revision), plans: written.map(entry => entry.saved) };
      return { status: 200, body };
    });
  }

  function undo(context: AccountContext, moveId: string, input: ItemMoveUndo): CommandResult {
    writer.assertWithinWrite(context);
    const intent = structuredClone(input);
    return command(db, context.accountId, itemMoveUndoOperation, moveId, intent, () => { writer.assertWithinWrite(context); }, () => {
      const receipt = db.prepare('SELECT result FROM command_receipts WHERE account_id=? AND operation=? AND key=?')
        .get(context.accountId, itemMoveOperation, moveId) as { result: string } | undefined;
      if (!receipt) throw new DomainError(404, 'item_move_not_found');
      let value: unknown;
      try { value = JSON.parse(receipt.result) as unknown; } catch { throw new DomainError(503, 'plan_receipt_invalid'); }
      const original = readLineage(value);
      if (original.moveId !== moveId || original.undoOf !== null) throw new DomainError(503, 'plan_receipt_invalid');
      expected(original.revisions.map(entry => entry.planId), intent.expectedRevisions);
      const changes = original.revisions.map(entry => {
        const current = legacy(context, entry.planId);
        revision(current.revision, intent.expectedRevisions[entry.planId]!);
        if (current.revision !== entry.toRevision) throw new DomainError(409, 'plan_changed_since_move');
        const before = domain.planRevision(context.accountId, entry.planId, entry.fromRevision);
        const after = domain.planRevision(context.accountId, entry.planId, entry.toRevision);
        if ('schema' in before || 'schema' in after || canonical(after.items) !== canonical(current.items))
          throw new DomainError(409, 'plan_changed_since_move');
        return { plan: current, items: before.items };
      });
      const written = writePlans(context, changes);
      const body: Lineage = { moveId, kind: original.kind, undoOf: moveId,
        revisions: written.map(entry => entry.revision), plans: written.map(entry => entry.saved) };
      return { status: 200, body };
    });
  }

  return Object.freeze({ move, undo });
}
export type PlanItemMoves = ReturnType<typeof createPlanItemMoves>;
