import test from 'node:test';
import assert from 'node:assert/strict';
import { rejects, scheduleFixture } from './fixture.js';

// Wednesday 2027-03-03 15:00 UTC. Default preferences train three days a week: Monday, Wednesday, Friday.
const week = { from: '2027-03-01', to: '2027-03-14' };
const brief = (days: { date: string; planId: string; status: string; movedFrom?: string }[]) =>
  days.map(day => `${day.date} ${day.status}${day.movedFrom ? ` from ${day.movedFrom}` : ''}`);

test('first read derives a template from training days and the active plan and writes nothing', t => {
  const f = scheduleFixture(t);
  assert.deepEqual(f.service.read(f.one.accountId, week).days, [], 'no plan means an empty template');
  const older = f.createPlan('Older');
  const plan = f.createPlan('Newer');
  f.db.prepare('UPDATE plans SET updated_at=? WHERE id=?').run('2020-01-01T00:00:00.000Z', older.id);
  const view = f.service.read(f.one.accountId, { ...week, zone: 'Europe/London' });
  assert.equal(view.revision, 0); assert.equal(view.derived, true); assert.equal(view.zone, 'Europe/London');
  assert.deepEqual(view.template, [1, 3, 5].map(weekday => ({ weekday, planId: plan.id })));
  assert.deepEqual(brief(view.days), ['2027-03-01 planned', '2027-03-03 planned', '2027-03-05 planned',
    '2027-03-08 planned', '2027-03-10 planned', '2027-03-12 planned']);
  assert.deepEqual(f.scheduleRows(), { documents: 0, revisions: 0 });
  rejects(() => f.service.read(f.one.accountId, { from: '2027-03-01', to: '2027-05-02' }), 422, 'schedule_range_too_large');
  rejects(() => f.service.read(f.one.accountId, { from: '2027-03-02', to: '2027-03-01' }), 422, 'invalid_schedule_range');
  rejects(() => f.service.read(f.one.accountId, { ...week, zone: 'Not/AZone' }), 422, 'invalid_activity_zone');
});

test('move, skip and shift write one revisioned document; undo by removal restores the previous resolution exactly', t => {
  const f = scheduleFixture(t);
  f.createPlan('Upper');
  const base = f.service.read(f.one.accountId, week);
  const move = f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 0, kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-04' }));
  assert.equal(move.revision, 1); assert.deepEqual(f.scheduleRows(), { documents: 1, revisions: 1 });
  const moved = f.service.read(f.one.accountId, week);
  assert.deepEqual(brief(moved.days).slice(1, 2), ['2027-03-04 planned from 2027-03-03']);
  assert.equal(moved.days[1]!.changeId, move.change.id);
  const skip = f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 1, kind: 'skip', fromDate: '2027-03-05' }));
  const skipped = f.service.read(f.one.accountId, week);
  assert.equal(skipped.days[2]!.status, 'skipped', 'a skipped session stays visible');
  const shift = f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 2, kind: 'shift', fromDate: '2027-03-08', days: 2 }));
  const shifted = f.service.read(f.one.accountId, week);
  assert.deepEqual(brief(shifted.days).slice(3), ['2027-03-10 planned from 2027-03-08', '2027-03-12 planned from 2027-03-10', '2027-03-14 planned from 2027-03-12']);
  const strip = (view: typeof base) => ({ days: view.days, template: view.template, zone: view.zone });
  f.within(() => f.service.removeChange(f.one.accountId, shift.change.id, 3));
  assert.deepEqual(strip(f.service.read(f.one.accountId, week)), strip(skipped));
  f.within(() => f.service.removeChange(f.one.accountId, skip.change.id, 4));
  assert.deepEqual(strip(f.service.read(f.one.accountId, week)), strip(moved));
  f.within(() => f.service.removeChange(f.one.accountId, move.change.id, 5));
  assert.deepEqual(strip(f.service.read(f.one.accountId, week)), strip(base));
  assert.deepEqual(f.scheduleRows(), { documents: 1, revisions: 6 }, 'every change and undo keeps its revision');
  rejects(() => f.within(() => f.service.removeChange(f.one.accountId, move.change.id, 6)), 404, 'schedule_change_not_found');
});

