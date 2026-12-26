import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { Domain } from '../../../src/domain.js';
import { DomainError } from '../../../src/errors.js';
import { assertActive, bindSuppressionAuthority, withActiveWrite } from '../../../src/lifecycle/guards.js';
import type { AccountContext } from '../../../src/lifecycle/types.js';
import { buildAccountExport } from '../../../src/lifecycle/export.js';
import { createFirstPlanHost } from '../../../src/integration/first-plan/index.js';
import { firstPlanOperation } from '../../../src/integration/first-plan/contracts.js';
import { command } from '../../../src/storage.js';
import type { Preferences, Profile } from '../../../src/schemas.js';
import { cloneMemoryDatabase } from '../../template-db.js';
import { install, suppressionLedger } from '../account-modules/fixture.js';
import { candidate, prepared } from './fixture.js';

const input = { profileRevision: 0, preferencesRevision: 0 };
const code = (expected: string) => (error: unknown) => error instanceof DomainError && error.code === expected;
function fixture(t: TestContext) {
  const db = cloneMemoryDatabase('first-plan-host-v1', seed => {
    install(seed);
    const authority = suppressionLedger(); bindSuppressionAuthority(seed, authority.ledger);
    const domain = new Domain(seed);
    for (const id of ['one', 'two']) {
      seed.prepare('INSERT INTO "user"(id,name,email,emailVerified,createdAt,updatedAt) VALUES(?,?,?,1,?,?)').run(id, id, `${id}@synthetic.invalid`, 1, 1);
      domain.account(id, id);
      seed.prepare('INSERT INTO session(id,userId,token,expiresAt,createdAt,updatedAt) VALUES(?,?,?,?,?,?)').run(id, id, `synthetic-${id}`, 1, 1, 1);
    }
    for (const item of candidate.plan.items) seed.prepare('INSERT INTO exercises(id,data) VALUES(?,?)')
      .run(item.exerciseId, JSON.stringify({ id: item.exerciseId, name: 'Invented fixture only', cues: [], requiredConstraints: [] }));
  });
  t.after(() => db.close());
  const authority = suppressionLedger(); bindSuppressionAuthority(db, authority.ledger);
  db.prepare('UPDATE session SET expiresAt=?').run(Date.now() + 600000);
  const actor = (id: string): AccountContext => {
    const row = db.prepare('SELECT id FROM form_accounts WHERE auth_user_id=?').get(id) as { id: string };
    return { accountId: row.id, authUserId: id, sessionId: id, epoch: 0 };
  };
  const domain = new Domain(db);
  const count = (table: 'plans' | 'plan_revisions' | 'plan_item_ids' | 'command_receipts') =>
    (db.prepare(`SELECT count(*) n FROM ${table}`).get() as { n: number }).n;
  return { db, one: actor('one'), two: actor('two'), domain, count };
}

test('missing preparation is unavailable and confirmation/body mistakes save no plan', async t => {
  const f = fixture(t);
  await assert.rejects(createFirstPlanHost(f.domain).create(f.one, input, 'missing'), code('first_plan_unavailable'));
  const host = createFirstPlanHost(f.domain, async () => prepared());
  await assert.rejects(host.create(f.one, { ...input, profileRevision: 1 }, 'stale'), code('first_plan_confirmation_stale'));
  await assert.rejects(host.create(f.one, input, undefined), code('idempotency_key_required'));
  assert.equal(f.count('plans'), 0); assert.equal(f.count('command_receipts'), 1); // The stale confirmation's final answer.
});

