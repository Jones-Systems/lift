import test from 'node:test';
import assert from 'node:assert/strict';
import { scheduleFixture } from './fixture.js';

// 2027-03-01 is a Monday. With no preferences saved, suggestions fall on Monday, Wednesday and Friday.
function members(t: Parameters<typeof scheduleFixture>[0]) {
  const f = scheduleFixture(t, '2027-03-01T08:00:00.000Z'), account = f.one.accountId;
  const edit = (id: string, name: string) => f.within(() => {
    const plan = f.domain.plan(account, id);
    return f.domain.patchPlan(account, id, { expectedRevision: plan.revision, name, minutes: 30, items: [f.item('edited')] });
  });
  const days = (from = '2027-03-01', to = '2027-03-14') => f.service.read(account, { from, to, zone: 'UTC' }).days
    .map(day => `${day.date} ${day.planName} ${day.status}`);
  return { ...f, account, edit, days };
}

test('editing another plan changes the suggestion from that day on and never renames days that have passed', t => {
  const f = members(t), upper = f.createPlan('Upper');
  f.setNow('2027-03-01T09:00:00.000Z'); const lower = f.createPlan('Lower');
  f.setNow('2027-03-01T10:00:00.000Z'); f.edit(upper.id, 'Upper');
  f.setNow('2027-03-09T12:00:00.000Z');
  const passed = ['2027-03-01 Upper planned', '2027-03-03 Upper planned', '2027-03-05 Upper planned', '2027-03-08 Upper planned'];
  assert.deepEqual(f.days(), [...passed, '2027-03-10 Upper planned', '2027-03-12 Upper planned']);
  f.edit(lower.id, 'Lower');
  assert.deepEqual(f.days(), [...passed, '2027-03-10 Lower planned', '2027-03-12 Lower planned']);
  // Saving a schedule for the first time keeps the same past, and so does every later edit.
  f.within(() => f.service.putTemplate(f.account, { expectedRevision: 0, zone: 'UTC', template: [{ weekday: 7, planId: lower.id }] }));
  assert.deepEqual(f.days(), [...passed, '2027-03-14 Lower planned']);
  f.edit(upper.id, 'Upper'); f.edit(lower.id, 'Lower');
  f.setNow('2027-03-10T12:00:00.000Z');
  f.within(() => f.service.addChange(f.account, { expectedRevision: 1, kind: 'skip', fromDate: '2027-03-14' }));
  assert.deepEqual(f.days(), [...passed, '2027-03-14 Lower skipped']);
});

test('a workout stays on the suggestion it was done for when another plan is edited later the same day', t => {
  const f = members(t), lower = f.createPlan('Lower');
  f.setNow('2027-03-01T09:00:00.000Z'); const upper = f.createPlan('Upper');
  f.finish(upper.id, '2027-03-03T12:00:00.000Z');
  f.setNow('2027-03-03T18:00:00.000Z'); f.edit(lower.id, 'Lower');
  f.setNow('2027-03-06T12:00:00.000Z');
  assert.deepEqual(f.days('2027-03-01', '2027-03-07'), ['2027-03-01 Upper planned', '2027-03-03 Upper done', '2027-03-05 Lower planned']);
});

test('creating, renaming or archiving a plan leaves the plan each passed day had, under its present name', t => {
  const f = members(t), first = f.createPlan('First');
  f.setNow('2027-03-04T12:00:00.000Z'); const second = f.createPlan('Second');
  f.setNow('2027-03-08T12:00:00.000Z'); f.edit(first.id, 'First renamed');
  f.setNow('2027-03-09T12:00:00.000Z');
  const passed = ['2027-03-01 First renamed planned', '2027-03-03 First renamed planned', '2027-03-05 Second planned', '2027-03-08 First renamed planned'];
  assert.deepEqual(f.days(), [...passed, '2027-03-10 First renamed planned', '2027-03-12 First renamed planned']);
  f.within(() => f.domain.archivePlan(f.account, first.id, 2));
  assert.deepEqual(f.days(), [...passed, '2027-03-10 Second planned', '2027-03-12 Second planned']);
  f.within(() => f.domain.archivePlan(f.account, second.id, 1));
  assert.deepEqual(f.days(), passed);
});

test('a schedule saved before its past was kept still shows its own weekly plan on earlier days', t => {
  const f = members(t), chosen = f.createPlan('Chosen');
  f.setNow('2027-03-02T12:00:00.000Z'); const other = f.createPlan('Other');
  const old = JSON.stringify({ zone: 'UTC', template: [{ weekday: 2, planId: chosen.id }, { weekday: 4, planId: chosen.id }], changes: [] });
  f.db.prepare('INSERT INTO documents VALUES (?,?,1,?)').run(f.account, 'schedule', old);
  f.db.prepare('INSERT INTO document_revisions VALUES (?,?,1,?,?)').run(f.account, 'schedule', old, '2027-03-02T12:00:00.000Z');
  f.setNow('2027-03-08T12:00:00.000Z');
  const before = f.days('2027-03-01', '2027-03-07');
  assert.deepEqual(before, ['2027-03-02 Chosen planned', '2027-03-04 Chosen planned']);
  f.edit(other.id, 'Other');
  f.within(() => f.service.putTemplate(f.account, { expectedRevision: 1, zone: 'UTC', template: [{ weekday: 1, planId: other.id }] }));
  assert.deepEqual(f.days('2027-03-01', '2027-03-07'), before);
});