test('a move onto an occupied date returns 409 with both choices; swap and shift resolve each', t => {
  const f = scheduleFixture(t);
  f.createPlan('Upper');
  const conflict = { expectedRevision: 0, kind: 'move' as const, fromDate: '2027-03-03', toDate: '2027-03-05' };
  rejects(() => f.within(() => f.service.addChange(f.one.accountId, conflict)), 409, 'schedule_date_occupied', details =>
    assert.deepEqual(details, { date: '2027-03-05', planId: f.service.read(f.one.accountId, week).template[0]!.planId, choices: ['swap', 'shift'] }));
  assert.deepEqual(f.scheduleRows(), { documents: 0, revisions: 0 });
  const swap = f.within(() => f.service.addChange(f.one.accountId, { ...conflict, onConflict: 'swap' }));
  assert.deepEqual(brief(f.service.read(f.one.accountId, week).days).slice(1, 3),
    ['2027-03-03 planned from 2027-03-05', '2027-03-05 planned from 2027-03-03']);
  f.within(() => f.service.removeChange(f.one.accountId, swap.change.id, 1));
  f.within(() => f.service.addChange(f.one.accountId, { ...conflict, expectedRevision: 2, onConflict: 'shift' }));
  assert.deepEqual(brief(f.service.read(f.one.accountId, week).days).slice(1, 4),
    ['2027-03-05 planned from 2027-03-03', '2027-03-06 planned from 2027-03-05', '2027-03-09 planned from 2027-03-08']);
});

test('past dates, missing sessions, same-day and distant moves, stale revisions and finished sessions are rejected', t => {
  const f = scheduleFixture(t);
  const plan = f.createPlan('Upper');
  const add = (input: Parameters<typeof f.service.addChange>[1]) => f.within(() => f.service.addChange(f.one.accountId, input));
  rejects(() => add({ expectedRevision: 0, kind: 'move', fromDate: '2027-03-01', toDate: '2027-03-04' }), 422, 'schedule_date_in_past');
  rejects(() => add({ expectedRevision: 0, kind: 'move', fromDate: '2027-03-05', toDate: '2027-03-02' }), 422, 'schedule_date_in_past');
  rejects(() => add({ expectedRevision: 0, kind: 'skip', fromDate: '2027-03-01' }), 422, 'schedule_date_in_past');
  rejects(() => add({ expectedRevision: 0, kind: 'shift', fromDate: '2027-03-02', days: 1 }), 422, 'schedule_date_in_past');
  rejects(() => add({ expectedRevision: 0, kind: 'move', fromDate: '2027-03-04', toDate: '2027-03-06' }), 409, 'schedule_no_session_on_date');
  rejects(() => add({ expectedRevision: 0, kind: 'move', fromDate: '2027-03-05', toDate: '2027-03-05' }), 422, 'schedule_move_same_date');
  rejects(() => add({ expectedRevision: 0, kind: 'move', fromDate: '2027-03-05', toDate: '2027-05-07' }), 422, 'schedule_move_too_far');
  rejects(() => add({ expectedRevision: 3, kind: 'skip', fromDate: '2027-03-05' }), 409, 'stale_revision', details => assert.deepEqual(details, { revision: 0 }));
  const skip = add({ expectedRevision: 0, kind: 'skip', fromDate: '2027-03-05' });
  rejects(() => add({ expectedRevision: 0, kind: 'skip', fromDate: '2027-03-08' }), 409, 'stale_revision', details => assert.deepEqual(details, { revision: 1 }));
  f.finish(plan.id, '2027-03-03T12:00:00.000Z');
  assert.equal(f.service.read(f.one.accountId, week).days[1]!.status, 'done');
  rejects(() => add({ expectedRevision: 1, kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-04' }), 409, 'schedule_session_finished');
  rejects(() => add({ expectedRevision: 1, kind: 'shift', fromDate: '2027-03-03', days: 1 }), 409, 'schedule_session_finished');
  f.setNow('2027-03-06T09:00:00.000Z');
  rejects(() => f.within(() => f.service.removeChange(f.one.accountId, skip.change.id, 1)), 422, 'schedule_date_in_past');
});

test('archived plans drop out of resolution and their changes have no effect', t => {
  const f = scheduleFixture(t);
  const upper = f.createPlan('Upper'), lower = f.createPlan('Lower');
  f.within(() => f.service.putTemplate(f.one.accountId, { expectedRevision: 0, zone: 'UTC',
    template: [{ weekday: 3, planId: upper.id }, { weekday: 5, planId: lower.id }] }));
  f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 1, kind: 'move', fromDate: '2027-03-05', toDate: '2027-03-06' }));
  f.within(() => f.domain.archivePlan(f.one.accountId, lower.id, lower.revision));
  const view = f.service.read(f.one.accountId, week);
  assert.deepEqual(view.days.map(day => `${day.date} ${day.planName}`), ['2027-03-03 Upper', '2027-03-10 Upper']);
  assert.equal(view.changes.length, 1, 'the change is kept, not rejected');
});

