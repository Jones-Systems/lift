import test from 'node:test';
import assert from 'node:assert/strict';
import { readCoachContext } from '../../src/coach/context.js';
import { installedAppView } from '../../src/schedule/installed-app.js';
import { rejects, scheduleFixture } from './fixture.js';
import { decodeSchedule } from './installed-app-decoder.js';

// One schedule is a log of dated changes and weekly saves. Wednesday 2027-03-03 15:00 UTC unless a test moves the clock.
type Fixture = ReturnType<typeof scheduleFixture>;
type Change = Parameters<Fixture['service']['addChange']>[1];
type Fields = Change extends infer Kind ? Kind extends Change ? Omit<Kind, 'expectedRevision'> : never : never;
type Entry = { weekday: number; planId: string };

function driver(f: Fixture) {
  const account = f.one.accountId;
  const read = (from: string, to: string) => f.service.read(account, { from, to });
  const revision = () => read('2027-03-03', '2027-03-03').revision;
  return {
    account, read, revision,
    change: (fields: Fields) => f.within(() => f.service.addChange(account, { expectedRevision: revision(), ...fields } as Change)).change,
    undo: (id: string) => f.within(() => f.service.removeChange(account, id, revision())),
    save: (template: Entry[], effectiveFrom?: string) => f.within(() => f.service.putTemplate(account,
      { expectedRevision: revision(), zone: read('2027-03-03', '2027-03-03').zone, template: template as never, ...(effectiveFrom ? { effectiveFrom } : {}) })),
    brief: (from: string, to: string) => read(from, to).days.map(day => `${day.date.slice(5)} ${day.planName} ${day.status}`),
  };
}
const plansOf = (f: Fixture) => ({ upper: f.createPlan('Upper').id, lower: f.createPlan('Lower').id, core: f.createPlan('Core').id });

test('a second weekly save leaves every earlier week exactly as the first left it', t => {
  const f = scheduleFixture(t), { upper, lower, core } = plansOf(f), s = driver(f);
  s.save([{ weekday: 1, planId: upper }, { weekday: 3, planId: upper }]);
  s.change({ kind: 'move', fromDate: '2027-03-08', toDate: '2027-03-09' });
  s.change({ kind: 'skip', fromDate: '2027-03-10' });
  s.save([{ weekday: 1, planId: lower }, { weekday: 3, planId: lower }], '2027-03-08');
  const before = s.read('2027-03-01', '2027-03-14').days;
  assert.deepEqual(s.brief('2027-03-08', '2027-03-14'), ['03-08 Lower planned', '03-09 Upper planned', '03-10 Lower skipped']);
  s.save([{ weekday: 2, planId: core }], '2027-03-15');
  assert.deepEqual(s.read('2027-03-01', '2027-03-14').days, before);
});

test('a second weekly save never moves a completed session an earlier push back had left alone', t => {
  const f = scheduleFixture(t, '2027-03-01T09:00:00.000Z'), { upper, lower, core } = plansOf(f), s = driver(f);
  s.save([{ weekday: 4, planId: upper }]);
  s.change({ kind: 'shift', fromDate: '2027-03-02', days: 1 });
  f.setNow('2027-03-01T10:00:00.000Z');
  s.save([{ weekday: 2, planId: lower }]);
  f.finish(lower, '2027-03-02T10:00:00.000Z');
  f.setNow('2027-03-03T10:00:00.000Z');
  const before = s.read('2027-03-01', '2027-03-07').days;
  assert.deepEqual(s.brief('2027-03-01', '2027-03-07'), ['03-02 Lower done']);
  s.save([{ weekday: 5, planId: core }], '2027-03-08');
  assert.deepEqual(s.read('2027-03-01', '2027-03-07').days, before);
});

test('a session moved off its day is not planned a second time by a new weekly plan', t => {
  const f = scheduleFixture(t), { upper, lower, core } = plansOf(f), s = driver(f);
  s.save([{ weekday: 3, planId: upper }, { weekday: 4, planId: lower }, { weekday: 5, planId: core }]);
  s.change({ kind: 'move', fromDate: '2027-03-12', toDate: '2027-03-10', onConflict: 'shift' });
  s.change({ kind: 'move', fromDate: '2027-03-12', toDate: '2027-03-13', onConflict: 'swap' });
  s.save([{ weekday: 4, planId: lower }, { weekday: 5, planId: core }], '2027-03-08');
  const ids = s.read('2027-03-08', '2027-03-21').days.map(day => day.sessionId);
  assert.equal(new Set(ids).size, ids.length, 'every session has its own id');
  assert.deepEqual(s.brief('2027-03-08', '2027-03-14'), ['03-10 Core planned', '03-13 Lower planned']);
});

