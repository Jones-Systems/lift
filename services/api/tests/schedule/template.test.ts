import test from 'node:test';
import assert from 'node:assert/strict';
import { templatePut } from '../../src/schedule/schemas.js';
import { supersede } from '../../src/schedule/service.js';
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
  // The new template governs from today; Tuesday 2 March keeps the template it was planned with.
  assert.deepEqual(view.days.map(day => `${day.date} ${day.status}`), ['2027-03-02 planned', '2027-03-04 skipped']);
  assert.equal(view.effectiveFrom, '2027-03-03');
  put(3, []);
  assert.deepEqual(f.service.read(f.one.accountId, week).days.map(day => day.date), ['2027-03-02']);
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
  const fortnight = { from: '2027-03-01', to: '2027-03-14' };
  const put = (input: Omit<Parameters<typeof f.service.putTemplate>[1], 'zone'>) => f.within(() => f.service.putTemplate(f.one.accountId, { zone: 'UTC', ...input }));
  const brief = () => f.service.read(f.one.accountId, fortnight).days.map(day => `${day.date} ${day.planName}`);
  put({ expectedRevision: 0, template: [1, 3, 5].map(weekday => ({ weekday: weekday as 1, planId: upper.id })) });
  rejects(() => put({ expectedRevision: 1, template: [], effectiveFrom: '2027-03-02' }), 422, 'schedule_date_in_past');
  rejects(() => put({ expectedRevision: 1, template: [], effectiveFrom: '2028-03-04' }), 422, 'schedule_effective_too_far');
  // "From next week" passes next Monday.
  const nextWeek = put({ expectedRevision: 1, template: [{ weekday: 2, planId: lower.id }, { weekday: 4, planId: lower.id }], effectiveFrom: '2027-03-08' });
  assert.deepEqual(nextWeek.effectiveFrom, '2027-03-08');
  assert.deepEqual(brief(), ['2027-03-01 Upper', '2027-03-03 Upper', '2027-03-05 Upper', '2027-03-09 Lower', '2027-03-11 Lower']);
  assert.equal(f.service.read(f.one.accountId, fortnight).effectiveFrom, '2027-03-08');
  // Changes still apply on top: a skip this week stays.
  f.within(() => f.service.addChange(f.one.accountId, { expectedRevision: 2, kind: 'skip', fromDate: '2027-03-05' }));
  // Today's session has been played, so a template saved today without a date starts tomorrow and
  // replaces the one waiting for next week.
  f.start(upper.id, '2027-03-03T07:00:00.000Z');
  const today = put({ expectedRevision: 3, template: [{ weekday: 6, planId: lower.id }] });
  assert.equal(today.effectiveFrom, '2027-03-04');
  assert.deepEqual(brief(), ['2027-03-01 Upper', '2027-03-03 Upper', '2027-03-06 Lower', '2027-03-13 Lower']);
  assert.deepEqual(f.scheduleRows(), { documents: 1, revisions: 4 });
});

test('a derived schedule is kept for earlier days only when the first template starts later', t => {
  const f = scheduleFixture(t);
  const upper = f.createPlan('Upper');
  const put = f.within(() => f.service.putTemplate(f.one.accountId, { expectedRevision: 0, zone: 'UTC',
    template: [{ weekday: 7, planId: upper.id }], effectiveFrom: '2027-03-08' }));
  assert.equal(put.effectiveFrom, '2027-03-08');
  const days = f.service.read(f.one.accountId, { from: '2027-03-01', to: '2027-03-14' }).days.map(day => day.date);
  assert.deepEqual(days, ['2027-03-01', '2027-03-03', '2027-03-05', '2027-03-14'], 'this week keeps the derived Monday, Wednesday, Friday');
});

test('superseding keeps earlier periods, marks gaps without a template and replaces periods that start later', () => {
  const a = [{ weekday: 1 as const, planId: 'a' }], b = [{ weekday: 2 as const, planId: 'b' }];
  const document = { template: b, effectiveFrom: '2027-02-01', previous: [{ template: a, until: '2027-01-01' }] };
  assert.deepEqual(supersede(document, '2027-03-01'), [{ template: a, until: '2027-01-01' }, { template: [], until: '2027-02-01' }, { template: b, until: '2027-03-01' }]);
  assert.deepEqual(supersede(document, '2027-01-15'), [{ template: a, until: '2027-01-01' }, { template: [], until: '2027-01-15' }]);
  assert.deepEqual(supersede(document, '2026-12-01'), [{ template: a, until: '2026-12-01' }]);
  assert.deepEqual(supersede({ template: [], previous: [] }, '2027-03-01'), [], 'a leading empty template adds nothing');
  const many = { template: b, previous: Array.from({ length: 60 }, (_, i) => ({ template: a, until: `2026-${String(Math.floor(i / 28) + 1).padStart(2, '0')}-${String(i % 28 + 1).padStart(2, '0')}` })) };
  const kept = supersede(many, '2027-03-01');
  assert.equal(kept.length, 52); assert.deepEqual(kept.at(-1), { template: b, until: '2027-03-01' });
});
