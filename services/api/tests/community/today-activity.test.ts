import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { Hono } from 'hono';
import { migrations } from '../../src/storage.js';
import { activityMigrationSql, createActivityService, createActivityCommunityReader } from '../../src/activity/index.js';
import { allFalse, createCommunityRoutes, type CommunitySummary } from '../../src/community/index.js';
import { createCommunityExtension } from '../../src/community/extension-service.js';
import { actor, bindings, eligibility, install, service } from './fixture.js';
import { entryInput, week } from '../activity/fixture.js';

function combinedFixture() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  for (const migration of migrations.filter(value => value.version <= 7)) db.exec(migration.sql);
  db.exec(activityMigrationSql); install(db);
  let instant = '2026-10-01T16:00:00.000Z';
  let crossesMidnight: ((accountId: string) => boolean) | undefined;
  const now = () => new Date(instant);
  const lifecycle = bindings(db);
  const viewer = actor(db), subject = actor(db);
  for (const context of [viewer, subject]) {
    db.prepare('INSERT INTO user(id,name,email,emailVerified,createdAt,updatedAt) VALUES (?,?,?,1,0,0)')
      .run(context.authUserId, 'Synthetic participant', `${context.accountId}@example.invalid`);
    db.prepare('INSERT INTO form_accounts(id,auth_user_id,created_at) VALUES (?,?,?)')
      .run(context.accountId, context.authUserId, instant);
  }
  db.prepare('INSERT INTO exercises(id,data,retired) VALUES (?,?,0)')
    .run('global-press', JSON.stringify({ id: 'global-press', name: 'Synthetic press', loadLabel: 'Each side', cues: [] }));
  const activity = createActivityService({ db, now, lifecycle, assertPersistable: () => {},
    lifecycleControl: { assertSuppression: () => { throw new Error('No synthetic suppression grant'); },
      purgeReadiness: () => ({ status: 'unavailable' }) },
    globalExerciseKind: id => id === 'global-press' ? 'resistance' : null,
    legacy: { readPlanRevision: () => null, listCompletedEvidence: accountId => {
      if (crossesMidnight?.(accountId)) instant = '2026-10-03T04:00:00.000Z';
      return [];
    } },
  });
  const community = service(db, now, { lifecycle,
    subjectEligibility: id => eligibility(db, id), assertRateLimit: () => {},
    activityFor: proof => createActivityCommunityReader({ service: activity, viewer, lifecycle,
      trustedContext: request => { proof.assertAuthorized(request); return proof; } }),
  });
  const group = community.createGroup(viewer, { name: 'Synthetic group', alias: 'Viewer', membershipDisclosureAccepted: true }, 'group');
  const invitation = community.issueInvitation(viewer, group.id, {}, 'invite');
  if (!invitation.tokenAvailable) throw new Error('Synthetic invitation unavailable');
  const joined = community.joinInvitation(subject, { token: invitation.token, alias: 'Subject', membershipDisclosureAccepted: true }, 'join');
  activity.createCalendar(subject, 'calendar', { timeZone: 'America/New_York', confirmed: true });
  activity.writeSchedule(subject, 'schedule', { expectedRevision: 0, effectiveFrom: '2026-10-01', week: week(5) });
  const enable = (key: string) => community.updateSharing(subject, group.id, {
    expectedRevision: community.readSharing(subject, group.id).revision,
    flags: { ...allFalse(), participation: true, workout: true, planAdherence: true, streakDays: true },
  }, key);
  const summary = (date: string) => community.readSummary(viewer, group.id, { from: date, to: date });
  const app = new Hono().route('/v1/community', createCommunityRoutes({ service: community, context: () => viewer }));
  const request = (query: string) => app.request(`/v1/community/groups/${group.id}/summary?${query}`);
  const extension = createCommunityExtension({ db, now, lifecycle, subjectEligibility: id => eligibility(db, id) });
  return { db, activity, community, extension, viewer, subject, group, memberId: joined.memberId, enable, summary,
    request, crossMidnight(during = (accountId: string) => accountId === subject.accountId) {
      instant = '2026-10-03T03:59:59.999Z'; crossesMidnight = during;
    },
    setNow(value: string) { instant = value; } };
}

