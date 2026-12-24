import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeSchedule, decodeScheduleChangeReceipt, decodeScheduleTemplateReceipt, decodeScheduleUndoReceipt } from './installed-app-decoder.js';
import { httpFixture } from './http-fixture.js';

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

test('an app installed before session ids can still read and change a schedule that uses every newer feature', () => httpFixture(async ({ member, request }) => {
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

  // The updated app uses every newer field and change kind.
  assert.equal((await request('/v1/schedule/template?include=sessions', { token, method: 'PUT',
    body: { expectedRevision: 0, zone: 'UTC', template: everyDay, effectiveFrom: day(1) } })).body.effectiveFrom, day(1));
  revision = 1;
  const added = await change({ kind: 'add', toDate: day(2), planId: extra });
  const skipped = await change({ kind: 'skip', fromDate: day(3) });
  const putBack = await change({ kind: 'putBack', changeId: skipped.change.id });
  await change({ kind: 'time', fromDate: day(2), sessionId: `a:${added.change.id}`, time: { kind: 'evening' } });
  await change({ kind: 'move', fromDate: day(4), toDate: day(5), onConflict: 'swap' });

  const view = await old(), complete = await full();
  assert.equal(complete.effectiveFrom, day(1));
  assert.ok(complete.days.every((entry: { sessionId?: string }) => entry.sessionId), 'the updated app gets a session id on every day');
  assert.deepEqual(view.days.map(entry => [entry.date, entry.planName, entry.status]),
    complete.days.map((entry: { date: string; planName: string; status: string }) => [entry.date, entry.planName, entry.status]), 'no session is hidden from the older app');
  assert.deepEqual(view.changes.map(entry => entry.kind), ['skip', 'time', 'move']);
  assert.equal(view.days.find(entry => entry.date === day(3))!.changeId, undefined, 'it is not offered an undo it could not read');
  assert.ok(complete.changes.some((entry: { id: string }) => entry.id === putBack.change.id));

  // Every write an older app can send answers in a shape it can read.
  const moved = decodeScheduleChangeReceipt(await change({ kind: 'move', fromDate: day(6), toDate: day(7), onConflict: 'shift', zone: 'UTC' }, ''));
  const replayed = await request('/v1/schedule/changes', { token, key: `change-${moved.revision - 1}`,
    body: { expectedRevision: moved.revision - 1, kind: 'move', fromDate: day(6), toDate: day(7), onConflict: 'shift', zone: 'UTC' } });
  assert.deepEqual(decodeScheduleChangeReceipt(replayed.body), moved, 'a repeated request gets the same readable receipt');
  decodeScheduleChangeReceipt(await change({ kind: 'skip', fromDate: day(8) }, ''));
  decodeScheduleChangeReceipt(await change({ kind: 'time', fromDate: day(9), time: { kind: 'morning' } }, ''));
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

test('a date chosen in an older app never reaches another session after a plan is archived', () => httpFixture(async ({ member, request }) => {
  const token = await member();
  const exercises = (await request('/v1/exercises', { token })).body.items.filter((item: { retired: boolean }) => !item.retired).map((item: { id: string }) => item.id);
  const plan = async (name: string) => (await request('/v1/plans', { token, key: `plan-${name}`, body: { name, minutes: 30,
    items: [{ id: `${name}-1`, exerciseId: exercises[0], setTarget: 3, repMin: 8, repMax: 12, targetKg: 10 }] } })).body.id as string;
  const upper = await plan('upper'), lower = await plan('lower'), core = await plan('core');
  const read = async () => decodeSchedule((await request(`/v1/schedule?from=${day(0)}&to=${day(13)}&zone=UTC`, { token })).body);
  const archive = async (id: string) => assert.equal((await request(`/v1/plans/${id}/archive`, { token, key: `archive-${id}`, body: { expectedRevision: 1 } })).status, 200);
  const skip = (expectedRevision: number, fromDate: string, key: string) => request('/v1/schedule/changes', { token, key, body: { kind: 'skip', fromDate, expectedRevision, zone: 'UTC' } });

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
