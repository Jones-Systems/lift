import { z } from 'zod';
import { expectedRevision, planFields, planItem, resourceId, revisionCommand, savedLegacyPlan, type SavedPlan } from '../schemas.js';
import { zoneName } from '../schedule/schemas.js';

const mode = z.enum(['text', 'voice']);
const message = z.string().trim().min(1).max(2000);
const summary = z.string().trim().min(1).max(500);
export const coachTurnRequest = z.object({
  message, inputMode: mode.default('text'), planId: resourceId.optional(), itemId: resourceId.optional(), zone: zoneName.optional(),
}).strict();
export const coachHistoryQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20), before: z.uuid().optional(),
}).strict();

const { setTarget, repMin, repMax, targetKg } = planItem.shape;
export const coachOperation = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('update_minutes'), minutes: planFields.shape.minutes }).strict(),
  z.object({ kind: z.literal('reorder_items'), itemIds: z.array(resourceId).min(1).max(50) }).strict(),
  z.object({ kind: z.literal('update_item'), itemId: resourceId, setTarget: setTarget.optional(),
    repMin: repMin.optional(), repMax: repMax.optional(), targetKg: targetKg.optional() }).strict(),
  z.object({ kind: z.literal('swap_exercise'), itemId: resourceId, exerciseId: resourceId, newItemId: resourceId.optional() }).strict(),
  z.object({ kind: z.literal('add_item'), item: planItem, position: z.number().int().min(0).max(49).optional() }).strict(),
  z.object({ kind: z.literal('remove_item'), itemId: resourceId }).strict(),
]).refine(op => op.kind !== 'update_item' || (Object.keys(op).length > 2 &&
  (op.repMin === undefined || op.repMax === undefined || op.repMax >= op.repMin)));
const operations = z.array(coachOperation).min(1).max(100);
export const coachEditRequest = z.object({
  expectedRevision, proposalId: z.uuid().optional(), reason: summary.optional(), operations,
}).strict();
export const coachUndoRequest = revisionCommand;

export const coachProposal = z.object({
  proposalId: z.uuid(), kind: z.enum(['update_minutes', 'reorder_items', 'update_item', 'swap_exercise', 'add_item', 'remove_item']),
  planId: resourceId, planName: planFields.shape.name, expectedPlanRevision: expectedRevision,
  kept: z.array(summary).min(1).max(50), changed: z.array(summary).min(1).max(100),
  why: summary, summary, operations, previewItems: planFields.shape.items,
}).strict();
export const coachReply = z.string().trim().min(1).max(12000);
export const coachTurn = z.object({
  turnId: z.uuid(), createdAt: z.iso.datetime(), message, inputMode: mode, reply: coachReply,
  choices: z.array(z.object({ label: summary, message, planId: resourceId.optional(), itemId: resourceId.optional() }).strict()).max(10).optional(),
  engine: z.enum(['rules', 'provider']), safetyHold: z.boolean(), proposal: coachProposal.nullable(),
}).strict().refine(turn => !turn.safetyHold || (turn.proposal === null && !turn.choices && turn.engine === 'rules'));
const lineage = { changeId: z.uuid(), planId: resourceId, fromRevision: expectedRevision, toRevision: expectedRevision };
export const coachChange = z.object({
  ...lineage, proposalId: z.uuid().nullable(), summary, createdAt: z.iso.datetime(), undoneAt: z.iso.datetime().nullable(),
}).strict().refine(change => change.toRevision === change.fromRevision + 1);
export const coachEditReceipt = z.object({ ...lineage, planSnapshot: savedLegacyPlan }).strict().refine(receipt =>
  receipt.planSnapshot.id === receipt.planId && receipt.planSnapshot.revision === receipt.toRevision &&
  receipt.toRevision === receipt.fromRevision + 1);

export type CoachOperation = z.infer<typeof coachOperation>;
export type CoachProposal = z.infer<typeof coachProposal>;
export type CoachTurn = z.infer<typeof coachTurn>;
export type CoachChange = z.infer<typeof coachChange>;
export type CoachTurnRequest = z.infer<typeof coachTurnRequest>;
export type CoachEditRequest = z.infer<typeof coachEditRequest>;
export type EditablePlan = Extract<SavedPlan, { minutes: number }>;
export type CoachHistory = { items: CoachTurn[]; nextBefore: string | null; changes: CoachChange[] };
export type CoachEditResult = Pick<CoachChange, 'changeId' | 'planId' | 'fromRevision' | 'toRevision'> & { plan: SavedPlan };
