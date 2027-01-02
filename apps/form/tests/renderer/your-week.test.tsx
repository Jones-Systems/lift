import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, AppState, Dimensions } from 'react-native';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ApiError } from '../../src/api/client';
import type { Schedule, ScheduleDay } from '../../src/api/domain';
import { createScheduleStore } from '../../src/api/schedule';
import type { WeekTarget } from '../../src/features/schedule/yourWeek';
import { YourWeekScreen } from '../../src/features/schedule/YourWeekScreen';

// The renderer environment has no native random source, so each command gets a counted key.
jest.mock('expo-crypto', () => { let next = 0; return { randomUUID: () => `key-${++next}` }; });

type Write = { path: string; method: string; body: Record<string, unknown>; key: string };
const PLANS = [{ id: 'upper', name: 'Upper', archived: false }, { id: 'lower', name: 'Lower', archived: false }];
const session = (date: string, planId: 'upper' | 'lower', extra: Partial<ScheduleDay> = {}): ScheduleDay =>
  ({ date, sessionId: `t:${date}:${planId}`, planId, planName: planId === 'upper' ? 'Upper' : 'Lower', status: 'planned', ...extra });
const change = (id: string, fields: Record<string, unknown>) => ({ id, createdAt: '2027-03-02T08:00:00.000Z', ...fields }) as Schedule['changes'][number];
const base = (): Schedule => ({ revision: 4, derived: false, zone: 'America/New_York', today: '2027-03-03',
  template: [{ weekday: 3, planId: 'upper' }, { weekday: 5, planId: 'lower' }], changes: [],
  days: [session('2027-03-01', 'upper', { status: 'done' }), session('2027-03-03', 'upper'), session('2027-03-05', 'lower'), session('2027-03-10', 'upper')] });

beforeEach(() => { jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false); });
afterEach(async () => { await cleanup(); });

/** The real client over a synthetic server that checks revisions and replays keys, as the API does. */
async function open(edit: (week: Schedule) => void = () => {}, plans = PLANS, hold?: Promise<void>, newer: string[] = [], target?: WeekTarget) {
  const week = base(); edit(week);
  const writes: Write[] = [], replies: (ApiError | 'lose-reply' | 'garble' | 'first-change' | { effectiveFrom: string })[] = [];
  const receipts = new Map<string, unknown>();
  let reads = 0, readFails: ApiError | null = null;
  let resume: (state: 'active') => void = () => {};
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => { resume = listener as typeof resume; return { remove() {} } as never; });
  const store = createScheduleStore(async (path, method = 'GET', body, key) => {
    if (method === 'GET') { reads++; if (readFails) throw readFails; return JSON.parse(JSON.stringify(week)); }
    writes.push({ path, method, body: body as Write['body'], key: key! });
    if (receipts.has(key!)) return receipts.get(key!);
    const reply = replies.shift();
    if (reply instanceof ApiError) throw reply;
    const expected = method === 'DELETE' ? Number(/expectedRevision=(\d+)/.exec(path)![1]) : (body as { expectedRevision: number }).expectedRevision;
    if (expected !== week.revision) throw new ApiError(409, 'stale_revision', 'stale');
    // The first change replaces a suggested week's stand-in revision with the first stored one.
    week.revision = reply === 'first-change' ? 1 : week.revision + 1;
    const { expectedRevision: _revision, zone: _zone, ...fields } = (body ?? {}) as Record<string, unknown>;
    const stored = change('new-change', fields.kind === 'putBack' ? { ...fields, fromDate: week.today } : fields);
    const receipt = method === 'PUT' ? { revision: week.revision, zone: week.zone, template: fields.template,
      effectiveFrom: typeof reply === 'object' ? reply.effectiveFrom : fields.effectiveFrom }
      : method === 'DELETE' ? { revision: week.revision, removed: change('new-change', { kind: 'skip', fromDate: week.today }) }
        : { revision: week.revision, change: stored };
    receipts.set(key!, receipt);
    if (reply === 'garble') return { revision: week.revision };
    if (reply === 'lose-reply') throw new ApiError(503, 'unavailable', 'lost', true);
    return receipt;
  }, () => true);
  await render(<YourWeekScreen target={target} store={store} loadPlans={async () => { await hold; return { items: plans, newer }; }}
    backLabel="Settings" onBack={() => {}} onUnauthenticated={() => {}} />);
  if (!hold) await screen.findByTestId('a-week-row-2027-03-03');
  return { week, writes, replies, reads: () => reads, failReads: (error: ApiError | null) => { readFails = error; },
    holdPlans: (until: Promise<void>) => { hold = until; }, resume: () => act(async () => { resume('active'); }) };
}
const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };
const step = async (label: string, times = 1) => { for (let i = 0; i < times; i++) await fireEvent.press(screen.getByLabelText(`Increase ${label}`)); };
const result = (text: string) => waitFor(() => expect(screen.getByTestId('a-week-result')).toHaveTextContent(text, { exact: false }));