test('preparation receives frozen server context outside transactions and saves only bounded provenance', async t => {
  const f = fixture(t);
  f.domain.patchDocument<Profile>(f.one.accountId, 'profile', { expectedRevision: 0,
    trainingContext: 'PRIVATE-TRAINING-CONTEXT', injuryHistory: 'PRIVATE-INJURY-CONTEXT' });
  const host = createFirstPlanHost(f.domain, async (actor, context) => {
    assert.equal(f.db.inTransaction, false);
    assert.equal(actor.accountId, f.one.accountId); assert.ok(Object.isFrozen(actor));
    assert.equal(context.profile.trainingContext, 'PRIVATE-TRAINING-CONTEXT');
    assert.equal(context.profile.injuryHistory, 'PRIVATE-INJURY-CONTEXT');
    assert.ok(Object.isFrozen(context.profile.goals));
    await Promise.resolve(); assert.equal(f.db.inTransaction, false);
    return prepared(() => assert.equal(f.db.inTransaction, true));
  });
  const result = await host.create(f.one, { ...input, profileRevision: 1 }, 'create');
  assert.deepEqual(result.plan.items, candidate.plan.items);
  assert.equal(result.provenance.profileRevision, 1);
  const durable = (f.db.prepare('SELECT result FROM command_receipts').get() as { result: string }).result;
  for (const text of ['PRIVATE-', 'qualification', 'locator', 'evidence', 'injuryHistory', 'trainingContext']) assert.equal(durable.includes(text), false);
  assert.equal(f.count('plans'), 1); assert.equal(f.count('plan_revisions'), 1); assert.equal(f.count('plan_item_ids'), 2);
});

test('exact replay survives changed context and missing source binding without regeneration; payload changes conflict', async t => {
  const f = fixture(t); let calls = 0;
  const host = createFirstPlanHost(f.domain, async () => { calls++; return prepared(); });
  const first = await host.create(f.one, input, 'same');
  f.domain.patchDocument<Profile>(f.one.accountId, 'profile', { expectedRevision: 0, trainingContext: 'changed' });
  assert.deepEqual(await createFirstPlanHost(f.domain).create(f.one, input, 'same'), first);
  await assert.rejects(host.create(f.one, { ...input, profileRevision: 1 }, 'same'), code('idempotency_mismatch'));
  assert.equal(calls, 1); assert.equal(f.count('plans'), 1);
  f.db.prepare('DELETE FROM session WHERE id=?').run(f.one.sessionId);
  await assert.rejects(host.create(f.one, input, 'same'), code('account_session_invalid'));
});

test('concurrent identical commands commit one receipt/plan and receipts are account scoped', async t => {
  const f = fixture(t); let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const host = createFirstPlanHost(f.domain, async () => { await gate; return prepared(); });
  const a = host.create(f.one, input, 'same'), b = host.create(f.one, input, 'same');
  release(); const [one, two] = await Promise.all([a, b]); assert.deepEqual(one, two);
  const other = await host.create(f.two, input, 'same'); assert.notEqual(other.plan.id, one.plan.id);
  assert.equal(f.count('plans'), 2); assert.equal(f.count('command_receipts'), 2);
});

// The app stops waiting for a lost reply only on a final refusal, and then starts again under a new key.
const refusal = (expected: string, final: boolean) => (error: unknown) => code(expected)(error) && (error as DomainError).final === final;
const unqualified = (status: 'unknown' | 'excluded') => {
  const supplied = prepared();
  supplied.ports.qualifyCatalog = evaluation => ({ contextKey: evaluation.contextKey, candidateKey: evaluation.candidateKey, status, reasons: [{ code: 'catalog_not_qualified' }] });
  return supplied;
};
const failing = () => { throw Error('Synthetic preparation failure'); };
/** The fixture's database as a file, which more than one server process can have open. */
function processes(t: TestContext) {
  const f = fixture(t), root = mkdtempSync(join(tmpdir(), 'first-plan-host-')), path = join(root, 'synthetic.sqlite'), open: Database.Database[] = [];
  writeFileSync(path, f.db.serialize());
  t.after(() => { open.forEach(db => db.close()); rmSync(root, { recursive: true, force: true }); });
  return { ...f, start() {
    const db = new Database(path); open.push(db); bindSuppressionAuthority(db, suppressionLedger().ledger);
    return new Domain(db);
  } };
}
const plans = (domain: Domain) => (domain.db.prepare('SELECT count(*) n FROM plans').get() as { n: number }).n;

