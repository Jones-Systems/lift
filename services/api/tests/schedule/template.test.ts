import test from 'node:test';
import assert from 'node:assert/strict';
import { templatePut } from '../../src/schedule/schemas.js';
import { rejects, scheduleFixture } from './fixture.js';

const week = { from: '2027-03-01', to: '2027-03-07' };

test('putting a template creates the document from the derived state, keeps changes and time hints', t => {
  const f = scheduleFixture(t);
  const upper = f.createPlan('Upper'), lower = f.createPlan('Lower');
  const put = (expectedRevision: number, template: Parameters<typeof f.service.putTemplate>[1]['template'], zone = 'Europe/Berlin') =>
    f.within(() => f.service.putTemplate(f.one.accountId, { expectedRevision, zone, template }));
  const first = put(0, [{ weekday: 4, planId: lower.id, time: { kind: 'exact', at: '18:30' } }, { weekday: 2, planId: upper.id, time: { kind: 'morning' } }]);
  assert.deepEqual(first, { revision: 1, zone: 'Europe/Berlin', effectiveFrom: '2027-03-03', template: [
    { weekday: 2, planId: upper.id, time: { kind: 'morning' } }, { weekday: 4, planId: lower.id, time: { kind: 'exact', at: '18:30' } }] });
  f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 1, kind: 'skip', fromDate: '2027-03-04' }));
  put(2, [{ weekday: 4, planId: lower.id }]);
  const view = f.service.read(f.one.accountId, week);
  assert.equal(view.revision, 3); assert.equal(view.derived, false); assert.equal(view.changes.length, 1);
  // The account and suggested plan did not exist on Monday.
  assert.deepEqual(view.days.map(day => `${day.date} ${day.status}`), ['2027-03-04 skipped']);
  assert.equal(view.effectiveFrom, '2027-03-03');
  put(3, []);
  assert.deepEqual(f.service.read(f.one.accountId, week).days.map(day => day.date), []);
  assert.deepEqual(f.scheduleRows(), { documents: 1, revisions: 4 });
});

test('template plans must exist and be active, the zone must be valid and revisions must match', t => {
  const f = scheduleFixture(t);
  const upper = f.createPlan('Upper'), archived = f.createPlan('Archived');
  f.within(() => f.domain.archivePlan(f.one.accountId, archived.id, archived.revision));
  const foreign = f.createPlan('Foreign', undefined, f.two);
  const put = (input: Parameters<typeof f.service.putTemplate>[1]) => f.within(() => f.service.putTemplate(f.one.accountId, input));
  rejects(() => put({ expectedRevision: 0, zone: 'UTC', template: [{ weekday: 1, planId: 'missing' }] }), 422, 'unknown_schedule_plan');
  rejects(() => put({ expectedRevision: 0, zone: 'UTC', template: [{ weekday: 1, planId: foreign.id }] }), 422, 'unknown_schedule_plan');
  rejects(() => put({ expectedRevision: 0, zone: 'UTC', template: [{ weekday: 1, planId: archived.id }] }), 409, 'plan_archived');
  rejects(() => put({ expectedRevision: 0, zone: 'Mars/Base', template: [] }), 422, 'invalid_activity_zone');
  rejects(() => put({ expectedRevision: 1, zone: 'UTC', template: [] }), 409, 'stale_revision');
  assert.deepEqual(f.scheduleRows(), { documents: 0, revisions: 0 });
  put({ expectedRevision: 0, zone: 'UTC', template: [{ weekday: 1, planId: upper.id }] });
  rejects(() => put({ expectedRevision: 0, zone: 'UTC', template: [] }), 409, 'stale_revision');
});

test('the template schema allows one session per weekday and the time contract only', () => {
  const ok = (template: unknown) => templatePut.safeParse({ expectedRevision: 0, zone: 'UTC', template }).success;
  assert.equal(ok([{ weekday: 1, planId: 'a' }, { weekday: 7, planId: 'a', time: { kind: 'evening' } }]), true);
  assert.equal(ok([{ weekday: 1, planId: 'a' }, { weekday: 1, planId: 'b' }]), false);
  assert.equal(ok([{ weekday: 0, planId: 'a' }]), false);
  assert.equal(ok([{ weekday: 8, planId: 'a' }]), false);
  assert.equal(ok([{ weekday: 1, planId: 'a', time: { kind: 'exact', at: '24:00' } }]), false);
  assert.equal(ok([{ weekday: 1, planId: 'a', time: { kind: 'exact' } }]), false);
  assert.equal(ok([{ weekday: 1, planId: 'a', time: { kind: 'noon' } }]), false);
  assert.equal(ok([{ weekday: 1, planId: 'a', extra: true }]), false);
});

