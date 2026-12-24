import test from 'node:test';
import assert from 'node:assert/strict';
import { civilFromDay, dayNumber, derivedWeekdays, plannedOn, resolveSchedule, weekdayOf } from '../../src/schedule/resolve.js';
import type { ScheduleChange, TemplateEntry } from '../../src/schedule/schemas.js';

// Monday 2027-03-01 .. Sunday 2027-03-14; US clocks change on Sunday 2027-03-14.
const plans = new Map([['plan-a', { name: 'Upper' }], ['plan-b', { name: 'Lower' }]]);
const template: TemplateEntry[] = [{ weekday: 1, planId: 'plan-a', time: { kind: 'morning' } }, { weekday: 3, planId: 'plan-b' }, { weekday: 5, planId: 'plan-a' }];
let sequence = 0;
const change = (fields: Record<string, unknown>): ScheduleChange =>
  ({ id: `00000000-0000-4000-8000-${String(++sequence).padStart(12, '0')}`, createdAt: '2027-03-01T08:00:00.000Z', ...fields }) as ScheduleChange;
const resolve = (changes: ScheduleChange[] = [], finished = new Set<string>(), from = '2027-03-01', to = '2027-03-14') =>
  resolveSchedule({ template, changes, plans, finished, from, to });
const brief = (days: ReturnType<typeof resolve>) => days.map(day => `${day.date} ${day.planId} ${day.status}${day.movedFrom ? ` from ${day.movedFrom}` : ''}`);

test('civil day arithmetic and ISO weekdays are zone free', () => {
  assert.equal(weekdayOf(dayNumber('2027-03-01')), 1);
  assert.equal(weekdayOf(dayNumber('2027-03-14')), 7);
  assert.equal(civilFromDay(dayNumber('2027-03-14') + 1), '2027-03-15');
  assert.equal(civilFromDay(dayNumber('2024-02-28') + 1), '2024-02-29');
  assert.deepEqual(derivedWeekdays(3), [1, 3, 5]);
  assert.deepEqual(derivedWeekdays(7), [1, 2, 3, 4, 5, 6, 7]);
});

test('template resolves weekly across a week boundary and keeps time hints', () => {
  const days = resolve();
  assert.deepEqual(brief(days), ['2027-03-01 plan-a planned', '2027-03-03 plan-b planned', '2027-03-05 plan-a planned',
    '2027-03-08 plan-a planned', '2027-03-10 plan-b planned', '2027-03-12 plan-a planned']);
  assert.deepEqual(days[0]!.time, { kind: 'morning' });
  assert.equal(days[0]!.planName, 'Upper');
});

test('move, skip and shift resolve as specified in stored order', () => {
  const move = change({ kind: 'move', fromDate: '2027-03-01', toDate: '2027-03-02' });
  const skip = change({ kind: 'skip', fromDate: '2027-03-03' });
  const shift = change({ kind: 'shift', fromDate: '2027-03-05', days: 1 });
  const states = [[], [move], [move, skip], [move, skip, shift]].map(list => resolve(list));
  assert.deepEqual(brief(states[1]!).slice(0, 2), ['2027-03-02 plan-a planned from 2027-03-01', '2027-03-03 plan-b planned']);
  assert.deepEqual(brief(states[2]!)[1], '2027-03-03 plan-b skipped');
  assert.deepEqual(brief(states[3]!).slice(2), ['2027-03-06 plan-a planned from 2027-03-05', '2027-03-09 plan-a planned from 2027-03-08',
    '2027-03-11 plan-b planned from 2027-03-10', '2027-03-13 plan-a planned from 2027-03-12']);
  assert.equal(states[3]![2]!.changeId, shift.id);
});