test('a sharing member without a calendar leaves other members available and setup status is opt-in', async t => {
  const f = combinedFixture(); t.after(() => f.db.close());
  f.enable('share');
  f.community.updateSharing(f.viewer, f.group.id, { expectedRevision: 1, flags: { ...allFalse(), workout: true } }, 'share');
  f.setNow('2026-10-02T16:00:00.000Z');
  const query = 'from=2026-10-02&to=2026-10-02';
  const legacy = await (await f.request(query)).json() as CommunitySummary;
  assert.equal(legacy.summaryStatus, 'available');
  const empty = { memberId: f.group.memberId, alias: 'Viewer', days: [] };
  assert.deepEqual(legacy.members.find(row => row.alias === 'Viewer'), empty);
  assert.equal(legacy.members.find(row => row.alias === 'Subject')?.days[0]?.planAdherence, 'pending');
  const presented = await (await f.request(query + '&presentation=1')).json();
  assert.deepEqual(presented, { summaryStatus: 'available', members: legacy.members.map(row =>
    row.alias === 'Viewer' ? { ...empty, activityStatus: 'not_set_up' } : row) });
  for (const invalid of ['&presentation=1&presentation=1', '&presentation=0', '&other=1'])
    assert.equal((await f.request(query + invalid)).status, 422);
  f.community.withdraw(f.viewer, f.group.id, {}, 'stop');
  const withdrawn = await (await f.request(query + '&presentation=1')).json() as CommunitySummary;
  assert.deepEqual(withdrawn.members.find(row => row.alias === 'Viewer'), empty);
});

test('a New York midnight during projection preserves shared history and the UTC member’s current day', async t => {
  const f = combinedFixture(); t.after(() => f.db.close());
  f.enable('share');
  f.activity.createCalendar(f.viewer, 'calendar', { timeZone: 'UTC', confirmed: true });
  f.community.updateSharing(f.viewer, f.group.id, { expectedRevision: 1, flags: { ...allFalse(), workout: true } }, 'share');
  const query = 'from=2026-10-02&to=2026-10-03';
  f.crossMidnight();
  const legacy = await (await f.request(query)).json() as CommunitySummary;
  assert.equal(legacy.summaryStatus, 'available');
  const days = [
    { localDate: '2026-10-02', participation: 'unknown', workout: 'not_recorded', planAdherence: 'pending', streakDays: 0 },
    { localDate: '2026-10-03', participation: 'unknown', workout: 'unknown', planAdherence: 'unknown' },
  ];
  assert.deepEqual(legacy.members.find(row => row.alias === 'Subject'), { memberId: f.memberId, alias: 'Subject', days });
  assert.deepEqual(legacy.members.find(row => row.alias === 'Viewer'), { memberId: f.group.memberId, alias: 'Viewer',
    days: days.map(({ localDate }) => ({ localDate, workout: 'not_recorded' })) });
  f.crossMidnight();
  const presented = await (await f.request(query + '&presentation=1')).json();
  assert.deepEqual(presented, { summaryStatus: 'available', members: legacy.members.map(row =>
    row.alias === 'Subject' ? { ...row, activityStatus: 'behind', projectionThroughDate: '2026-10-02' } : row) });
});

test('midnight during the second projection marks both New York members behind for group totals', async t => {
  const f = combinedFixture(); t.after(() => f.db.close());
  f.enable('share');
  f.activity.createCalendar(f.viewer, 'calendar', { timeZone: 'America/New_York', confirmed: true });
  f.community.updateSharing(f.viewer, f.group.id, { expectedRevision: 1, flags: { ...allFalse(), workout: true } }, 'share');
  let projections = 0;
  f.crossMidnight(() => ++projections === 2);
  const summary = await (await f.request('from=2026-10-02&to=2026-10-02&presentation=1')).json() as CommunitySummary;
  assert.equal(summary.summaryStatus, 'available');
  assert.equal(summary.members.length, 2);
  for (const member of summary.members) {
    assert.equal(member.days[0]?.workout, 'not_recorded');
    assert.equal(member.activityStatus, 'behind');
    assert.equal(member.projectionThroughDate, '2026-10-02');
  }
});

test('midnight does not disclose a projection date when the unblock hides every shared day', async t => {
  const f = combinedFixture(); t.after(() => f.db.close());
  f.enable('share');
  f.setNow('2026-10-02T16:00:00.000Z');
  const block = f.extension.blockMember(f.viewer, f.group.id, f.memberId, {}, 'block');
  f.extension.unblock(f.viewer, block.id, { expectedRevision: block.revision }, 'unblock');
  f.crossMidnight();
  const summary = await (await f.request('from=2026-10-02&to=2026-10-02&presentation=1')).json() as CommunitySummary;
  assert.deepEqual(summary.members.find(row => row.alias === 'Subject'), { memberId: f.memberId, alias: 'Subject', days: [] });
});

