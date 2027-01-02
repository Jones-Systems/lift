import test from 'node:test';
import assert from 'node:assert/strict';
import { installedAppView } from '../../src/schedule/installed-app.js';
import { createScheduleService } from '../../src/schedule/service.js';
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
  assert.deepEqual(brief(view.days), ['2027-03-03 planned', '2027-03-05 planned',
    '2027-03-08 planned', '2027-03-10 planned', '2027-03-12 planned']);
  assert.deepEqual(f.scheduleRows(), { documents: 0, revisions: 0 });
  rejects(() => f.service.read(f.one.accountId, { from: '2027-03-01', to: '2027-05-02' }), 422, 'schedule_range_too_large');
  rejects(() => f.service.read(f.one.accountId, { from: '2027-03-02', to: '2027-03-01' }), 422, 'invalid_schedule_range');
  rejects(() => f.service.read(f.one.accountId, { ...week, zone: 'Not/AZone' }), 422, 'invalid_activity_zone');
});

test('a shift at revision zero cannot move a replacement suggestion after the original plan is archived', t => {
  const f = scheduleFixture(t), account = f.one.accountId;
  const fallback = f.createPlan('Fallback'), original = f.createPlan('Original');
  f.db.prepare('UPDATE plans SET updated_at=? WHERE id=?').run('2020-01-01T00:00:00.000Z', fallback.id);
  const loaded = f.service.read(account, week);
  assert.equal(loaded.revision, 0);
  assert.equal(loaded.days[0]!.planId, original.id);
  f.within(() => f.domain.archivePlan(account, original.id, original.revision));
  const read = () => f.service.read(account, week, { http: true });
  const replacement = read();
  assert.equal(replacement.days[0]!.planId, fallback.id);
  const shift = (expectedRevision: number) => f.within(() => f.service.addChange(account,
    { kind: 'shift', fromDate: '2027-03-03', days: 1, expectedRevision }, { http: true }));
  rejects(() => shift(loaded.revision), 409, 'stale_revision');
  assert.deepEqual(read(), replacement);
  shift(replacement.revision);
  assert.equal(read().days.find(day => day.date === '2027-03-04')?.movedFrom, '2027-03-03');
});

test('move, skip and shift write one revisioned document; undo by removal restores the previous resolution exactly', t => {
  const f = scheduleFixture(t, undefined, '2027-01-01T00:00:00.000Z');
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
  const f = scheduleFixture(t, undefined, '2027-01-01T00:00:00.000Z');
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
  const f = scheduleFixture(t, undefined, '2027-01-01T00:00:00.000Z');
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
  const view = f.service.read(f.one.accountId, { ...week, from: '2027-03-02' });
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
  f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 0, kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-04' }));
  f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 1, kind: 'skip', fromDate: '2027-03-05' }));
  const shift = f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 2, kind: 'shift', fromDate: '2027-03-08', days: 7 }));
  assert.deepEqual(snapshot(), before);
  f.within(() => f.service.removeChange(f.one.accountId, shift.change.id, 3));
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
  const f = scheduleFixture(t, undefined, '2027-01-01T00:00:00.000Z');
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
  const f = scheduleFixture(t, undefined, '2027-01-01T00:00:00.000Z');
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
  const f = scheduleFixture(t, undefined, '2027-01-01T00:00:00.000Z');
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
  // What installed apps receive. Golden recorded from the resolver at the commit before the time kind was added (same document, plan id normalised).
  assert.equal(JSON.stringify(installedAppView(view).days.map(day => ({ ...day, planId: 'P' }))),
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

const mondayWednesdayFriday = (f: ReturnType<typeof scheduleFixture>, planId: string) =>
  f.within(() => f.service.putTemplate(f.one.accountId, { expectedRevision: 0, zone: 'UTC', template: [1, 3, 5].map(weekday => ({ weekday, planId })) }));
const strip = (view: { days: unknown; template: unknown }) => ({ days: view.days, template: view.template });

test('a one-off add puts a session on one date without changing the template, and undo removes it exactly', t => {
  const f = scheduleFixture(t);
  const upper = f.createPlan('Upper'), extra = f.createPlan('Extra');
  mondayWednesdayFriday(f, upper.id);
  const before = f.service.read(f.one.accountId, week);
  const add = f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 1, kind: 'add', toDate: '2027-03-06', planId: extra.id }));
  assert.deepEqual(Object.keys(add.change).sort(), ['createdAt', 'id', 'kind', 'planId', 'toDate']);
  const added = f.service.read(f.one.accountId, week);
  assert.deepEqual(added.template, before.template, 'the weekly template is unchanged');
  assert.deepEqual(added.days.find(day => day.date === '2027-03-06'),
    { date: '2027-03-06', sessionId: `a:${add.change.id}`, planId: extra.id, planName: 'Extra', status: 'planned', changeId: add.change.id, added: true });
  assert.equal(added.days.filter(day => day.added).length, 1, 'only that date, not every Saturday');
  // Later changes treat the one-off like any other session.
  const skip = f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 2, kind: 'skip', fromDate: '2027-03-06' }));
  assert.equal(f.service.read(f.one.accountId, week).days.find(day => day.date === '2027-03-06')!.status, 'skipped');
  f.within(() => f.service.removeChange(f.one.accountId, skip.change.id, 3));
  f.within(() => f.service.removeChange(f.one.accountId, add.change.id, 4));
  assert.deepEqual(strip(f.service.read(f.one.accountId, week)), strip(before), 'undo restores the previous week exactly');
});