test('a final refusal holds for its key in every process, after a restart and for the attempt that lost its reply', async t => {
  for (const [expected, refuse] of [['first_plan_preparation_unavailable', failing],
    ['first_plan_blocked', () => unqualified('unknown')], ['first_plan_infeasible', () => unqualified('excluded')]] as const) {
    const f = processes(t), one = f.start(), two = f.start(); let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const lost = createFirstPlanHost(one, async () => { await gate; return prepared(); }).create(f.one, input, 'lost');
    await assert.rejects(createFirstPlanHost(two, async () => refuse()).create(f.one, input, 'lost'), refusal(expected, true));
    release(); await assert.rejects(lost, refusal(expected, true));
    const restarted = f.start(), working = createFirstPlanHost(restarted, async () => prepared());
    await assert.rejects(working.create(f.one, input, 'lost'), refusal(expected, true));
    await assert.rejects(createFirstPlanHost(restarted).create(f.one, input, 'lost'), refusal(expected, true));
    assert.equal(plans(restarted), 0);
    // Only this account's key is closed.
    await working.create(f.one, input, 'again'); await working.create(f.two, input, 'lost'); assert.equal(plans(restarted), 2);
  }
});

test('details confirmed ahead of the server stay refused under their key once the server catches up', async t => {
  const f = fixture(t), host = createFirstPlanHost(f.domain, async () => prepared()), ahead = { ...input, profileRevision: 1 };
  await assert.rejects(host.create(f.one, ahead, 'ahead'), refusal('first_plan_confirmation_stale', true));
  f.domain.patchDocument<Profile>(f.one.accountId, 'profile', { expectedRevision: 0, trainingContext: 'changed' });
  await assert.rejects(host.create(f.one, ahead, 'ahead'), refusal('first_plan_confirmation_stale', true));
  assert.equal(f.count('plans'), 0);
  await host.create(f.one, ahead, 'again'); assert.equal(f.count('plans'), 1);
});

test('a plan saved first is what a refused repeat returns', async t => {
  for (const refuse of [failing, () => unqualified('unknown'), () => unqualified('excluded')]) {
    const f = processes(t), one = f.start(), two = f.start(); let saved: unknown;
    const repeat = createFirstPlanHost(two, async () => {
      saved = await createFirstPlanHost(one, async () => prepared()).create(f.one, input, 'same');
      return refuse();
    }).create(f.one, input, 'same');
    assert.deepEqual(await repeat, saved); assert.equal(plans(one), 1);
  }
});

test('a refusal that is not saved is not final, and leaves its key open', async t => {
  const f = fixture(t);
  for (const key of ['same', 'same', 'other']) await assert.rejects(createFirstPlanHost(f.domain).create(f.one, input, key), refusal('first_plan_unavailable', false));
  await assert.rejects(createFirstPlanHost(f.domain, async () => prepared(() => { throw Error('Synthetic source change'); })).create(f.one, input, 'same'), refusal('first_plan_sources_changed', false));
  await assert.rejects(createFirstPlanHost(f.domain, async () => ({ ...prepared(), candidates: null as never })).create(f.one, input, 'same'), refusal('first_plan_preparation_invalid', false));
  assert.equal(f.count('command_receipts'), 0);
  const host = createFirstPlanHost(f.domain, async () => prepared());
  await host.create(f.one, input, 'same'); assert.equal(f.count('plans'), 1);
  await assert.rejects(host.create(f.one, { ...input, profileRevision: 1 }, 'same'), refusal('idempotency_mismatch', false));
  await assert.rejects(host.create(f.one, input, 'not a key'), refusal('idempotency_key_required', false));
  f.db.prepare('DELETE FROM session WHERE id=?').run(f.one.sessionId);
  await assert.rejects(host.create(f.one, input, 'same'), refusal('account_session_invalid', false));
});