test('effectiveFrom starts a new template on a later date and earlier days keep theirs', t => {
  const f = scheduleFixture(t);
  const upper = f.createPlan('Upper'), lower = f.createPlan('Lower');
  const fortnight = { from: '2027-03-02', to: '2027-03-14' };
  const put = (input: Omit<Parameters<typeof f.service.putTemplate>[1], 'zone'>) => f.within(() => f.service.putTemplate(f.one.accountId, { zone: 'UTC', ...input }));
  const brief = () => f.service.read(f.one.accountId, fortnight).days.map(day => `${day.date} ${day.planName}`);
  put({ expectedRevision: 0, template: [1, 3, 5].map(weekday => ({ weekday: weekday as 1, planId: upper.id })) });
  rejects(() => put({ expectedRevision: 1, template: [], effectiveFrom: '2027-03-02' }), 422, 'schedule_date_in_past');
  rejects(() => put({ expectedRevision: 1, template: [], effectiveFrom: '2028-03-04' }), 422, 'schedule_effective_too_far');
  // "From next week" passes next Monday.
  const nextWeek = put({ expectedRevision: 1, template: [{ weekday: 2, planId: lower.id }, { weekday: 4, planId: lower.id }], effectiveFrom: '2027-03-08' });
  assert.deepEqual(nextWeek.effectiveFrom, '2027-03-08');
  assert.deepEqual(brief(), ['2027-03-03 Upper', '2027-03-05 Upper', '2027-03-09 Lower', '2027-03-11 Lower']);
  assert.equal(f.service.read(f.one.accountId, fortnight).effectiveFrom, '2027-03-08');
  // Changes still apply on top: a skip this week stays.
  f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 2, kind: 'skip', fromDate: '2027-03-05' }));
  // Today's session has been played, so a template saved today without a date starts tomorrow and
  // replaces the one waiting for next week.
  f.start(upper.id, '2027-03-03T07:00:00.000Z');
  const today = put({ expectedRevision: 3, template: [{ weekday: 6, planId: lower.id }] });
  assert.equal(today.effectiveFrom, '2027-03-04');
  assert.deepEqual(brief(), ['2027-03-03 Upper', '2027-03-06 Lower', '2027-03-13 Lower']);
  assert.deepEqual(f.scheduleRows(), { documents: 1, revisions: 4 });
});

test('the first saved template leaves earlier days as the derived schedule showed them', t => {
  const f = scheduleFixture(t);
  const upper = f.createPlan('Upper');
  const put = f.within(() => f.service.putTemplate(f.one.accountId, { expectedRevision: 0, zone: 'UTC',
    template: [{ weekday: 7, planId: upper.id }], effectiveFrom: '2027-03-08' }));
  assert.equal(put.effectiveFrom, '2027-03-08');
  const days = f.service.read(f.one.accountId, { from: '2027-03-01', to: '2027-03-14' }).days.map(day => day.date);
  assert.deepEqual(days, ['2027-03-03', '2027-03-05', '2027-03-14'], 'only Wednesday and Friday existed before the new week');
});

test('the first suggestion follows creation in the requested zone, then the first saved zone', t => {
  const f = scheduleFixture(t, '2027-03-01T12:00:00.000Z'), account = f.one.accountId;
  f.createPlan('Older');
  f.setNow('2027-03-04T01:00:00.000Z');
  const plan = f.createPlan('Current');
  const dates = (zone: string) => f.service.read(account, { ...week, zone }).days.map(day => `${day.date} ${day.planName}`);
  // Days that had passed keep the older plan. Only the day the newer one was created depends on the zone.
  assert.deepEqual(dates('UTC'), ['2027-03-01 Older', '2027-03-03 Older', '2027-03-05 Current']);
  assert.deepEqual(dates('America/New_York'), ['2027-03-01 Older', '2027-03-03 Current', '2027-03-05 Current']);
  f.setNow('2027-03-06T12:00:00.000Z');
  f.within(() => f.service.putTemplate(account, { expectedRevision: 0, zone: 'America/New_York',
    template: [{ weekday: 7, planId: plan.id }] }));
  assert.deepEqual(dates('UTC'), ['2027-03-01 Older', '2027-03-03 Current', '2027-03-05 Current', '2027-03-07 Current']);
});

test('a later account date floors suggestions but never erases an earlier recorded workout', t => {
  const f = scheduleFixture(t), account = f.one.accountId;
  const plan = f.createPlan('Training');
  f.db.prepare('UPDATE form_accounts SET created_at=? WHERE id=?').run('2027-03-05T12:00:00.000Z', account);
  f.setNow('2027-03-05T12:00:00.000Z');
  const days = () => f.service.read(account, week).days.map(day => [day.date, day.status]);
  assert.deepEqual(days(), [['2027-03-05', 'planned']]);
  f.finish(plan.id, '2027-03-01T12:00:00.000Z');
  assert.deepEqual(days(), [['2027-03-01', 'done'], ['2027-03-05', 'planned']]);
  f.within(() => f.service.addChange(account, { expectedRevision: 0, kind: 'skip', fromDate: '2027-03-05' }));
  assert.deepEqual(days(), [['2027-03-01', 'done'], ['2027-03-05', 'skipped']]);
});
