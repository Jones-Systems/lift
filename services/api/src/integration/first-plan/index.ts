import type { CanonicalAccountWriter } from '../account-modules/canonical-writer.js';
import type { SavedPlan } from '../../schemas.js';
import type { Domain } from '../../domain.js';
import { DomainError, errorBody } from '../../errors.js';
import { assertActive, withActiveWrite } from '../../lifecycle/guards.js';
import type { AccountContext } from '../../lifecycle/types.js';
import { selectFirstPlan, selectSourceFirstPlan, type PlanningContext, type SelectionTrace, type SourceSelectionTrace, type SourceReference } from '../../planning/first-plan/index.js';
import { firstPlanConfirmation, type Preferences, type Profile } from '../../schemas.js';
import { canonical, command, hash } from '../../storage.js';
import { blockedReason } from './blocked-reason.js';
import { firstPlanOperation, firstPlanProvenanceLimit, firstPlanProvenanceSchema, firstPlanReceiptSchema,
  type FirstPlanConfirmation, type FirstPlanRequestBody, type FirstPlanPreparationPort, type FirstPlanProvenance, type FirstPlanReceipt, type PreparedFirstPlan, type PreparedSourceFirstPlan } from './contracts.js';
export type { FirstPlanConfirmation, FirstPlanPreparationPort, FirstPlanProvenance, FirstPlanReceipt, PreparedFirstPlan, PreparedSourceFirstPlan } from './contracts.js';

function freeze<T>(value: T): T {
  if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
}
class PreparationRequired {
  constructor(readonly context: PlanningContext) {}
}
// These settle a request: its key keeps the answer. `first_plan_sources_changed` doesn't, because the same request is prepared
// again and can still save, and neither does `first_plan_unavailable`, because this server never looked at the request.
const refusals = new Set(['first_plan_confirmation_stale', 'first_plan_preparation_unavailable', 'first_plan_blocked', 'first_plan_infeasible']);
function boundedProvenance(trace: SelectionTrace | SourceSelectionTrace, confirmation: FirstPlanConfirmation): FirstPlanProvenance {
  const sources = new Map<string, { id: string; revision: string }>();
  const add = (source: SourceReference | undefined) => {
    if (source) sources.set(JSON.stringify([source.id, source.revision]), { id: source.id, revision: source.revision });
  };
  for (const candidate of trace.candidates) {
    add(candidate.source);
    if (candidate.catalog?.status === 'qualified') {
      add(candidate.catalog.source); candidate.catalog.items.forEach(item => add(item.source));
    }
    add(candidate.constraints?.source);
    candidate.constraints?.rules.forEach(rule => add(rule.source));
  }
  const parsed = firstPlanProvenanceSchema.safeParse({ schema: 'form.first-plan-provenance/v1',
    contextKey: trace.contextKey, selectedCandidateId: trace.selectedCandidateId, ...confirmation,
    sources: [...sources.values()], candidates: trace.candidates.map(candidate => ({ id: candidate.candidateId,
      status: candidate.status, gapCodes: [...new Set(candidate.reasons.map(reason => reason.code))] })) });
  if (!parsed.success || Buffer.byteLength(JSON.stringify(parsed.data), 'utf8') > firstPlanProvenanceLimit)
    throw new DomainError(503, 'first_plan_provenance_unavailable');
  return parsed.data;
}
/** All that a plan is made from. Any other setting can change without the plan coming out differently. */
const planProfile = (profile: Profile) => ({ goals: [...profile.goals],
  trainingBackground: profile.trainingBackground, injuryHistory: profile.injuryHistory,
  ...(profile.trainingContext === undefined ? {} : { trainingContext: profile.trainingContext }) });
const planPreferences = (preferences: Preferences) => ({ equipment: [...preferences.equipment],
  sessionMinutes: preferences.sessionMinutes, trainingDaysPerWeek: preferences.trainingDaysPerWeek });
function gapCodes(codes: string[]): string[] {
  return [...new Set(codes.map(code => /^[A-Za-z0-9_.:-]{1,128}$/.test(code) ? code : 'upstream_gap'))].slice(0, 64);
}