test('a one-off add onto an occupied day keeps both sessions, existing first then by creation', t => {
  const f = scheduleFixture(t);
  const upper = f.createPlan('Upper'), extra = f.createPlan('Extra'), mobility = f.createPlan('Mobility'), archived = f.createPlan('Archived');
  f.within(() => f.domain.archivePlan(f.one.accountId, archived.id, archived.revision));
  mondayWednesdayFriday(f, upper.id);
  const add = (input: Parameters<typeof f.service.addChange>[1]) => f.within(() => f.service.addChange(f.one.accountId, input));
  add({ expectedRevision: 1, kind: 'add', toDate: '2027-03-05', planId: mobility.id });
  add({ expectedRevision: 2, kind: 'add', toDate: '2027-03-05', planId: extra.id });
  const friday = () => f.service.read(f.one.accountId, week).days.filter(day => day.date === '2027-03-05').map(day => day.planName);
  assert.deepEqual(friday(), ['Upper', 'Mobility', 'Extra']);
  // A move onto Friday still asks, and a skip on Friday has to name its session.
  rejects(() => add({ expectedRevision: 3, kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-05' }), 409, 'schedule_date_occupied');
  rejects(() => add({ expectedRevision: 3, kind: 'skip', fromDate: '2027-03-05' }), 409, 'schedule_session_ambiguous');
  add({ expectedRevision: 3, kind: 'skip', fromDate: '2027-03-05', sessionId: `t:2027-03-05:${upper.id}` });
  assert.deepEqual(f.service.read(f.one.accountId, week).days.filter(day => day.date === '2027-03-05').map(day => `${day.planName} ${day.status}`),
    ['Upper skipped', 'Mobility planned', 'Extra planned']);
  rejects(() => add({ expectedRevision: 4, kind: 'add', toDate: '2027-03-02', planId: upper.id }), 422, 'schedule_date_in_past');
  rejects(() => add({ expectedRevision: 4, kind: 'add', toDate: '2027-03-06', planId: archived.id }), 409, 'plan_archived');
  rejects(() => add({ expectedRevision: 4, kind: 'add', toDate: '2027-03-06', planId: 'no-such-plan' }), 422, 'unknown_schedule_plan');
  rejects(() => add({ expectedRevision: 4, kind: 'add', toDate: '2028-03-04', planId: upper.id }), 422, 'schedule_add_too_far');
  add({ expectedRevision: 4, kind: 'add', toDate: '2028-03-03', planId: upper.id }); // exactly 366 days ahead
  // Archiving the one-off's plan later drops it from resolution without rejecting the read.
  f.within(() => f.domain.archivePlan(f.one.accountId, extra.id, extra.revision));
  assert.deepEqual(friday(), ['Upper', 'Mobility']);
});

test('a shift with until moves only sessions up to that date; without it every later session moves', t => {
  const f = scheduleFixture(t, undefined, '2027-01-01T00:00:00.000Z');
  const plan = f.createPlan('Upper');
  mondayWednesdayFriday(f, plan.id);
  const add = (input: Parameters<typeof f.service.addChange>[1]) => f.within(() => f.service.addChange(f.one.accountId, input));
  const base = f.service.read(f.one.accountId, week);
  // Wednesday and Friday move one day and stay on or before Saturday's bound.
  const bounded = add({ expectedRevision: 1, kind: 'shift', fromDate: '2027-03-03', days: 1, until: '2027-03-06' });
  assert.equal(bounded.change.kind === 'shift' && bounded.change.until, '2027-03-06');
  assert.deepEqual(brief(f.service.read(f.one.accountId, week).days), ['2027-03-01 planned',
    '2027-03-04 planned from 2027-03-03', '2027-03-06 planned from 2027-03-05', '2027-03-08 planned', '2027-03-10 planned', '2027-03-12 planned']);
  f.within(() => f.service.removeChange(f.one.accountId, bounded.change.id, 2));
  assert.deepEqual(f.service.read(f.one.accountId, week).days, base.days, 'undo restores the week exactly');
  add({ expectedRevision: 3, kind: 'shift', fromDate: '2027-03-03', days: 1 });
  assert.deepEqual(brief(f.service.read(f.one.accountId, week).days).slice(4), ['2027-03-11 planned from 2027-03-10', '2027-03-13 planned from 2027-03-12']);
});

test('a bounded shift that would push a session past until is refused with every affected session and changes nothing', t => {
  const f = scheduleFixture(t);
  const plan = f.createPlan('Upper');
  mondayWednesdayFriday(f, plan.id);
  const add = (input: Parameters<typeof f.service.addChange>[1]) => f.within(() => f.service.addChange(f.one.accountId, input));
  type Overflow = { sessions: { date: string; toDate: string }[] };
  const moves = (details: unknown) => (details as Overflow).sessions.map(entry => `${entry.date}>${entry.toDate}`);
  rejects(() => add({ expectedRevision: 1, kind: 'shift', fromDate: '2027-03-05', days: 1, until: '2027-03-04' }), 422, 'schedule_shift_until_before_start');
  rejects(() => add({ expectedRevision: 1, kind: 'shift', fromDate: '2027-03-05', days: 1, until: '2028-03-06' }), 422, 'schedule_shift_until_too_far');
  rejects(() => add({ expectedRevision: 1, kind: 'shift', fromDate: '2027-03-05', days: 1, until: '2027-03-0x' } as never), 422, 'invalid_activity_date');
  rejects(() => add({ expectedRevision: 1, kind: 'shift', fromDate: '2027-03-03', days: 2, until: '2027-03-08' }), 422, 'shift_overflow', details =>
    assert.deepEqual(details, { until: '2027-03-08', sessions: [
      { sessionId: `t:2027-03-08:${plan.id}`, date: '2027-03-08', planId: plan.id, originDate: '2027-03-08', toDate: '2027-03-10' }] }));
  rejects(() => add({ expectedRevision: 1, kind: 'shift', fromDate: '2027-03-03', days: 7, until: '2027-03-08' }), 422, 'shift_overflow', details =>
    assert.deepEqual(moves(details), ['2027-03-03>2027-03-10', '2027-03-05>2027-03-12', '2027-03-08>2027-03-15']));
  assert.deepEqual(f.scheduleRows(), { documents: 1, revisions: 1 }, 'nothing was written');
  // A same-day bound with no room is refused too; the unbounded shift is the way to move later weeks.
  rejects(() => add({ expectedRevision: 1, kind: 'shift', fromDate: '2027-03-10', days: 1, until: '2027-03-10' }), 422, 'shift_overflow', details =>
    assert.deepEqual(moves(details), ['2027-03-10>2027-03-11']));
  add({ expectedRevision: 1, kind: 'shift', fromDate: '2027-03-10', days: 1 });
});

test('Put back restores a skipped session or removes a one-off, as its own undoable change', t => {
  const f = scheduleFixture(t);
  const upper = f.createPlan('Upper'), extra = f.createPlan('Extra');
  mondayWednesdayFriday(f, upper.id);
  const add = (input: Parameters<typeof f.service.addChange>[1]) => f.within(() => f.service.addChange(f.one.accountId, input));
  const before = f.service.read(f.one.accountId, week);
  const skip = add({ expectedRevision: 1, kind: 'skip', fromDate: '2027-03-05' });
  const skipped = f.service.read(f.one.accountId, week);
  const putBack = add({ expectedRevision: 2, kind: 'putBack', changeId: skip.change.id });
  assert.deepEqual(Object.keys(putBack.change).sort(), ['changeId', 'createdAt', 'fromDate', 'id', 'kind']);
  assert.equal(putBack.change.kind === 'putBack' && putBack.change.fromDate, '2027-03-05');
  const restored = f.service.read(f.one.accountId, week);
  assert.deepEqual(restored.days.find(day => day.date === '2027-03-05'),
    { date: '2027-03-05', sessionId: `t:2027-03-05:${upper.id}`, planId: upper.id, planName: 'Upper', status: 'planned', changeId: putBack.change.id });
  assert.equal(restored.changes.length, 2, 'the skip stays in history; Put back is a new change');
  f.within(() => f.service.removeChange(f.one.accountId, putBack.change.id, 3));
  assert.deepEqual(strip(f.service.read(f.one.accountId, week)), strip(skipped), 'undoing Put back skips the session again exactly');

  const oneOff = add({ expectedRevision: 4, kind: 'add', toDate: '2027-03-06', planId: extra.id });
  const removal = add({ expectedRevision: 5, kind: 'putBack', changeId: oneOff.change.id });
  assert.equal(f.service.read(f.one.accountId, week).days.some(day => day.date === '2027-03-06'), false, 'the one-off is removed');
  rejects(() => add({ expectedRevision: 6, kind: 'putBack', changeId: oneOff.change.id }), 409, 'put_back_conflict', details =>
    assert.deepEqual(details, { changeId: oneOff.change.id, reason: 'superseded', conflictingChangeId: removal.change.id }));
  f.within(() => f.service.removeChange(f.one.accountId, removal.change.id, 6));
  assert.equal(f.service.read(f.one.accountId, week).days.find(day => day.date === '2027-03-06')?.added, true, 'undo brings the one-off back');
  f.within(() => f.service.removeChange(f.one.accountId, oneOff.change.id, 7));
  f.within(() => f.service.removeChange(f.one.accountId, skip.change.id, 8));
  assert.deepEqual(strip(f.service.read(f.one.accountId, week)), strip(before));
});

test('Put back refuses a session changed since, started or logged, a past date and unsupported changes', t => {
  const f = scheduleFixture(t);
  const upper = f.createPlan('Upper'), extra = f.createPlan('Extra');
  mondayWednesdayFriday(f, upper.id);
  const add = (input: Parameters<typeof f.service.addChange>[1]) => f.within(() => f.service.addChange(f.one.accountId, input));
  // A one-off can be taken off wherever it was moved to, once.
  const oneOff = add({ expectedRevision: 1, kind: 'add', toDate: '2027-03-06', planId: extra.id });
  add({ expectedRevision: 2, kind: 'move', fromDate: '2027-03-06', toDate: '2027-03-07' });
  const removal = add({ expectedRevision: 3, kind: 'putBack', changeId: oneOff.change.id });
  assert.equal(removal.change.kind === 'putBack' && removal.change.fromDate, '2027-03-07');
  rejects(() => add({ expectedRevision: 4, kind: 'putBack', changeId: oneOff.change.id }), 409, 'put_back_conflict', details =>
    assert.deepEqual(details, { changeId: oneOff.change.id, reason: 'superseded', conflictingChangeId: removal.change.id }));
  // Today's one-off has been started; a logged (finished) workout is refused the same way.
  const today = add({ expectedRevision: 4, kind: 'add', toDate: '2027-03-03', planId: extra.id });
  f.start(extra.id, '2027-03-03T14:00:00.000Z');
  rejects(() => add({ expectedRevision: 5, kind: 'putBack', changeId: today.change.id }), 409, 'put_back_conflict', details =>
    assert.deepEqual(details, { changeId: today.change.id, reason: 'started' }));
  const shift = add({ expectedRevision: 5, kind: 'shift', fromDate: '2027-03-08', days: 1 });
  rejects(() => add({ expectedRevision: 6, kind: 'putBack', changeId: shift.change.id }), 422, 'put_back_unsupported');
  rejects(() => add({ expectedRevision: 6, kind: 'putBack', changeId: '00000000-0000-4000-8000-000000000000' }), 404, 'schedule_change_not_found');
  const skip = add({ expectedRevision: 6, kind: 'skip', fromDate: '2027-03-05' });
  f.setNow('2027-03-06T09:00:00.000Z');
  const snapshot = f.scheduleRows();
  rejects(() => add({ expectedRevision: 7, kind: 'putBack', changeId: skip.change.id }), 422, 'schedule_date_in_past');
  assert.deepEqual(f.scheduleRows(), snapshot, 'refusals write nothing');
});

test('stable session ids survive moves and re-reads and target one session on a shared day', t => {
  const f = scheduleFixture(t);
  const upper = f.createPlan('Upper'), extra = f.createPlan('Extra');
  mondayWednesdayFriday(f, upper.id);
  const add = (input: Parameters<typeof f.service.addChange>[1]) => f.within(() => f.service.addChange(f.one.accountId, input));
  const friday = () => f.service.read(f.one.accountId, week).days.filter(day => day.date === '2027-03-05');
  const oneOff = add({ expectedRevision: 1, kind: 'add', toDate: '2027-03-05', planId: extra.id });
  const template = `t:2027-03-05:${upper.id}`, extraId = `a:${oneOff.change.id}`;
  assert.deepEqual(friday().map(day => day.sessionId), [template, extraId]);
  assert.deepEqual(f.service.read(f.one.accountId, week).days.map(day => day.sessionId),
    f.service.read(f.one.accountId, week).days.map(day => day.sessionId), 're-reads return the same ids');
  // Skip and move address the one-off, not the date's first session.
  const skip = add({ expectedRevision: 2, kind: 'skip', fromDate: '2027-03-05', sessionId: extraId });
  assert.equal(skip.change.kind === 'skip' && skip.change.sessionId, extraId);
  assert.deepEqual(friday().map(day => `${day.sessionId} ${day.status}`), [`${template} planned`, `${extraId} skipped`]);
  const back = add({ expectedRevision: 3, kind: 'putBack', sessionId: extraId });
  assert.equal(back.change.kind === 'putBack' && back.change.changeId, skip.change.id, 'Put back by session reverses its latest change');
  const move = add({ expectedRevision: 4, kind: 'move', fromDate: '2027-03-05', toDate: '2027-03-06', sessionId: extraId });
  assert.equal(move.change.kind === 'move' && move.change.sessionId, extraId);
  const saturday = f.service.read(f.one.accountId, week).days.find(day => day.date === '2027-03-06')!;
  assert.equal(saturday.sessionId, extraId, 'the id survives the move');
  assert.deepEqual(friday().map(day => day.sessionId), [template]);
  // Without a session id a move takes the date's only session and records it.
  const plain = add({ expectedRevision: 5, kind: 'move', fromDate: '2027-03-08', toDate: '2027-03-09' });
  assert.equal(plain.change.kind === 'move' && plain.change.sessionId, `t:2027-03-08:${upper.id}`);
  rejects(() => add({ expectedRevision: 6, kind: 'skip', fromDate: '2027-03-05', sessionId: extraId }), 409, 'schedule_no_session_on_date');
  rejects(() => add({ expectedRevision: 6, kind: 'putBack', sessionId: template }), 422, 'put_back_unsupported');
  rejects(() => add({ expectedRevision: 6, kind: 'putBack', sessionId: `t:2027-03-04:${upper.id}` }), 404, 'schedule_session_not_found');
});

test('Put back of a logged session reports logged', t => {
  const f = scheduleFixture(t);
  const upper = f.createPlan('Upper'), extra = f.createPlan('Extra');
  mondayWednesdayFriday(f, upper.id);
  const oneOff = f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 1, kind: 'add', toDate: '2027-03-03', planId: extra.id }));
  f.finish(extra.id, '2027-03-03T10:00:00.000Z');
  rejects(() => f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 2, kind: 'putBack', changeId: oneOff.change.id })),
    409, 'put_back_conflict', details => assert.deepEqual(details, { changeId: oneOff.change.id, reason: 'logged' }));
});