test('one extra session is added to a day that already has one, and can be undone', async () => {
  const f = await open();
  await press('a-week-add');
  expect(screen.getByTestId('a-week-add-save')).toBeDisabled();
  expect(screen.getByTestId('a-week-add-occupied')).toHaveTextContent('Wed, Mar 3 already has Upper.');
  await step('Day', 2);
  await press('a-week-add-plan-lower');
  await press('a-week-add-save');
  await result('Lower added to Fri, Mar 5.');
  expect(f.writes[0].body).toEqual({ kind: 'add', toDate: '2027-03-05', planId: 'lower', expectedRevision: 4, zone: 'America/New_York' });
  await press('a-week-undo');
  await result('Change undone.');
  expect(f.writes[1]).toMatchObject({ method: 'DELETE', path: '/v1/schedule/changes/new-change?expectedRevision=5&include=sessions' });
});

test('a date range that does not fit names the sessions and sends nothing until the dates fit', async () => {
  const f = await open();
  await press('a-week-range');
  await step('Move later by', 2);
  expect(screen.getByTestId('a-week-range-overflow')).toHaveTextContent('Lower (Fri, Mar 5) would land after Sun, Mar 7.', { exact: false });
  expect(screen.getByTestId('a-week-range-save')).toBeDisabled();
  expect(f.writes).toEqual([]);
  await step('Through');
  expect(screen.queryByTestId('a-week-range-overflow')).toBeNull();
  await press('a-week-range-save');
  await result('2 sessions moved 3 days later.');
  expect(f.writes[0].body).toMatchObject({ kind: 'shift', fromDate: '2027-03-03', days: 3, until: '2027-03-08' });
});

test('a range that does not fit can move every later session instead', async () => {
  const f = await open();
  await press('a-week-range');
  await step('Move later by', 2);
  await press('a-week-range-all');
  await result('Every later session moved 3 days later.');
  expect(f.writes[0].body).toEqual({ kind: 'shift', fromDate: '2027-03-03', days: 3, expectedRevision: 4, zone: 'America/New_York' });
});

test('a weekly change starts on the chosen day and says so when today was already trained', async () => {
  const f = await open();
  await press('a-week-weekly');
  await press('a-week-weekly-day-1');
  await step('Monday');
  await press('a-week-weekly-start-next');
  await press('a-week-weekly-save');
  await result('It starts Mon, Mar 8.');
  expect(f.writes[0].body).toEqual({ expectedRevision: 4, zone: 'America/New_York', effectiveFrom: '2027-03-08',
    template: [{ weekday: 1, planId: 'lower' }, { weekday: 3, planId: 'upper' }, { weekday: 5, planId: 'lower' }] });
  await press('a-week-weekly');
  f.replies.push({ effectiveFrom: '2027-03-04' });
  await press('a-week-weekly-save');
  await result('You’ve already trained today, so it starts Thu, Mar 4.');
});

test('days of an archived plan are named and not saved again', async () => {
  const f = await open(undefined, [PLANS[0], { ...PLANS[1], archived: true }]);
  await press('a-week-weekly');
  expect(screen.getByText('The plan for Friday isn’t available anymore, so that day is off.')).toBeTruthy();
  await press('a-week-weekly-save');
  await result('Weekly schedule updated.');
  expect(f.writes[0].body.template).toEqual([{ weekday: 3, planId: 'upper' }]);
});