test('a refusal after the plan was written saves the refusal and none of the plan', async t => {
  const f = fixture(t); let checks = 0;
  const host = createFirstPlanHost(f.domain, async () => prepared(() => {
    if (++checks === 3) f.domain.patchDocument<Profile>(f.one.accountId, 'profile', { expectedRevision: 0, trainingContext: 'changed' });
  }));
  await assert.rejects(host.create(f.one, input, 'late'), refusal('first_plan_confirmation_stale', true));
  for (const table of ['plans', 'plan_revisions', 'plan_item_ids'] as const) assert.equal(f.count(table), 0);
  assert.equal(f.count('command_receipts'), 1);
});

// While this is true, the app opens on the first-plan step again and asks for the plan.
test('after setup, the first plan stays open until there is a plan or a final refusal for the details as they are now', async t => {
  const finished = () => { const f = fixture(t); f.domain.completeOnboarding(f.one.accountId, 0); return f; };
  const details = { profileRevision: 1, preferencesRevision: 1 }, changed = { ...details, profileRevision: 2 };
  for (const refuse of [failing, () => unqualified('unknown'), () => unqualified('excluded')]) {
    const f = finished(), refusing = createFirstPlanHost(f.domain, async () => refuse()), host = createFirstPlanHost(f.domain, async () => prepared());
    assert.equal(host.pending(f.one.accountId), true); assert.equal(host.pending(f.two.accountId), false);
    await assert.rejects(refusing.create(f.one, details, 'details-1')); assert.equal(host.pending(f.one.accountId), false);
    f.domain.patchDocument<Profile>(f.one.accountId, 'profile', { expectedRevision: 1, trainingContext: 'corrected' });
    assert.equal(host.pending(f.one.accountId), true);
    await host.create(f.one, changed, 'details-2'); assert.equal(host.pending(f.one.accountId), false);
    f.domain.patchDocument<Profile>(f.one.accountId, 'profile', { expectedRevision: 2, trainingContext: 'changed later' });
    assert.equal(host.pending(f.one.accountId), false); assert.equal(f.count('plans'), 1);
  }
  const f = finished(), host = createFirstPlanHost(f.domain, async () => prepared());
  await assert.rejects(createFirstPlanHost(f.domain, async () => prepared(() => { throw Error('Synthetic source change'); })).create(f.one, details, 'sources'));
  await assert.rejects(host.create(f.one, input, 'stale')); await assert.rejects(createFirstPlanHost(f.domain).create(f.one, details, 'off'));
  assert.equal(host.pending(f.one.accountId), true); assert.equal(createFirstPlanHost(f.domain).pending(f.one.accountId), false);
});