test('dated changes on or after effectiveFrom are kept and win over the new template', t => {
  const f = scheduleFixture(t);
  const upper = f.createPlan('Upper'), lower = f.createPlan('Lower'), extra = f.createPlan('Extra');
  mondayWednesdayFriday(f, upper.id);
  const add = (input: Parameters<typeof f.service.addChange>[1]) => f.within(() => f.service.addChange(f.one.accountId, input));
  const fortnight = { from: '2027-03-01', to: '2027-03-14' };
  add({ expectedRevision: 1, kind: 'move', fromDate: '2027-03-08', toDate: '2027-03-09' });
  add({ expectedRevision: 2, kind: 'skip', fromDate: '2027-03-10' });
  add({ expectedRevision: 3, kind: 'add', toDate: '2027-03-11', planId: extra.id });
  f.within(() => f.service.putTemplate(f.one.accountId, { expectedRevision: 4, zone: 'UTC', effectiveFrom: '2027-03-08',
    template: [2, 3, 4].map(weekday => ({ weekday: weekday as 2, planId: lower.id })) }));
  const view = f.service.read(f.one.accountId, { ...fortnight, from: '2027-03-02' });
  assert.deepEqual(view.days.map(day => `${day.date} ${day.planName} ${day.status}${day.movedFrom ? ` from ${day.movedFrom}` : ''}`), [
    '2027-03-03 Upper planned', '2027-03-05 Upper planned',
    '2027-03-09 Upper planned from 2027-03-08', '2027-03-09 Lower planned', // the moved session keeps its plan
    '2027-03-10 Lower skipped', // the skip still clears Wednesday
    '2027-03-11 Lower planned', '2027-03-11 Extra planned', // the one-off stays beside the new template
  ]);
  assert.equal(view.changes.length, 3, 'every change is kept');
  // A change made after the save follows the new template only.
  add({ expectedRevision: 5, kind: 'skip', fromDate: '2027-03-09', sessionId: `t:2027-03-09:${lower.id}` });
  assert.deepEqual(f.service.read(f.one.accountId, fortnight).days.filter(day => day.date === '2027-03-09').map(day => `${day.planName} ${day.status}`),
    ['Upper planned', 'Lower skipped']);
});

