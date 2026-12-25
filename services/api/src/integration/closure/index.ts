import { existsSync } from 'node:fs';
import { dirname, isAbsolute, relative, sep } from 'node:path';
import { createManualMeasurements } from '../../body/measurements.js';
import { DomainError } from '../../errors.js';
import { createSourceAccountClosure, type SourceAccountClosureConfiguration,
  type SourceAccountClosureInput } from '../../lifecycle/account-closure.js';
import { assertClosureConnection, closureHeld } from '../../lifecycle/closure-guard.js';
import { suppressionAuthority } from '../../lifecycle/guards.js';
import { actionKey, actionTime, readSourceActionContinuity } from '../../lifecycle/reauthentication-proof.js';
import { bindSourceActionContinuityWitness, bindSourceLifecycleEvidenceWitnessReader,
  openSourceActionReauthenticationStorage } from '../../lifecycle/reauthentication-source.js';
import type { AccountLifecycle } from '../../lifecycle/service.js';
import type { LifecycleAdapter, SuppressionLedger } from '../../lifecycle/types.js';
import { CurrentSuppressionAuthority } from '../../runtime-modules/currentness.js';
import { canonicalPath, sameIdentity } from '../../runtime-modules/files.js';
import type { Sqlite } from '../../storage.js';
import type { CanonicalAccountWriter } from '../account-modules/canonical-writer.js';

export type SourceClosureConfiguration = SourceAccountClosureConfiguration &
  Pick<SourceAccountClosureInput, 'keys' | 'delivery' | 'custodian' | 'transport' | 'clock'> & Readonly<{
    recordPath: string;
    readGeneration: Parameters<typeof bindSourceLifecycleEvidenceWitnessReader>[2];
  }>;

type ServerSelection = Readonly<{
  dbPath: string;
  sourceAccountClosure?: SourceClosureConfiguration;
  lifecycle?: { ledger: SuppressionLedger; adapters?: unknown; createAdapters?: unknown };
  publicStagedLifecycleEnabled?: boolean;
  runtimeOwner?: unknown;
  moduleMigrations?: unknown;
  sourceRequestFactories?: unknown;
  sourceAccountModules?: unknown;
  sourceTraining?: unknown;
  sourceBodyMeasurements?: unknown;
  sourceReportedLoad?: unknown;
  sourceManualRetention?: unknown;
}>;
type Closure = ReturnType<typeof createSourceAccountClosure>;
type StagedRequests = Pick<AccountLifecycle, 'issueGrant' | 'initiate' | 'confirm' | 'status' | 'consumeExportGrant'>;
export type SourceClosureMaintenance = Readonly<Pick<Closure, 'restartPage' | 'resumeLocal'>>;
export type SourceClosureHost = Readonly<{
  lifecycle: AccountLifecycle;
  requests: Readonly<StagedRequests> | undefined;
  maintenance: SourceClosureMaintenance;
}>;
export type SourceClosureStorage = Awaited<ReturnType<typeof openSourceActionReauthenticationStorage>> & Readonly<{
  compose(writer: CanonicalAccountWriter, adapters: readonly LifecycleAdapter[]): SourceClosureHost;
}>;

// Reconciliation calls suppress(), which can erase Body payloads. A mismatched
// main/ledger pair needs separate restore admission before serving requests.
function assertPriorSuppressions(db: Sqlite, authority: CurrentSuppressionAuthority): void {
  db.transaction(() => {
    const row = db.prepare(`SELECT 1 FROM account_lifecycle l JOIN form_accounts f ON f.id=l.account_id
      JOIN account_deletion_requests r ON r.account_id=f.id
      WHERE l.account_id=? AND f.auth_user_id=? AND l.state='disabled' AND l.epoch=?
        AND l.suppression_seq=? AND l.disabled_at_ms=? AND r.id=? AND r.disabled_at_ms=l.disabled_at_ms
        AND r.phase IN ('disabled_pending_purge','pending_external')
        AND r.verified_at_ms IS NOT NULL AND r.verification_method IS NOT NULL`);
    const total = authority.reconcileRestore(entry => {
      if (!row.get(entry.accountId, entry.authUserId, entry.epoch, entry.sequence, entry.disabledAtMs, entry.requestId)) closureHeld();
    });
    const disabled = db.prepare("SELECT count(*) AS n FROM account_lifecycle WHERE state='disabled'").get() as { n: number };
    const disabledRequests = db.prepare(`SELECT count(*) AS n FROM account_deletion_requests
      WHERE phase<>'awaiting_reauthentication' OR disabled_at_ms IS NOT NULL`).get() as { n: number };
    if (disabled.n !== total || disabledRequests.n !== total) closureHeld();
  }).immediate();
}