test('a shift pulls in sessions from before the window and skipped sessions stay put', () => {
  const skip = change({ kind: 'skip', fromDate: '2027-03-12' });
  const shift = change({ kind: 'shift', fromDate: '2027-03-01', days: 7 });
  assert.deepEqual(brief(resolve([skip, shift], new Set(), '2027-03-08', '2027-03-14')),
    ['2027-03-08 plan-a planned from 2027-03-01', '2027-03-10 plan-b planned from 2027-03-03',
      '2027-03-12 plan-a planned from 2027-03-05', '2027-03-12 plan-a skipped']);
});

test('conflict choices swap the two sessions or shift the rest; finished workouts mark days done', () => {
  const swap = change({ kind: 'move', fromDate: '2027-03-01', toDate: '2027-03-03', onConflict: 'swap' });
  assert.deepEqual(brief(resolve([swap])).slice(0, 3), ['2027-03-01 plan-b planned from 2027-03-03',
    '2027-03-03 plan-a planned from 2027-03-01', '2027-03-05 plan-a planned']);
  const shift = change({ kind: 'move', fromDate: '2027-03-01', toDate: '2027-03-03', onConflict: 'shift' });
  assert.deepEqual(brief(resolve([shift])).slice(0, 4), ['2027-03-03 plan-a planned from 2027-03-01',
    '2027-03-04 plan-b planned from 2027-03-03', '2027-03-06 plan-a planned from 2027-03-05', '2027-03-09 plan-a planned from 2027-03-08']);
  assert.deepEqual(plannedOn({ template, changes: [] }, plans, '2027-03-03'), [{ sessionId: 't:2027-03-03:plan-b', date: '2027-03-03', planId: 'plan-b', originDate: '2027-03-03' }]);
  assert.deepEqual(plannedOn({ template, changes: [swap] }, plans, '2027-03-03').map(entry => [entry.sessionId, entry.planId]), [['t:2027-03-01:plan-a', 'plan-a']]);
  const days = resolve([swap], new Set(['2027-03-03|plan-a', '2027-03-04|plan-b']));
  assert.equal(days[1]!.status, 'done');
  assert.equal(days.some(day => day.date === '2027-03-04'), false, 'a finished workout without a planned session adds no day');
});