test('two sessions of the same plan on one day each need their own finished workout', t => {
  const f = scheduleFixture(t);
  const upper = f.createPlan('Upper');
  mondayWednesdayFriday(f, upper.id);
  const add = (input: Parameters<typeof f.service.addChange>[1]) => f.within(() => f.service.addChange(f.one.accountId, input));
  const today = () => f.service.read(f.one.accountId, { from: '2027-03-03', to: '2027-03-03' }).days.map(day => day.status);
  const extra = add({ expectedRevision: 1, kind: 'add', toDate: '2027-03-03', planId: upper.id });
  f.finish(upper.id, '2027-03-03T10:00:00.000Z');
  f.db.prepare("UPDATE workout_sessions SET started_at='2027-03-03T09:00:00.000Z'").run();
  assert.deepEqual(today(), ['done', 'planned'], 'one workout finishes one session');
  // The unfinished extra can still be moved, skipped or taken off; the finished one cannot.
  const sessionId = `a:${extra.change.id}`;
  rejects(() => add({ expectedRevision: 2, kind: 'skip', fromDate: '2027-03-03', sessionId: `t:2027-03-03:${upper.id}` }), 409, 'schedule_session_finished');
  add({ expectedRevision: 2, kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-04', sessionId });
  add({ expectedRevision: 3, kind: 'move', fromDate: '2027-03-04', toDate: '2027-03-06', sessionId });
  const second = add({ expectedRevision: 4, kind: 'add', toDate: '2027-03-03', planId: upper.id });
  add({ expectedRevision: 5, kind: 'putBack', changeId: second.change.id });
  assert.deepEqual(today(), ['done']);
});

test('a shift or a swap never moves a session already finished today', t => {
  const f = scheduleFixture(t);
  const upper = f.createPlan('Upper'), extra = f.createPlan('Extra');
  mondayWednesdayFriday(f, upper.id);
  const add = (input: Parameters<typeof f.service.addChange>[1]) => f.within(() => f.service.addChange(f.one.accountId, input));
  add({ expectedRevision: 1, kind: 'add', toDate: '2027-03-03', planId: extra.id });
  f.finish(extra.id, '2027-03-03T10:00:00.000Z');
  const rows = f.scheduleRows();
  rejects(() => add({ expectedRevision: 2, kind: 'shift', fromDate: '2027-03-03', days: 1 }), 409, 'schedule_session_finished');
  rejects(() => add({ expectedRevision: 2, kind: 'move', fromDate: '2027-03-05', toDate: '2027-03-03', onConflict: 'swap', sessionId: `t:2027-03-05:${upper.id}` }),
    409, 'schedule_session_finished');
  assert.deepEqual(f.scheduleRows(), rows, 'refusals write nothing');
  add({ expectedRevision: 2, kind: 'shift', fromDate: '2027-03-04', days: 1 });
});

test('a one-off whose workout has started cannot be undone, by Put back or by removing the change', t => {
  const f = scheduleFixture(t);
  const upper = f.createPlan('Upper'), extra = f.createPlan('Extra');
  mondayWednesdayFriday(f, upper.id);
  const oneOff = f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 1, kind: 'add', toDate: '2027-03-03', planId: extra.id }));
  f.start(extra.id, '2027-03-03T14:00:00.000Z');
  rejects(() => f.within(() => f.service.removeChange(f.one.accountId, oneOff.change.id, 2)), 409, 'schedule_session_started');
  rejects(() => f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 2, kind: 'putBack', changeId: oneOff.change.id })), 409, 'put_back_conflict');
});