test('a skipped session is put back, an added one removed, and a moved one returned to its own day', async () => {
  const f = await open(week => {
    week.changes = [change('skip-1', { kind: 'skip', fromDate: '2027-03-05' }), change('add-1', { kind: 'add', toDate: '2027-03-06', planId: 'upper' })];
    week.days[2] = session('2027-03-05', 'lower', { status: 'skipped', changeId: 'skip-1' });
    week.days.push(session('2027-03-06', 'upper', { sessionId: 'a:add-1', added: true, changeId: 'add-1' }),
      session('2027-03-11', 'lower', { sessionId: 't:2027-03-09:lower', movedFrom: '2027-03-09', changeId: 'move-1' }));
  });
  await press('a-week-row-2027-03-05'); await press('a-week-put-back');
  await result('Lower is back on your week.');
  await press('a-week-row-2027-03-06'); await press('a-week-remove');
  await result('Upper removed.');
  await press('a-week-row-2027-03-11'); await press('a-week-put-back');
  await result('Lower moved to Tue, Mar 9.');
  expect(f.writes.map(write => write.body)).toMatchObject([{ kind: 'putBack', changeId: 'skip-1' }, { kind: 'putBack', changeId: 'add-1' },
    { kind: 'move', fromDate: '2027-03-11', toDate: '2027-03-09', sessionId: 't:2027-03-09:lower' }]);
});

test('replacing a skipped session closes its sheet even when the same skip applies to the new plan', async () => {
  const date = '2027-03-03', skipped = { status: 'skipped', changeId: 'skip-1' } as const;
  const f = await open(week => {
    week.changes = [change('skip-1', { kind: 'skip', fromDate: date })];
    week.days[1] = session(date, 'upper', skipped);
  });
  await press('a-week-row-2027-03-03');
  expect(screen.getByTestId('a-week-session-sheet')).toHaveTextContent('Upper', { exact: false });
  expect(screen.getByTestId('a-week-put-back')).toBeEnabled();
  f.week.revision++;
  f.week.template[0].planId = 'lower';
  f.week.days[1] = session(date, 'lower', skipped);
  await f.resume();
  expect(screen.queryByTestId('a-week-session-sheet')).toBeNull();
  expect(screen.queryByTestId('a-week-put-back')).toBeNull();
  expect(f.writes).toEqual([]);
  await press('a-week-row-2027-03-03');
  expect(screen.getByTestId('a-week-session-sheet')).toHaveTextContent('Lower', { exact: false });
  await press('a-week-put-back');
  await result('Lower is back on your week.');
  expect(f.writes.map(write => write.body)).toMatchObject([{ kind: 'putBack', changeId: 'skip-1', expectedRevision: 5 }]);
});

test('moving onto a day that has a session asks first, and only the picked session of a shared day moves', async () => {
  const f = await open(week => { week.days.push(session('2027-03-03', 'lower', { sessionId: 'a:add-1', added: true })); });
  await press('a-week-row-2027-03-03-2');
  await press('a-week-time-morning');
  await step('Day', 2);
  await press('a-week-move');
  expect(screen.getByText('Fri, Mar 5 already has Lower.')).toBeTruthy();
  expect(f.writes).toEqual([]);
  await press('a-week-conflict-shift');
  await press('a-week-conflict-save');
  await result('Lower moved to Fri, Mar 5.');
  expect(f.writes[0].body).toMatchObject({ kind: 'move', toDate: '2027-03-05', onConflict: 'shift', sessionId: 'a:add-1', time: { kind: 'morning' } });
});