test('civil dates follow the document zone across a clock change and a week boundary', t => {
  // US clocks spring forward at 02:00 on Sunday 2027-03-14 in America/New_York.
  const f = scheduleFixture(t, '2027-03-13T04:30:00.000Z'); // Friday 23:30 EST: still 2027-03-12 locally
  const plan = f.createPlan('Weekend');
  f.within(() => f.service.putTemplate(f.one.accountId, { expectedRevision: 0, zone: 'America/New_York',
    template: [{ weekday: 5, planId: plan.id }, { weekday: 6, planId: plan.id }, { weekday: 7, planId: plan.id }, { weekday: 1, planId: plan.id }] }));
  assert.equal(f.service.read(f.one.accountId, { from: '2027-03-12', to: '2027-03-15' }).today, '2027-03-12');
  // Moving Friday is allowed locally even though UTC already reads Saturday.
  f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 1, kind: 'skip', fromDate: '2027-03-12' }));
  f.finish(plan.id, '2027-03-14T04:30:00.000Z'); // Saturday 23:30 EST
  f.finish(plan.id, '2027-03-15T03:30:00.000Z'); // Sunday 23:30 EDT, after the change
  f.finish(plan.id, '2027-03-15T04:30:00.000Z'); // Monday 00:30 EDT
  f.setNow('2027-03-15T12:00:00.000Z');
  const view = f.service.read(f.one.accountId, { from: '2027-03-12', to: '2027-03-15' });
  assert.deepEqual(view.days.map(day => `${day.date} ${day.status}`),
    ['2027-03-12 skipped', '2027-03-13 done', '2027-03-14 done', '2027-03-15 done']);
  assert.equal(view.today, '2027-03-15');
});

test('streak inputs are identical with and without schedule changes', t => {
  // Streaks count finished workouts only; the schedule writes nothing those reads use.
  const f = scheduleFixture(t);
  const plan = f.createPlan('Upper');
  f.finish(plan.id, '2027-02-22T10:00:00.000Z'); f.finish(plan.id, '2027-03-01T10:00:00.000Z');
  const tables = ['workout_sessions', 'session_occurrences', 'performed_sets', 'plans', 'plan_revisions'];
  const snapshot = () => ({ stats: f.domain.stats(f.one.accountId), history: f.domain.history(f.one.accountId, 50),
    rows: Object.fromEntries(tables.map(table => [table, f.db.prepare(`SELECT * FROM ${table} WHERE account_id=? ORDER BY rowid`).all(f.one.accountId)])) });
  const before = snapshot();
  const move = f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 0, kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-04' }));
  f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 1, kind: 'skip', fromDate: '2027-03-05' }));
  f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 2, kind: 'shift', fromDate: '2027-03-08', days: 7 }));
  assert.deepEqual(snapshot(), before);
  f.within(() => f.service.removeChange(f.one.accountId, move.change.id, 3));
  assert.deepEqual(snapshot(), before);
});

test('schedules are per account', t => {
  const f = scheduleFixture(t);
  f.createPlan('Upper'); f.createPlan('Other', undefined, f.two);
  f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 0, kind: 'skip', fromDate: '2027-03-05' }));
  assert.equal(f.service.read(f.two.accountId, week).revision, 0);
  assert.equal(f.service.read(f.two.accountId, week).days.every(day => day.status === 'planned'), true);
  assert.deepEqual(f.scheduleRows(f.two.accountId), { documents: 0, revisions: 0 });
});