test('after a final refusal, only a change to what a plan is made from opens the first plan again', async t => {
  const refused = async () => {
    const f = fixture(t), host = createFirstPlanHost(f.domain, async () => unqualified('unknown')); f.domain.completeOnboarding(f.one.accountId, 0);
    await assert.rejects(host.create(f.one, { profileRevision: 1, preferencesRevision: 1 }, 'refused'), refusal('first_plan_blocked', true));
    const change = (kind: 'profile' | 'preferences', patch: Partial<Profile & Preferences>) => {
      f.domain.patchDocument(f.one.accountId, kind, { expectedRevision: f.domain.document(f.one.accountId, kind).revision, ...patch });
      return host.pending(f.one.accountId);
    };
    return { ...f, host, change };
  };
  const f = await refused(), saved = f.domain.document<Preferences>(f.one.accountId, 'preferences');
  assert.equal(f.change('preferences', { loadUnit: 'lb' }), false);
  assert.equal(f.change('profile', { name: 'Synthetic name', weightKg: 80 }), false);
  assert.equal(f.change('preferences', { coachVoice: 'direct', remindersEnabled: !saved.remindersEnabled }), false);
  assert.equal(f.change('profile', { trainingContext: 'Synthetic note' }), true);
  assert.equal(f.change('profile', { trainingContext: '' }), false); // The refused details again.
  for (const patch of [{ goals: ['Synthetic goal'] }, { trainingBackground: 'returning' }, { injuryHistory: 'Synthetic injury' }] as const)
    assert.equal((await refused()).change('profile', patch as Partial<Profile>), true, JSON.stringify(patch));
  for (const patch of [{ equipment: ['Synthetic equipment'] }, { sessionMinutes: saved.sessionMinutes + 5 }, { trainingDaysPerWeek: saved.trainingDaysPerWeek % 7 + 1 }])
    assert.equal((await refused()).change('preferences', patch), true, JSON.stringify(patch));

  // A request overtaken by a change of units was never answered for these details, although they are the same.
  const overtaken = fixture(t), host = createFirstPlanHost(overtaken.domain, async () => prepared()); overtaken.domain.completeOnboarding(overtaken.one.accountId, 0);
  overtaken.domain.patchDocument<Preferences>(overtaken.one.accountId, 'preferences', { expectedRevision: 1, loadUnit: 'lb' });
  await assert.rejects(host.create(overtaken.one, { profileRevision: 1, preferencesRevision: 1 }, 'overtaken'), refusal('first_plan_confirmation_stale', true));
  assert.equal(host.pending(overtaken.one.accountId), true);
});

test('context/session/epoch changes during preparation prevent save, including error settlement', async t => {
  for (const change of ['context', 'session', 'epoch', 'error'] as const) {
    const f = fixture(t); let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const host = createFirstPlanHost(f.domain, async () => { await gate; if (change === 'error') throw Error('PRIVATE'); return prepared(); });
    const pending = host.create(f.one, input, 'changing');
    if (change === 'context') f.domain.patchDocument<Profile>(f.one.accountId, 'profile', { expectedRevision: 0, trainingContext: 'changed' });
    else if (change === 'epoch') f.db.prepare('UPDATE account_lifecycle SET epoch=epoch+1 WHERE account_id=?').run(f.one.accountId);
    else f.db.prepare('DELETE FROM session WHERE id=?').run(f.one.sessionId);
    release();
    await assert.rejects(pending, code(change === 'context' ? 'first_plan_confirmation_stale' : change === 'epoch' ? 'account_epoch_changed' : 'account_session_invalid'));
    assert.equal(f.count('plans'), 0); assert.equal(f.count('command_receipts'), change === 'context' ? 1 : 0);
  }
});

test('source invalidation after selection or insertion rolls back every plan row and receipt', async t => {
  for (const failAt of [1, 2, 3]) {
    const f = fixture(t); let checks = 0;
    const host = createFirstPlanHost(f.domain, async () => prepared(() => { if (++checks === failAt) throw Error('PRIVATE'); }));
    await assert.rejects(host.create(f.one, input, 'fail'), code('first_plan_sources_changed'));
    for (const table of ['plans', 'plan_revisions', 'plan_item_ids', 'command_receipts'] as const) assert.equal(f.count(table), 0);
  }
});

test('unknown/unqualified and infeasible candidates stay distinct known no-effect outcomes', async t => {
  for (const status of ['unknown', 'excluded'] as const) {
    const f = fixture(t); const supplied = prepared();
    supplied.ports.qualifyCatalog = evaluation => ({ contextKey: evaluation.contextKey, candidateKey: evaluation.candidateKey,
      status, reasons: [{ code: 'catalog_not_qualified', detail: 'PRIVATE-DETAIL' }] });
    await assert.rejects(createFirstPlanHost(f.domain, async () => supplied).create(f.one, input, 'blocked'),
      error => code(status === 'unknown' ? 'first_plan_blocked' : 'first_plan_infeasible')(error) && !JSON.stringify(error).includes('PRIVATE'));
    assert.equal(f.count('plans'), 0); assert.equal(f.count('command_receipts'), 1);
    assert.equal(JSON.stringify(f.db.prepare('SELECT * FROM command_receipts').all()).includes('PRIVATE'), false);
  }
});