test('changing only the time targets the selected session and retries with the exact same time and key', async () => {
  const f = await open(week => { week.days[1].time = { kind: 'exact', at: '23:59' }; });
  await press('a-week-row-2027-03-03');
  expect(screen.getByTestId('a-week-move')).toBeDisabled();
  await step('Hour'); await step('Minute'); await press('a-week-period-am');
  f.replies.push('lose-reply');
  await press('a-week-move');
  await screen.findByTestId('a-week-unknown');
  expect(screen.getByTestId('a-week-time-evening')).toBeDisabled();
  expect(screen.getByLabelText('Increase Minute')).toBeDisabled();
  await press('a-week-retry');
  await result('Upper time updated. 12:00 AM.');
  expect(f.writes[0]).toMatchObject({ path: '/v1/schedule/changes?include=sessions', method: 'POST',
    body: { kind: 'time', fromDate: '2027-03-03', sessionId: 't:2027-03-03:upper', time: { kind: 'exact', at: '00:00' } } });
  expect(f.writes[0].body).not.toHaveProperty('toDate');
  expect(f.writes[1]).toEqual(f.writes[0]);
});

test('newer plans are acknowledged without offering an unknown plan as an extra session', async () => {
  await open(undefined, [], undefined, ['upper', 'lower']);
  expect(screen.getByTestId('a-week-newer-plans')).toHaveTextContent('Update the app to see newer items');
  await press('a-week-add');
  expect(screen.getByTestId('a-week-add-save')).toBeDisabled();
  expect(screen.queryByText('Create a plan first, then add it here.')).toBeNull();
});

test('finished and past sessions cannot be opened', async () => {
  await open(week => { week.days[1].status = 'done'; });
  for (const row of ['a-week-row-2027-03-01', 'a-week-row-2027-03-03', 'a-week-row-2027-03-04']) {
    expect(screen.getByTestId(row).props.accessibilityRole).not.toBe('button');
  }
});

test('an unconfirmed change is retried with the same request, and a lost reply is not applied twice', async () => {
  const f = await open();
  f.replies.push('lose-reply');
  await press('a-week-row-2027-03-03'); await press('a-week-skip');
  await waitFor(() => expect(screen.getByTestId('a-week-unknown')).toBeTruthy());
  expect(screen.getByTestId('a-week-move')).toBeDisabled();
  await press('a-week-retry');
  await result('Upper skipped.');
  expect(f.writes).toHaveLength(2);
  expect(f.writes[1]).toEqual(f.writes[0]);
  expect(f.week.revision).toBe(5);
});

test('closing Add after a lost reply keeps the same retry on Your week and guards editing through refresh', async () => {
  const f = await open();
  f.replies.push('lose-reply');
  await press('a-week-add'); await press('a-week-add-plan-lower'); await press('a-week-add-save');
  await screen.findByTestId('a-week-unknown');
  let release!: () => void;
  f.holdPlans(new Promise(resolve => { release = resolve; }));
  await press('a-week-add-close');
  expect(screen.queryByTestId('a-week-add-sheet')).toBeNull();
  const editingLocked = () => {
    for (const id of ['a-week-row-2027-03-03', 'a-week-add', 'a-week-range', 'a-week-weekly']) {
      expect(screen.getByTestId(id).props.accessibilityRole).not.toBe('button');
    }
  };
  editingLocked();
  expect(screen.getByTestId('a-week-retry')).toBeEnabled();
  await act(async () => { release(); });
  editingLocked();
  expect(f.writes).toHaveLength(1);
  f.holdPlans(new Promise(resolve => { release = resolve; }));
  await press('a-week-retry');
  expect(f.writes).toHaveLength(2);
  expect(f.writes[1]).toEqual(f.writes[0]);
  expect(f.week.revision).toBe(5);
  editingLocked();
  await act(async () => { release(); });
  await result('Lower added to Wed, Mar 3.');
  expect(screen.queryByTestId('a-week-retry')).toBeNull();
  await press('a-week-add');
  expect(screen.getByTestId('a-week-add-sheet')).toBeTruthy();
});

test('a change made on another device is loaded before the person tries again', async () => {
  const f = await open();
  f.week.revision = 9;
  await press('a-week-row-2027-03-03'); await press('a-week-skip');
  await waitFor(() => expect(screen.getByTestId('a-week-failed')).toHaveTextContent('Your week changed. Check the day and try again.'));
  await press('a-week-skip');
  await result('Upper skipped.');
  expect(f.writes.map(write => write.body.expectedRevision)).toEqual([4, 9]);
  expect(f.writes[1].key).not.toBe(f.writes[0].key);
});

