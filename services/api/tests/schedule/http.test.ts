import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createServer, type FormServer } from '../../src/server.js';

const baseURL = 'http://127.0.0.1:47851';
const emails = ['schedule-one@synthetic.invalid', 'schedule-two@synthetic.invalid'];
const password = 'Synthetic-schedule-password-1234';
type Reply = { status: number; headers: Headers; body: any };

async function fixture(run: (f: { backend: FormServer; request: (path: string, init?: { token?: string; method?: string; body?: unknown; key?: string; headers?: Record<string, string> }) => Promise<Reply> }) => Promise<void>) {
  const parent = resolve('.scratch'); mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, 'schedule-http-'));
  let backend: FormServer | undefined;
  const cleanup = () => { try { if (backend?.db.open) backend.close(); } finally { rmSync(root, { recursive: true, force: true }); } };
  const interrupted = () => { cleanup(); process.exit(130); };
  const terminated = () => { cleanup(); process.exit(143); };
  process.once('SIGINT', interrupted); process.once('SIGTERM', terminated);
  try {
    backend = await createServer({ dbPath: join(root, 'synthetic.sqlite'), baseURL,
      secret: 'synthetic-schedule-secret-more-than-32-characters', registration: { mode: 'allowlist', emails } });
    const server = backend;
    const request = async (path: string, init: { token?: string; method?: string; body?: unknown; key?: string; headers?: Record<string, string> } = {}) => {
      const response = await server.handleRequest(new Request(baseURL + path, {
        method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
        headers: { origin: baseURL, ...(init.body === undefined ? {} : { 'content-type': 'application/json' }),
          ...(init.key ? { 'idempotency-key': init.key } : {}), ...(init.token ? { authorization: `Bearer ${init.token}` } : {}), ...init.headers },
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
      }), '192.0.2.40');
      const text = await response.text();
      return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
    };
    await run({ backend, request });
  } finally {
    process.removeListener('SIGINT', interrupted); process.removeListener('SIGTERM', terminated);
    cleanup(); assert.equal(existsSync(root), false);
  }
}

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