test('a one-day time change writes one revision, reads back on that date only, and undo restores the previous resolution exactly', t => {
  const f = scheduleFixture(t);
  f.createPlan('Upper');
  const base = f.service.read(f.one.accountId, week);
  const evening = { kind: 'evening' } as const;
  const time = f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 0, kind: 'time', fromDate: '2027-03-05', time: evening }));
  assert.equal(time.revision, 1); assert.deepEqual(time.change.kind, 'time');
  assert.deepEqual(f.scheduleRows(), { documents: 1, revisions: 1 });
  const changed = f.service.read(f.one.accountId, week);
  assert.deepEqual(changed.days[2]!.time, evening, 'only the changed date takes the time');
  assert.equal(changed.days[2]!.changeId, time.change.id);
  assert.equal(changed.days[2]!.movedFrom, undefined);
  assert.equal(changed.days[5]!.time, undefined, 'the following Friday keeps the template');
  assert.deepEqual(changed.changes, [time.change]);
  const exact = f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 1, kind: 'time', fromDate: '2027-03-05', time: { kind: 'exact', at: '06:45' } }));
  assert.deepEqual(f.service.read(f.one.accountId, week).days[2]!.time, { kind: 'exact', at: '06:45' });
  f.within(() => f.service.removeChange(f.one.accountId, exact.change.id, 2));
  assert.deepEqual(f.service.read(f.one.accountId, week).days, changed.days, 'undoing the latest time change restores the previous resolution');
  f.within(() => f.service.removeChange(f.one.accountId, time.change.id, 3));
  const strip = (view: typeof base) => ({ days: view.days, template: view.template, zone: view.zone });
  assert.deepEqual(strip(f.service.read(f.one.accountId, week)), strip(base));
  assert.deepEqual(f.scheduleRows(), { documents: 1, revisions: 4 });
});

test('a move can carry a time and undo restores the date and the time together', t => {
  const f = scheduleFixture(t);
  f.createPlan('Upper');
  const base = f.service.read(f.one.accountId, week);
  const move = f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 0, kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-04',
    time: { kind: 'exact', at: '19:00' } }));
  const moved = f.service.read(f.one.accountId, week).days[1]!;
  assert.deepEqual([moved.date, moved.movedFrom, moved.time], ['2027-03-04', '2027-03-03', { kind: 'exact', at: '19:00' }]);
  f.within(() => f.service.removeChange(f.one.accountId, move.change.id, 1));
  assert.deepEqual(f.service.read(f.one.accountId, week).days, base.days);
});

test('a time change on a past date, an empty date or a finished session is rejected like every other kind', t => {
  const f = scheduleFixture(t);
  const plan = f.createPlan('Upper');
  const add = (input: Parameters<typeof f.service.addChange>[1]) => f.within(() => f.service.addChange(f.one.accountId, input));
  const time = { kind: 'morning' } as const;
  rejects(() => add({ expectedRevision: 0, kind: 'time', fromDate: '2027-03-01', time }), 422, 'schedule_date_in_past');
  rejects(() => add({ expectedRevision: 0, kind: 'time', fromDate: '2027-03-04', time }), 409, 'schedule_no_session_on_date');
  rejects(() => add({ expectedRevision: 2, kind: 'time', fromDate: '2027-03-05', time }), 409, 'stale_revision');
  assert.deepEqual(f.scheduleRows(), { documents: 0, revisions: 0 }, 'a rejected change writes nothing');
  f.finish(plan.id, '2027-03-03T12:00:00.000Z');
  rejects(() => add({ expectedRevision: 0, kind: 'time', fromDate: '2027-03-03', time }), 409, 'schedule_session_finished');
  const skip = add({ expectedRevision: 0, kind: 'skip', fromDate: '2027-03-05' });
  rejects(() => add({ expectedRevision: 1, kind: 'time', fromDate: '2027-03-05', time }), 409, 'schedule_no_session_on_date');
  f.setNow('2027-03-06T09:00:00.000Z');
  const next = add({ expectedRevision: 1, kind: 'time', fromDate: '2027-03-08', time });
  assert.equal(next.change.kind, 'time', 'a time change on a future date still works after the clock moves');
  rejects(() => f.within(() => f.service.removeChange(f.one.accountId, skip.change.id, 2)), 422, 'schedule_date_in_past');
});