test('a skip or time change kept from before a weekly change never lands on another session', t => {
  const f = scheduleFixture(t);
  const upper = f.createPlan('Upper'), lower = f.createPlan('Lower'), extra = f.createPlan('Extra');
  mondayWednesdayFriday(f, upper.id);
  const add = (input: Parameters<typeof f.service.addChange>[1]) => f.within(() => f.service.addChange(f.one.accountId, input));
  add({ expectedRevision: 1, kind: 'add', toDate: '2027-03-08', planId: extra.id });
  add({ expectedRevision: 2, kind: 'skip', fromDate: '2027-03-08', sessionId: `t:2027-03-08:${upper.id}` }); // Extra stays
  add({ expectedRevision: 3, kind: 'time', fromDate: '2027-03-10', time: { kind: 'evening' } });
  f.within(() => f.service.putTemplate(f.one.accountId, { expectedRevision: 4, zone: 'UTC', effectiveFrom: '2027-03-08',
    template: [{ weekday: 3, planId: lower.id }] })); // no Monday session any more
  const days = f.service.read(f.one.accountId, { from: '2027-03-08', to: '2027-03-14' }).days;
  assert.deepEqual(days.map(day => `${day.date} ${day.planName} ${day.status} ${day.time?.kind ?? '-'}`),
    ['2027-03-08 Extra planned -', '2027-03-10 Lower planned evening']);
});

