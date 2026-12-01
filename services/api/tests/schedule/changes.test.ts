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
  // A move onto Friday still asks, and a skip on Friday applies to the template's session first.
  rejects(() => add({ expectedRevision: 3, kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-05' }), 409, 'schedule_date_occupied');
  add({ expectedRevision: 3, kind: 'skip', fromDate: '2027-03-05' });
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
  const f = scheduleFixture(t);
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
  assert.equal(f.service.read(f.one.accountId, week).days.some(day => day.planId === extra.id), false, 'the one-off is removed');
  rejects(() => add({ expectedRevision: 6, kind: 'putBack', changeId: oneOff.change.id }), 409, 'put_back_conflict', details =>
    assert.deepEqual(details, { changeId: oneOff.change.id, reason: 'superseded', conflictingChangeId: removal.change.id }));
  f.within(() => f.service.removeChange(f.one.accountId, removal.change.id, 6));
  assert.equal(f.service.read(f.one.accountId, week).days.find(day => day.planId === extra.id)?.added, true, 'undo brings the one-off back');
  f.within(() => f.service.removeChange(f.one.accountId, oneOff.change.id, 7));
  f.within(() => f.service.removeChange(f.one.accountId, skip.change.id, 8));
  assert.deepEqual(strip(f.service.read(f.one.accountId, week)), strip(before));
});

test('Put back refuses a session changed since, started or logged, a past date and unsupported changes', t => {
  const f = scheduleFixture(t);
  const upper = f.createPlan('Upper'), extra = f.createPlan('Extra');
  mondayWednesdayFriday(f, upper.id);
  const add = (input: Parameters<typeof f.service.addChange>[1]) => f.within(() => f.service.addChange(f.one.accountId, input));
  // A one-off moved by a later change has been altered.
  const oneOff = add({ expectedRevision: 1, kind: 'add', toDate: '2027-03-06', planId: extra.id });
  const moved = add({ expectedRevision: 2, kind: 'move', fromDate: '2027-03-06', toDate: '2027-03-07' });
  rejects(() => add({ expectedRevision: 3, kind: 'putBack', changeId: oneOff.change.id }), 409, 'put_back_conflict', details =>
    assert.deepEqual(details, { changeId: oneOff.change.id, reason: 'superseded', conflictingChangeId: moved.change.id }));
  // Today's one-off has been started; a logged (finished) workout is refused the same way.
  const today = add({ expectedRevision: 3, kind: 'add', toDate: '2027-03-03', planId: extra.id });
  f.start(extra.id, '2027-03-03T14:00:00.000Z');
  rejects(() => add({ expectedRevision: 4, kind: 'putBack', changeId: today.change.id }), 409, 'put_back_conflict', details =>
    assert.deepEqual(details, { changeId: today.change.id, reason: 'started' }));
  const shift = add({ expectedRevision: 4, kind: 'shift', fromDate: '2027-03-08', days: 1 });
  rejects(() => add({ expectedRevision: 5, kind: 'putBack', changeId: shift.change.id }), 422, 'put_back_unsupported');
  rejects(() => add({ expectedRevision: 5, kind: 'putBack', changeId: '00000000-0000-4000-8000-000000000000' }), 404, 'schedule_change_not_found');
  const skip = add({ expectedRevision: 5, kind: 'skip', fromDate: '2027-03-05' });
  f.setNow('2027-03-06T09:00:00.000Z');
  const snapshot = f.scheduleRows();
  rejects(() => add({ expectedRevision: 6, kind: 'putBack', changeId: skip.change.id }), 422, 'schedule_date_in_past');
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
  assert.deepEqual(move.change.kind === 'move' && [move.change.sessionId, move.change.planId], [extraId, extra.id]);
  const saturday = f.service.read(f.one.accountId, week).days.find(day => day.date === '2027-03-06')!;
  assert.equal(saturday.sessionId, extraId, 'the id survives the move');
  assert.deepEqual(friday().map(day => day.sessionId), [template]);
  // Without a session id a move takes the date's first session and records it.
  const plain = add({ expectedRevision: 5, kind: 'move', fromDate: '2027-03-08', toDate: '2027-03-09' });
  assert.deepEqual(plain.change.kind === 'move' && [plain.change.sessionId, plain.change.planId], [`t:2027-03-08:${upper.id}`, upper.id]);
  rejects(() => add({ expectedRevision: 6, kind: 'skip', fromDate: '2027-03-05', sessionId: extraId }), 409, 'schedule_no_session_on_date');
  rejects(() => add({ expectedRevision: 6, kind: 'putBack', sessionId: template }), 422, 'put_back_unsupported');
  rejects(() => add({ expectedRevision: 6, kind: 'putBack', sessionId: `t:2027-03-04:${upper.id}` }), 404, 'schedule_session_not_found');
});

test('Put back of a logged session reports logged', t => {
  const f = scheduleFixture(t);
  const upper = f.createPlan('Upper'), extra = f.createPlan('Extra');
  mondayWednesdayFriday(f, upper.id);
  const oneOff = f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 1, kind: 'add', toDate: '2027-03-03', planId: extra.id }));
  const session = f.start(extra.id, '2027-03-03T10:00:00.000Z');
  f.within(() => f.domain.completeSession(f.one.accountId, session, f.domain.session(f.one.accountId, session).revision));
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
  f.setNow('2027-03-03T16:00:00.000Z');
  f.within(() => f.service.putTemplate(f.one.accountId, { expectedRevision: 4, zone: 'UTC', effectiveFrom: '2027-03-08',
    template: [2, 3, 4].map(weekday => ({ weekday: weekday as 2, planId: lower.id })) }));
  const view = f.service.read(f.one.accountId, fortnight);
  assert.deepEqual(view.days.map(day => `${day.date} ${day.planName} ${day.status}${day.movedFrom ? ` from ${day.movedFrom}` : ''}`), [
    '2027-03-01 Upper planned', '2027-03-03 Upper planned', '2027-03-05 Upper planned',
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