function stagedRequests(lifecycle: AccountLifecycle, check: () => void, checkReceipt: () => void): Readonly<StagedRequests> {
  const requests: StagedRequests = {
    async issueGrant(context, input, verifyPassword) {
      check();
      return lifecycle.issueGrant(context, input, async () => {
        const valid = await verifyPassword();
        check();
        return valid;
      });
    },
    initiate(context, key, input) { check(); return lifecycle.initiate(context, key, input); },
    confirm(context, requestId, input) { check(); return lifecycle.confirm(context, requestId, input); },
    consumeExportGrant(context, grant, continuing) { check(); lifecycle.consumeExportGrant(context, grant, continuing); },
    // Receipt recovery must remain available after session revocation. The
    // lifecycle projects unproved historical completions as pending.
    status(requestId, secret) { checkReceipt(); return lifecycle.status(requestId, secret); },
  };
  return Object.freeze(requests);
}

// The server owns the returned storage (including failure cleanup). It binds
// its ledger and builds its installed module adapters before composing once.
export async function openSourceClosureStorage(config: ServerSelection): Promise<SourceClosureStorage | null> {
  const { sourceAccountClosure: selection, dbPath, lifecycle } = config;
  if (selection === undefined) return null;
  const ledger = lifecycle?.ledger;
  if (selection?.mode !== 'source-only' || selection.cohort !== 'local-account-closure-v1' ||
    Object.keys(selection).filter(key => key !== 'clock').sort().join(',') !==
      'cohort,custodian,delivery,keys,mode,readGeneration,recordPath,transport' ||
    !(ledger instanceof CurrentSuppressionAuthority) || lifecycle?.adapters !== undefined || lifecycle?.createAdapters !== undefined ||
    config.runtimeOwner !== undefined || config.moduleMigrations !== undefined || config.sourceRequestFactories !== undefined ||
    config.sourceAccountModules !== undefined || config.sourceTraining !== undefined || config.sourceBodyMeasurements !== undefined ||
    config.sourceReportedLoad !== undefined || config.sourceManualRetention !== undefined ||
    typeof selection.recordPath !== 'string' || !isAbsolute(selection.recordPath) ||
    !relative(dirname(dbPath), selection.recordPath).startsWith('..' + sep) || typeof selection.readGeneration !== 'function' ||
    typeof selection.keys?.currentKeyId !== 'function' || typeof selection.keys.lookup !== 'function' ||
    typeof selection.delivery?.start !== 'function' || selection.custodian?.contract !== 'bounded-provider-material-v1' ||
    typeof selection.custodian.capture !== 'function' || typeof selection.custodian.resolve !== 'function' ||
    selection.transport?.contract !== 'bounded-apple-revoke-v1' || typeof selection.transport.post !== 'function' ||
    (selection.clock !== undefined && typeof selection.clock !== 'function'))
    throw new DomainError(503, 'account_closure_configuration_invalid');

  const { mode, cohort, recordPath, readGeneration, keys, delivery, custodian, transport, clock = Date.now } = selection;
  const enabled = config.publicStagedLifecycleEnabled === true;
  const authority = ledger;
  const prior = authority.checkpoint();
  actionTime(clock);
  actionKey(keys, keys.currentKeyId());
  const uid = prior.ledger.uid;
  const record = canonicalPath(recordPath, uid);
  if (sameIdentity(record, prior.ledger) || sameIdentity(canonicalPath(dirname(dbPath), uid, true), prior.directory) ||
    (existsSync(dbPath) && sameIdentity(canonicalPath(dbPath, uid), prior.ledger))) closureHeld();
  const storage = await openSourceActionReauthenticationStorage(dbPath, { mode, cohort: 'action-reauthentication-v1' });
  const { db } = storage;
  let composed = false;
  function compose(writer: CanonicalAccountWriter, adapters: readonly LifecycleAdapter[]): SourceClosureHost {
    if (composed || !db.open || db.inTransaction || writer.lifecycleStoreOptions.db !== db ||
      suppressionAuthority(db) !== authority) closureHeld();
    composed = true;
    const current = authority.checkpoint();
    if (current.revision !== prior.revision || current.committedHeadDigest !== prior.committedHeadDigest) closureHeld();
    assertClosureConnection(db);
    const witness = bindSourceLifecycleEvidenceWitnessReader(db, authority, readGeneration);
    const continuity = bindSourceActionContinuityWitness(db, witness, { recordPath });
    assertPriorSuppressions(db, authority);
    // Source26 includes the retention tables. Only mount their guarded
    // lifecycle owner, leaving the separate Source23 write surface disabled.
    const body = writer.guardLifecycleAdapter(createManualMeasurements(db, writer.lifecycle).lifecycleAdapter);
    const { lifecycle, restartPage, resumeLocal } = createSourceAccountClosure({
      configuration: { mode, cohort }, db, authority, witness, continuity, keys, delivery, custodian, transport, clock,
      adapters: [...adapters, body],
    });
    function checkReceipt(): void {
      if (!db.open || db.inTransaction || suppressionAuthority(db) !== authority) closureHeld();
      assertClosureConnection(db);
    }
    function check(): void {
      checkReceipt();
      if (readSourceActionContinuity(db, continuity, actionTime(clock)).authority !== authority) closureHeld();
    }
    return Object.freeze({ lifecycle, requests: enabled ? stagedRequests(lifecycle, check, checkReceipt) : undefined,
      maintenance: Object.freeze({ restartPage, resumeLocal }) });
  }
  return Object.freeze({ ...storage, compose });
}