test('a session finished on another device explains why it stays', async () => {
  const f = await open();
  f.replies.push(new ApiError(409, 'schedule_session_finished', 'schedule_session_finished'));
  await press('a-week-row-2027-03-03'); await press('a-week-skip');
  await waitFor(() => expect(screen.getByTestId('a-week-failed')).toHaveTextContent('You’ve already done a session on that day, so it stays there.'));
});

test('a required update and a session limit explain the refusal without claiming a save', async () => {
  const f = await open();
  await press('a-week-add'); await press('a-week-add-plan-lower');
  for (const [status, code, message] of [
    [409, 'schedule_update_required', 'Update the app to make this change.'],
    [422, 'schedule_session_limit', 'There are too many sessions around that day. Remove one first.'],
  ] as const) {
    f.replies.push(new ApiError(status, code, code));
    await press('a-week-add-save');
    await waitFor(() => expect(screen.getByTestId('a-week-failed')).toHaveTextContent(message));
    expect(screen.queryByTestId('a-week-result')).toBeNull();
    expect(screen.queryByTestId('a-week-undo')).toBeNull();
  }
  expect(f.writes).toHaveLength(2);
  expect(f.week.revision).toBe(4);
});

test('a newer session status prevents editing an incomplete week and asks for an update', async () => {
  const f = await open();
  Object.assign(f.week.days[0], { status: 'postponed' });
  await f.resume();
  expect(await screen.findByText('Update the app to see this')).toBeTruthy();
  expect(screen.queryByTestId('a-week-weekly')).toBeNull();
  expect(screen.queryByTestId('a-week-add')).toBeNull();
  expect(f.writes).toEqual([]);
});

test('editing a weekly schedule that has not started keeps its start day', async () => {
  const f = await open(week => { week.effectiveFrom = '2027-03-10'; });
  await press('a-week-weekly');
  await press('a-week-weekly-save');
  await result('It starts Wed, Mar 10.');
  expect(f.writes[0].body.effectiveFrom).toBe('2027-03-10');
});

test('the choice on a shared day names every session it would move', async () => {
  await open(week => { week.days.push(session('2027-03-05', 'upper', { sessionId: 'a:add-1', added: true })); });
  await press('a-week-row-2027-03-03');
  await step('Day', 2);
  await press('a-week-move');
  expect(screen.getByText('Fri, Mar 5 already has Lower and Upper.')).toBeTruthy();
  expect(screen.getByText('Lower and Upper move to Wed, Mar 3.')).toBeTruthy();
});

const text = (id: string) => screen.getByTestId(id);
const act_ = (id: string, actionName: string) => fireEvent(screen.getByTestId(`${id}-value`), 'accessibilityAction', { nativeEvent: { actionName } });

test('an open weekly draft never replaces a schedule another device saved', async () => {
  const f = await open();
  await press('a-week-weekly'); await press('a-week-weekly-day-1');
  Object.assign(f.week, { revision: 9, template: [{ weekday: 2, planId: 'lower' }] });
  await f.resume();
  await waitFor(() => expect(text('a-week-weekly-changed')).toHaveTextContent('It’s now Tue Lower.', { exact: false }));
  expect(screen.getByTestId('a-week-weekly-save')).toBeDisabled();
  expect(screen.getByTestId('a-week-weekly-day-3')).toBeDisabled();
  await press('a-week-weekly-review');
  expect(screen.queryByTestId('a-week-weekly-changed')).toBeNull();
  await press('a-week-weekly-day-4'); await press('a-week-weekly-save');
  await result('Weekly schedule updated.');
  expect(f.writes.map(write => write.body)).toMatchObject([{ expectedRevision: 9, template: [{ weekday: 2, planId: 'lower' }, { weekday: 4, planId: 'lower' }] }]);
});

