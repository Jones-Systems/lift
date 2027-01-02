import { withSignupCode } from './signup-fixture.js';
import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { catalogSeed } from '../src/catalog.js';
import { Domain } from '../src/domain.js';
import { DomainError } from '../src/errors.js';
import { assertActive } from '../src/lifecycle/guards.js';
import { buildAccountExport } from '../src/lifecycle/export.js';
import { createServer, type FormServer } from '../src/server.js';
import { fixture as accountFixture } from './integration/account-modules/fixture.js';

// Synthetic movements only: the public seed's goblet squat (two cues) plus one invented three-cue movement.
const code = (expected: string) => (error: unknown) => error instanceof DomainError && error.code === expected;
const three = { id: 'synthetic-three-cue', name: 'Invented three-cue movement', loadLabel: 'Synthetic', retired: false,
  requiredConstraints: [{ id: 'invented-limit', text: 'Invented locked constraint.', required: true }],
  cues: ['invented-a', 'invented-b', 'invented-c'].map(id => ({ id, text: `Invented cue ${id}.`, required: false })) };
const keep = (ids: string[]) => ({ kept: ids, rejected: [], order: ids, replacementRequested: [] });

function fixture(t: TestContext) {
  const f = accountFixture(); t.after(f.close);
  for (const exercise of [...catalogSeed, three]) f.db.prepare('INSERT INTO exercises(id,data) VALUES(?,?)').run(exercise.id, JSON.stringify(exercise));
  const domain = new Domain(f.db);
  const stored = (accountId: string, exerciseId: string) => JSON.parse((f.db.prepare('SELECT data FROM documents WHERE account_id=? AND kind=?')
    .get(accountId, `cues:${exerciseId}`) as { data: string }).data) as Record<string, unknown>;
  return { ...f, domain, stored };
}

test('an existing cue document without stars reads primary as an empty list and needs no migration', t => {
  const f = fixture(t), account = f.one.accountId;
  f.db.prepare('INSERT INTO documents VALUES (?,?,0,?)').run(account, 'cues:goblet-squat',
    JSON.stringify({ kept: ['steady-setup'], rejected: ['controlled-tempo'], order: ['steady-setup'], replacementRequested: [] }));
  const read = f.domain.cues(account, 'goblet-squat');
  assert.deepEqual(read.primary, []); assert.deepEqual(read.kept, ['steady-setup']); assert.equal(read.revision, 0);
  assert.equal('primary' in f.stored(account, 'goblet-squat'), false, 'reading does not rewrite the stored document');
  const created = f.domain.cues(account, three.id);
  assert.deepEqual(created.primary, []); assert.deepEqual(created.kept, ['invented-a', 'invented-b', 'invented-c']);
});

test('up to two kept cues can be starred, in order, and omitting primary keeps them', t => {
  const f = fixture(t), account = f.one.accountId, all = ['invented-a', 'invented-b', 'invented-c'];
  f.domain.cues(account, three.id);
  const starred = f.domain.patchCues(account, three.id, { ...keep(all), primary: ['invented-c', 'invented-a'], expectedRevision: 0 });
  assert.deepEqual(starred.primary, ['invented-c', 'invented-a']); assert.equal(starred.revision, 1);
  const reordered = f.domain.patchCues(account, three.id, { ...keep(['invented-b', 'invented-a', 'invented-c']), expectedRevision: 1 });
  assert.deepEqual(reordered.primary, ['invented-c', 'invented-a'], 'omitted primary is unchanged');
  const cleared = f.domain.patchCues(account, three.id, { ...keep(all), primary: [], expectedRevision: 2 });
  assert.deepEqual(cleared.primary, []);
  assert.deepEqual(f.domain.cues(f.two.accountId, three.id).primary, [], 'another account sees no stars');
});

test('three stars, a duplicate, a hidden, unknown or required id are refused without a write', t => {
  const f = fixture(t), account = f.one.accountId, all = ['invented-a', 'invented-b', 'invented-c'];
  f.domain.cues(account, three.id);
  for (const primary of [all, ['invented-a', 'invented-a'], ['unknown-cue'], ['invented-limit']])
    assert.throws(() => f.domain.patchCues(account, three.id, { ...keep(all), primary, expectedRevision: 0 }), code('invalid_cue_preferences'));
  assert.throws(() => f.domain.patchCues(account, three.id,
    { kept: ['invented-a'], rejected: ['invented-b'], order: ['invented-a'], replacementRequested: [], primary: ['invented-b'], expectedRevision: 0 }),
  code('invalid_cue_preferences'));
  assert.equal(f.domain.cues(account, three.id).revision, 0);
});