export function createFirstPlanHost(domain: Domain, prepare?: FirstPlanPreparationPort, binding?: Readonly<{
  writer: CanonicalAccountWriter;
  afterPlanWriteWithinWrite(actor: AccountContext, plan: SavedPlan): void;
  /** Every plan prepared here is a starter plan, so a refusal can say which answers stopped it. */
  starter?: boolean;
}>) {
  const db = domain.db;
  const writer = binding?.writer, afterPlanWrite = binding?.afterPlanWriteWithinWrite;
  const within = <T>(actor: AccountContext, effect: () => T): T => writer
    ? writer.lifecycle.withActiveWrite(actor, () => { writer.lifecycleStoreOptions.assertRootWriter(db); writer.assertWithinWrite(actor); return effect(); })
    : withActiveWrite(db, actor, effect);
  const context = (actor: AccountContext, confirmation: FirstPlanConfirmation): PlanningContext => {
    assertActive(db, actor);
    const profile = domain.document<Profile>(actor.accountId, 'profile');
    const preferences = domain.document<Preferences>(actor.accountId, 'preferences');
    if (profile.revision !== confirmation.profileRevision || preferences.revision !== confirmation.preferencesRevision)
      throw new DomainError(409, 'first_plan_confirmation_stale');
    return freeze({ accountId: actor.accountId, profile: { revision: profile.revision, ...planProfile(profile) },
      preferences: { revision: preferences.revision, ...planPreferences(preferences) } });
  };
  /** The revisions of a document that a plan would be made from in the same way as from the current one. */
  const sameForPlan = <T extends object>(accountId: string, kind: 'profile' | 'preferences', used: (data: T) => object): number[] => {
    const now = canonical(used(domain.document<T>(accountId, kind)));
    return (db.prepare('SELECT revision,data FROM document_revisions WHERE account_id=? AND kind=?').all(accountId, kind) as { revision: number; data: string }[])
      .filter(({ data }) => canonical(used(JSON.parse(data) as T)) === now).map(({ revision }) => revision);
  };
  /** Said with the reply and never saved: the saved refusal holds codes, not the person's answers. */
  const explained = (actor: AccountContext, confirmation: FirstPlanConfirmation, error: ReturnType<typeof errorBody>['error']): string => {
    const codes = (error.details as { gapCodes?: string[] } | undefined)?.gapCodes;
    if (!binding?.starter || !codes) return error.message;
    try { return blockedReason(codes, context(actor, confirmation)) || error.message; }
    catch (changed) {
      if (changed instanceof DomainError && changed.code === 'first_plan_confirmation_stale') return error.message;
      throw changed;
    }
  };
  return Object.freeze({
    async create(actorInput: AccountContext, input: FirstPlanRequestBody, key: string | undefined): Promise<FirstPlanReceipt> {
      const actor = Object.freeze({ ...actorInput });
      const parsed = firstPlanConfirmation.safeParse(input);
      if (!parsed.success) throw new DomainError(422, 'invalid_request');
      // The receipt key covers the whole request; provenance keeps only the two confirmed revisions.
      const { workouts, ...revisions } = parsed.data, request = Object.freeze(parsed.data);
      const confirmation: FirstPlanConfirmation = Object.freeze(revisions);
      const attempt = (prepared?: { value: PreparedFirstPlan | PreparedSourceFirstPlan; captured: PlanningContext } | 'failed'): FirstPlanReceipt => {
        const result = within(actor, () => command(db, actor.accountId, firstPlanOperation, key,
          request, () => assertActive(db, actor), () => {
            if (!prepare) throw new DomainError(501, 'first_plan_unavailable');
            const current = context(actor, confirmation);
            if (!prepared) throw new PreparationRequired(current);
            if (prepared === 'failed') throw new DomainError(503, 'first_plan_preparation_unavailable');
            if (canonical(current) !== canonical(prepared.captured)) throw new DomainError(409, 'first_plan_confirmation_stale');
            const source = prepared.value;
            if (!source || !Array.isArray(source.candidates) || source.candidates.length > 64 ||
                !source.ports || typeof source.assertCurrent !== 'function')
              throw new DomainError(503, 'first_plan_preparation_invalid');
            if ('schema' in source && (source.schema !== 'form.source-first-plan-preparation/v1' || !writer || !afterPlanWrite))
              throw new DomainError(503, 'source_first_plan_writer_required');
            const siblings = 'schema' in source ? [] : source.siblings ?? [];
            if (siblings.length > 3 || siblings.some(sibling => sibling.siblings || sibling.candidates.length !== 1))
              throw new DomainError(503, 'first_plan_preparation_invalid');
            const checkSource = (assertCurrent: () => void) => {
              let returned: unknown;
              try { returned = assertCurrent(); }
              catch { throw new DomainError(409, 'first_plan_sources_changed'); }
              if (returned !== null && (typeof returned === 'object' || typeof returned === 'function') &&
                  typeof (returned as { then?: unknown }).then === 'function') {
                void Promise.resolve(returned).catch(() => {});
                throw new DomainError(503, 'synchronous_first_plan_source_check_required');
              }
            };
            const currentSources = () => {
              for (const sibling of siblings) checkSource(sibling.assertCurrent);
              checkSource(source.assertCurrent);
              writer?.assertWithinWrite(actor);
              assertActive(db, actor);
              if (canonical(context(actor, confirmation)) !== canonical(prepared.captured))
                throw new DomainError(409, 'first_plan_confirmation_stale');
            };
            currentSources();
            const selection = 'schema' in source
              ? selectSourceFirstPlan({ context: current, confirmation: { accountId: actor.accountId, ...confirmation }, candidates: source.candidates }, source.ports)
              : selectFirstPlan({ context: current, confirmation: { accountId: actor.accountId, ...confirmation }, candidates: source.candidates }, source.ports);
            currentSources();
            if (selection.status !== 'ready') throw new DomainError(422,
              selection.status === 'infeasible' ? 'first_plan_infeasible' : 'first_plan_blocked',
              'No qualified plan was saved.', { status: selection.status, gapCodes: gapCodes(selection.gaps.map(gap => gap.code)) });
            const provenance = boundedProvenance(selection.trace, confirmation);
            const written = (plan: SavedPlan) => {
              if (!afterPlanWrite) return;
              const effect: unknown = afterPlanWrite(actor, plan);
              if (effect !== null && (typeof effect === 'object' || typeof effect === 'function') && typeof (effect as { then?: unknown }).then === 'function') {
                void Promise.resolve(effect).catch(() => {});
                throw new DomainError(503, 'synchronous_first_plan_write_hook_required');
              }
              currentSources();
            };
            for (const sibling of siblings) {
              const other = selectFirstPlan({ context: current, confirmation: { accountId: actor.accountId, ...confirmation },
                candidates: sibling.candidates }, sibling.ports);
              if (other.status !== 'ready') throw new DomainError(422, 'first_plan_blocked', 'No qualified plan was saved.',
                { status: other.status, gapCodes: gapCodes(other.gaps.map(gap => gap.code)) });
              written(domain.createPlan(actor.accountId, other.plan));
            }
            const plan = 'schema' in selection.plan ? domain.createSourcePlan(actor.accountId, selection.plan) : domain.createPlan(actor.accountId, selection.plan);
            currentSources();
            written(plan);
            return { status: 201, body: { plan, provenance } };
          }, refusals));
        if (result.status !== 200 && result.status !== 201) {
          const { error } = result.body as ReturnType<typeof errorBody>;
          throw new DomainError(result.status, error.code, explained(actor, confirmation, error), error.details, true);
        }
        const receipt = firstPlanReceiptSchema.safeParse(result.body);
        if (!receipt.success) throw new DomainError(503, 'first_plan_receipt_invalid');
        assertActive(db, actor);
        return receipt.data;
      };
      let captured: PlanningContext;
      try { return attempt(); }
      catch (error) {
        if (!(error instanceof PreparationRequired)) throw error;
        captured = error.context;
      }
      let prepared: PreparedFirstPlan | PreparedSourceFirstPlan;
      try { prepared = await prepare!(actor, captured, { rotation: workouts === 'rotation-v1' }); }
      catch { return attempt('failed'); } // A plan saved meanwhile is returned instead.
      return attempt({ value: prepared, captured });
    },
    /** Setup is finished, but the account has no plan, and no final refusal of one for its details as they are now. */
    pending(accountId: string): boolean {
      if (!prepare || domain.onboarding(accountId).status !== 'completed') return false;
      if (db.prepare('SELECT 1 FROM plans WHERE account_id=? LIMIT 1').get(accountId)) return false;
      // A stale confirmation was refused because of its revisions, so it says nothing about the details.
      const answered = new Set(db.prepare(`SELECT intent_hash FROM command_receipts WHERE account_id=? AND operation=?
        AND json_extract(result,'$.error.code') IS NOT 'first_plan_confirmation_stale'`).pluck().all(accountId, firstPlanOperation));
      if (answered.size === 0) return true;
      // Without a note is the same as with an empty one.
      const profiles = sameForPlan<Profile>(accountId, 'profile', profile => ({ trainingContext: '', ...planProfile(profile) }));
      const preferences = sameForPlan<Preferences>(accountId, 'preferences', planPreferences);
      return !profiles.some(profileRevision => preferences.some(preferencesRevision =>
        answered.has(hash(canonical({ profileRevision, preferencesRevision } satisfies FirstPlanConfirmation))) ||
        answered.has(hash(canonical({ profileRevision, preferencesRevision, workouts: 'rotation-v1' } satisfies FirstPlanRequestBody)))));
    },
  });
}