test('a refused weekly draft waits for a review before it can be sent again', async () => {
  const f = await open();
  await press('a-week-weekly'); await press('a-week-weekly-day-1');
  f.week.revision = 9; // Another device skipped a session, so the weekly schedule itself is the same.
  await press('a-week-weekly-save');
  await waitFor(() => expect(text('a-week-weekly-changed')).toHaveTextContent('Your edits are still here.', { exact: false }));
  await press('a-week-weekly-save');
  expect(f.writes).toHaveLength(1);
  await press('a-week-weekly-review'); await press('a-week-weekly-save');
  await result('Weekly schedule updated.');
  expect(f.writes[1].body).toMatchObject({ expectedRevision: 9, template: [{ weekday: 1 }, { weekday: 3 }, { weekday: 5 }] });
});

test('a weekly draft left open overnight does not slide to another start day', async () => {
  const f = await open();
  await press('a-week-weekly');
  f.week.today = '2027-03-04';
  await f.resume();
  await waitFor(() => expect(screen.getByTestId('a-week-weekly-save')).toBeDisabled());
  await press('a-week-weekly-review'); await press('a-week-weekly-save');
  await result('It starts Thu, Mar 4.');
});

test('nothing can be edited until the plans have arrived, and a plan the list does not know keeps its day', async () => {
  let arrive!: () => void;
  const f = await open(undefined, [PLANS[0]], new Promise(resolve => { arrive = resolve; }));
  expect(screen.queryByTestId('a-week-weekly')).toBeNull();
  await act(async () => { arrive(); });
  await screen.findByTestId('a-week-weekly');
  await press('a-week-weekly');
  expect(text('a-week-weekly-plan-5')).toHaveTextContent('Lower', { exact: false });
  await press('a-week-weekly-save');
  await result('Weekly schedule updated.');
  expect(f.writes[0].body.template).toEqual([{ weekday: 3, planId: 'upper' }, { weekday: 5, planId: 'lower' }]);
});

test('Undo uses the revision of its own change after a failed refresh, and goes once something newer changed', async () => {
  const f = await open();
  await press('a-week-row-2027-03-03');
  f.failReads(new ApiError(503, 'unavailable', 'down'));
  await press('a-week-skip');
  await result('Upper skipped.');
  await screen.findByTestId('a-week-error');
  await press('a-week-undo');
  await result('Change undone.');
  expect(f.writes[1].path).toContain('expectedRevision=5&');

  f.failReads(null);
  await press('a-week-reload');
  await waitFor(() => expect(screen.queryByTestId('a-week-error')).toBeNull());
  await press('a-week-row-2027-03-03'); await press('a-week-skip');
  await result('Upper skipped.');
  expect(screen.getByTestId('a-week-undo')).toBeTruthy();
  f.week.revision++;
  await f.resume();
  await waitFor(() => expect(screen.queryByTestId('a-week-undo')).toBeNull());
});

test('Undo goes when another device already undid the first change to a suggested week', async () => {
  const f = await open(week => { week.derived = true; });
  await press('a-week-row-2027-03-03');
  f.week.derived = false;
  await press('a-week-skip');
  await result('Upper skipped.');
  expect(screen.getByTestId('a-week-undo')).toBeTruthy();
  f.week.derived = true; f.week.revision++;
  await f.resume();
  await waitFor(() => expect(screen.queryByTestId('a-week-undo')).toBeNull());
});

test('Undo stays after the first change to a suggested week when the week cannot be read again', async () => {
  const f = await open(week => { week.derived = true; week.revision = 1_000_000_007; });
  await press('a-week-row-2027-03-03');
  f.failReads(new ApiError(503, 'unavailable', 'down'));
  f.replies.push('first-change');
  await press('a-week-skip');
  await result('Upper skipped.');
  await screen.findByTestId('a-week-error');
  await press('a-week-undo');
  await result('Change undone.');
  expect(f.writes[1].path).toContain('expectedRevision=1&');
});

test('a success that cannot be read is repeated with the same key, never as a second session', async () => {
  const f = await open();
  f.replies.push('garble');
  await press('a-week-add'); await press('a-week-add-plan-lower'); await press('a-week-add-save');
  await waitFor(() => expect(screen.getByTestId('a-week-unknown')).toBeTruthy());
  expect(screen.getByTestId('a-week-add-save')).toBeDisabled();
  await press('a-week-retry');
  await result('Lower added to Wed, Mar 3.');
  expect(f.writes[1]).toEqual(f.writes[0]);
  expect(f.week.revision).toBe(5);
});