test('a corrupt calendar timestamp or revision is never treated as missing setup', t => {
  for (const path of ['createdAt', 'revision']) {
    const f = combinedFixture(); t.after(() => f.db.close());
    f.enable('share');
    f.setNow('2026-10-02T16:00:00.000Z');
    f.community.updateSharing(f.viewer, f.group.id, { expectedRevision: 1, flags: { ...allFalse(), workout: true } }, 'share');
    f.db.prepare(`INSERT INTO activity_calendar SELECT ?, revision, time_zone, activation_date, json_set(data,?,?)
      FROM activity_calendar WHERE account_id=?`).run(f.viewer.accountId, '$.' + path, path === 'createdAt' ? 'broken' : 2, f.subject.accountId);
    assert.deepEqual(f.summary('2026-10-02'), { summaryStatus: 'unavailable', members: [] });
  }
});

test('current Activity row is usable after next complete sharing day; rest remains pending and no future row is accepted', t => {
  const f = combinedFixture(); t.after(() => f.db.close());
  f.enable('share');
  f.setNow('2026-10-02T16:00:00.000Z');
  const current = f.summary('2026-10-02');
  assert.equal(current.summaryStatus, 'available');
  const day = current.members.find(member => member.memberId === f.memberId)?.days[0];
  assert.equal(day?.planAdherence, 'pending');
  assert.equal(day?.participation, 'unknown');
  assert.equal(day?.workout, 'not_recorded');
  assert.deepEqual(f.summary('2026-10-03'), { summaryStatus: 'unavailable', members: [] });
  f.setNow('2026-10-03T16:00:00.000Z');
  assert.equal(f.summary('2026-10-02').members.find(member => member.memberId === f.memberId)?.days[0]?.planAdherence, 'met');
  f.activity.createEntry(f.subject, 'entry', { ...entryInput('current', '2026-10-03'),
    date: { ...entryInput('current').date, localDate: '2026-10-03', capturedAt: '2026-10-03T16:00:00.000Z', referenceLocalDate: '2026-10-03' } });
  const performed = f.summary('2026-10-03').members.find(member => member.memberId === f.memberId)?.days[0];
  assert.equal(performed?.workout, 'recorded');
  assert.equal(performed?.planAdherence, 'met');
  assert.equal(performed?.participation, 'recorded');
  assert.equal(JSON.stringify(performed).includes('global-press'), false);
});

test('shared streak replays only full local days after the latest unblock in either direction', t => {
  const f = combinedFixture(); t.after(() => f.db.close());
  f.enable('share');
  const workout = (date: string) => {
    const capturedAt = date + 'T16:00:00.000Z';
    f.setNow(capturedAt);
    const entry = entryInput('workout-' + date, date);
    f.activity.createEntry(f.subject, entry.draftId, { ...entry, date: { ...entry.date, capturedAt, referenceLocalDate: date } });
    return f.summary(date).members.find(m => m.memberId === f.memberId)?.days[0]?.streakDays;
  };
  const cycle = (owner: typeof f.viewer, memberId: string) => {
    const block = f.extension.blockMember(owner, f.group.id, memberId, {}, 'block');
    f.extension.unblock(owner, block.id, { expectedRevision: block.revision }, 'unblock');
  };
  assert.equal(workout('2026-10-03'), 2); // Friday's completed rest and Saturday's workout.
  cycle(f.viewer, f.memberId);
  assert.deepEqual(f.summary('2026-10-03').members.find(m => m.memberId === f.memberId)?.days, []);
  assert.equal(workout('2026-10-04'), 1);
  assert.equal(workout('2026-10-05'), 2);
  cycle(f.subject, f.group.memberId);
  assert.equal(workout('2026-10-06'), 1);
  assert.equal(f.activity.projection(f.subject.accountId, '2026-10-06', '2026-10-06').replay.currentPlanDays, 5);
});

test('current-day acceptance never backfills enrollment or sharing and suppression still denies the actual reader', t => {
  const f = combinedFixture(); t.after(() => f.db.close());
  f.enable('same-day-share');
  assert.equal(f.summary('2026-10-01').summaryStatus, 'available');
  assert.deepEqual(f.summary('2026-10-01').members.find(member => member.memberId === f.memberId)?.days, []);
  f.setNow('2026-10-02T16:00:00.000Z');
  assert.equal(f.summary('2026-10-02').members.find(member => member.memberId === f.memberId)?.days.length, 1);
  f.db.prepare("UPDATE synthetic_accounts SET state='suppressed' WHERE id=?").run(f.subject.accountId);
  assert.equal(f.summary('2026-10-02').members.some(member => member.memberId === f.memberId), false);
});
