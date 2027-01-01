import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Dimensions } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { Schedule, ScheduleChange, ScheduleDay } from '../../src/api/domain';
import { FoundationProvider } from '../../src/features/shared/foundation';
import * as shellChrome from '../../src/features/shared/shellChrome';
import { createScheduleController, type AcknowledgedChange, type ScheduleController } from '../../src/features/schedule/controller';
import { RescheduleSheet } from '../../src/features/schedule/RescheduleSheet';

// The test renderer has no native tags, so findNodeHandle would return null and focus could never be observed.
jest.mock('react-native/Libraries/ReactNative/RendererProxy', () => ({
  ...jest.requireActual<object>('react-native/Libraries/ReactNative/RendererProxy'),
  findNodeHandle: (ref: unknown) => (ref ? 7 : null),
}));

// Wednesday 9 December 2026, the schedule's today.
const TODAY = '2026-12-09';
const PLAN_NAMES: Record<string, string> = { pa: 'Full body A', pb: 'Full body B', pc: 'Upper' };
const day = (date: string, planId: string, extra: Partial<ScheduleDay> = {}): ScheduleDay => ({ date, planId, planName: PLAN_NAMES[planId], status: 'planned', ...extra });
const TEMPLATE = [{ weekday: 1 as const, planId: 'pa' }, { weekday: 3 as const, planId: 'pb', time: { kind: 'evening' as const } }, { weekday: 5 as const, planId: 'pc' }];
const baseWeek = (): Schedule => ({ revision: 3, derived: false, zone: 'America/New_York', today: TODAY, template: TEMPLATE, changes: [],
  days: [day('2026-12-07', 'pa', { status: 'done' }), day('2026-12-09', 'pb', { time: { kind: 'evening' } }), day('2026-12-11', 'pc'),
    day('2026-12-14', 'pa'), day('2026-12-16', 'pb', { time: { kind: 'evening' } }), day('2026-12-18', 'pc'), day('2026-12-21', 'pa')] });
const SOURCE = baseWeek().days[1];
const fail = (status: number, code: string, effectUnknown = false) => Object.assign(new Error(code), { status, code, effectUnknown });
function deferred<T = void>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(res => { resolve = res; });
  return { promise, resolve };
}

type Calls = { change: unknown[][]; template: unknown[][]; undo: unknown[][] };
function makeController(options: { week?: Schedule; changeResult?: () => Promise<unknown> } = {}) {
  const week = options.week ?? baseWeek();
  const calls: Calls = { change: [], template: [], undo: [] };
  const resources = {
    schedule: async () => JSON.parse(JSON.stringify(week)) as Schedule,
    changeSchedule: async (current: unknown, change: any, key: string) => {
      calls.change.push([current, change, key]);
      if (options.changeResult) return options.changeResult();
      return { revision: week.revision + 1, change: { id: 'ch1', createdAt: '2026-12-09T12:00:00.000Z', ...change } as ScheduleChange };
    },
    saveScheduleTemplate: async (current: unknown, template: unknown) => {
      calls.template.push([current, template]);
      return { revision: week.revision + 1, zone: week.zone, template };
    },
    undoScheduleChange: async (...args: unknown[]) => { calls.undo.push(args); return { revision: week.revision + 2, removed: {} }; },
  };
  let keys = 0;
  const controller = createScheduleController({ resources: resources as never, isCurrent: () => true, onUnauthenticated: () => undefined,
    newKey: () => `key-${++keys}`, zone: () => week.zone, today: () => TODAY });
  return { controller, calls };
}

type Handlers = { onClose: jest.Mock; onAcknowledged: jest.Mock; onUnconfirmed: jest.Mock; onOpenWeekly: jest.Mock; onDismissed: jest.Mock; onOpenWeek: jest.Mock };
function handlers(): Handlers {
  return { onClose: jest.fn(), onAcknowledged: jest.fn(), onUnconfirmed: jest.fn(), onOpenWeekly: jest.fn(), onDismissed: jest.fn(), onOpenWeek: jest.fn() };
}
const flush = async () => { await act(async () => { await new Promise(resolve => setImmediate(resolve)); }); };
const tap = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID)); await flush(); };
const texts = (testID: string) => within(screen.getByTestId(testID)).queryAllByText(/./).map(node => node.props.children).flat().join(' ');

