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
  assert.deepEqual(first, { revision: 1, zone: 'Europe/Berlin', template: [
    { weekday: 2, planId: upper.id, time: { kind: 'morning' } }, { weekday: 4, planId: lower.id, time: { kind: 'exact', at: '18:30' } }] });
  f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 1, kind: 'skip', fromDate: '2027-03-04' }));
  put(2, [{ weekday: 4, planId: lower.id }]);
  const view = f.service.read(f.one.accountId, week);
  assert.equal(view.revision, 3); assert.equal(view.derived, false); assert.equal(view.changes.length, 1);
  assert.deepEqual(view.days.map(day => `${day.date} ${day.status}`), ['2027-03-04 skipped']);
  put(3, []);
  assert.deepEqual(f.service.read(f.one.accountId, week).days, []);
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