test('a time change over the stored change limit is refused', t => {
  const f = scheduleFixture(t);
  f.createPlan('Upper');
  const many = Array.from({ length: 200 }, (_, index) => ({ id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    createdAt: '2027-03-01T00:00:00.000Z', kind: 'time', fromDate: '2027-03-08', time: { kind: index % 2 ? 'morning' : 'evening' } }));
  const planId = f.service.read(f.one.accountId, week).template[0]!.planId;
  f.db.prepare('INSERT INTO documents VALUES (?,?,1,?)').run(f.one.accountId, 'schedule', JSON.stringify({ zone: 'UTC',
    template: [{ weekday: 1, planId }], changes: many }));
  rejects(() => f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 1, kind: 'time', fromDate: '2027-03-08', time: { kind: 'any' } })),
    422, 'schedule_change_limit');
});

test('a stored document written before the time kind existed decodes and resolves byte-identically', t => {
  const f = scheduleFixture(t);
  const plan = f.createPlan('Upper');
  const legacy = JSON.stringify({ zone: 'UTC', template: [{ weekday: 1, planId: plan.id, time: { kind: 'morning' } }, { weekday: 3, planId: plan.id }, { weekday: 5, planId: plan.id }],
    changes: [
      { id: '00000000-0000-4000-8000-000000000001', createdAt: '2027-03-02T08:00:00.000Z', kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-04' },
      { id: '00000000-0000-4000-8000-000000000002', createdAt: '2027-03-02T08:00:01.000Z', kind: 'skip', fromDate: '2027-03-05' },
      { id: '00000000-0000-4000-8000-000000000003', createdAt: '2027-03-02T08:00:02.000Z', kind: 'shift', fromDate: '2027-03-08', days: 1 },
      { id: '00000000-0000-4000-8000-000000000004', createdAt: '2027-03-02T08:00:03.000Z', kind: 'move', fromDate: '2027-03-11', toDate: '2027-03-13', onConflict: 'swap' },
    ] });
  f.db.prepare('INSERT INTO documents VALUES (?,?,4,?)').run(f.one.accountId, 'schedule', legacy);
  const view = f.service.read(f.one.accountId, week);
  assert.equal(view.revision, 4); assert.equal(view.derived, false);
  assert.equal(JSON.stringify(view.changes), JSON.stringify(JSON.parse(legacy).changes), 'stored changes round-trip without gaining a time key');
  assert.equal(JSON.stringify(view.template), JSON.stringify(JSON.parse(legacy).template));
  // Golden recorded from the resolver at the commit before the time kind was added (same document, plan id normalised).
  assert.equal(JSON.stringify(view.days.map(day => ({ ...day, planId: 'P' }))),
    '[{"date":"2027-03-01","planId":"P","planName":"Upper","status":"planned","time":{"kind":"morning"}},' +
    '{"date":"2027-03-04","planId":"P","planName":"Upper","status":"planned","movedFrom":"2027-03-03","changeId":"00000000-0000-4000-8000-000000000001"},' +
    '{"date":"2027-03-05","planId":"P","planName":"Upper","status":"skipped","changeId":"00000000-0000-4000-8000-000000000002"},' +
    '{"date":"2027-03-09","planId":"P","planName":"Upper","status":"planned","movedFrom":"2027-03-08","time":{"kind":"morning"},"changeId":"00000000-0000-4000-8000-000000000003"},' +
    '{"date":"2027-03-11","planId":"P","planName":"Upper","status":"planned","movedFrom":"2027-03-12","changeId":"00000000-0000-4000-8000-000000000004"},' +
    '{"date":"2027-03-13","planId":"P","planName":"Upper","status":"planned","movedFrom":"2027-03-10","changeId":"00000000-0000-4000-8000-000000000004"}]');
  // A new time change appends to the legacy document without disturbing the earlier changes.
  const time = f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 4, kind: 'time', fromDate: '2027-03-09', time: { kind: 'afternoon' } }));
  const after = f.service.read(f.one.accountId, week);
  assert.deepEqual(after.changes.slice(0, 4), view.changes);
  assert.equal(after.changes[4]!.id, time.change.id);
  assert.deepEqual(after.days.map(day => day.date), view.days.map(day => day.date));
});