async function open(controller: ScheduleController, h: Handlers, source: ScheduleDay | null = SOURCE) {
  await controller.refresh();
  const tree = (current: ScheduleDay | null) => (
    <FoundationProvider reduceMotion scopeKey="s">
      <RescheduleSheet controller={controller} source={current} {...h} />
    </FoundationProvider>);
  const view = await render(tree(source));
  await flush();
  return { view, tree };
}

// RN's jest setup reports fontScale 2 (large text); the standard layout is the baseline here.
const windowAt = (fontScale: number) => ({ width: 390, height: 844, scale: 3, fontScale });
const setFontScale = (fontScale: number) => { jest.spyOn(Dimensions, 'get').mockReturnValue(windowAt(fontScale) as never); };
beforeEach(() => { setFontScale(1); });
afterEach(() => { jest.restoreAllMocks(); });

describe('Reschedule sheet: edit step', () => {
  test('shows the session, the two-week day picker with markers, the time bands and the repeat choices', async () => {
    const { controller } = makeController();
    await open(controller, handlers());
    expect(screen.getByText('Reschedule Full body B')).toBeTruthy();
    expect(screen.getByText('Day')).toBeTruthy();
    expect(screen.getByText('Time')).toBeTruthy();
    expect(screen.getByText('Repeat')).toBeTruthy();
    expect(screen.getByText('This week')).toBeTruthy();
    expect(screen.getByText('Next week')).toBeTruthy();
    // Fourteen day cells, Monday first. Past days are disabled and say so; the session's own day is the current day.
    for (const date of ['2026-12-07', '2026-12-08', '2026-12-13', '2026-12-14', '2026-12-20']) expect(screen.getByTestId(`a-reschedule-day-${date}`)).toBeTruthy();
    expect(screen.queryByTestId('a-reschedule-day-2026-12-06')).toBeNull();
    expect(screen.queryByTestId('a-reschedule-day-2026-12-21')).toBeNull();
    const passed = screen.getByTestId('a-reschedule-day-2026-12-07');
    expect(passed.props.accessibilityState).toMatchObject({ disabled: true });
    expect(passed.props.accessibilityLabel).toBe('Monday, December 7, passed');
    const current = screen.getByTestId('a-reschedule-day-2026-12-09');
    expect(current.props.accessibilityLabel).toBe('Wednesday, December 9, current day, selected');
    expect(current.props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('a-reschedule-day-2026-12-11').props.accessibilityLabel).toBe('Friday, December 11, has a session: Upper');
    expect(screen.getByTestId('a-reschedule-day-2026-12-10').props.accessibilityLabel).toBe('Thursday, December 10');
    for (const kind of ['any', 'morning', 'afternoon', 'evening']) expect(screen.getByTestId(`a-reschedule-time-${kind}`)).toBeTruthy();
    expect(screen.getByTestId('a-reschedule-time-evening').props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByText('Just this day (Wed, Dec 9)')).toBeTruthy();
    expect(screen.getByText('Every Wednesday')).toBeTruthy();
    // Nothing changed yet: the button is disabled and the summary says so.
    expect(screen.getByText('Nothing to change yet')).toBeTruthy();
    expect(screen.getByTestId('a-reschedule-primary').props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByTestId('a-reschedule-skip')).toBeTruthy();
  });

  test('picking a free day names it on the button and in the summary, and saving sends exactly that move', async () => {
    const { controller, calls } = makeController();
    const h = handlers();
    await open(controller, h);
    await tap('a-reschedule-day-2026-12-10');
    expect(screen.getByText('Move to Thu')).toBeTruthy();
    expect(screen.getByText('Full body B moves to Thu, Dec 10 · Evening.')).toBeTruthy();
    await tap('a-reschedule-time-morning');
    expect(screen.getByText('Move to Thu, Morning')).toBeTruthy();
    expect(screen.getByText('Full body B moves to Thu, Dec 10 · Morning.')).toBeTruthy();
    await tap('a-reschedule-primary');
    expect(calls.change).toHaveLength(1);
    expect(calls.change[0]).toEqual([{ revision: 3, zone: 'America/New_York' },
      { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10', time: { kind: 'morning' } }, 'key-1']);
    expect(h.onAcknowledged).toHaveBeenCalledTimes(1);
    const receipt = h.onAcknowledged.mock.calls[0][0] as AcknowledgedChange;
    expect(receipt.kind).toBe('change');
    expect(receipt.summary).toEqual({ title: 'Moved to Thu, Dec 10', body: 'Full body B · Morning', undone: 'Back on Wed, Dec 9' });
    expect(h.onClose).toHaveBeenCalledTimes(1);
  });

  test('a time-only change sends a one-day time change, and the exact time opens on a sensible default and can be stepped', async () => {
    const { controller, calls } = makeController();
    const h = handlers();
    await open(controller, h);
    await tap('a-reschedule-exact');
    // Evening band → 6:00 PM.
    expect(screen.getByTestId('a-reschedule-exact-field')).toBeTruthy();
    expect(screen.getByLabelText('Hour, 6')).toBeTruthy();
    expect(screen.getByLabelText('Minute, 00')).toBeTruthy();
    expect(screen.getByTestId('a-reschedule-exact-field-period-pm').props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByTestId('a-reschedule-time-evening').props.accessibilityState).toMatchObject({ checked: false });
    expect(screen.getByText('Change time')).toBeTruthy();
    // Default equals the band's own default only in label, but the stored time is now exact, so the draft changed.
    await fireEvent.press(screen.getByLabelText('Increase Hour'));
    await fireEvent.press(screen.getByLabelText('Increase Minute'));
    expect(screen.getByLabelText('Hour, 7')).toBeTruthy();
    expect(screen.getByLabelText('Minute, 15')).toBeTruthy();
    await tap('a-reschedule-exact-field-period-am');
    expect(screen.getByText('Full body B changes to 7:15 AM on Wed, Dec 9.')).toBeTruthy();
    await tap('a-reschedule-primary');
    expect(calls.change[0][1]).toEqual({ kind: 'time', fromDate: '2026-12-09', time: { kind: 'exact', at: '07:15' } });
  });

  test('hour and minute steppers wrap and the part-of-day link restores the band that was set before', async () => {
    const { controller } = makeController();
    await open(controller, handlers());
    await tap('a-reschedule-time-morning');
    await tap('a-reschedule-exact');
    expect(screen.getByLabelText('Hour, 7')).toBeTruthy();
    expect(screen.getByLabelText('Minute, 00')).toBeTruthy();
    for (let n = 0; n < 7; n++) await fireEvent.press(screen.getByLabelText('Increase Hour'));
    expect(screen.getByLabelText('Hour, 2')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Decrease Hour'));
    await fireEvent.press(screen.getByLabelText('Decrease Hour'));
    expect(screen.getByLabelText('Hour, 12')).toBeTruthy();
    for (let n = 0; n < 4; n++) await fireEvent.press(screen.getByLabelText('Increase Minute'));
    expect(screen.getByLabelText('Minute, 00')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Decrease Minute'));
    expect(screen.getByLabelText('Minute, 45')).toBeTruthy();
    await tap('a-reschedule-band');
    expect(screen.queryByTestId('a-reschedule-exact-field')).toBeNull();
    expect(screen.getByTestId('a-reschedule-time-morning').props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByTestId('a-reschedule-exact')).toBeTruthy();
  });

  test('Skip this session sends a skip for the original date, and is not offered for the weekly scope', async () => {
    const { controller, calls } = makeController();
    const h = handlers();
    await open(controller, h);
    await tap('a-reschedule-scope-weekly');
    expect(screen.queryByTestId('a-reschedule-skip')).toBeNull();
    await tap('a-reschedule-scope-once');
    await tap('a-reschedule-skip');
    expect(calls.change[0][1]).toEqual({ kind: 'skip', fromDate: '2026-12-09' });
    expect((h.onAcknowledged.mock.calls[0][0] as AcknowledgedChange).summary.title).toBe('Skipped Wed, Dec 9');
  });

  test('weekly scope swaps the day picker for weekdays and writes the template, not a one-off change', async () => {
    const { controller, calls } = makeController();
    const h = handlers();
    await open(controller, h);
    await tap('a-reschedule-scope-weekly');
    expect(screen.queryByTestId('a-reschedule-day-2026-12-10')).toBeNull();
    for (let weekday = 1; weekday <= 7; weekday++) expect(screen.getByTestId(`a-reschedule-weekday-${weekday}`)).toBeTruthy();
    expect(screen.getByTestId('a-reschedule-weekday-3').props.accessibilityLabel).toBe('Wednesday, current day, selected');
    expect(screen.getByTestId('a-reschedule-weekday-5').props.accessibilityLabel).toBe('Friday, has a session');
    await tap('a-reschedule-weekday-4');
    expect(screen.getByText('Move every Wed to Thu')).toBeTruthy();
    expect(screen.getByText('Full body B moves to every Thursday · Evening.')).toBeTruthy();
    await tap('a-reschedule-primary');
    expect(calls.change).toHaveLength(0);
    expect(calls.template[0]).toEqual([{ revision: 3, zone: 'America/New_York' },
      [{ weekday: 1, planId: 'pa' }, { weekday: 4, planId: 'pb', time: { kind: 'evening' } }, { weekday: 5, planId: 'pc' }]]);
    expect((h.onAcknowledged.mock.calls[0][0] as AcknowledgedChange).summary.title).toBe('Weekly schedule updated');
  });

  test('a session that does not come from the weekly schedule cannot be repeated weekly, and says why', async () => {
    const oneOff = day('2026-12-10', 'pc');
    const week = { ...baseWeek(), days: [...baseWeek().days, oneOff] };
    const { controller } = makeController({ week });
    await open(controller, handlers(), oneOff);
    const weekly = screen.getByTestId('a-reschedule-scope-weekly');
    expect(weekly.props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByText('This session isn’t from your weekly schedule.')).toBeTruthy();
    await fireEvent.press(weekly);
    expect(screen.getByTestId('a-reschedule-day-2026-12-10')).toBeTruthy();
  });

  test('large text turns the day picker into one labelled row per date', async () => {
    setFontScale(2);
    const { controller } = makeController();
    await open(controller, handlers());
    const row = screen.getByTestId('a-reschedule-day-2026-12-11');
    expect(row.props.accessibilityRole).toBe('radio');
    expect(within(row).getByText('Fri, Dec 11')).toBeTruthy();
    expect(within(row).getByText('Upper')).toBeTruthy();
    expect(screen.queryByTestId('a-reschedule-day-2026-12-07')).toBeNull();
    await tap('a-reschedule-day-2026-12-10');
    expect(screen.getByText('Move to Thu')).toBeTruthy();
  });
});

describe('Reschedule sheet: collision review', () => {
  test('moving onto a taken day opens the review in the same sheet; choosing shows before and after; Back keeps the draft', async () => {
    const { controller, calls } = makeController();
    const h = handlers();
    await open(controller, h);
    await tap('a-reschedule-day-2026-12-11');
    await tap('a-reschedule-primary');
    expect(calls.change).toHaveLength(0);
    expect(screen.getByTestId('a-reschedule-review')).toBeTruthy();
    expect(screen.getByText('Fri, Dec 11 already has Upper.')).toBeTruthy();
    expect(screen.getByText('Swap days')).toBeTruthy();
    expect(screen.getByText('Upper moves to Sat, Dec 12, and every later session moves one day later.')).toBeTruthy();
    expect(screen.getByText('Upper moves to Wed, Dec 9.')).toBeTruthy();
    expect(screen.queryByTestId('a-reschedule-compare')).toBeNull();
    expect(screen.getByTestId('a-reschedule-confirm').props.accessibilityState).toMatchObject({ disabled: true });

    await tap('a-reschedule-choice-swap');
    expect(texts('a-reschedule-compare')).toContain('Before');
    expect(texts('a-reschedule-compare')).toContain('Upper');
    expect(screen.getByText('Swap and move')).toBeTruthy();
    await tap('a-reschedule-choice-shift');
    expect(screen.getByText('Push back and move')).toBeTruthy();
    expect(screen.getByText('…and every later session.')).toBeTruthy();

    await tap('a-reschedule-back');
    expect(screen.queryByTestId('a-reschedule-review')).toBeNull();
    expect(screen.getByTestId('a-reschedule-day-2026-12-11').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByText('Move to Fri')).toBeTruthy();

    await tap('a-reschedule-primary');
    await tap('a-reschedule-choice-swap');
    await tap('a-reschedule-confirm');
    expect(calls.change[0][1]).toEqual({ kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-11', onConflict: 'swap' });
    expect((h.onAcknowledged.mock.calls[0][0] as AcknowledgedChange).summary.title).toBe('Swapped Wed and Fri');
  });

  test('weekly collisions offer only a swap, preselected', async () => {
    const { controller, calls } = makeController();
    await open(controller, handlers());
    await tap('a-reschedule-scope-weekly');
    await tap('a-reschedule-weekday-5');
    await tap('a-reschedule-primary');
    expect(screen.getByText('Every Friday already has Upper.')).toBeTruthy();
    expect(screen.queryByTestId('a-reschedule-choice-shift')).toBeNull();
    expect(screen.getByTestId('a-reschedule-choice-swap').props.accessibilityState).toMatchObject({ checked: true });
    await tap('a-reschedule-confirm');
    expect(calls.template[0][1]).toEqual([{ weekday: 1, planId: 'pa' }, { weekday: 3, planId: 'pc' }, { weekday: 5, planId: 'pb', time: { kind: 'evening' } }]);
  });

  test('when the server says the day is taken but the refreshed week shows it free, the sheet says so and keeps the draft', async () => {
    const week = baseWeek();
    const { controller } = makeController({ week, changeResult: async () => { throw fail(409, 'schedule_date_occupied'); } });
    await open(controller, handlers());
    await tap('a-reschedule-day-2026-12-10');
    await tap('a-reschedule-primary');
    expect(screen.getByText('Thu, Dec 10 is free now.')).toBeTruthy();
    expect(screen.queryByTestId('a-reschedule-review')).toBeNull();
    expect(screen.getByText('Move to Thu')).toBeTruthy();
  });

  test('when the server says the day is taken and the refreshed week agrees, the review opens', async () => {
    const week = baseWeek();
    week.days = week.days.map(entry => entry); // unchanged: Dec 11 is taken both before and after the refresh
    let refreshed = false;
    const { controller } = makeController({ week, changeResult: async () => { refreshed = true; throw fail(409, 'schedule_date_occupied'); } });
    await open(controller, handlers());
    // The loaded week shows Dec 10 free, so the sheet tries; the server disagrees and the refresh brings the occupant.
    week.days = [...week.days, day('2026-12-10', 'pa', { movedFrom: '2026-12-14' })];
    await tap('a-reschedule-day-2026-12-10');
    await tap('a-reschedule-primary');
    expect(refreshed).toBe(true);
    expect(screen.getByText('Thu, Dec 10 already has Full body A.')).toBeTruthy();
  });
});

describe('Reschedule sheet: outcomes', () => {
  test('an unconfirmed write says so, blocks edits, and Try again resends the same revision, payload and key', async () => {
    let attempts = 0;
    const { controller, calls } = makeController({ changeResult: async () => {
      attempts += 1;
      if (attempts === 1) throw fail(0, 'network_error', true);
      return { revision: 4, change: { id: 'ch1', createdAt: 'x', kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10' } };
    } });
    const h = handlers();
    await open(controller, h);
    await tap('a-reschedule-day-2026-12-10');
    await tap('a-reschedule-primary');
    expect(screen.getByText('We couldn’t confirm the change.')).toBeTruthy();
    expect(screen.getByTestId('a-reschedule-primary').props.accessibilityState).toMatchObject({ disabled: true });
    await tap('a-reschedule-day-2026-12-12');
    expect(screen.getByTestId('a-reschedule-day-2026-12-10').props.accessibilityState).toMatchObject({ selected: true });
    await tap('a-reschedule-retry');
    expect(calls.change).toHaveLength(2);
    expect(calls.change[1]).toEqual(calls.change[0]);
    expect(h.onAcknowledged).toHaveBeenCalledTimes(1);
    expect(h.onUnconfirmed).not.toHaveBeenCalled();
  });

  test('closing from the unconfirmed step hands the pending write to the parent as an unconfirmed toast', async () => {
    const { controller } = makeController({ changeResult: async () => { throw fail(503, 'unavailable'); } });
    const h = handlers();
    await open(controller, h);
    await tap('a-reschedule-skip');
    expect(screen.getByText('We couldn’t confirm the change.')).toBeTruthy();
    await tap('a-reschedule-close');
    expect(h.onUnconfirmed).toHaveBeenCalledTimes(1);
    expect(h.onClose).toHaveBeenCalledTimes(1);
  });

  test('a stale week keeps the draft with a notice; a session that moved away leaves only Close', async () => {
    const { controller } = makeController({ changeResult: async () => { throw fail(409, 'stale_revision'); } });
    await open(controller, handlers());
    await tap('a-reschedule-day-2026-12-10');
    await tap('a-reschedule-primary');
    expect(screen.getByText('Your week changed. Check the day and try again.')).toBeTruthy();
    expect(screen.getByText('Move to Thu')).toBeTruthy();
    expect(screen.getByTestId('a-reschedule-primary').props.accessibilityState).toMatchObject({ disabled: false });
  });

  test('a session that moved away after the week changed says so and only offers Close', async () => {
    const week = baseWeek();
    const { controller } = makeController({ week, changeResult: async () => {
      week.days = week.days.map(entry => (entry.date === '2026-12-09' ? { ...entry, date: '2026-12-10', movedFrom: '2026-12-09' } : entry));
      throw fail(409, 'stale_revision');
    } });
    const h = handlers();
    await open(controller, h);
    await tap('a-reschedule-day-2026-12-12');
    await tap('a-reschedule-primary');
    expect(screen.getByText('This session moved or was removed.')).toBeTruthy();
    expect(screen.queryByTestId('a-reschedule-primary')).toBeNull();
    await tap('a-reschedule-dismiss');
    expect(h.onClose).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['schedule_no_session_on_date', 'That session isn’t on this day anymore.', true],
    ['schedule_session_finished', 'You’ve already done this one today.', true],
    ['plan_archived', 'That plan isn’t available anymore.', true],
    ['unknown_schedule_plan', 'That plan isn’t available anymore.', true],
    ['schedule_date_in_past', 'That day has already passed. Pick today or later.', false],
  ])('%s shows its own copy%s', async (code, copy, terminal) => {
    const { controller } = makeController({ changeResult: async () => { throw fail(code === 'schedule_date_in_past' ? 422 : 409, code); } });
    const h = handlers();
    await open(controller, h);
    await tap('a-reschedule-skip');
    expect(screen.getByText(copy)).toBeTruthy();
    expect(screen.getByTestId('a-reschedule-notice')).toBeTruthy();
    if (terminal) {
      expect(screen.queryByTestId('a-reschedule-primary')).toBeNull();
      await tap('a-reschedule-dismiss');
      expect(h.onClose).toHaveBeenCalledTimes(1);
    } else {
      await tap('a-reschedule-day-2026-12-10');
      expect(screen.queryByText(copy)).toBeNull();
      expect(screen.getByText('Move to Thu')).toBeTruthy();
    }
  });

  test('too many one-off changes points to the weekly schedule', async () => {
    const { controller } = makeController({ changeResult: async () => { throw fail(422, 'schedule_change_limit'); } });
    const h = handlers();
    await open(controller, h);
    await tap('a-reschedule-skip');
    expect(screen.getByText('Your week has too many one-off changes. Change your weekly schedule instead.')).toBeTruthy();
    await tap('a-reschedule-weekly');
    expect(h.onOpenWeekly).toHaveBeenCalledTimes(1);
    expect(h.onClose).toHaveBeenCalledTimes(1);
  });

  test('any other definite failure uses the caller’s copy and re-enables the primary action with a new key', async () => {
    let attempts = 0;
    const { controller, calls } = makeController({ changeResult: async () => {
      attempts += 1;
      if (attempts === 1) throw fail(422, 'invalid_request');
      return { revision: 4, change: { id: 'ch1', createdAt: 'x', kind: 'skip', fromDate: '2026-12-09' } };
    } });
    const h = handlers();
    const errorCopy = jest.fn((error: { code: string }) => `Custom: ${error.code}`);
    await controller.refresh();
    await render(<FoundationProvider reduceMotion scopeKey="s"><RescheduleSheet controller={controller} source={SOURCE} errorCopy={errorCopy} {...h} /></FoundationProvider>);
    await flush();
    await tap('a-reschedule-skip');
    expect(screen.getByText('Custom: invalid_request')).toBeTruthy();
    await tap('a-reschedule-skip');
    expect(calls.change.map(call => call[2])).toEqual(['key-1', 'key-2']);
    expect(h.onAcknowledged).toHaveBeenCalledTimes(1);
  });
});

describe('Reschedule sheet: closing while saving', () => {
  test('closing never cancels the write: the receipt still reaches the parent, once', async () => {
    const gate = deferred();
    const { controller } = makeController({ changeResult: async () => { await gate.promise; return { revision: 4, change: { id: 'ch1', createdAt: 'x', kind: 'skip', fromDate: '2026-12-09' } }; } });
    const h = handlers();
    const { view, tree } = await open(controller, h);
    await tap('a-reschedule-skip');
    expect(screen.getByTestId('a-reschedule-primary').props.accessibilityState).toMatchObject({ busy: true });
    await tap('a-reschedule-close');
    expect(h.onClose).toHaveBeenCalledTimes(1);
    await view.rerender(tree(null));
    await act(async () => { gate.resolve(); await new Promise(resolve => setImmediate(resolve)); });
    expect(h.onAcknowledged).toHaveBeenCalledTimes(1);
    expect((h.onAcknowledged.mock.calls[0][0] as AcknowledgedChange).summary.title).toBe('Skipped Wed, Dec 9');
    expect(h.onClose).toHaveBeenCalledTimes(1);
    expect(h.onUnconfirmed).not.toHaveBeenCalled();
  });

  test('a write that ends unconfirmed after the sheet closed asks the parent for the unconfirmed toast', async () => {
    const gate = deferred();
    const { controller } = makeController({ changeResult: async () => { await gate.promise; throw fail(0, 'network_error', true); } });
    const h = handlers();
    const { view, tree } = await open(controller, h);
    await tap('a-reschedule-skip');
    await view.rerender(tree(null));
    await act(async () => { gate.resolve(); await new Promise(resolve => setImmediate(resolve)); });
    expect(h.onUnconfirmed).toHaveBeenCalledTimes(1);
    expect(h.onAcknowledged).not.toHaveBeenCalled();
  });

  test('a definite failure after the sheet closed is shown as a toast, not lost', async () => {
    const gate = deferred();
    const { controller } = makeController({ changeResult: async () => { await gate.promise; throw fail(409, 'schedule_session_finished'); } });
    const h = handlers();
    const { view, tree } = await open(controller, h);
    await tap('a-reschedule-skip');
    await view.rerender(tree(null));
    await act(async () => { gate.resolve(); await new Promise(resolve => setImmediate(resolve)); });
    expect(await screen.findByText('Couldn’t change your week')).toBeTruthy();
    expect(screen.getByText('You’ve already done this one today.')).toBeTruthy();
    expect(h.onAcknowledged).not.toHaveBeenCalled();
  });

  test('a result for a session the sheet no longer shows is ignored', async () => {
    const gate = deferred();
    const { controller } = makeController({ changeResult: async () => { await gate.promise; return { revision: 4, change: { id: 'ch1', createdAt: 'x', kind: 'skip', fromDate: '2026-12-09' } }; } });
    const h = handlers();
    const { view, tree } = await open(controller, h);
    await tap('a-reschedule-skip');
    await view.rerender(tree(null));
    const other = day('2026-12-11', 'pc');
    await view.rerender(tree(other));
    await act(async () => { gate.resolve(); await new Promise(resolve => setImmediate(resolve)); });
    expect(h.onAcknowledged).not.toHaveBeenCalled();
    expect(screen.getByText('Reschedule Upper')).toBeTruthy();
    expect(screen.getByText('Nothing to change yet')).toBeTruthy();
  });
});

describe('Reschedule sheet: accessibility focus', () => {
  // The Sheet itself focuses its title on open, so these tests watch the sheet content's own focus helper and
  // check what it hands to the platform.
  const watchFocus = () => {
    const helper = jest.spyOn(shellChrome, 'focusAccessibility');
    const platform = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined);
    return { helper, platform };
  };

  test('moves VoiceOver focus on step swaps, and not on first open', async () => {
    const { helper, platform } = watchFocus();
    const { controller } = makeController();
    await open(controller, handlers());
    expect(helper).not.toHaveBeenCalled();
    await tap('a-reschedule-day-2026-12-11');
    await tap('a-reschedule-primary');
    expect(screen.getByTestId('a-reschedule-review')).toBeTruthy();
    expect(helper).toHaveBeenCalledTimes(1);
    expect(helper.mock.results[0].value).toBe(true);
    expect(platform).toHaveBeenCalledWith(7);
    helper.mockClear();
    await tap('a-reschedule-back');
    expect(helper).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('a-reschedule-primary')).toBeTruthy();
  });

  test('a notice takes focus and is announced', async () => {
    const { helper, platform } = watchFocus();
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    const { controller } = makeController({ changeResult: async () => { throw fail(409, 'schedule_session_finished'); } });
    await open(controller, handlers());
    expect(helper).not.toHaveBeenCalled();
    await tap('a-reschedule-skip');
    expect(screen.getByTestId('a-reschedule-notice')).toBeTruthy();
    expect(helper).toHaveBeenCalled();
    expect(platform).toHaveBeenCalledWith(7);
    expect(announce).toHaveBeenCalledWith('You’ve already done this one today.');
  });
});