test('unbounded/content-like provenance and asynchronous source checks reject before persistence', async t => {
  for (const kind of ['provenance', 'async'] as const) {
    const f = fixture(t); const supplied = prepared(kind === 'async' ? async () => {} : () => {});
    if (kind === 'provenance') supplied.candidates[0]!.source.id = 'private source prose';
    await assert.rejects(createFirstPlanHost(f.domain, async () => supplied).create(f.one, input, 'reject'),
      code(kind === 'async' ? 'synchronous_first_plan_source_check_required' : 'first_plan_provenance_unavailable'));
    assert.equal(f.count('plans'), 0); assert.equal(f.count('command_receipts'), 0);
  }
});

test('account export includes training context, original plan receipts and exact bounded first-plan wrapper', async t => {
  const f = fixture(t);
  f.domain.patchDocument<Profile>(f.one.accountId, 'profile', { expectedRevision: 0, trainingContext: 'USER-CONFIRMED-CONTEXT' });
  f.domain.patchOnboarding(f.one.accountId, { expectedRevision: 0, step: 'review', answers: { trainingContext: 'DRAFT-USER-CONTEXT' } });
  const generated = await createFirstPlanHost(f.domain, async () => prepared()).create(f.one, { ...input, profileRevision: 1 }, 'first');
  withActiveWrite(f.db, f.one, () => command(f.db, f.one.accountId, 'plan.create', 'manual', candidate.plan, () => {},
    () => ({ status: 201, body: f.domain.createPlan(f.one.accountId, candidate.plan) })));
  const output = buildAccountExport(f.db, f.one, actor => assertActive(f.db, actor));
  const records = (JSON.parse(output.json) as { records: { category: string; value: Record<string, unknown> }[] }).records;
  const receipt = records.find(row => row.category === 'operationHistory' && row.value.operation === firstPlanOperation);
  assert.deepEqual(receipt?.value.result, generated);
  const manual = records.find(row => row.category === 'operationHistory' && row.value.operation === 'plan.create');
  assert.equal((manual?.value.result as { name: string }).name, candidate.plan.name);
  assert.ok(output.json.includes('USER-CONFIRMED-CONTEXT'));
  assert.ok(output.json.includes('DRAFT-USER-CONTEXT'));
  assert.equal(output.json.includes('PRIVATE-TEST-EVIDENCE'), false);
  f.db.prepare('UPDATE command_receipts SET result=? WHERE operation=?').run(JSON.stringify({ ...generated, rawEvidence: 'PRIVATE' }), firstPlanOperation);
  assert.throws(() => buildAccountExport(f.db, f.one, actor => assertActive(f.db, actor)), code('account_export_invalid_data'));
});

test('account export includes a saved refusal', async t => {
  const f = fixture(t);
  await assert.rejects(createFirstPlanHost(f.domain, async () => unqualified('unknown')).create(f.one, input, 'refused'), code('first_plan_blocked'));
  const output = JSON.parse(buildAccountExport(f.db, f.one, actor => assertActive(f.db, actor)).json) as { records: { category: string; value: Record<string, unknown> }[] };
  const { operation, status, result } = output.records.find(row => row.category === 'operationHistory')!.value;
  assert.deepEqual({ operation, status, result }, { operation: firstPlanOperation, status: 422, result: { error: { code: 'first_plan_blocked',
    message: 'No qualified plan was saved.', details: { status: 'blocked', gapCodes: ['catalog_not_qualified'] }, final: true } } });
});