test('adds, bounded shifts and a weekly start date keep civil dates across a clock change', t => {
  const f = scheduleFixture(t, '2027-03-13T04:30:00.000Z'); // Friday 2027-03-12, 23:30 in New York; clocks change on the 14th
  const upper = f.createPlan('Upper'), extra = f.createPlan('Extra');
  const zone = 'America/New_York';
  f.within(() => f.service.putTemplate(f.one.accountId, { expectedRevision: 0, zone, template: [{ weekday: 6, planId: upper.id }] }));
  const add = (input: Parameters<typeof f.service.addChange>[1]) => f.within(() => f.service.addChange(f.one.accountId, input));
  add({ expectedRevision: 1, kind: 'add', toDate: '2027-03-12', planId: extra.id }); // still today there, though UTC says Saturday
  add({ expectedRevision: 2, kind: 'shift', fromDate: '2027-03-13', days: 2, until: '2027-03-15' });
  f.within(() => f.service.putTemplate(f.one.accountId, { expectedRevision: 3, zone, effectiveFrom: '2027-03-14', template: [{ weekday: 7, planId: extra.id }] }));
  assert.deepEqual(brief(f.service.read(f.one.accountId, { from: '2027-03-12', to: '2027-03-21' }).days), [
    '2027-03-12 planned', '2027-03-14 planned', '2027-03-15 planned from 2027-03-13', '2027-03-21 planned']);
});