test('a later refusal that says nothing about the change leaves it unconfirmed', async () => {
  const f = await open();
  f.replies.push(new ApiError(503, 'unavailable', 'lost', true), new ApiError(429, 'rate_limited', 'slow down'));
  await press('a-week-add'); await press('a-week-add-plan-lower'); await press('a-week-add-save');
  await waitFor(() => expect(screen.getByTestId('a-week-unknown')).toBeTruthy());
  await press('a-week-retry');
  await waitFor(() => expect(f.writes).toHaveLength(2));
  await waitFor(() => expect(screen.getByTestId('a-week-unknown')).toBeTruthy());
  await press('a-week-retry');
  await result('Lower added to Wed, Mar 3.');
  expect(new Set(f.writes.map(write => write.key)).size).toBe(1);
});

test('no control changes a request that is still unconfirmed', async () => {
  const f = await open();
  f.replies.push('lose-reply');
  await press('a-week-add'); await press('a-week-add-plan-lower'); await press('a-week-add-save');
  await waitFor(() => expect(screen.getByTestId('a-week-unknown')).toBeTruthy());
  await step('Day', 2); await act_('a-week-add-day', 'increment'); await press('a-week-add-plan-upper');
  expect(screen.getByLabelText('Increase Day')).toBeDisabled();
  expect(text('a-week-add-day')).toHaveTextContent('Wed, Mar 3', { exact: false });
  expect(screen.getByTestId('a-week-add-plan-lower')).toBeChecked();
  await press('a-week-retry');
  await result('Lower added to Wed, Mar 3.');

  f.replies.push('lose-reply');
  await press('a-week-weekly'); await press('a-week-weekly-save');
  await waitFor(() => expect(screen.getByTestId('a-week-unknown')).toBeTruthy());
  for (const id of ['a-week-weekly-day-1', 'a-week-weekly-start-next']) expect(screen.getByTestId(id)).toBeDisabled();
  await act_('a-week-weekly-plan-3', 'increment');
  expect(text('a-week-weekly-plan-3')).toHaveTextContent('Upper', { exact: false });
  await press('a-week-retry');
  await result('Weekly schedule updated.');
});

test('an unconfirmed undo has to be settled before another change', async () => {
  const f = await open();
  await press('a-week-row-2027-03-05'); await press('a-week-skip');
  await result('Lower skipped.');
  f.replies.push('lose-reply');
  await press('a-week-undo');
  await waitFor(() => expect(screen.getByTestId('a-week-unknown')).toBeTruthy());
  for (const id of ['a-week-row-2027-03-03', 'a-week-add', 'a-week-range', 'a-week-weekly']) expect(screen.getByTestId(id).props.accessibilityRole).not.toBe('button');
  await press('a-week-retry');
  await result('Change undone.');
  expect(f.writes[2]).toEqual(f.writes[1]);
});

test('an extra session can be removed after it was moved, moved back or skipped', async () => {
  const extra = (date: string, more: Partial<ScheduleDay>) => session(date, 'lower', { sessionId: 'a:add-1', added: true, ...more });
  const changes = [change('add-1', { kind: 'add', toDate: '2027-03-06', planId: 'lower' }), change('later', { kind: 'skip', fromDate: '2027-03-06' })];
  for (const day of [extra('2027-03-06', { changeId: 'later' }), extra('2027-03-07', { changeId: 'later', movedFrom: '2027-03-06' }),
    extra('2027-03-06', { changeId: 'later', status: 'skipped' })]) {
    const f = await open(week => { week.changes = changes; week.days.push(day); });
    await press(`a-week-row-${day.date}`); await press('a-week-remove');
    await result('Lower removed.');
    expect(f.writes[0].body).toMatchObject({ kind: 'putBack', changeId: 'add-1' });
    await cleanup();
  }
});

