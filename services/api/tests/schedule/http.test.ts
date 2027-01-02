import { withSignupCode } from '../signup-fixture.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { emails, httpFixture as fixture, password } from './http-fixture.js';

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

test('schedule HTTP surface: derived read, template, idempotent changes, conflict choices, undo and exercise moves', () => fixture(async ({ request, backend }) => {
  const signup = async (email: string) => {
    const reply = await request('/api/auth/sign-up/email', { body: await withSignupCode(backend, { name: 'Synthetic member', email, password }) });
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
  assert.equal(derived.status, 200); assert.ok(derived.body.revision >= 1_000_000_000); assert.equal(derived.body.derived, true);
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
  // Without include=sessions the answer could not describe a one-off, so nothing is stored.
  const old = await request('/v1/schedule/changes', { token: one, body: oneOff, key: 'one-off-old' });
  assert.deepEqual([old.status, old.body.error.code], [409, 'schedule_update_required']);
  const added = await request('/v1/schedule/changes?include=sessions', { token: one, body: oneOff, key: 'one-off' });
  assert.equal(added.status, 201); assert.equal(added.body.change.kind, 'add');
  const withOneOff = (await request(`/v1/schedule?${range}&include=sessions`, { token: one })).body;
  assert.deepEqual(withOneOff.template, before.template, 'a one-off leaves the weekly template alone');
  assert.deepEqual(withOneOff.days.filter((entry: { date: string }) => entry.date === day(4)).map((entry: { added?: boolean }) => entry.added ?? false), [false, true]);
  assert.equal((await request('/v1/schedule/changes', { token: one, body: oneOff, key: 'one-off' })).body.error.code, 'schedule_update_required', 'nor can a repeat of it');
  const putBack = await request('/v1/schedule/changes?include=sessions', { token: one, body: { expectedRevision: 4, kind: 'putBack', changeId: added.body.change.id }, key: 'put-back' });
  assert.equal(putBack.status, 201); assert.equal(putBack.body.change.fromDate, day(4));
  assert.deepEqual((await request(`/v1/schedule?${range}`, { token: one })).body.days, before.days, 'Put back removes the one-off');
  assert.equal((await request('/v1/schedule/changes?include=sessions', { token: one, body: { expectedRevision: 5, kind: 'putBack', changeId: added.body.change.id }, key: 'put-back-again' })).body.error.code, 'put_back_conflict');
  assert.equal((await request(`/v1/schedule/changes/${putBack.body.change.id}?expectedRevision=5&include=sessions`, { token: one, method: 'DELETE' })).status, 200);
  assert.equal((await request(`/v1/schedule/changes/${added.body.change.id}?expectedRevision=6`, { token: one, method: 'DELETE' })).body.error.code, 'schedule_update_required');
  assert.equal((await request(`/v1/schedule/changes/${added.body.change.id}?expectedRevision=6&include=sessions`, { token: one, method: 'DELETE' })).status, 200);
  const bounded = { expectedRevision: 7, kind: 'shift', fromDate: day(1), days: 1, until: day(1) };
  assert.equal((await request('/v1/schedule/changes', { token: one, body: { ...bounded, until: 'soon' }, key: 'bounded-bad' })).body.error.code, 'invalid_request');
  const overflow = await request('/v1/schedule/changes', { token: one, body: bounded, key: 'bounded' });
  assert.equal(overflow.status, 422); assert.equal(overflow.body.error.code, 'shift_overflow');
  assert.deepEqual(overflow.body.error.details.sessions.map((entry: { date: string; toDate: string }) => [entry.date, entry.toDate]), [[day(1), day(2)]]);
  const later = await request('/v1/schedule/template?include=sessions', { token: one, method: 'PUT', body: { expectedRevision: 7, zone: 'UTC', template: everyDay, effectiveFrom: day(7) } });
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

test('schedule HTTP surface: one-day time changes use a strict body, replay by key, resolve on that date and undo exactly', () => fixture(async ({ request, backend }) => {
  const signup = await request('/api/auth/sign-up/email', { body: await withSignupCode(backend, { name: 'Synthetic member', email: emails[0], password }) });
  assert.equal(signup.status, 200); const token = signup.headers.get('set-auth-token')!; assert.ok(token);
  assert.equal((await request('/v1/me', { token })).status, 200);
  const exercises = (await request('/v1/exercises', { token })).body.items.filter((item: { retired: boolean }) => !item.retired).map((item: { id: string }) => item.id);
  const plan = await request('/v1/plans', { token, key: 'plan-time', body: { name: 'Upper', minutes: 30,
    items: [{ id: 'u1', exerciseId: exercises[0], setTarget: 3, repMin: 8, repMax: 12, targetKg: 10 }] } });
  assert.equal(plan.status, 201);
  const everyDay = [1, 2, 3, 4, 5, 6, 7].map(weekday => ({ weekday, planId: plan.body.id }));
  assert.equal((await request('/v1/schedule/template', { token, method: 'PUT', body: { expectedRevision: 0, zone: 'UTC', template: everyDay } })).status, 200);
  const range = `from=${day(0)}&to=${day(13)}&zone=UTC`;
  const before = (await request(`/v1/schedule?${range}&include=sessions`, { token })).body;

  const body = { expectedRevision: 1, kind: 'time', fromDate: day(2), time: { kind: 'exact', at: '18:30' } };
  assert.equal((await request('/v1/schedule/changes', { token, body })).body.error.code, 'idempotency_key_required');
  for (const [name, invalid] of Object.entries({
    'unknown key': { ...body, toDate: day(3) },
    'missing time': { expectedRevision: 1, kind: 'time', fromDate: day(2) },
    'bad exact time': { ...body, time: { kind: 'exact', at: '25:00' } },
    'bad kind of time': { ...body, time: { kind: 'noon' } },
    'time with extra key': { ...body, time: { kind: 'exact', at: '18:30', zone: 'UTC' } },
    'no revision': { kind: 'time', fromDate: day(2), time: { kind: 'evening' } },
  })) {
    const reply = await request('/v1/schedule/changes', { token, body: invalid, key: `invalid-${name}` });
    assert.equal(reply.status, 422, name); assert.equal(reply.body.error.code, 'invalid_request', name);
  }
  assert.equal((await request(`/v1/schedule?${range}`, { token })).body.revision, 1, 'rejected bodies write nothing');

  const created = await request('/v1/schedule/changes?include=sessions', { token, body, key: 'time-change' });
  assert.equal(created.status, 201); assert.equal(created.body.revision, 2); assert.equal(created.body.change.kind, 'time');
  assert.deepEqual(await request('/v1/schedule/changes?include=sessions', { token, body, key: 'time-change' }).then(reply => [reply.status, reply.body]), [201, created.body],
    'the same key returns the same change');
  const changed = (await request(`/v1/schedule?${range}&include=sessions`, { token })).body;
  const target = changed.days.find((entry: { date: string }) => entry.date === day(2));
  assert.deepEqual(target.time, { kind: 'exact', at: '18:30' }); assert.equal(target.changeId, created.body.change.id); assert.equal(target.movedFrom, undefined);
  assert.deepEqual(changed.days.filter((entry: { date: string }) => entry.date !== day(2)), before.days.filter((entry: { date: string }) => entry.date !== day(2)));

  const moved = await request('/v1/schedule/changes?include=sessions', { token, key: 'move-time', body: { expectedRevision: 2, kind: 'move', fromDate: day(3), toDate: day(4),
    onConflict: 'swap', time: { kind: 'morning' } } });
  assert.equal(moved.status, 201, JSON.stringify(moved.body));
  assert.equal((await request('/v1/schedule/changes?include=sessions', { token, key: 'past-time', body: { expectedRevision: 3, kind: 'time', fromDate: day(-1), time: { kind: 'any' } } })).body.error.code,
    'schedule_date_in_past');
  assert.equal((await request(`/v1/schedule/changes/${moved.body.change.id}?expectedRevision=3`, { token, method: 'DELETE' })).status, 200);
  const undoPath = `/v1/schedule/changes/${created.body.change.id}?expectedRevision=4`;
  const refused = await request(undoPath, { token, method: 'DELETE' });
  assert.deepEqual([refused.status, refused.body.error?.code], [409, 'schedule_update_required']);
  const undo = await request(`${undoPath}&include=sessions`, { token, method: 'DELETE' });
  assert.equal(undo.status, 200); assert.deepEqual(undo.body.removed, created.body.change);
  assert.deepEqual((await request(`/v1/schedule?${range}&include=sessions`, { token })).body.days, before.days, 'undo restores the previous resolution exactly');
}));

test('schedule HTTP surface: build a3811115 needs an update for time changes but can still move a session with a time', () => fixture(async ({ request, backend }) => {
  const signup = await request('/api/auth/sign-up/email', { body: await withSignupCode(backend, { name: 'Synthetic member', email: emails[0], password }) });
  assert.equal(signup.status, 200); const token = signup.headers.get('set-auth-token')!; assert.ok(token);
  assert.equal((await request('/v1/me', { token })).status, 200);
  const exercises = (await request('/v1/exercises', { token })).body.items.filter((item: { retired: boolean }) => !item.retired).map((item: { id: string }) => item.id);
  const plan = await request('/v1/plans', { token, key: 'plan-installed', body: { name: 'Upper', minutes: 30,
    items: [{ id: 'u1', exerciseId: exercises[0], setTarget: 3, repMin: 8, repMax: 12, targetKg: 10 }] } });
  assert.equal(plan.status, 201);
  const everyDay = [1, 2, 3, 4, 5, 6, 7].map(weekday => ({ weekday, planId: plan.body.id }));
  assert.equal((await request('/v1/schedule/template', { token, method: 'PUT', body: { expectedRevision: 0, zone: 'UTC', template: everyDay } })).status, 200);

  // That build's `intentFor` makes the change and `FormResources.changeSchedule` appends the loaded revision and zone.
  // It always sends `zone`, so these literals keep the build's keys and key order.
  const input = { token, key: 'installed-time',
    body: { kind: 'time', fromDate: day(2), time: { kind: 'exact', at: '18:30' }, expectedRevision: 1, zone: 'UTC' } };
  const refused = await request('/v1/schedule/changes', input);
  assert.deepEqual([refused.status, refused.body.error?.code], [409, 'schedule_update_required']);
  const time = await request('/v1/schedule/changes?include=sessions', input);
  assert.equal(time.status, 201, JSON.stringify(time.body));
  assert.deepEqual(Object.keys(time.body).sort(), ['change', 'revision']);
  const { id, createdAt, sessionId, ...stored } = time.body.change;
  assert.ok(id && createdAt);
  assert.equal(sessionId, `t:${day(2)}:${plan.body.id}`);
  assert.deepEqual(stored, { kind: 'time', fromDate: day(2), time: { kind: 'exact', at: '18:30' } });

  const move = await request('/v1/schedule/changes', { token, key: 'installed-move',
    body: { kind: 'move', fromDate: day(3), toDate: day(4), time: { kind: 'evening' }, onConflict: 'swap', expectedRevision: 2, zone: 'UTC' } });
  assert.equal(move.status, 201, JSON.stringify(move.body));
  assert.equal(Object.hasOwn(move.body.change, 'time'), false);
  const days = (await request(`/v1/schedule?from=${day(0)}&to=${day(6)}&zone=UTC`, { token })).body.days as Record<string, unknown>[];
  assert.deepEqual(days.find(entry => entry.date === day(2))!.time, { kind: 'exact', at: '18:30' });
  assert.deepEqual(days.find(entry => entry.date === day(4))!.time, { kind: 'evening' });
  // The installed decoder refuses any other key on a day, so the response must not grow one.
  const known = ['date', 'planId', 'planName', 'status', 'movedFrom', 'time', 'changeId'];
  for (const entry of days) assert.deepEqual(Object.keys(entry).filter(key => !known.includes(key)), []);
}));