test('a weekly plan starting tomorrow keeps a completed session that was swapped into today', t => {
  const f = scheduleFixture(t), { upper, lower, core } = plansOf(f), s = driver(f);
  s.save([{ weekday: 3, planId: upper }, { weekday: 4, planId: lower }]);
  s.change({ kind: 'move', fromDate: '2027-03-04', toDate: '2027-03-03', onConflict: 'swap' });
  f.finish(lower, '2027-03-03T10:00:00.000Z');
  s.save([{ weekday: 4, planId: core }], '2027-03-04');
  assert.deepEqual(s.brief('2027-03-03', '2027-03-04'), ['03-03 Lower done', '03-04 Upper planned', '03-04 Core planned']);
});

test('taking off one of two equal sessions never hands its completed workout to the other', t => {
  const f = scheduleFixture(t), { upper, core } = plansOf(f), s = driver(f);
  s.save([{ weekday: 5, planId: core }]);
  const first = s.change({ kind: 'add', toDate: '2027-03-03', planId: upper }), second = s.change({ kind: 'add', toDate: '2027-03-03', planId: upper });
  f.finish(upper, '2027-03-03T10:00:00.000Z');
  const before = s.read('2027-03-03', '2027-03-03').days;
  rejects(() => s.change({ kind: 'putBack', changeId: first.id }), 409, 'put_back_conflict', details => assert.deepEqual(details, { changeId: first.id, reason: 'logged' }));
  rejects(() => s.undo(first.id), 409, 'schedule_undo_not_latest');
  assert.deepEqual(s.read('2027-03-03', '2027-03-03').days, before);
  s.change({ kind: 'putBack', changeId: second.id });
});

test('putting back a skipped session never takes over a completed extra', t => {
  const f = scheduleFixture(t), { upper } = plansOf(f), s = driver(f);
  s.save([{ weekday: 3, planId: upper }]);
  const skip = s.change({ kind: 'skip', fromDate: '2027-03-03' });
  s.change({ kind: 'add', toDate: '2027-03-03', planId: upper });
  f.finish(upper, '2027-03-03T10:00:00.000Z');
  assert.deepEqual(s.brief('2027-03-03', '2027-03-03'), ['03-03 Upper skipped', '03-03 Upper done']);
  s.change({ kind: 'putBack', changeId: skip.id });
  assert.deepEqual(s.brief('2027-03-03', '2027-03-03'), ['03-03 Upper planned', '03-03 Upper done']);
});