test('hiding a starred cue without sending primary removes its star in the same write', t => {
  const f = fixture(t), account = f.one.accountId;
  f.domain.cues(account, 'goblet-squat');
  f.domain.patchCues(account, 'goblet-squat', { ...keep(['steady-setup', 'controlled-tempo']), primary: ['controlled-tempo', 'steady-setup'], expectedRevision: 0 });
  const hidden = f.domain.patchCues(account, 'goblet-squat',
    { kept: ['steady-setup'], rejected: ['controlled-tempo'], order: ['steady-setup'], replacementRequested: [], expectedRevision: 1 });
  assert.deepEqual(hidden.primary, ['steady-setup']); assert.equal(hidden.revision, 2);
  assert.deepEqual(f.stored(account, 'goblet-squat').primary, ['steady-setup']);
  const history = f.db.prepare('SELECT revision,data FROM document_revisions WHERE account_id=? AND kind=? ORDER BY revision')
    .all(account, 'cues:goblet-squat') as { revision: number; data: string }[];
  assert.deepEqual(history.map(row => row.revision), [0, 1, 2], 'one audited revision per write');
  assert.deepEqual(JSON.parse(history[2]!.data).primary, ['steady-setup']);
});

test('stale revisions are refused as before and leave the stars unchanged', t => {
  const f = fixture(t), account = f.one.accountId;
  f.domain.cues(account, 'goblet-squat');
  f.domain.patchCues(account, 'goblet-squat', { ...keep(['steady-setup', 'controlled-tempo']), primary: ['steady-setup'], expectedRevision: 0 });
  assert.throws(() => f.domain.patchCues(account, 'goblet-squat', { ...keep(['steady-setup', 'controlled-tempo']), primary: [], expectedRevision: 0 }),
    code('stale_revision'));
  assert.throws(() => f.domain.patchCues(account, 'goblet-squat',
    { kept: ['controlled-tempo'], rejected: ['steady-setup'], order: ['controlled-tempo'], replacementRequested: [], expectedRevision: 0 }), code('stale_revision'));
  const current = f.domain.cues(account, 'goblet-squat');
  assert.deepEqual(current.primary, ['steady-setup']); assert.equal(current.revision, 1);
});

test('the account export carries primary for the current document and its revisions', t => {
  const f = fixture(t), account = f.one.accountId;
  f.domain.cues(account, 'goblet-squat');
  f.domain.patchCues(account, 'goblet-squat', { ...keep(['steady-setup', 'controlled-tempo']), primary: ['controlled-tempo'], expectedRevision: 0 });
  const exported = JSON.parse(buildAccountExport(f.db, f.one, actor => assertActive(f.db, actor)).json) as
    { records: { category: string; value: { kind?: string; revision?: number; data?: { primary?: string[] } } }[] };
  const cue = (category: string) => exported.records.filter(record => record.category === category && record.value.kind === 'cues:goblet-squat');
  assert.deepEqual(cue('documents').map(record => record.value.data?.primary), [['controlled-tempo']]);
  assert.deepEqual(cue('documentRevisions').map(record => record.value.data?.primary), [undefined, ['controlled-tempo']]);
});

test('HTTP PATCH accepts primary in the strict body and refuses a third star with the cue error code', async () => {
  const parent = resolve('.scratch'); mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, 'cues-primary-')); chmodSync(root, 0o700);
  let backend: FormServer | undefined;
  try {
    const base = 'http://127.0.0.1:47832', password = 'synthetic-cues-primary-password-123';
    backend = await createServer({ dbPath: join(root, 'app.sqlite'), baseURL: base, secret: 'synthetic-cues-primary-secret-over-32-chars',
      registration: { mode: 'allowlist', emails: ['cues@synthetic.invalid'] } });
    backend.db.prepare('INSERT INTO exercises(id,data) VALUES(?,?)').run(three.id, JSON.stringify(three));
    const request = async (path: string, token?: string, method = 'GET', value?: unknown) => {
      const headers: Record<string, string> = { origin: base };
      if (token) headers.authorization = `Bearer ${token}`;
      if (value !== undefined) headers['content-type'] = 'application/json';
      const response = await backend!.handleRequest(new Request(base + path, { method, headers, ...(value === undefined ? {} : { body: JSON.stringify(value) }) }), '127.0.0.1');
      const text = await response.text(); return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
    };
    const signUp = await request('/api/auth/sign-up/email', undefined, 'POST', await withSignupCode(backend!, { name: 'Cues', email: 'cues@synthetic.invalid', password }));
    assert.equal(signUp.status, 200); const token = signUp.headers.get('set-auth-token')!;
    const path = `/v1/exercises/${three.id}/cue-preferences`, all = ['invented-a', 'invented-b', 'invented-c'];
    assert.deepEqual((await request(path, token)).body.primary, []);
    const refused = await request(path, token, 'PATCH', { ...keep(all), primary: all, expectedRevision: 0 });
    assert.equal(refused.status, 422); assert.equal(refused.body.error.code, 'invalid_cue_preferences');
    const saved = await request(path, token, 'PATCH', { ...keep(all), primary: ['invented-b'], expectedRevision: 0 });
    assert.equal(saved.status, 200); assert.deepEqual(saved.body.primary, ['invented-b']);
    assert.equal((await request(path, token, 'PATCH', { ...keep(all), primary: 'invented-b', expectedRevision: 1 })).status, 422);
    const stale = await request(path, token, 'PATCH', { ...keep(all), primary: [], expectedRevision: 0 });
    assert.equal(stale.status, 409); assert.equal(stale.body.error.code, 'stale_revision');
  } finally { if (backend?.db.open) await backend.close(); rmSync(root, { recursive: true, force: true }); }
});
