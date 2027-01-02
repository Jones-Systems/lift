import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeSchedule, decodeScheduleChangeReceipt, decodeScheduleTemplateReceipt, decodeScheduleUndoReceipt } from './installed-app-decoder.js';
import { httpFixture } from './http-fixture.js';

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

test('the c3cada89 app can read and change a schedule that uses every newer feature', t => httpFixture(async ({ member, request }) => {
  const token = await member();
  const exercises = (await request('/v1/exercises', { token })).body.items.filter((item: { retired: boolean }) => !item.retired).map((item: { id: string }) => item.id);
  const plan = async (name: string) => (await request('/v1/plans', { token, key: `plan-${name}`, body: { name, minutes: 30,
    items: [{ id: `${name}-1`, exerciseId: exercises[0], setTarget: 3, repMin: 8, repMax: 12, targetKg: 10 }] } })).body.id as string;
  const upper = await plan('upper'), extra = await plan('extra');
  const everyDay = [1, 2, 3, 4, 5, 6, 7].map(weekday => ({ weekday, planId: upper }));
  const range = `from=${day(0)}&to=${day(13)}&zone=UTC`;
  let revision = 0;
  const change = async (body: Record<string, unknown>, query = '?include=sessions') => {
    const reply = await request(`/v1/schedule/changes${query}`, { token, body: { expectedRevision: revision, ...body }, key: `change-${revision}` });
    assert.equal(reply.status, 201, JSON.stringify(reply.body)); revision = reply.body.revision;
    return reply.body;
  };
  const old = async () => decodeSchedule((await request(`/v1/schedule?${range}`, { token })).body);
  const full = async () => (await request(`/v1/schedule?${range}&include=sessions`, { token })).body;
  const updateRequired = (reply: { status: number; body: { error?: { code: string } } }) =>
    assert.deepEqual([reply.status, reply.body.error?.code], [409, 'schedule_update_required']);

  // The updated app uses every newer field and change kind.
  assert.equal((await request('/v1/schedule/template?include=sessions', { token, method: 'PUT',
    body: { expectedRevision: 0, zone: 'UTC', template: everyDay, effectiveFrom: day(1) } })).body.effectiveFrom, day(1));
  revision = 1;

  // A timed move stays undoable. The older decoder accepts its time only on the day.
  const move = { kind: 'move', fromDate: day(4), toDate: day(5), onConflict: 'swap', time: { kind: 'exact', at: '18:30' } };
  const created = await change(move, '');
  const replay = await request('/v1/schedule/changes?include=sessions', { token, key: 'change-1', body: { expectedRevision: 1, ...move } });
  assert.equal(replay.status, 201);
  const { sessionId, time, ...legacyMove } = replay.body.change;
  assert.equal(sessionId, `t:${move.fromDate}:${upper}`);
  assert.deepEqual(time, move.time);
  assert.deepEqual((await full()).changes, [replay.body.change]);
  await t.test('timed move receipt', () => {
    assert.deepEqual(decodeScheduleChangeReceipt(created), { revision, change: legacyMove });
  });
  await t.test('timed move in GET /v1/schedule', async () => {
    const view = await old(), moved = view.days.find(entry => entry.date === move.toDate)!;
    assert.deepEqual(view.changes, [legacyMove]);
    assert.deepEqual(moved.time, move.time);
    assert.equal(moved.changeId, legacyMove.id);
  });
  const undoMove = `/v1/schedule/changes/${legacyMove.id}?expectedRevision=${revision}`;
  const removed = await request(undoMove, { token, method: 'DELETE', key: 'undo-move' });
  assert.equal(removed.status, 200);
  revision = removed.body.revision;
  await t.test('timed move undo receipt', () => {
    assert.deepEqual(decodeScheduleUndoReceipt(removed.body), { revision, removed: legacyMove });
  });
  const fullUndo = await request(`${undoMove}&include=sessions`, { token, method: 'DELETE', key: 'undo-move' });
  assert.deepEqual(fullUndo.body, { revision, removed: replay.body.change });

  const newerChange = async (body: Record<string, unknown>) => {
    const input = { token, key: `change-${revision}`, body: { expectedRevision: revision, ...body } };
    await t.test(`${body.kind} requires an update before writing`, async () => {
      const before = await full();
      updateRequired(await request('/v1/schedule/changes', input));
      assert.deepEqual(await full(), before, 'the refused write leaves the schedule unchanged');
    });
    const receipt = await change(body);
    const after = await full();
    assert.deepEqual(after.changes.at(-1), receipt.change);
    await t.test(`${body.kind} is omitted from GET and cannot be replayed or undone`, async () => {
      const view = await old();
      assert.ok(!view.changes.some(entry => entry.id === receipt.change.id));
      assert.ok(!view.days.some(entry => entry.changeId === receipt.change.id));
      updateRequired(await request('/v1/schedule/changes', input));
      updateRequired(await request(`/v1/schedule/changes/${receipt.change.id}?expectedRevision=${revision}`, { token, method: 'DELETE' }));
      assert.deepEqual(await full(), after, 'neither replay nor refused undo changes the schedule');
    });
    return receipt.change;
  };
  // Until the saved week starts tomorrow, today can hold a suggested session of the same plan, so match the date as well.
  const isOneOff = (entry: { date: string; planId: string }) => entry.date === day(2) && entry.planId === extra;
  const added = await newerChange({ kind: 'add', toDate: day(2), planId: extra });
  assert.equal((await old()).days.find(isOneOff)!.changeId, undefined);
  const skipped = await change({ kind: 'skip', fromDate: day(3) });
  const putBack = await newerChange({ kind: 'putBack', changeId: skipped.change.id });
  const timed = await newerChange({ kind: 'time', fromDate: day(2), sessionId: `a:${added.id}`, time: { kind: 'evening' } });
  await change({ kind: 'move', fromDate: day(4), toDate: day(5), onConflict: 'swap' });

  const view = await old(), complete = await full();
  assert.equal(complete.effectiveFrom, day(1));
  assert.ok(complete.days.every((entry: { sessionId?: string }) => entry.sessionId), 'the updated app gets a session id on every day');
  assert.deepEqual(view.days.map(entry => [entry.date, entry.planName, entry.status]),
    complete.days.map((entry: { date: string; planName: string; status: string }) => [entry.date, entry.planName, entry.status]), 'no session is hidden from the older app');
  assert.deepEqual(view.changes.map(entry => entry.kind), ['skip', 'move']);
  const oneOff = view.days.find(isOneOff)!;
  assert.deepEqual(oneOff.time, { kind: 'evening' });
  assert.equal(oneOff.changeId, undefined);
  assert.equal(view.days.find(entry => entry.date === day(3))!.changeId, undefined, 'it is not offered an undo it could not read');
  assert.deepEqual(complete.changes.slice(0, 4), [added, skipped.change, putBack, timed]);
  assert.equal(complete.days.find(isOneOff).changeId, timed.id);

  // Every write an older app can send answers in a shape it can read.
  const moved = decodeScheduleChangeReceipt(await change({ kind: 'move', fromDate: day(6), toDate: day(7), onConflict: 'shift', zone: 'UTC' }, ''));
  const replayed = await request('/v1/schedule/changes', { token, key: `change-${moved.revision - 1}`,
    body: { expectedRevision: moved.revision - 1, kind: 'move', fromDate: day(6), toDate: day(7), onConflict: 'shift', zone: 'UTC' } });
  assert.deepEqual(decodeScheduleChangeReceipt(replayed.body), moved, 'a repeated request gets the same readable receipt');
  decodeScheduleChangeReceipt(await change({ kind: 'skip', fromDate: day(8) }, ''));
  const last = decodeScheduleChangeReceipt(await change({ kind: 'shift', fromDate: day(10), days: 1 }, ''));
  const older = await request(`/v1/schedule/changes/${moved.change.id}?expectedRevision=${revision}`, { token, method: 'DELETE' });
  assert.deepEqual([older.status, older.body.error.code], [409, 'schedule_undo_not_latest']);
  const undone = await request(`/v1/schedule/changes/${last.change.id}?expectedRevision=${revision}`, { token, method: 'DELETE' });
  assert.equal(decodeScheduleUndoReceipt(undone.body).removed.id, last.change.id);
  const saved = await request('/v1/schedule/template', { token, method: 'PUT', body: { expectedRevision: undone.body.revision, zone: 'UTC', template: everyDay } });
  assert.equal(decodeScheduleTemplateReceipt(saved.body).template.length, 7);
  await old();

  // It cannot say which of two sessions it means, nor see that a weekly plan is waiting, so neither is guessed.
  const both = await request('/v1/schedule/changes', { token, key: 'ambiguous', body: { expectedRevision: saved.body.revision, kind: 'skip', fromDate: day(2), zone: 'UTC' } });
  assert.deepEqual([both.status, both.body.error.code], [409, 'schedule_session_ambiguous']);
  const waiting = await request('/v1/schedule/template?include=sessions', { token, method: 'PUT',
    body: { expectedRevision: saved.body.revision, zone: 'UTC', template: everyDay.slice(0, 3), effectiveFrom: day(9) } });
  const before = (await old()).days.filter(entry => entry.date < day(9));
  const edited = await request('/v1/schedule/template', { token, method: 'PUT', body: { expectedRevision: waiting.body.revision, zone: 'UTC', template: everyDay.slice(0, 2) } });
  assert.equal(edited.status, 200);
  assert.deepEqual((await old()).days.filter(entry => entry.date < day(9)), before, 'editing the waiting plan does not start it early');
  assert.equal((await full()).effectiveFrom, day(9));

  assert.equal((await request(`/v1/schedule?${range}&include=everything`, { token })).body.error.code, 'invalid_request');
}));