test('an older server gets one clear message, and the week opens once it is updated', async () => {
  const f = await open();
  f.failReads(new ApiError(422, 'invalid_request', 'Check the submitted fields.'));
  await f.resume();
  await waitFor(() => expect(text('a-week-unavailable')).toHaveTextContent('Your week isn’t available yet.', { exact: false }));
  expect(screen.queryByTestId('a-week-reload')).toBeNull();
  expect(screen.queryByTestId('a-week-add')).toBeNull();
  f.failReads(null);
  await f.resume();
  await screen.findByTestId('a-week-row-2027-03-03');
});

test('large text puts the session under its date instead of beside it', async () => {
  const window = Dimensions.get('window'), scale = (fontScale: number) => act(async () => { Dimensions.set({ window: { ...window, fontScale } }); });
  try {
    await scale(2); await open();
    expect(screen.getByText('Upper · Today')).not.toHaveStyle({ textAlign: 'right' });
    await scale(1);
    expect(screen.getByText('Upper · Today')).toHaveStyle({ textAlign: 'right' });
  } finally { await scale(window.fontScale); }
});


const today = { sessionId: 't:2027-03-03:upper', date: '2027-03-03', planId: 'upper', revision: 4 };

test('Move from Today opens the intended session and an occupied day requires explicit confirmation to swap', async () => {
  const f = await open(undefined, PLANS, undefined, [], today);
  await step('Day', 2);
  await press('a-week-move');
  expect(f.writes).toEqual([]);
  await fireEvent.press(screen.getByRole('button', { name: 'Swap and move' }));
  await result('Upper moved to Fri, Mar 5.');
  expect(f.writes[0].body).toEqual({ kind: 'move', sessionId: today.sessionId, fromDate: today.date, toDate: '2027-03-05',
    onConflict: 'swap', expectedRevision: 4, zone: 'America/New_York' });
  await press('a-week-undo');
  expect(f.writes[1].path).toContain('new-change?expectedRevision=5');
});

test.each(['revision', 'replaced', 'finished'] as const)('Today never opens a stale target (%s)', async reason => {
  const f = await open(week => {
    if (reason === 'revision') week.revision++;
    if (reason === 'replaced') week.days[1].sessionId = 'a:replacement';
    if (reason === 'finished') week.days[1].status = 'done';
  }, PLANS, undefined, [], today);
  await result('Your week changed.');
  expect(screen.queryByTestId('a-week-move')).toBeNull();
  expect(f.writes).toEqual([]);
});

test('a lost reply to Move is retried with its original key and exact session', async () => {
  const f = await open(undefined, PLANS, undefined, [], today);
  f.replies.push('lose-reply');
  await step('Day');
  await press('a-week-move');
  await screen.findByTestId('a-week-unknown');
  await press('a-week-retry');
  await result('Upper moved to Thu, Mar 4.');
  expect(f.writes).toHaveLength(2);
  expect(f.writes[1]).toEqual(f.writes[0]);
  expect(f.week.revision).toBe(5);
});

test('reopening after a move can undo the last server-confirmed revision', async () => {
  const f = await open(week => {
    week.changes.push(change('new-change', { kind: 'move', sessionId: today.sessionId, fromDate: today.date, toDate: '2027-03-04' }));
    week.days[1] = { ...week.days[1], date: '2027-03-04', movedFrom: today.date, changeId: 'new-change' };
  });
  await result('Upper moved to Thu, Mar 4.');
  await press('a-week-undo');
  await result('Change undone.');
  expect(f.writes).toMatchObject([{ method: 'DELETE', path: '/v1/schedule/changes/new-change?expectedRevision=4&include=sessions' }]);
});

test('a workout started elsewhere cannot be moved', async () => {
  const f = await open(undefined, PLANS, undefined, [], today);
  f.replies.push(new ApiError(409, 'schedule_session_started', 'started'));
  await step('Day');
  await press('a-week-move');
  await screen.findByText('You’ve started a session on that day, so it stays there.');
  expect(screen.queryByTestId('a-week-undo')).toBeNull();
  expect(f.week.revision).toBe(4);
});