test('archived plans drop out and a change whose session disappeared has no effect', () => {
  const move = change({ kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-04' });
  const active = new Map([['plan-a', { name: 'Upper' }]]);
  const days = resolveSchedule({ template, changes: [move], plans: active, finished: new Set(), from: '2027-03-01', to: '2027-03-07' });
  assert.deepEqual(days.map(day => day.date), ['2027-03-01', '2027-03-05']);
  assert.equal(days.every(day => day.changeId === undefined), true);
});

test('a time change sets the time of that date only; later weeks keep the template time', () => {
  const evening = { kind: 'evening' } as const;
  const time = change({ kind: 'time', fromDate: '2027-03-01', time: evening });
  const days = resolve([time]);
  assert.deepEqual(days[0]!.time, evening, 'the changed Monday takes the new time');
  assert.equal(days[0]!.changeId, time.id);
  assert.equal(days[0]!.movedFrom, undefined, 'a time change does not move the session');
  const nextMonday = resolve([time], new Set(), '2027-03-08', '2027-03-14')[0]!;
  assert.equal(nextMonday.date, '2027-03-08');
  assert.deepEqual(nextMonday.time, { kind: 'morning' }, 'the following Monday keeps the template time');
  assert.equal(nextMonday.changeId, undefined);
  assert.deepEqual(resolve([time]).slice(1), resolve().slice(1), 'every other session is untouched');
});

test('a time change can set an exact time, clear a template time to any, and add a time to a session without one', () => {
  const exact = change({ kind: 'time', fromDate: '2027-03-03', time: { kind: 'exact', at: '18:30' } });
  assert.deepEqual(resolve([exact])[1]!.time, { kind: 'exact', at: '18:30' });
  const any = change({ kind: 'time', fromDate: '2027-03-01', time: { kind: 'any' } });
  assert.deepEqual(resolve([any])[0]!.time, { kind: 'any' }, 'an explicit any replaces the template morning');
});

test('a move with time sets the time on the new date; a move without time keeps the original time', () => {
  const withTime = change({ kind: 'move', fromDate: '2027-03-01', toDate: '2027-03-02', time: { kind: 'evening' } });
  assert.deepEqual(resolve([withTime])[0]!.time, { kind: 'evening' });
  assert.equal(resolve([withTime])[0]!.movedFrom, '2027-03-01');
  const without = change({ kind: 'move', fromDate: '2027-03-01', toDate: '2027-03-02' });
  assert.deepEqual(resolve([without])[0]!.time, { kind: 'morning' });
  const swap = change({ kind: 'move', fromDate: '2027-03-01', toDate: '2027-03-03', onConflict: 'swap', time: { kind: 'afternoon' } });
  const swapped = resolve([swap]);
  assert.deepEqual(brief(swapped).slice(0, 2), ['2027-03-01 plan-b planned from 2027-03-03', '2027-03-03 plan-a planned from 2027-03-01']);
  assert.deepEqual(swapped[1]!.time, { kind: 'afternoon' }, 'only the moved session takes the time');
  assert.equal(swapped[0]!.time, undefined, 'the swapped-in session keeps its own (absent) time');
});

test('a time change after a move changes only the time and change id of that one day', () => {
  const move = change({ kind: 'move', fromDate: '2027-03-01', toDate: '2027-03-02' });
  const time = change({ kind: 'time', fromDate: '2027-03-02', time: { kind: 'exact', at: '07:15' } });
  const before = resolve([move]), after = resolve([move, time]);
  assert.equal(after.length, before.length);
  assert.deepEqual(after[0], { ...before[0], time: { kind: 'exact', at: '07:15' }, changeId: time.id });
  assert.deepEqual(after.slice(1), before.slice(1));
  assert.equal(after[0]!.movedFrom, '2027-03-01', 'the time change keeps the session where the move put it');
});

test('a time change on a date with no planned session has no effect', () => {
  const stray = change({ kind: 'time', fromDate: '2027-03-02', time: { kind: 'evening' } });
  assert.deepEqual(resolve([stray]), resolve());
});

test('a stored document with no time change resolves exactly as before the time kind existed', () => {
  // Golden output recorded from the resolver before `time` was added; legacy documents must not shift by a byte.
  const legacy = [
    change({ kind: 'move', fromDate: '2027-03-01', toDate: '2027-03-02' }),
    change({ kind: 'skip', fromDate: '2027-03-03' }),
    change({ kind: 'shift', fromDate: '2027-03-08', days: 1 }),
  ];
  const resolved = resolve(legacy);
  assert.equal(resolved.some(day => day.time !== undefined && day.planId !== 'plan-a'), false);
  assert.deepEqual(resolved.map(({ sessionId: _added, ...day }) => ({ ...day, changeId: undefined })), [
    { date: '2027-03-02', planId: 'plan-a', planName: 'Upper', status: 'planned', movedFrom: '2027-03-01', time: { kind: 'morning' }, changeId: undefined },
    { date: '2027-03-03', planId: 'plan-b', planName: 'Lower', status: 'skipped', changeId: undefined },
    { date: '2027-03-05', planId: 'plan-a', planName: 'Upper', status: 'planned', changeId: undefined },
    { date: '2027-03-09', planId: 'plan-a', planName: 'Upper', status: 'planned', movedFrom: '2027-03-08', time: { kind: 'morning' }, changeId: undefined },
    { date: '2027-03-11', planId: 'plan-b', planName: 'Lower', status: 'planned', movedFrom: '2027-03-10', changeId: undefined },
    { date: '2027-03-13', planId: 'plan-a', planName: 'Upper', status: 'planned', movedFrom: '2027-03-12', changeId: undefined },
  ].map(day => ({ ...day, changeId: undefined })));
});