test('a weekly change starts as saved even after an earlier push back, and re-saving the same days keeps a swap', t => {
  const f = scheduleFixture(t);
  const upper = f.createPlan('Upper'), lower = f.createPlan('Lower');
  f.within(() => f.service.putTemplate(f.one.accountId, { expectedRevision: 0, zone: 'UTC',
    template: [{ weekday: 1, planId: upper.id }, { weekday: 4, planId: lower.id }, { weekday: 5, planId: upper.id }] }));
  const add = (input: Parameters<typeof f.service.addChange>[1]) => f.within(() => f.service.addChange(f.one.accountId, input));
  add({ expectedRevision: 1, kind: 'move', fromDate: '2027-03-04', toDate: '2027-03-05', onConflict: 'swap' });
  add({ expectedRevision: 2, kind: 'shift', fromDate: '2027-03-08', days: 1 });
  const days = () => f.service.read(f.one.accountId, { from: '2027-03-04', to: '2027-03-14' }).days.map(day => `${day.date.slice(8)} ${day.planName}`);
  assert.deepEqual(days(), ['04 Upper', '05 Lower', '09 Upper', '12 Lower', '13 Upper']);
  // The same days again, only with a time: the swap and the push back still hold.
  f.within(() => f.service.putTemplate(f.one.accountId, { expectedRevision: 3, zone: 'UTC',
    template: [{ weekday: 1, planId: upper.id, time: { kind: 'evening' } }, { weekday: 4, planId: lower.id }, { weekday: 5, planId: upper.id }] }));
  assert.deepEqual(days(), ['04 Upper', '05 Lower', '09 Upper', '12 Lower', '13 Upper']);
  // New days from next Monday are the days chosen, not one later.
  f.within(() => f.service.putTemplate(f.one.accountId, { expectedRevision: 4, zone: 'UTC', effectiveFrom: '2027-03-08',
    template: [{ weekday: 2, planId: upper.id }, { weekday: 6, planId: lower.id }] }));
  assert.deepEqual(days(), ['04 Upper', '05 Lower', '09 Upper', '13 Lower']);
});