test('undo is refused when it would undo a completed, started or past day', t => {
  const f = scheduleFixture(t), { upper, lower, core } = plansOf(f), s = driver(f);
  s.save([{ weekday: 4, planId: upper }]);
  const move = s.change({ kind: 'move', fromDate: '2027-03-04', toDate: '2027-03-03' });
  f.finish(upper, '2027-03-03T10:00:00.000Z');
  rejects(() => s.undo(move.id), 409, 'schedule_session_finished');
  // A one-off in progress can neither move nor be taken off.
  const oneOff = s.change({ kind: 'add', toDate: '2027-03-03', planId: lower });
  f.start(lower, '2027-03-03T14:00:00.000Z');
  rejects(() => s.change({ kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-06', sessionId: `a:${oneOff.id}` }), 409, 'schedule_session_started');
  rejects(() => s.undo(oneOff.id), 409, 'schedule_session_started');
  // Added for Saturday, moved to Friday: on Saturday its Friday is over, though the add still names today.
  const extra = s.change({ kind: 'add', toDate: '2027-03-06', planId: core });
  s.change({ kind: 'move', fromDate: '2027-03-06', toDate: '2027-03-05' });
  f.setNow('2027-03-06T09:00:00.000Z');
  const before = s.read('2027-03-01', '2027-03-07').days;
  rejects(() => s.undo(extra.id), 409, 'schedule_undo_not_latest');
  assert.deepEqual(s.read('2027-03-01', '2027-03-07').days, before);
});

test('a workout finished after midnight protects the day it was finished on', t => {
  const f = scheduleFixture(t), { upper, lower, core } = plansOf(f), s = driver(f);
  s.save([{ weekday: 3, planId: lower }]);
  const oneOff = s.change({ kind: 'add', toDate: '2027-03-03', planId: upper });
  const session = f.finish(upper, '2027-03-03T00:30:00.000Z');
  f.db.prepare('UPDATE workout_sessions SET started_at=? WHERE id=?').run('2027-03-02T23:30:00.000Z', session);
  const before = s.read('2027-03-01', '2027-03-07').days;
  assert.deepEqual(s.brief('2027-03-03', '2027-03-03'), ['03-03 Lower planned', '03-03 Upper done']);
  rejects(() => s.undo(oneOff.id), 409, 'schedule_session_finished');
  assert.equal(s.save([{ weekday: 3, planId: core }]).effectiveFrom, '2027-03-04');
  assert.deepEqual(s.read('2027-03-01', '2027-03-07').days, before);
});

/** Tuesday 2027-03-02 23:30 UTC: a workout starts, an unrelated edit follows at 23:45, and it is finished on Wednesday at 00:30. */
function finishedAfterMidnight(f: Fixture, weekdays: number[], edited = true) {
  const { upper, lower } = plansOf(f), s = driver(f);
  f.setNow('2027-03-01T09:00:00.000Z');
  s.save(weekdays.map(weekday => ({ weekday, planId: upper })));
  const session = f.start(upper, '2027-03-02T23:30:00.000Z');
  f.setNow('2027-03-02T23:45:00.000Z');
  if (edited) s.change({ kind: 'add', toDate: '2027-03-10', planId: lower });
  f.within(() => f.domain.completeSession(s.account, session, f.domain.session(s.account, session).revision));
  f.db.prepare('UPDATE workout_sessions SET completed_at=? WHERE id=?').run('2027-03-03T00:30:00.000Z', session);
  f.setNow('2027-03-03T01:00:00.000Z');
  return { ...s, upper, lower };
}

test('an unrelated edit during a workout never moves its completion off the day it was finished on', t => {
  for (const edited of [false, true]) {
    const f = scheduleFixture(t), s = finishedAfterMidnight(f, [2, 3], edited), days = () => s.brief('2027-03-02', '2027-03-03');
    assert.deepEqual(days(), ['03-02 Upper planned', '03-03 Upper done'], `edited: ${edited}`);
    assert.deepEqual(s.brief('2027-03-02', '2027-03-02'), ['03-02 Upper planned']);
    rejects(() => s.change({ kind: 'skip', fromDate: '2027-03-03' }), 409, 'schedule_session_finished');
    s.change({ kind: 'add', toDate: '2027-03-11', planId: s.lower });
    assert.deepEqual(days(), ['03-02 Upper planned', '03-03 Upper done']);
    f.setNow('2027-03-05T09:00:00.000Z');
    s.change({ kind: 'add', toDate: '2027-03-12', planId: s.lower });
    assert.deepEqual(days(), ['03-02 Upper planned', '03-03 Upper done']);
  }
});

test('a workout finished after midnight keeps its started session when the next day had none of its plan', t => {
  const f = scheduleFixture(t), s = finishedAfterMidnight(f, [2]), days = () => s.brief('2027-03-02', '2027-03-03');
  assert.deepEqual(days(), ['03-02 Upper done']);
  s.change({ kind: 'add', toDate: '2027-03-03', planId: s.upper }); // added after it was finished
  assert.deepEqual(days(), ['03-02 Upper done', '03-03 Upper planned']);
  s.change({ kind: 'skip', fromDate: '2027-03-03' });
  assert.deepEqual(days(), ['03-02 Upper done', '03-03 Upper skipped']);
});

test('a completed session stays on its day when a new time zone puts its finish on the next one', t => {
  const f = scheduleFixture(t, '2027-03-02T09:00:00.000Z'), { upper } = plansOf(f), s = driver(f);
  const template = [2, 3].map(weekday => ({ weekday, planId: upper }));
  s.save(template);
  const session = f.finish(upper, '2027-03-02T23:30:00.000Z');
  f.db.prepare('UPDATE workout_sessions SET started_at=? WHERE id=?').run('2027-03-02T22:30:00.000Z', session);
  f.setNow('2027-03-02T23:45:00.000Z');
  // Started on Tuesday and finished on Wednesday in Berlin, but recorded on Tuesday in UTC.
  f.within(() => f.service.putTemplate(s.account, { expectedRevision: s.revision(), zone: 'Europe/Berlin', template }));
  assert.deepEqual(s.brief('2027-03-02', '2027-03-03'), ['03-02 Upper done', '03-03 Upper planned']);
  s.change({ kind: 'skip', fromDate: '2027-03-03' });
  assert.deepEqual(s.brief('2027-03-02', '2027-03-03'), ['03-02 Upper done', '03-03 Upper skipped']);
});

test('a day resolves the same whatever window asks for it', t => {
  const f = scheduleFixture(t, '2027-03-01T09:00:00.000Z'), { upper } = plansOf(f), s = driver(f);
  s.save([1, 3, 5].map(weekday => ({ weekday, planId: upper })));
  s.change({ kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-05', onConflict: 'shift' });
  const wide = s.read('2027-03-01', '2027-03-14').days;
  assert.deepEqual(s.read('2027-03-10', '2027-03-14').days, wide.filter(day => day.date >= '2027-03-10'));
  s.change({ kind: 'time', fromDate: '2027-03-11', time: { kind: 'evening' } });
});

test('only the newest change can be undone, so a later one is never cancelled silently', t => {
  const f = scheduleFixture(t), { upper } = plansOf(f), s = driver(f);
  s.save([3, 4, 5].map(weekday => ({ weekday, planId: upper })));
  const move = s.change({ kind: 'move', fromDate: '2027-03-10', toDate: '2027-03-13' });
  const skip = s.change({ kind: 'skip', fromDate: '2027-03-13' }), before = s.read('2027-03-08', '2027-03-14').days;
  rejects(() => s.undo(move.id), 409, 'schedule_undo_not_latest');
  assert.deepEqual(s.read('2027-03-08', '2027-03-14').days, before);
  s.undo(skip.id); s.save([], '2027-03-20');
  rejects(() => s.undo(move.id), 409, 'schedule_undo_not_latest'); // a weekly save came after it
});

test('undoing moves out of order cannot send a session into the past', t => {
  const f = scheduleFixture(t), { upper } = plansOf(f), s = driver(f);
  s.save([{ weekday: 6, planId: upper }]);
  const first = s.change({ kind: 'move', fromDate: '2027-03-06', toDate: '2027-03-05' }), second = s.change({ kind: 'move', fromDate: '2027-03-05', toDate: '2027-03-06' });
  s.change({ kind: 'move', fromDate: '2027-03-06', toDate: '2027-03-03' });
  rejects(() => s.undo(second.id), 409, 'schedule_undo_not_latest');
  f.setNow('2027-03-05T09:00:00.000Z');
  rejects(() => s.undo(first.id), 409, 'schedule_undo_not_latest');
  assert.deepEqual(s.brief('2027-03-02', '2027-03-07'), ['03-03 Upper planned']);
});

test('a schedule stored by the previous server reads as it did there, before and after its first new change', t => {
  const f = scheduleFixture(t, undefined, '2027-01-01T00:00:00.000Z'), { upper, lower } = plansOf(f), s = driver(f);
  // Wednesday Upper and Thursday Lower were swapped, then Upper was archived: that server then showed Lower on Thursday.
  f.db.prepare('INSERT INTO documents VALUES (?,?,1,?)').run(s.account, 'schedule', JSON.stringify({ zone: 'UTC',
    template: [{ weekday: 3, planId: upper }, { weekday: 4, planId: lower }, { weekday: 5, planId: lower }],
    changes: [{ id: '00000000-0000-4000-8000-000000000001', createdAt: '2027-03-02T08:00:00.000Z', kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-04', onConflict: 'swap' },
      { id: '00000000-0000-4000-8000-000000000002', createdAt: '2027-03-02T08:00:01.000Z', kind: 'move', fromDate: '2027-03-05', toDate: '2027-03-04' }] }));
  f.db.prepare('UPDATE plans SET archived=1 WHERE id=?').run(upper);
  f.finish(lower, '2027-03-04T10:00:00.000Z');
  f.setNow('2027-03-05T09:00:00.000Z');
  // One workout marked every session of its plan that day.
  assert.deepEqual(s.brief('2027-02-22', '2027-03-07'), ['02-25 Lower planned', '02-26 Lower planned', '03-04 Lower done', '03-04 Lower done']);
  const before = s.read('2027-02-01', '2027-03-04').days;
  s.save([{ weekday: 1, planId: lower }], '2027-03-08');
  f.within(() => f.domain.archivePlan(s.account, lower, 1));
  assert.deepEqual(s.read('2027-02-01', '2027-03-04').days, before);
});

test('a time zone change never reopens or reassigns a passed, completed or started day', t => {
  const f = scheduleFixture(t, '2027-03-02T12:00:00.000Z'), { upper, lower, core } = plansOf(f), s = driver(f);
  s.save([{ weekday: 2, planId: core }]);
  s.change({ kind: 'add', toDate: '2027-03-03', planId: upper });
  const extra = s.change({ kind: 'add', toDate: '2027-03-03', planId: lower });
  f.finish(upper, '2027-03-03T00:40:00.000Z'); f.start(lower, '2027-03-03T00:50:00.000Z');
  f.setNow('2027-03-03T01:00:00.000Z');
  const before = s.read('2027-02-22', '2027-03-03').days;
  assert.deepEqual(s.brief('2027-03-02', '2027-03-03'), ['03-02 Core planned', '03-03 Upper done', '03-03 Lower planned']);
  // It is still Tuesday in Los Angeles.
  f.within(() => f.service.putTemplate(s.account, { expectedRevision: s.revision(), zone: 'America/Los_Angeles', template: [{ weekday: 2, planId: core }] }));
  assert.equal(s.read('2027-03-01', '2027-03-07').today, '2027-03-02');
  assert.deepEqual(s.read('2027-02-22', '2027-03-03').days, before);
  rejects(() => s.change({ kind: 'skip', fromDate: '2027-03-02' }), 422, 'schedule_date_in_past');
  rejects(() => s.change({ kind: 'skip', fromDate: '2027-03-03', sessionId: `a:${extra.id}` }), 409, 'schedule_session_started');
  rejects(() => s.change({ kind: 'putBack', changeId: extra.id }), 409, 'put_back_conflict');
  assert.deepEqual(s.read('2027-02-22', '2027-03-03').days, before);
});

test('any number of weekly saves keeps the oldest completed day', t => {
  const f = scheduleFixture(t, '2027-03-01T09:00:00.000Z'), { upper, core } = plansOf(f), s = driver(f), all = [1, 2, 3, 4, 5, 6, 7];
  s.save(all.map(weekday => ({ weekday, planId: upper })));
  f.finish(upper, '2027-03-01T10:00:00.000Z');
  const day = (offset: number) => new Date(Date.UTC(2027, 2, 1 + offset)).toISOString().slice(0, 10);
  for (let offset = 1; offset <= 230; offset++) { f.setNow(`${day(offset)}T09:00:00.000Z`); s.save(all.map(weekday => ({ weekday, planId: offset % 2 ? core : upper }))); }
  assert.deepEqual(s.brief('2027-03-01', '2027-03-03'), ['03-01 Upper done', '03-02 Core planned', '03-03 Upper planned']);
});

test('archiving a scheduled plan keeps its past days and makes older requests stale', t => {
  const f = scheduleFixture(t), { upper, lower } = plansOf(f), s = driver(f);
  s.save([{ weekday: 5, planId: lower }]);
  s.change({ kind: 'add', toDate: '2027-03-05', planId: upper });
  const seen = s.revision();
  f.within(() => f.domain.archivePlan(s.account, lower, 1));
  rejects(() => f.within(() => f.service.addChange(s.account, { expectedRevision: seen, kind: 'skip', fromDate: '2027-03-05' })), 409, 'stale_revision');
  f.setNow('2027-03-06T09:00:00.000Z');
  const before = s.read('2027-03-02', '2027-03-05').days;
  f.within(() => f.domain.archivePlan(s.account, upper, 1));
  assert.deepEqual(before.map(day => day.planName), ['Upper']);
  assert.deepEqual(s.read('2027-03-02', '2027-03-05').days, before);
});

test('a coach read leaves another account’s archive on the live schedule clock', t => {
  const start = '2027-03-03T15:00:00.000Z', f = scheduleFixture(t, start);
  const { accountId } = f.two, plan = f.createPlan('Daily', undefined, f.two);
  const template = [1, 2, 3, 4, 5, 6, 7].map(weekday => ({ weekday, planId: plan.id }));
  f.within(() => f.service.putTemplate(accountId, { expectedRevision: 0, zone: 'UTC', template }), f.two);
  readCoachContext(f.domain, f.one.accountId, { message: 'Show my schedule', inputMode: 'text', zone: 'UTC' }, Date.parse(start));

  f.setNow('2027-03-13T15:00:00.000Z');
  const history = () => f.service.read(accountId, { from: '2027-03-03', to: '2027-03-12' }).days;
  const before = history();
  assert.equal(before.length, 10);
  f.within(() => f.domain.archivePlan(accountId, plan.id, plan.revision), f.two);
  assert.deepEqual(history(), before);
});

test('archiving a weekly plan keeps its completed workout and the sessions its move pushed back', t => {
  const f = scheduleFixture(t), { upper, lower, core } = plansOf(f), s = driver(f);
  s.save([{ weekday: 3, planId: lower }, { weekday: 4, planId: core }, { weekday: 5, planId: upper }]);
  s.change({ kind: 'move', fromDate: '2027-03-05', toDate: '2027-03-03', onConflict: 'shift' });
  f.finish(upper, '2027-03-03T10:00:00.000Z');
  const days = () => s.read('2027-03-03', '2027-03-14').days;
  const before = days();
  assert.equal(before[0]!.status, 'done');
  f.within(() => f.domain.archivePlan(s.account, upper, 1));
  assert.deepEqual(days(), before.filter(day => day.planId !== upper || day.status === 'done'));
  const skip = s.change({ kind: 'skip', fromDate: '2027-03-04' });
  assert.equal(days()[1]!.status, 'skipped');
  s.undo(skip.id);
  assert.deepEqual(days(), before.filter(day => day.planId !== upper || day.status === 'done'));
});

test('an extra session can be taken off after any number of moves', t => {
  const f = scheduleFixture(t), { upper, core } = plansOf(f), s = driver(f);
  s.save([{ weekday: 1, planId: core }]);
  const extra = s.change({ kind: 'add', toDate: '2027-03-05', planId: upper });
  s.change({ kind: 'move', fromDate: '2027-03-05', toDate: '2027-03-06' }); s.change({ kind: 'move', fromDate: '2027-03-06', toDate: '2027-03-05' });
  s.change({ kind: 'putBack', changeId: extra.id });
  assert.deepEqual(s.brief('2027-03-03', '2027-03-07'), []);
});

test('no date in a change may be more than a year ahead', t => {
  const f = scheduleFixture(t), { upper } = plansOf(f), s = driver(f);
  s.save([1, 2, 3, 4, 5, 6, 7].map(weekday => ({ weekday, planId: upper })));
  for (const fields of [{ kind: 'skip', fromDate: '2028-03-04' }, { kind: 'time', fromDate: '9999-12-31', time: { kind: 'any' } }, { kind: 'shift', fromDate: '2028-03-04', days: 1 },
    { kind: 'move', fromDate: '2028-03-03', toDate: '2028-03-04' }] as Fields[]) rejects(() => s.change(fields), 422, 'schedule_date_too_far');
  s.change({ kind: 'skip', fromDate: '2028-03-03' });
});

test('waiting weekly plans never change the days before them, however many are saved', t => {
  const f = scheduleFixture(t), { upper, lower, core } = plansOf(f), s = driver(f);
  s.save([]);
  s.save([{ weekday: 3, planId: upper }], '2027-03-17');
  s.save([{ weekday: 5, planId: lower }], '2027-04-07');
  assert.deepEqual(s.read('2027-03-03', '2027-03-16').days, [], 'the empty plan stays empty');
  f.setNow('2027-03-04T09:00:00.000Z');
  s.save([{ weekday: 4, planId: upper }]);
  const today = s.read('2027-03-04', '2027-03-10').days;
  for (let offset = 0; offset < 53; offset++)
    s.save([{ weekday: offset % 7 + 1, planId: core }], new Date(Date.UTC(2027, 2, 11 + offset)).toISOString().slice(0, 10));
  assert.deepEqual(s.read('2027-03-04', '2027-03-10').days, today);
});

function seedExtras(f: Fixture, planId: string, toDate: string) {
  const changes = Array.from({ length: 138 }, (_, index) => ({ id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    createdAt: '2027-03-03T15:00:00.000Z', kind: 'add', toDate, planId }));
  const row = f.db.prepare("SELECT data FROM documents WHERE account_id=? AND kind='schedule'").get(f.one.accountId) as { data: string };
  f.db.prepare("UPDATE documents SET data=? WHERE account_id=? AND kind='schedule'").run(JSON.stringify({ ...JSON.parse(row.data) as object, changes }), f.one.accountId);
}

test('a write that would put more sessions in one read than an installed app accepts is refused', t => {
  const f = scheduleFixture(t), { upper } = plansOf(f), s = driver(f);
  s.save([1, 2, 3, 4, 5, 6, 7].map(weekday => ({ weekday, planId: upper })));
  // 62 weekly days leave room for 138 extras.
  seedExtras(f, upper, '2027-03-10');
  assert.equal(s.read('2027-03-03', '2027-05-03').days.length, 200);
  rejects(() => s.change({ kind: 'add', toDate: '2027-03-12', planId: upper }), 422, 'schedule_session_limit');
  s.change({ kind: 'time', fromDate: '2027-03-12', time: { kind: 'evening' } });
});

test('the session limit counts the previous weekly plan up to the day before the first save', t => {
  const f = scheduleFixture(t, undefined, '2027-01-01T00:00:00.000Z'), planId = f.createPlan('Daily').id, s = driver(f);
  f.within(() => f.domain.patchDocument(s.account, 'preferences', { expectedRevision: 0, trainingDaysPerWeek: 7 }));
  s.save([]);
  const today = '2027-03-03', tomorrow = '2027-03-04';
  seedExtras(f, planId, today);
  const add = (toDate: string) => s.change({ kind: 'add', toDate, planId });
  add(today);
  const full = s.read('2027-01-01', today);
  assert.equal(decodeSchedule(installedAppView(full)).days.length, 200); // 61 earlier days and 139 extras
  rejects(() => add(today), 422, 'schedule_session_limit');
  assert.deepEqual(s.read('2027-01-01', today), full);
  add(tomorrow);
  assert.equal(s.read('2027-01-02', tomorrow).days.length, 200);
});

test('archiving the source of a swap keeps both displaced sessions out of a full 62-day read', t => {
  const f = scheduleFixture(t, undefined, '2027-01-01T00:00:00.000Z'), s = driver(f), b = f.createPlan('B');
  const today = '2027-03-03', friday = '2027-03-05', window = () => s.read('2027-01-01', today);
  f.within(() => f.domain.patchDocument(s.account, 'preferences', { expectedRevision: 0, trainingDaysPerWeek: 7 }));
  assert.equal(window().days.length, 62);
  s.save([]);
  const a = f.createPlan('A'), add = () => s.change({ kind: 'add', toDate: today, planId: b.id });
  const displaced = [add(), add()].map(change => `a:${change.id}`);
  const source = s.change({ kind: 'add', toDate: friday, planId: a.id });
  s.change({ kind: 'move', sessionId: `a:${source.id}`, fromDate: friday, toDate: today, onConflict: 'swap' });
  for (let i = 0; i < 138; i++) add();
  const full = window(), swapped = s.read(friday, friday).days;
  assert.equal(decodeSchedule(installedAppView(full)).days.length, 200);
  assert.deepEqual(swapped.map(day => day.sessionId), displaced);

  f.within(() => f.domain.archivePlan(s.account, a.id, a.revision));
  const after = window();
  assert.equal(decodeSchedule(installedAppView(after)).days.length, 199);
  assert.deepEqual(after.days, full.days.filter(day => day.planId !== a.id));
  assert.deepEqual(s.read(friday, friday).days, swapped);
  add();
  assert.equal(decodeSchedule(installedAppView(window())).days.length, 200);
  rejects(add, 422, 'schedule_session_limit');
});

test('a weekly save counts swap occupants pushed past the editing horizon by repeated shifts', t => {
  const f = scheduleFixture(t), s = driver(f), a = f.createPlan('A'), b = f.createPlan('B');
  const day = (offset: number) => new Date(Date.UTC(2027, 2, 3 + offset)).toISOString().slice(0, 10);
  s.save([]);
  seedExtras(f, b.id, day(365));
  const extra = s.change({ kind: 'add', toDate: day(365), planId: b.id });
  const source = s.change({ kind: 'add', toDate: day(366), planId: a.id });
  s.change({ kind: 'move', sessionId: `a:${source.id}`, fromDate: day(366), toDate: day(365), onConflict: 'swap' });
  for (let i = 0; i < 10; i++) s.change({ kind: 'shift', fromDate: day(366), days: 7 });
  f.within(() => f.domain.archivePlan(s.account, a.id, a.revision));

  const window = () => s.read(day(375), day(436));
  const daily = () => s.save([1, 2, 3, 4, 5, 6, 7].map(weekday => ({ weekday, planId: b.id })), day(366));
  const before = window();
  assert.equal(before.days.length, 139);
  assert.ok(before.days.every(session => session.date === day(436) && session.planId === b.id));
  rejects(daily, 422, 'schedule_session_limit');
  assert.deepEqual(window(), before);

  s.change({ kind: 'putBack', changeId: extra.id });
  daily();
  assert.equal(decodeSchedule(installedAppView(window())).days.length, 200);
  f.within(() => f.domain.archivePlan(s.account, b.id, b.revision));
  assert.deepEqual(decodeSchedule(installedAppView(window())).days, []);
});

test('a move stored before session ids keeps its session when the weekly plan changes', t => {
  const f = scheduleFixture(t), { upper, lower } = plansOf(f), s = driver(f);
  f.db.prepare('INSERT INTO documents VALUES (?,?,1,?)').run(s.account, 'schedule', JSON.stringify({ zone: 'UTC', template: [{ weekday: 1, planId: upper }],
    changes: [{ id: '00000000-0000-4000-8000-000000000001', createdAt: '2027-03-02T08:00:00.000Z', kind: 'move', fromDate: '2027-03-08', toDate: '2027-03-09' }] }));
  s.save([{ weekday: 1, planId: lower }]);
  assert.deepEqual(s.brief('2027-03-08', '2027-03-14'), ['03-08 Lower planned', '03-09 Upper planned']);
});

test('a request that cannot say which session it means is refused on a shared day', t => {
  const f = scheduleFixture(t), { upper, lower, core } = plansOf(f), s = driver(f);
  s.save([{ weekday: 5, planId: upper }, { weekday: 1, planId: lower }]);
  const extra = s.change({ kind: 'add', toDate: '2027-03-05', planId: core }), rows = f.scheduleRows();
  for (const fields of [{ kind: 'skip', fromDate: '2027-03-05' }, { kind: 'time', fromDate: '2027-03-05', time: { kind: 'evening' } },
    { kind: 'move', fromDate: '2027-03-05', toDate: '2027-03-06' }, { kind: 'move', fromDate: '2027-03-08', toDate: '2027-03-05', onConflict: 'swap' }] as Fields[])
    rejects(() => s.change(fields), 409, 'schedule_session_ambiguous');
  assert.deepEqual(f.scheduleRows(), rows);
  s.change({ kind: 'skip', fromDate: '2027-03-05', sessionId: `a:${extra.id}` });
  s.change({ kind: 'skip', fromDate: '2027-03-05' }); // only one is left to mean
});

test('any order of saves, changes, undos and workouts keeps ids unique, history fixed and windows consistent', t => {
  const f = scheduleFixture(t, '2027-03-01T09:00:00.000Z'), s = driver(f), plans = Object.values(plansOf(f));
  let seed = 20270301, applied = 0;
  const random = (size: number) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return Math.floor(seed / 65536) % size; };
  const pick = <T>(values: readonly T[]) => values[random(values.length)]!;
  const date = (offset: number) => new Date(Date.UTC(2027, 2, 1 + offset)).toISOString().slice(0, 10);
  const from = date(-7), to = date(54);
  s.save([1, 3, 5].map((weekday, index) => ({ weekday, planId: plans[index]! })));
  // The clock stops three times a day, so the zones below are often on different dates.
  const hours = ['02:00', '09:00', '20:00'];
  let today = 0, hour = 1, zone = 'UTC', zones = 0;
  const history = new Map<string, unknown>(), settled = (days: ReturnType<typeof s.read>['days']) =>
    days.filter(day => day.status === 'done' || day.date < date(today - 1)).map(({ changeId: _change, ...day }) => day);
  for (let step = 0; step < 140; step++) {
    const before = s.read(from, to), planned = before.days.filter(day => day.status === 'planned' && day.date >= date(today));
    const session = planned.length ? pick(planned) : undefined, action = random(14);
    let start: string | undefined;
    try {
      if (action === 0) {
        const wanted = random(2) ? date(today + random(15)) : undefined;
        start = s.save([1, 2, 3, 4, 5, 6, 7].filter(() => random(2)).map(weekday => ({ weekday, planId: pick(plans) })), wanted).effectiveFrom;
      } else if (action <= 4 && session) {
        const conflict = pick(['swap', 'shift', undefined] as const);
        s.change({ kind: 'move', fromDate: session.date, sessionId: session.sessionId, toDate: date(today + random(14)), ...(conflict ? { onConflict: conflict } : {}) });
      } else if (action === 5 && session) s.change({ kind: 'skip', fromDate: session.date, sessionId: session.sessionId });
      else if (action === 6) s.change({ kind: 'shift', fromDate: date(today + random(7)), days: 1 + random(2), ...(random(2) ? { until: date(today + 7 + random(7)) } : {}) });
      else if (action === 7) s.change({ kind: 'add', toDate: date(today + random(10)), planId: pick(plans) });
      else if (action === 8 && before.changes.length) s.undo(random(4) ? before.changes.at(-1)!.id : pick(before.changes).id);
      else if (action === 9 && !random(3)) {
        const spare = f.createPlan(`Spare${step}`);
        if (random(2)) s.change({ kind: 'add', toDate: date(today + random(4)), planId: spare.id });
        f.within(() => f.domain.archivePlan(s.account, spare.id, 1));
      } else if (action === 9) {
        zone = pick(['UTC', 'America/Los_Angeles', 'Pacific/Auckland']); zones++;
        start = f.within(() => f.service.putTemplate(s.account, { expectedRevision: s.revision(), zone, template: before.template })).effectiveFrom;
      }
      else if (action === 10) {
        const skips = before.changes.filter(change => change.kind === 'skip' || change.kind === 'add');
        if (skips.length) s.change({ kind: 'putBack', changeId: pick(skips).id });
      } else if (action === 11) {
        const due = planned.find(day => day.date === before.today);
        if (due) f.finish(due.planId, `${date(today)}T${hours[hour]}:00.000Z`);
      } else if (action >= 12 && today < 40) {
        if (++hour === hours.length) { hour = 0; today++; }
        f.setNow(`${date(today)}T${hours[hour]}:00.000Z`);
      }
      applied++;
    } catch (error) { assert.ok(error instanceof Error && 'code' in error && !['stored_schedule_invalid'].includes(String(error.code)), String(error)); }
    const after = s.read(from, to), ids = after.days.map(day => day.sessionId), label = `step ${step}, action ${action}`;
    assert.equal(new Set(ids).size, ids.length, `${label}: ids are unique`);
    const now = new Map(after.days.map(({ changeId: _change, ...day }) => [day.sessionId, day]));
    for (const [id, day] of history) assert.deepEqual(now.get(id), day, `${label}: a completed or past session stays as it was`);
    for (const day of settled(after.days)) history.set(day.sessionId, day);
    if (start) assert.deepEqual(after.days.filter(day => day.date < start!), before.days.filter(day => day.date < start!), `${label}: days before ${start} are untouched`);
    const first = random(50), last = first + random(12);
    assert.deepEqual(s.read(date(first - 7), date(last - 7)).days, after.days.filter(day => day.date >= date(first - 7) && day.date <= date(last - 7)), `${label}: windows agree`);
  }
  assert.ok(applied > 60 && today > 2 && zones > 1, `the sequence did real work: ${applied} steps, ${today} days`);
});