test('a date chosen in an older app never reaches another session after a plan is archived', () => httpFixture(async ({ backend, member, request }) => {
  const token = await member();
  const exercises = (await request('/v1/exercises', { token })).body.items.filter((item: { retired: boolean }) => !item.retired).map((item: { id: string }) => item.id);
  const plan = async (name: string) => (await request('/v1/plans', { token, key: `plan-${name}`, body: { name, minutes: 30,
    items: [{ id: `${name}-1`, exerciseId: exercises[0], setTarget: 3, repMin: 8, repMax: 12, targetKg: 10 }] } })).body.id as string;
  const upper = await plan('upper'), lower = await plan('lower'), core = await plan('core');
  const read = async () => decodeSchedule((await request(`/v1/schedule?from=${day(0)}&to=${day(13)}&zone=UTC`, { token })).body);
  const archive = async (id: string) => assert.equal((await request(`/v1/plans/${id}/archive`, { token, key: `archive-${id}`, body: { expectedRevision: 1 } })).status, 200);
  const skip = (expectedRevision: number, fromDate: string, key: string) => request('/v1/schedule/changes', { token, key, body: { kind: 'skip', fromDate, expectedRevision, zone: 'UTC' } });

  // Make core unambiguously newest even if the plans were created in the same millisecond.
  backend.db.prepare('UPDATE plans SET updated_at=? WHERE id IN (?, ?)').run('2020-01-01T00:00:00.000Z', upper, lower);
  // Nothing is saved yet: the suggested week follows the newest plan.
  const suggested = await read(), chosen = suggested.days.find(entry => entry.date > day(0))!;
  assert.equal(chosen.planId, core);
  await archive(core);
  const stale = await skip(suggested.revision, chosen.date, 'suggested');
  assert.deepEqual([stale.status, stale.body.error.code], [409, 'stale_revision']);
  assert.equal((await skip(0, chosen.date, 'zero')).body.error.code, 'stale_revision', 'an app that loaded before this server has to load again');
  assert.ok((await read()).days.every(entry => entry.status === 'planned'));

  const saved = await request('/v1/schedule/template?include=sessions', { token, method: 'PUT', body: { expectedRevision: 0, zone: 'UTC',
    template: [1, 2, 3, 4, 5, 6, 7].map(weekday => ({ weekday, planId: lower })) } });
  await request('/v1/schedule/changes?include=sessions', { token, key: 'extra', body: { expectedRevision: saved.body.revision, kind: 'add', toDate: day(2), planId: upper } });
  const shared = await read();
  assert.equal((await skip(shared.revision, day(2), 'shared')).body.error.code, 'schedule_session_ambiguous');
  await archive(lower);
  assert.equal((await skip(shared.revision, day(2), 'shared')).body.error.code, 'stale_revision');
  assert.deepEqual((await read()).days.map(entry => [entry.planId, entry.status]), [[upper, 'planned']]);
}));