for (const [name, now, input] of [
  ['a move of today’s workout', '2027-03-03T15:00:00.000Z', { kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-04' }],
  ['a move of tomorrow’s workout', '2027-03-02T15:00:00.000Z', { kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-04' }],
  ['a move of tomorrow’s workout to today', '2027-03-02T15:00:00.000Z', { kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-02' }],
  ['a swap of today’s workout', '2027-03-03T15:00:00.000Z', { kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-05', onConflict: 'swap' }],
  ['a swap of tomorrow’s workout', '2027-03-02T15:00:00.000Z', { kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-05', onConflict: 'swap' }],
] as const) test(`undoing ${name} leaves a suggested week suggested`, t => {
  const f = scheduleFixture(t, now, '2027-01-01T00:00:00.000Z'), account = f.one.accountId;
  f.createPlan('Upper');
  const read = (service = f.service) => service.read(account, { ...week, zone: 'UTC' }, { http: true });
  const { revision, ...suggested } = read();
  assert.equal(suggested.derived, true);
  const sessionId = suggested.days.find(day => day.date === input.fromDate)!.sessionId;
  for (const [expectedRevision, stored] of [[revision, 0], [2, 2]] as const) {
    const moved = f.within(() => f.service.addChange(account, { ...input, sessionId, expectedRevision }, { http: true }));
    assert.equal(read().derived, false, 'a dated change is in effect');
    f.within(() => f.service.removeChange(account, moved.change.id, moved.revision));
    // The stored revision still guards the next change. Everything else reads as it did, also after a restart.
    for (const service of [f.service, createScheduleService(f.domain, { clock: () => Date.parse(now), registerArchiveHook: false })])
      assert.deepEqual(read(service), { ...suggested, revision: stored + 2 });
  }
});

test('undo never turns a week the person saved back into a suggestion', t => {
  const f = scheduleFixture(t, undefined, '2027-01-01T00:00:00.000Z'), { accountId } = f.one;
  f.createPlan('Upper');
  const { template } = f.service.read(accountId, week);
  const undoMove = (actor: typeof f.one, expectedRevision: number) => {
    const moved = f.within(() => f.service.addChange(actor.accountId, { expectedRevision, kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-04' }), actor);
    f.within(() => f.service.removeChange(actor.accountId, moved.change.id, moved.revision), actor);
    return f.service.read(actor.accountId, week);
  };
  // Saving exactly the suggested days is still a choice.
  f.within(() => f.service.putTemplate(accountId, { expectedRevision: 0, zone: 'UTC', template }));
  assert.equal(undoMove(f.one, 1).derived, false);

  // Before saves were kept, a saved week replaced `template` in place.
  const other = f.two, otherPlan = f.createPlan('Lower', undefined, other);
  const data = JSON.stringify({ zone: 'UTC', template: [{ weekday: 3, planId: otherPlan.id }], changes: [] });
  f.db.prepare('INSERT INTO documents VALUES (?,?,1,?)').run(other.accountId, 'schedule', data);
  f.db.prepare('INSERT INTO document_revisions VALUES (?,?,1,?,?)').run(other.accountId, 'schedule', data, '2027-03-01T00:00:00.000Z');
  assert.equal(f.service.read(other.accountId, week).derived, false);
  assert.equal(undoMove(other, 1).derived, false);
});

test('a saved week that replaced the suggestion before saves were kept stays saved after undo', t => {
  const f = scheduleFixture(t, undefined, '2027-01-01T00:00:00.000Z'), { accountId } = f.one;
  const plan = f.createPlan('Upper');
  const first = f.within(() => f.service.addChange(accountId, { expectedRevision: 0, kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-04' }));
  const data = JSON.stringify({ zone: 'UTC', template: [{ weekday: 3, planId: plan.id }], changes: [first.change] });
  f.db.prepare("UPDATE documents SET data=?,revision=2 WHERE account_id=? AND kind='schedule'").run(data, accountId);
  f.db.prepare('INSERT INTO document_revisions VALUES (?,?,2,?,?)').run(accountId, 'schedule', data, '2027-03-03T15:00:00.000Z');
  f.within(() => f.service.removeChange(accountId, first.change.id, 2));
  const view = f.service.read(accountId, week);
  assert.deepEqual([view.derived, view.changes, view.effectiveFrom], [false, [], undefined]);
});