test('schedule HTTP surface: derived read, template, idempotent changes, conflict choices, undo and exercise moves', () => fixture(async ({ request }) => {
  const signup = async (email: string) => {
    const reply = await request('/api/auth/sign-up/email', { body: { name: 'Synthetic member', email, password } });
    assert.equal(reply.status, 200); const token = reply.headers.get('set-auth-token')!; assert.ok(token);
    assert.equal((await request('/v1/me', { token })).status, 200);
    return token;
  };
  const one = await signup(emails[0]!), two = await signup(emails[1]!);
  assert.equal((await request(`/v1/schedule?from=${day(0)}&to=${day(1)}`)).status, 401);
  const exercises = (await request('/v1/exercises', { token: one })).body.items.filter((item: { retired: boolean }) => !item.retired).map((item: { id: string }) => item.id);
  const item = (id: string, index: number) => ({ id, exerciseId: exercises[index % exercises.length], setTarget: 3, repMin: 8, repMax: 12, targetKg: 10 });
  const createPlan = async (name: string, items: ReturnType<typeof item>[]) => {
    const reply = await request('/v1/plans', { token: one, body: { name, minutes: 30, items }, key: `plan-${name}` });
    assert.equal(reply.status, 201); return reply.body as { id: string; revision: number };
  };
  const upper = await createPlan('Upper', [item('u1', 0), item('u2', 1)]);
  const lower = await createPlan('Lower', [item('l1', 2)]);

  const range = `from=${day(0)}&to=${day(13)}&zone=UTC`;
  const derived = await request(`/v1/schedule?${range}`, { token: one });
  assert.equal(derived.status, 200); assert.equal(derived.body.revision, 0); assert.equal(derived.body.derived, true);
  assert.equal((await request(`/v1/schedule?from=${day(0)}&to=${day(70)}`, { token: one })).body.error.code, 'schedule_range_too_large');
  assert.equal((await request('/v1/schedule?from=today', { token: one })).body.error.code, 'invalid_request');

  const everyDay = [1, 2, 3, 4, 5, 6, 7].map(weekday => ({ weekday, planId: weekday % 2 ? upper.id : lower.id }));
  const put = await request('/v1/schedule/template', { token: one, method: 'PUT', body: { expectedRevision: 0, zone: 'UTC', template: everyDay } });
  assert.equal(put.status, 200); assert.equal(put.body.revision, 1);
  assert.equal((await request('/v1/schedule/template', { token: one, method: 'PUT',
    body: { expectedRevision: 1, zone: 'UTC', template: [{ weekday: 1, planId: upper.id }, { weekday: 1, planId: lower.id }] } })).status, 422);
  const before = (await request(`/v1/schedule?${range}`, { token: one })).body;
  assert.equal(before.days.length, 14);

  const move = { expectedRevision: 1, kind: 'move', fromDate: day(1), toDate: day(2) };
  assert.equal((await request('/v1/schedule/changes', { token: one, body: move })).body.error.code, 'idempotency_key_required');
  const conflict = await request('/v1/schedule/changes', { token: one, body: move, key: 'move-conflict' });
  assert.equal(conflict.status, 409); assert.equal(conflict.body.error.code, 'schedule_date_occupied');
  assert.deepEqual(conflict.body.error.details.choices, ['swap', 'shift']);
  const swap = await request('/v1/schedule/changes', { token: one, body: { ...move, onConflict: 'swap' }, key: 'move-swap' });
  assert.equal(swap.status, 201); assert.equal(swap.body.revision, 2);
  assert.deepEqual(await request('/v1/schedule/changes', { token: one, body: { ...move, onConflict: 'swap' }, key: 'move-swap' })
    .then(reply => [reply.status, reply.body]), [201, swap.body], 'the same key returns the same change');
  assert.equal((await request('/v1/schedule/changes', { token: one, body: { ...move, onConflict: 'shift' }, key: 'move-swap' })).body.error.code, 'idempotency_mismatch');
  assert.equal((await request('/v1/schedule/changes', { token: one, body: { expectedRevision: 2, kind: 'skip', fromDate: day(-1) }, key: 'past' })).body.error.code, 'schedule_date_in_past');
  assert.equal((await request('/v1/schedule/changes', { token: one, body: { expectedRevision: 1, kind: 'skip', fromDate: day(3) }, key: 'stale' })).body.error.code, 'stale_revision');
  const swapped = (await request(`/v1/schedule?${range}`, { token: one })).body;
  assert.equal(swapped.days[1].movedFrom, day(2)); assert.equal(swapped.days[2].movedFrom, day(1));

  const changeId = swap.body.change.id as string;
  assert.equal((await request(`/v1/schedule/changes/${changeId}?expectedRevision=1`, { token: one, method: 'DELETE' })).body.error.code, 'stale_revision');
  const undo = await request(`/v1/schedule/changes/${changeId}?expectedRevision=2`, { token: one, method: 'DELETE' });
  assert.equal(undo.status, 200); assert.equal(undo.body.removed.id, changeId);
  const after = (await request(`/v1/schedule?${range}`, { token: one })).body;
  assert.deepEqual(after.days, before.days, 'undo restores the previous resolution exactly');
  assert.equal((await request(`/v1/schedule/changes/${changeId}?expectedRevision=3`, { token: one, method: 'DELETE' })).status, 404);
  assert.equal((await request(`/v1/schedule?${range}`, { token: two })).body.revision, 0, 'another account sees only its own schedule');

  // Every day already has a session; a one-off joins it, after the template's session.
  const oneOff = { expectedRevision: 3, kind: 'add', toDate: day(4), planId: lower.id };
  assert.equal((await request('/v1/schedule/changes', { token: one, body: { ...oneOff, onConflict: 'shift' }, key: 'one-off-shift' })).body.error.code, 'invalid_request');
  const added = await request('/v1/schedule/changes', { token: one, body: oneOff, key: 'one-off' });
  assert.equal(added.status, 201); assert.equal(added.body.change.kind, 'add');
  const withOneOff = (await request(`/v1/schedule?${range}`, { token: one })).body;
  assert.deepEqual(withOneOff.template, before.template, 'a one-off leaves the weekly template alone');
  assert.deepEqual(withOneOff.days.filter((entry: { date: string }) => entry.date === day(4)).map((entry: { added?: boolean }) => entry.added ?? false), [false, true]);
  const putBack = await request('/v1/schedule/changes', { token: one, body: { expectedRevision: 4, kind: 'putBack', changeId: added.body.change.id }, key: 'put-back' });
  assert.equal(putBack.status, 201); assert.equal(putBack.body.change.fromDate, day(4));
  assert.deepEqual((await request(`/v1/schedule?${range}`, { token: one })).body.days, before.days, 'Put back removes the one-off');
  assert.equal((await request('/v1/schedule/changes', { token: one, body: { expectedRevision: 5, kind: 'putBack', changeId: added.body.change.id }, key: 'put-back-again' })).body.error.code, 'put_back_conflict');
  assert.equal((await request(`/v1/schedule/changes/${putBack.body.change.id}?expectedRevision=5`, { token: one, method: 'DELETE' })).status, 200);
  assert.equal((await request(`/v1/schedule/changes/${added.body.change.id}?expectedRevision=6`, { token: one, method: 'DELETE' })).status, 200);
  const bounded = { expectedRevision: 7, kind: 'shift', fromDate: day(1), days: 1, until: day(1) };
  assert.equal((await request('/v1/schedule/changes', { token: one, body: { ...bounded, until: 'soon' }, key: 'bounded-bad' })).body.error.code, 'invalid_request');
  const overflow = await request('/v1/schedule/changes', { token: one, body: bounded, key: 'bounded' });
  assert.equal(overflow.status, 422); assert.equal(overflow.body.error.code, 'shift_overflow');
  assert.deepEqual(overflow.body.error.details.sessions.map((entry: { date: string; toDate: string }) => [entry.date, entry.toDate]), [[day(1), day(2)]]);
  const later = await request('/v1/schedule/template', { token: one, method: 'PUT', body: { expectedRevision: 7, zone: 'UTC', template: everyDay, effectiveFrom: day(7) } });
  assert.equal(later.status, 200); assert.equal(later.body.effectiveFrom, day(7));
  assert.equal((await request('/v1/schedule/template', { token: one, method: 'PUT', body: { expectedRevision: 8, zone: 'UTC', template: everyDay, effectiveFrom: day(-1) } })).body.error.code, 'schedule_date_in_past');

  const moved = await request('/v1/plans/item-moves', { token: one, key: 'exercise-move',
    body: { fromPlanId: upper.id, itemId: 'u2', toPlanId: lower.id, position: 0, expectedRevisions: { [upper.id]: 1, [lower.id]: 1 } } });
  assert.equal(moved.status, 200); assert.equal(moved.body.moveId, 'exercise-move');
  assert.deepEqual((await request(`/v1/plans/${lower.id}`, { token: one })).body.items.map((x: { id: string }) => x.id), ['u2', 'l1']);
  const restored = await request('/v1/plans/item-moves/exercise-move/undo', { token: one, body: { expectedRevisions: { [upper.id]: 2, [lower.id]: 2 } } });
  assert.equal(restored.status, 200); assert.equal(restored.body.undoOf, 'exercise-move');
  assert.deepEqual((await request(`/v1/plans/${upper.id}`, { token: one })).body.items.map((x: { id: string }) => x.id), ['u1', 'u2']);
  assert.equal((await request('/v1/plans/item-moves/exercise-move/undo', { token: two, body: { expectedRevisions: { [upper.id]: 3 } } })).status, 404);

  const preflight = await request('/v1/schedule/changes/x', { method: 'OPTIONS', headers: { 'access-control-request-method': 'DELETE' } });
  const allowed = preflight.headers.get('access-control-allow-methods') ?? '';
  assert.ok(allowed.includes('DELETE') && allowed.includes('PUT'), allowed);
}));
